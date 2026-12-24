# KTU S4 ECE Hub — Cloud Sync Worker (Cloudflare + Upstash Redis)

Lightweight, zero-secret-in-frontend cross-device progress sync using **Cloudflare Workers** + **Upstash Redis REST API**.

## 1. Create a Free Upstash Redis Database
1. Sign in to [https://upstash.com](https://upstash.com) → **Create Database** (Regional free tier, pick the closest region e.g. Mumbai/Singapore).
2. In the database dashboard, copy:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`

## 2. Deploy the Cloudflare Worker
From inside `sync-worker/`:

```bash
npm install -g wrangler
wrangler login

# Set the 3 encrypted secrets (never committed to Git!)
wrangler secret put UPSTASH_REDIS_REST_URL
wrangler secret put UPSTASH_REDIS_REST_TOKEN
wrangler secret put JWT_SECRET   # Use any random 32+ character string

# Deploy
wrangler deploy
```

> **Tip:** Generate a strong `JWT_SECRET` in PowerShell:
> ```powershell
> [Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
> ```

## 3. Connect Your Web App & Android APK
1. Copy your deployed Worker URL (e.g. `https://ktu-s4-ece-sync-worker.<your-name>.workers.dev`).
2. Paste it into the single constant at the top of `sync.js`:
   ```js
   const SYNC_API_URL = "https://ktu-s4-ece-sync-worker.<your-name>.workers.dev";
   ```
3. Rebuild the web/Android bundle (`npm run build:web && npx cap sync android`) or deploy to GitHub Pages / Cloudflare Pages.

## Security & Free-Tier Protection
- Passwords hashed with Web Crypto **PBKDF2-SHA256** (`100,000` iterations + random 16-byte salt).
- Session tokens are **HS256 JWTs** valid for 30 days.
- Redis keys are strictly server-side inside Worker secrets — never exposed in `index.html`, `sync.js`, or the Android APK.
- Fixed-window rate limits: `20` auth calls / 15 min per IP, `120` sync calls / 5 min per user, plus a `512 KB` payload cap.
- Frontend debounces auto-sync by **3 seconds** so rapid topic clicks only trigger **1 Redis command**.
