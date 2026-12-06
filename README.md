# MERIDIAN BRIEF

**Strategic & Civic Intelligence Desk.**

Real-time geopolitics, Indian policy, economy, Andhra Pradesh / Visakhapatnam developments, and UPSC/APPSC exam-mapped briefings.

```
┌─────────────────────────────────────────────────────────────────────────┐
│  Verified RSS & Official Feeds → Clean & Filter → Dedupe → Score       │
│      → Synthesize (LLM optional) → Store → Daily Brief → Live Desk     │
└─────────────────────────────────────────────────────────────────────────┘
```

## Quick Start

```bash
npm install
npm run db:init -- --live   # schema + seed + initial live ingestion
npm run dev                 # http://localhost:3210 (auto-syncs live feeds)
```

Everything runs with **zero API keys**. When the server boots (`npm run dev` or `npm run start`), `src/instrumentation.ts` starts an in-process background sync that refreshes live feeds automatically every 30 minutes (`AUTO_SYNC_MINUTES=30`), plus you can trigger an instant sync from the header or `/admin`.

## Live Ingestion & Going Production

1. **In-process auto-sync**: Enabled by default (`AUTO_LIVE_SYNC=1`). Checks feed freshness on startup and syncs every 30 minutes.
2. **Manual / Client sync**: Click **Sync** in the top bar or call `POST /api/refresh`.
3. **External cron**: `POST /api/cron` with `Authorization: Bearer $CRON_SECRET`, or `npm run ingest:live`.
4. **Optional LLM**: Set `AI_API_KEY` (any OpenAI-compatible endpoint) for LLM-synthesized executive briefings. Without it, a clean deterministic analytical pipeline runs locally.

## Key Features

- **Dynamic Live Sync + Time-Decay Ranking**: Stories re-rank dynamically with recency decay so current developments never get buried under stale articles.
- **Verified English Feed Hygiene**: Full HTML & numeric-entity stripping, Google News publisher attribution, non-English rejection, and noise suppression (filters out gaming/celebrity fluff).
- **Interactive Geopolitical Theatre Map**: Clickable world map & country nodes filtering active regional dispatches with India-angle analysis.
- **True Personalization**: Exam target (`UPSC`, `APPSC`, `SSC`, `Banking`), location focus (`India`, `Andhra Pradesh`, `Visakhapatnam`), topics, and explanation depth in Settings directly boost and tailor feeds.
- **Exam Radar & SM-2 Spaced Repetition**: Automatic GS-I/II/III/IV & APPSC tagging, static-concept mapping, persisted bookmarks, and SM-2 flashcard review deck.

## Environment Variables (All Optional)

See `.env.example`: `AI_API_KEY`, `AI_API_BASE_URL`, `AI_MODEL`, `CRON_SECRET`, `ADMIN_ALLOWED_IPS`, `MERIDIAN_DB_PATH`, `AUTO_LIVE_SYNC`, `AUTO_SYNC_MINUTES`.
