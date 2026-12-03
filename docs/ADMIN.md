# Administration and API analytics (V1.7 alpha)

## Configure the operator login

From the project directory, run `node scripts/create-admin-secret.mjs` using Node 22.
Save the generated `ocsa_...` secret in a password manager. For the simplified
setup, set that exact secret as the server-only Secret `OCS_ADMIN_SECRET` in Vercel.
Alternatively set its SHA-256 digest in `OCS_ADMIN_SECRET_SHA256` and leave
`OCS_ADMIN_SECRET` unset. A configured direct secret takes precedence, and invalid
values fail closed. Never put secrets into frontend code, URLs, GitHub or
NEXT_PUBLIC variables. Redeploy. Restrict or remove accessible older deployments
that still accept previously exposed credentials.
Open `/admin` and enter the secret. This is a single-operator bearer credential,
not a multi-user account system or MFA. Login is disabled by default; API admin
requests without the valid secret cannot read or modify any admin data.

## Persistent analytics and key management (optional)

Create an Upstash Redis database and set the following **server-only** Vercel variables:

- `OCS_REDIS_REST_URL`: HTTPS REST endpoint (origin only).
- `OCS_REDIS_REST_TOKEN`: REST token with read and write permissions.
- `OCS_REDIS_NAMESPACE`: unique namespace per environment (e.g. `ocs:production`).

Redeploy. In `/admin`, refresh the snapshot. Storage should show REDIS. This version requires configured Redis to load the admin dashboard; errors after
authentication identify the failed stage and a sanitized HTTP/connection error code.
Usage statistics use seven independent read-only HGETALL requests. Do not share production Redis credentials with
preview deployments. Provider pricing and quotas depend on your account.

Managed keys have `managed-` IDs. The panel creates random bearer secrets and stores
only their SHA-256 hashes with quotas. Copy the secret privately when created.
Revoke removes its registry entry; subsequent authenticated requests against the
same registry reject it. Do not reuse IDs if you want distinct historical metrics.
Environment keys from V1.6 remain supported and read-only; revoke them in Vercel
settings and redeploy. Keep total keys below 100 and IDs unique. Old deployments
must be restricted/deleted when rotating credentials or revoking environment keys.

## Metrics and limitations

Counts cover the 10 documented public API paths, aggregated by UTC date, decision,
endpoint, and recognized client ID; Redis hashes expire after 35 days. Seven-day
views include today. Counting is best effort; failures are not tracked as durable
telemetry. An admitted request may fail in its handler. These are not successful
analyses, unique users, or billing metrics. No calldata, wallet addresses, IPs, or
bearer tokens are stored by this module. Hosting and RPC providers may separately
log requests according to their own settings. Redis-backed key lookups fail closed
if configured storage is unavailable. Analytics errors do not stop public analysis.
Rate limits are still per process; no distributed quotas, payment system or user
registration yet. Admin login uses a random 256-bit bearer secret, not a password
chosen by the user; restrict the route at the hosting layer if possible. No audit
or production readiness claim is made. Use independent review before paid access.

## Verification

`node --test verification/*.test.mjs sdk/test.mjs` runs local module tests (mock REST,
no live Redis credentials required). Then `npm ci`, `npm run typecheck`, `npm test`,
`npm run build`. After configuring Redis, manually verify unauthorized admin requests
return 401, create a test key, call `/api/health` with the developer key, refresh the
statistics, revoke the key, and confirm the same key returns 401. Never paste secrets
into shared logs or screenshots.
