# V1.9 — Pilot plans

Follow ADMIN.md and ACCOUNTS.md first. Redis REST credentials and the account origin are required. No additional environment variables are needed. Keep registration disabled for public production until email verification, recovery and abuse controls are ready.

| Plan | Proposed USD/month | Requests/minute | Requests/UTC day |
|---|---:|---:|---:|
| FREE | 0 | 30 | 300 |
| PRO | 49 | 120 | 3000 |
| ENTERPRISE | 149 | 600 | 10000 |

Pricing is illustrative. No checkout, tax, invoice, payment verification or auto-renewal is implemented. No paid SLA. All accounts default to FREE; only an authorized operator can assign a different pilot plan in `/admin`, using the account ID and email shown in `/account`. Email ownership is not verified. Do not accept payments for these accounts.

An authenticated account can create one API key in `/account`, rotate or revoke it. Save the secret at creation; only SHA-256 digests are retained. The ID in the key is not a secret. Use `Authorization: Bearer <account-key>` from server-side code, or pass `apiKey` to the SDK. Never expose a key in public frontend code. Rotation does not reset usage; quota counters are keyed by account ID. A request admitted before revocation may still finish. A lost response after rotation may require another rotation.

Account API quotas use atomic Redis Lua admission, fixed UTC minute and day windows, and count admitted requests, not successful RPC calls. On storage failure account keys fail closed. HTTP 429 indicates a quota limit; headers include `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-DailyLimit-Remaining`, and `Retry-After` when limited. Public scanner and legacy keys still use process-local limits and can be called separately; this is not a universal billing or abuse-prevention boundary. Operator analytics are best-effort, separate from enforcement. Account keys are managed in the user's dashboard, not the legacy key table.

Before enabling: run npm ci, npm run typecheck, npm test, node --test sdk/test.mjs verification/*.test.mjs, npm run build. In a separate Redis namespace, verify register/login, create key, authenticated API call, 429 at quota, admin plan downgrade, rotation, revocation and storage failures across deployments. Use test accounts only. Lua scripts require a compatible Redis REST provider. No live Redis integration or full deployment is claimed.
