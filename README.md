# Other Half ♡
A camera photo booth for two people in different places. Take four timed poses, send a short invitation link, and let your person complete a shared strip.

## Deployment
The frontend is a static Vercel site. The invitation API runs on Render with a PostgreSQL database. `render.yaml` defines the API, private database access, health check, and environment variables. Set the public API origin in `config.js` after Render assigns its hostname; deploy the frontend after the backend is live. Never put database credentials in frontend files.

Render build: `npm ci`. Start: `node server.js`. The server binds to `0.0.0.0` and Render's `PORT`.

Free Render web services sleep when idle and may take about a minute to wake. **Free Render PostgreSQL expires after 30 days**; upgrade or migrate the database before then for ongoing use. Do not use an ephemeral SQLite file or memory-only store for production invitations.

## Sharing and privacy
Sharing uploads the four photos, caption, frame color, and strip date over HTTPS to the Render API. The database stores this invitation against an unguessable 24-character random ID. The frontend shares `/?s=<id>`. Anyone with the link can retrieve its photos, without an account. Invitations stop being accessible after seven days. Expired records are removed while the API is active; records are also cleaned before each new invitation is saved. Save the completed PNG to keep it indefinitely.

Completing a strip creates a new invitation; send its link back to the first person. There is no live synchronization. Legacy fragment invitations and portable `.otherhalf` files remain supported. Closing a tab normally ends its local session draft. The app uses Google Fonts, with system fallbacks, and no analytics. Images are intentionally resized for lightweight sharing.

## API
- `GET /health`: checks database connectivity.
- `POST /api/invitations`: validates and stores a strip; returns `{id, expiresAt}`.
- `GET /api/invitations/:id`: returns `{invitation, expiresAt}`; 404 for missing or expired invitations.

The API uses strict payload validation, request size limits, expiry, an origin allowlist, per-IP upload limits, no-store responses, parameterized queries, and graceful shutdown. No credentials or photo payloads are logged.

## Development and tests
Serve the frontend over localhost HTTP or HTTPS for camera access. Set `config.js` to the local API address and set the API's `DATABASE_URL` and `ALLOWED_ORIGINS` in your environment. Run `npm ci` to install API dependencies. Run `npm run check` and `npm test` for syntax, invitation protocol, expiry, API round trips, CORS, rate limiting, and upload limits.

Inspired by the shared split-strip concept at maddykim-other-half.pages.dev; independently built with original layout, copy, and implementation. Countdown chimes are synthesized; no copyrighted music is included.
