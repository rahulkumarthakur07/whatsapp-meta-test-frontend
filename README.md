# WhatsApp Meta Test — Frontend

Dashboard for the multi-business WhatsApp Cloud lab.

- **Businesses** — create shops, Embedded Signup OAuth, or paste token
- **Playground** — Meta App ID / secret / Embedded Signup config / public URL
- **TikTok** — separate menu: app settings, Login Kit, webhooks, profile/videos
- **AI** — Inworld chat + TTS, Groq Whisper STT only
- **Chat / Events / AI activity** — live SSE from the backend

Instagram UI is removed. TikTok is its own sidebar section (not mixed into WhatsApp).

## Run locally

```bash
cp .env.example .env   # optional VITE_API_BASE if not using Vite proxy
npm install
npm run dev
```

Dev server: `http://localhost:5173` (proxies `/api` and `/webhooks` to `:3001`).

## Backend

Pair with [`whatsapp-meta-test-backend`](https://github.com/rahulkumarthakur07/whatsapp-meta-test-backend).
