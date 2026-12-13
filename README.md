# WhatsApp Meta Test - Frontend

Vite UI for the WhatsApp / Instagram Cloud Lab.

Backend lives in a separate repo: [whatsapp-meta-test-backend](https://github.com/rahulkumarthakur07/whatsapp-meta-test-backend).

## Setup

```bash
cp .env.example .env   # usually leave VITE_API_BASE blank for local proxy
npm install
npm run dev            # http://localhost:5173
```

Local Vite proxies `/api`, `/webhooks`, and `/auth` to `http://localhost:3001`.

## Pair with backend (local)

```bash
# terminal 1 - backend repo
cd ../whatsapp-meta-test-backend
npm install && npm run dev

# terminal 2 - this repo
npm run dev
```

Open http://localhost:5173 → **Chat** → **Simulate in** to test without Meta.

## Production

Build a static site and point it at your backend:

```bash
# .env
VITE_API_BASE=https://your-backend.onrender.com

npm run build   # → dist/
```

Host `dist/` on any static host (Render Static Site, Netlify, Cloudflare Pages).  
Meta webhooks must still hit the **backend** URL, not this static site.

## Features in the UI

- WhatsApp / Instagram setup
- Auto-reply (Groq / Gemini / Ollama / Inworld)
- STT + TTS engines
- Chat with live SSE updates
- AI activity timeline
