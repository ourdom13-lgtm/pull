# Pull

A full-stack web app for saving photos and videos from public social-media posts. Paste a link, preview the post, choose a format or quality, and download the file to your device.

## Features

- Public-post URL validation and automatic platform detection
- Media title, creator, thumbnail, duration, and view-count preview
- MP4 video downloads with best, 1080p, 720p, and 480p options when available
- MP3 audio extraction
- Original-image downloads for supported photo posts
- Real download progress, cancellation, and error states
- 500 MB file-size limit and three concurrent downloads
- Per-IP rate limits for media lookups and download requests
- Automatic server-side file cleanup after 30 minutes and on restart
- Responsive interface with no account or download history

## Run locally

Requirements: Node.js 22+, Python 3.11+, and FFmpeg.

```bash
npm install
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
npm run dev
```

Open `http://localhost:5173`. The Vite development server proxies API requests to the Express server on port 3001.

## Production

```bash
npm run build
npm start
```

The production Express server serves the built frontend and API on `PORT` (default: `3001`). Make sure the Python virtual environment and FFmpeg are available on the host.

## Deploy to Railway

1. Upload or push all project files to the root of a GitHub repository, including `Dockerfile` and `railway.json`.
2. In Railway, choose **New Project → Deploy from GitHub Repo** and select the repository.
3. Railway builds the included Dockerfile with Node.js, Python, yt-dlp, and FFmpeg. No environment variables are required; Railway supplies `PORT` automatically.
4. Keep the service at **one replica**. Download jobs are stored in memory and are not shared between replicas.
5. After deployment, open **Settings → Networking → Generate Domain** to create a public HTTPS URL.

A database and persistent volume are not required. Temporary downloads are removed after 30 minutes and stale job files are removed when the server starts. If you attach a volume, mount it at `/app/storage/downloads` and continue using one replica.

The public server limits each IP to 30 media lookups and 12 download requests per 10 minutes, with up to three active downloads and a 500 MB file-size limit.

## Supported platforms

YouTube, Instagram, TikTok, X/Twitter, Facebook, Reddit, Pinterest, Vimeo, Threads, Snapchat, Tumblr, and Twitch. Support depends on the current extractor and the post's availability. Private, deleted, sign-in-required, DRM-protected, and region-restricted posts may not work. Multi-item posts currently prepare the first item.

## Project structure

- `src/App.jsx` — downloader interface and client-side job polling
- `src/styles.css` — responsive visual design
- `server/index.js` — URL validation, extractor process management, download jobs, and file delivery
- `storage/downloads/` — temporary job files; automatically cleaned up

## Responsible use

Download only media you own or have permission to save. Respect creators' rights and each platform's terms. Pull does not bypass authentication, privacy controls, or DRM.
