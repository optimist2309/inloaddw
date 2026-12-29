import type { NextRequest } from "next/server";
import { isInstagramMediaUrl } from "@/lib/instagram";

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "video/mp4": "mp4",
};

/** Streams a media file as an attachment, which cross-origin links can't do. */
export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url") ?? "";
  if (!isInstagramMediaUrl(url)) {
    return new Response("Not an Instagram media URL.", { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(url, { redirect: "error", signal: request.signal });
  } catch {
    return new Response("Couldn't reach Instagram.", { status: 502 });
  }

  const type = upstream.headers.get("content-type")?.split(";")[0] ?? "";
  const extension = EXTENSIONS[type];
  if (!upstream.ok || !extension) {
    await upstream.body?.cancel();
    return new Response(
      "This download link has expired. Look the post up again.",
      { status: 502 },
    );
  }

  const name =
    (request.nextUrl.searchParams.get("name") ?? "")
      .replace(/[^\w.-]/g, "")
      .replace(/^\.+/, "")
      .slice(0, 100) || "instagram";
  return new Response(upstream.body, {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="${name}.${extension}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
