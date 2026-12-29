"use client";

import { downloadZip } from "client-zip";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { MediaItem, Post } from "@/lib/instagram";
import { CameraFront, type CameraState } from "./camera-parts";

const TILTS = ["-1.6deg", "1.3deg", "0.9deg", "-1.1deg"];

function downloadHref(post: Post, item: MediaItem, index: number) {
  const suffix = post.items.length > 1 ? `_${index + 1}` : "";
  return `/api/media?${new URLSearchParams({
    url: item.url ?? "",
    name: `${post.username}_${post.shortcode}${suffix}`,
  })}`;
}

/** Finds an Instagram link in clipboard or shared text, which may include a caption. */
function findLink(text: string): string | null {
  return (
    text.match(/(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/[^\s"'<>]+/i)?.[0] ??
    null
  );
}

const subscribeToNothing = () => () => {};

/** Clipboard reading needs HTTPS or localhost, and isn't known while prerendering. */
function useCanPaste() {
  return useSyncExternalStore(
    subscribeToNothing,
    () => typeof navigator.clipboard?.readText === "function",
    () => false,
  );
}

export function Downloader() {
  const inputRef = useRef<HTMLInputElement>(null);
  const canPaste = useCanPaste();
  const [url, setUrl] = useState("");
  const [post, setPost] = useState<Post | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const state: CameraState = pending ? "busy" : post ? "done" : "idle";

  async function lookUp(link: string) {
    setUrl(link);
    setPending(true);
    setError("");
    setPost(null);
    try {
      const response = await fetch(`/api/post?${new URLSearchParams({ url: link })}`);
      const data = await response.json();
      if (response.ok) setPost(data);
      else setError(data.error);
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  async function paste() {
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      setError(
        "Your browser didn't allow reading the clipboard. Paste the link into the box instead.",
      );
      inputRef.current?.focus();
      return;
    }
    // Anything else on the clipboard could be private, so it never leaves the page.
    const link = findLink(text);
    if (link) await lookUp(link);
    else setError("There's no Instagram link on your clipboard.");
  }

  // The installed app is opened as /?text=… when a post is shared to it.
  const openShared = useEffectEvent(() => {
    const params = new URLSearchParams(window.location.search);
    const shared = ["url", "text", "title"]
      .map((key) => params.get(key) ?? "")
      .join(" ")
      .trim();
    if (!shared) return;
    // Cleared so that reloading doesn't repeat the lookup.
    window.history.replaceState(null, "", "/");
    const link = findLink(shared);
    if (link) void lookUp(link);
    else setError("That share didn't include an Instagram link.");
  });
  // Runs once, and only sets state when the page was opened from a share.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => openShared(), []);

  return (
    <>
      <div className="camera relative z-10 overflow-hidden rounded-[2rem] bg-body text-body-ink">
        <CameraFront state={state} />

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void lookUp(url);
          }}
          className="flex flex-col gap-4 px-5 pb-7 sm:flex-row sm:px-7"
        >
          <label htmlFor="url" className="sr-only">
            Instagram link
          </label>
          <div className="relative min-w-0 sm:flex-1">
            <input
              ref={inputRef}
              id="url"
              type="text"
              inputMode="url"
              autoComplete="off"
              required
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://www.instagram.com/reel/…"
              className={`h-14 w-full rounded-xl border-2 border-field-edge bg-field pl-4 text-base text-ellipsis placeholder:text-body-muted focus-visible:border-body-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-body-ink ${canPaste ? "pr-24" : "pr-4"}`}
            />
            {canPaste && (
              <button
                type="button"
                onClick={paste}
                disabled={pending}
                aria-label="Paste link and get media"
                className="absolute inset-y-1.5 right-1.5 rounded-lg bg-body px-4 text-sm font-semibold hover:bg-body-ink hover:text-body focus-visible:outline-2 focus-visible:outline-body-ink disabled:opacity-60"
              >
                Paste
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={pending}
            className="h-14 rounded-xl bg-shutter px-7 font-semibold text-white shadow-[0_5px_0_var(--color-shutter-edge)] transition-[translate,box-shadow] duration-75 hover:bg-[#c02016] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-body-ink active:translate-y-[5px] active:shadow-none disabled:translate-y-[5px] disabled:shadow-none sm:min-w-36"
          >
            {pending ? "Looking…" : "Get media"}
          </button>
        </form>

        {error && (
          <p role="alert" className="px-5 pb-7 font-medium text-alert sm:px-7">
            {error}
          </p>
        )}
        {post && <PostSummary key={post.shortcode} post={post} />}
      </div>

      <div className="tray px-3 pt-2.5 sm:px-6">
        {post ? (
          <Prints key={post.shortcode} post={post} />
        ) : (
          <div
            data-state={state}
            className="hint mx-auto max-w-xs rounded-b-md bg-print px-6 pt-10 pb-6 text-center font-marker text-2xl leading-tight text-balance text-print-ink shadow-lg"
          >
            Paste a link to a public post or reel, then press the Get media button
          </div>
        )}
      </div>
    </>
  );
}

function PostSummary({ post }: { post: Post }) {
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const available = post.items.filter((item) => item.url).length;

  async function downloadAll() {
    setError("");
    try {
      const files: { name: string; input: Blob }[] = [];
      for (const [index, item] of post.items.entries()) {
        if (!item.url) continue;
        setProgress(`Fetching ${files.length + 1} of ${available}…`);
        const response = await fetch(downloadHref(post, item, index));
        if (!response.ok) throw new Error(`Item ${index + 1} failed`);
        const name = response.headers
          .get("content-disposition")
          ?.match(/filename="([^"]+)"/)?.[1];
        files.push({
          name: name ?? `${index + 1}`,
          input: await response.blob(),
        });
      }

      setProgress("Zipping…");
      const zipUrl = URL.createObjectURL(await downloadZip(files).blob());
      const link = document.createElement("a");
      link.href = zipUrl;
      link.download = `${post.username}_${post.shortcode}.zip`;
      link.click();
      // Freed later, because the browser may still be reading it.
      setTimeout(() => URL.revokeObjectURL(zipUrl), 60_000);
    } catch {
      setError(
        "Couldn't fetch every file, so no ZIP was made. Look the post up again and retry.",
      );
    } finally {
      setProgress("");
    }
  }

  return (
    <div className="flex flex-col gap-4 px-5 pb-7 sm:flex-row sm:items-center sm:justify-between sm:px-7">
      <div className="min-w-0">
        <h2 className="truncate text-lg font-semibold">@{post.username}</h2>
        {post.caption && (
          <p className="line-clamp-2 text-sm text-body-muted">{post.caption}</p>
        )}
        {error && (
          <p role="alert" className="mt-2 text-sm font-medium text-alert">
            {error}
          </p>
        )}
      </div>
      {available > 1 && (
        <button
          type="button"
          onClick={downloadAll}
          disabled={progress !== ""}
          className="h-11 shrink-0 rounded-xl border-2 border-body-ink px-5 text-sm font-semibold hover:bg-body-ink hover:text-body focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-body-ink disabled:opacity-60"
        >
          {progress || `Download all ${available} as ZIP`}
        </button>
      )}
    </div>
  );
}

function Prints({ post }: { post: Post }) {
  const total = post.items.length;

  return (
    <section aria-label="Post media" className="pt-10">
      <ul
        className={
          total > 1
            ? "grid grid-cols-1 gap-8 sm:grid-cols-2"
            : "mx-auto max-w-sm"
        }
      >
        {post.items.map((item, index) => (
          <li
            key={index}
            className="print relative flex flex-col rounded-md bg-print p-3 text-print-ink sm:p-4"
            style={
              {
                "--tilt": TILTS[index % TILTS.length],
                "--delay": `${Math.min(index, 7) * 140}ms`,
                // Earlier prints sit on top, so later ones slide out from behind.
                zIndex: total - index,
              } as React.CSSProperties
            }
          >
            <PrintMedia
              item={item}
              alt={`Item ${index + 1} from @${post.username}`}
            />
            {item.url ? (
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="min-w-0 truncate font-marker text-2xl">
                  {total > 1 ? `${index + 1} of ${total}` : `@${post.username}`}
                </p>
                <a
                  href={downloadHref(post, item, index)}
                  download
                  className="flex h-11 shrink-0 items-center rounded-lg bg-print-ink px-4 text-sm font-semibold text-white hover:bg-shutter focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-print-ink"
                >
                  Download {item.type}
                </a>
              </div>
            ) : (
              <p className="mt-3 text-sm text-[#625b4f]">
                Instagram doesn&apos;t share this video outside its own site,
                usually because of copyrighted audio.
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

// Media URLs are short-lived and signed, so there's nothing for next/image to cache.
/* eslint-disable @next/next/no-img-element */
function PrintMedia({ item, alt }: { item: MediaItem; alt: string }) {
  return (
    <div className="relative aspect-[4/5] overflow-hidden bg-[#1c1a19]">
      <div className="develop absolute inset-0">
        {/* Fills the gaps beside media that isn't 4:5. */}
        <img
          src={item.thumbnail}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-xl"
        />
        {item.type === "video" && item.url ? (
          <video
            controls
            playsInline
            preload="none"
            poster={item.thumbnail}
            src={item.url}
            aria-label={alt}
            className="relative h-full w-full object-contain"
          />
        ) : (
          <img
            src={item.thumbnail}
            alt={alt}
            referrerPolicy="no-referrer"
            className="relative h-full w-full object-contain"
          />
        )}
      </div>
    </div>
  );
}
