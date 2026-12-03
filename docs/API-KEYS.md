# Developer API keys (V1.6 alpha)

The site remains public by default; keys grant an independent, configurable
process-local rate limit. They do not grant admin access, payment rights, or
any permission to sign blockchain transactions.

## Provision a key privately

Run in the project root (Node 22):

```sh
node scripts/create-api-key.mjs pilot-01 120
```

The command prints a random 256-bit bearer secret and a JSON array containing
its SHA-256 hash, ID, and quota. Give the secret only to the intended developer.
Never paste it into GitHub, public chats, browser code, or URLs. Avoid shared
terminal recordings. The plaintext is not stored by the application.

In Vercel Project > Settings > Environment Variables, create `OCS_API_KEYS_JSON`
with the JSON array (not the secret). Merge the new record with any existing
records before saving, otherwise previously provisioned keys will be revoked.
Set `OCS_API_REQUIRE_KEY` to `false` or leave it unset. Redeploy after changes.
For local testing put these variables in an untracked `.env.local`.
The CLI reads existing records from the actual process environment, not Next's
.env.local automatically. Node can load the file via `node --env-file=.env.local scripts/create-api-key.mjs pilot-02 120`.

## Use from a trusted backend

```sh
curl -i https://opencrypto-shield-v1.vercel.app/api/health \
  -H "Authorization: Bearer $OCS_CLIENT_KEY"
```

Use the SDK `new ShieldClient({apiKey: process.env.OCS_CLIENT_KEY})` on your server.
A valid key gets its own bucket; a missing key uses the public shared bucket
(30 requests/minute/process); invalid supplied keys return HTTP 401. A malformed
server key configuration returns HTTP 503. Quota exhaustion returns HTTP 429
and Retry-After. X-RateLimit-Limit and X-RateLimit-Remaining describe the current
process only. Limits range from 1 to 600 per minute.

## Revocation and rotation

Remove the key record from `OCS_API_KEYS_JSON` and redeploy. Old deployments may
retain the old configuration: restrict/delete them as appropriate and verify
that the revoked key returns 401 on every reachable deployment. To rotate,
provision a new ID, switch the client, then revoke the old key.

## Private API mode

`OCS_API_REQUIRE_KEY=true` rejects anonymous API calls except health. This is
for a separate API deployment only: the existing web UI and browser extension
will stop working without a backend integration. Never embed a private key in
the web UI to work around this. No cross-origin browser CORS support is added.

## Limitations

No user accounts, self-service issuance, billing, database, distributed quotas,
or durable usage analytics yet. The public shared bucket is vulnerable to
contention; per-process counters reset on restart and do not coordinate across
Vercel instances. This is not a production abuse prevention or billing system.
Use a durable distributed rate limiter and managed identity before paid access.
