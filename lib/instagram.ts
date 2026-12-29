export type MediaItem = {
  type: "image" | "video";
  /** Null when Instagram withholds the file, e.g. for copyright-blocked audio. */
  url: string | null;
  thumbnail: string;
};

export type Post = {
  shortcode: string;
  username: string;
  caption: string;
  items: MediaItem[];
};

export class InstagramError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

type EmbedNode = {
  is_video: boolean;
  display_url: string;
  display_resources?: {
    src: string;
    config_width: number;
    config_height: number;
  }[];
  video_url?: string | null;
};

type EmbedMedia = EmbedNode & {
  shortcode: string;
  owner?: { username?: string };
  edge_media_to_caption?: { edges: { node: { text: string } }[] };
  edge_sidecar_to_children?: { edges: { node: EmbedNode }[] };
};

/** Extracts the shortcode from a post, reel or IGTV link. */
export function parseShortcode(input: string): string | null {
  const trimmed = input.trim();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
  if (!/^(www\.|m\.)?instagram\.com$/.test(url.hostname)) return null;

  // Links may carry a username first: /natgeo/reel/<shortcode>/
  const match = url.pathname.match(
    /^\/(?:[\w.]+\/)?(?:p|reels?|tv)\/([\w-]{5,64})\/?$/,
  );
  return match ? match[1] : null;
}

/** Only Instagram's own media CDNs, so the proxy can't be aimed elsewhere. */
export function isInstagramMediaUrl(value: string): boolean {
  try {
    const { protocol, hostname, port, username } = new URL(value);
    return (
      protocol === "https:" &&
      port === "" &&
      username === "" &&
      /\.(cdninstagram\.com|fbcdn\.net)$/.test(hostname)
    );
  } catch {
    return false;
  }
}

function toItem(node: EmbedNode): MediaItem {
  const largest = (node.display_resources ?? []).reduce<{
    src: string;
    area: number;
  }>(
    (best, { src, config_width, config_height }) => {
      const area = config_width * config_height;
      return area > best.area ? { src, area } : best;
    },
    { src: node.display_url, area: 0 },
  ).src;

  return {
    type: node.is_video ? "video" : "image",
    url: node.is_video ? (node.video_url ?? null) : largest,
    thumbnail: node.display_url,
  };
}

function decodeEntities(text: string): string {
  const named: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
  };
  return text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => {
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    if (dec) return String.fromCodePoint(Number(dec));
    return named[name] ?? all;
  });
}

/** Single photos come as plain markup, with no contextJSON to read. */
function parsePhoto(html: string, shortcode: string): Post | null {
  if (!html.includes('data-media-type="GraphImage"')) return null;
  const tag = html.match(/<img[^>]*class="EmbeddedMediaImage"[^>]*>/)?.[0];
  const src = tag?.match(/\ssrc="([^"]+)"/)?.[1];
  if (!tag || !src) return null;

  let url = src;
  let widest = 0;
  const srcset = tag.match(/\ssrcset="([^"]+)"/)?.[1] ?? "";
  for (const [, candidate, width] of srcset.matchAll(/(https:\S+)\s+(\d+)w/g)) {
    if (Number(width) > widest) {
      url = candidate;
      widest = Number(width);
    }
  }

  const username = html.match(/class="UsernameText">([^<]+)</)?.[1];
  const caption =
    html.match(
      /class="CaptionUsername"[^>]*>[^<]*<\/a>([\s\S]*?)<(?:div|\/div)/,
    )?.[1] ?? "";

  return {
    shortcode,
    username: username ? decodeEntities(username) : "instagram",
    caption: decodeEntities(
      caption.replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, ""),
    ).trim(),
    items: [
      {
        type: "image",
        url: decodeEntities(url),
        thumbnail: decodeEntities(src),
      },
    ],
  };
}

/** Reads a public post from the page Instagram serves for embedding. */
export async function fetchPost(shortcode: string): Promise<Post> {
  let html: string;
  try {
    const response = await fetch(
      `https://www.instagram.com/p/${shortcode}/embed/captioned/`,
      {
        headers: { "User-Agent": "inloaddw/0.1" },
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (response.status === 404) {
      throw new InstagramError("That post doesn't exist.", 404);
    }
    if (response.status === 429) {
      throw new InstagramError(
        "Instagram is limiting requests right now. Try again in a few minutes.",
        503,
      );
    }
    if (!response.ok) {
      throw new InstagramError("Instagram returned an error. Try again.", 502);
    }
    html = await response.text();
  } catch (error) {
    if (error instanceof InstagramError) throw error;
    throw new InstagramError("Couldn't reach Instagram. Try again.", 502);
  }

  if (html.includes("EmbedBrokenMedia")) {
    throw new InstagramError(
      "This post isn't available. It may be private, deleted, or have embedding turned off.",
      404,
    );
  }

  // contextJSON is JSON encoded as a string inside JSON, hence the double parse.
  const context = html.match(/"contextJSON":("(?:[^"\\]|\\.)*")/)?.[1];
  const media: EmbedMedia | null | undefined =
    context && JSON.parse(JSON.parse(context)).gql_data?.shortcode_media;
  if (!media) {
    const photo = parsePhoto(html, shortcode);
    if (photo) return photo;
    throw new InstagramError(
      "Instagram sent a page this app can't read. It may be limiting requests, or its format may have changed.",
      502,
    );
  }

  const children = media.edge_sidecar_to_children?.edges.map((e) => e.node);
  return {
    shortcode: media.shortcode,
    username: media.owner?.username ?? "instagram",
    caption: media.edge_media_to_caption?.edges[0]?.node.text ?? "",
    items: (children?.length ? children : [media]).map(toItem),
  };
}
