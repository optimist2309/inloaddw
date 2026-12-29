import type { NextRequest } from "next/server";
import { fetchPost, InstagramError, parseShortcode } from "@/lib/instagram";

export async function GET(request: NextRequest) {
  const shortcode = parseShortcode(request.nextUrl.searchParams.get("url") ?? "");
  if (!shortcode) {
    return Response.json(
      {
        error:
          "Enter a link to a post or reel, like https://www.instagram.com/reel/…",
      },
      { status: 400 },
    );
  }

  try {
    return Response.json(await fetchPost(shortcode));
  } catch (error) {
    if (error instanceof InstagramError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error(error);
    return Response.json(
      { error: "Something went wrong reading that post." },
      { status: 500 },
    );
  }
}
