# BlazeNodes AI v2

Multi-model AI chat: ask once, watch every model answer live. Zero dependencies - just Node 18+.

## Run
- Linux/macOS: `bash install.sh`
- Windows: double-click `install.bat`
- Anywhere: `node server.js`  (PORT env var optional, default 3000)
- Docker: `docker build -t blazenodes . && docker run -p 3000:3000 -v bn:/app/data blazenodes`

Open http://localhost:3000 - **the first account you sign up becomes the admin** (then visit /admin).

## Admin setup
1. Providers: pick a preset, paste API key(s) (one per line, rotated automatically), Save.
2. Fetch models -> tick -> Import. Models tab: toggle, rename, upload logos, Test.
3. Branding: name, tagline, logo, and open/close sign-ups.

## Features
Live token streaming from every model in parallel, Stop button (Esc), key rotation with retry, Markdown (tables, code with copy, lists, quotes), chat history with search/rename/delete/export, dark glass + light themes, persistent 1-year login, rate limiting, atomic DB saves.

Data lives in `data/db.json` (contains API keys - keep private). Put behind HTTPS in production.
