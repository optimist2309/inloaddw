# inloaddw

[![CI](https://github.com/optimist2309/inloaddw/actions/workflows/ci.yml/badge.svg)](https://github.com/optimist2309/inloaddw/actions/workflows/ci.yml)

Save photos, reels and carousels from public Instagram posts. Paste a link into
the camera, and the media slides out as instant prints, ready to download.

![A cream instant camera on a yellow page, with a link in its input and two photo prints below it](docs/screenshot-light.png)

<details>
<summary>Dark mode</summary>

![The same camera in charcoal, on a dark red darkroom background](docs/screenshot-dark.png)

</details>

## Features

- Downloads photos, reels and every item in a carousel
- Bundles a whole carousel into one ZIP, built in the browser
- Reads a copied link with one tap
- Installs as an app, and appears in Android's share sheet once installed
- Has a dark mode switch, which follows the system until you choose
- Respects the system's reduced motion setting
- Needs no Instagram login or API key

## Getting started

You need Node.js 20.9 or later.

```bash
git clone git@github.com:optimist2309/inloaddw.git
cd inloaddw
npm install
npm run dev
```

Then open <http://localhost:3000>.

| Command             | What it does                         |
| ------------------- | ------------------------------------ |
| `npm run dev`       | Starts the development server        |
| `npm run build`     | Creates a production build           |
| `npm start`         | Serves the production build          |
| `npm run lint`      | Runs ESLint                          |
| `npm run typecheck` | Generates route types and runs `tsc` |

## How it works

1. `GET /api/post?url=…` takes the shortcode from the link, fetches the page
   Instagram serves for embedding that post, and returns its media as JSON.
2. `GET /api/media?url=…&name=…` streams one file back as an attachment. It only
   accepts Instagram's media hosts, so it can't be used as an open proxy.

| Path                    | Purpose                                   |
| ----------------------- | ----------------------------------------- |
| `lib/instagram.ts`      | Link parsing and reading the embed page   |
| `app/api/`              | The two endpoints above                   |
| `app/downloader.tsx`    | Form, results, ZIP, paste and share logic |
| `app/camera-parts.tsx`  | The camera illustration                   |
| `app/manifest.ts`       | Install and share sheet settings          |

Built with Next.js 16, React 19 and Tailwind CSS 4.

## Limitations

- Private posts, stories and posts with embedding turned off aren't available.
- Instagram withholds some videos from embeds, usually over copyrighted audio.
  The app shows the cover image and says so.
- `instagram.com/share/…` links aren't supported yet.
- The embed page is undocumented, so a change by Instagram can break lookups.
  The fix will usually be in `lib/instagram.ts`.

## Deployment

The app needs a Node.js server, so static hosts such as GitHub Pages won't work.
Pasting, installing and sharing to the app need HTTPS everywhere except
`localhost`.

There is no rate limiting. Add it before making a deployment public: every
lookup comes from the server's address, and every download uses its bandwidth.

## Responsible use

Only save things you made or have permission to use. Automated downloading may
go against Instagram's terms. This project isn't affiliated with Instagram or
Meta.

## License

[MIT](LICENSE)
