# GEO-open

Self-hosted, bring-your-own-key (BYOK) dashboard for measuring and optimizing website visibility across AI search engines.

Extracted from the agency dashboard core as a single-user tool — no landing page, no Stripe billing, no multi-tenant accounts, and no separate admin port.

## What's Included

- Direct-to-dashboard experience at `/` (`/dashboard`)
- Multi-company / client workspace management (Agency Dashboard)
- AI search visibility audits across OpenAI, Gemini, Perplexity, Anthropic, Copilot, and optional Google AIO / AI Mode (DataForSEO / SerpAPI)
- Technical GEO audit (`llms.txt`, `robots.txt`, Schema.org, crawler checks)
- Competitor intelligence, share-of-model charts, history comparison, and executive report exports
- Built-in **Settings** modal for managing BYOK API keys, model defaults, and white-label branding directly in the app (encrypted at rest when `ENCRYPTION_KEY` is set; `.env` fallback supported)

## Security Default

Because there are no user accounts, the server binds strictly to **`127.0.0.1:3000`** by default.

If you deploy it behind a reverse proxy or on a shared network, **set `APP_PASSWORD`** in `.env` to enable HTTP Basic Auth. Never expose an unauthenticated BYOK API-key dashboard directly to the public internet.

## Quick Start

1. Copy `.env.example` to `.env` and fill in `DATABASE_URL` and `ENCRYPTION_KEY` (`openssl rand -base64 32`).
2. Start PostgreSQL (or use `docker compose up -d`).
3. Install and run:

```bash
npm install
npm run dev
```

4. Open `http://127.0.0.1:3000` and enter your provider API keys in **Settings**.

## License

MIT
