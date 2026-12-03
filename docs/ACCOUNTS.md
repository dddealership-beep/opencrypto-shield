# V1.8 — Alpha accounts

Accounts are separate from administrator authentication and developer API keys. The scanner remains public under the existing API policy. No wallet keys, payment, or email-verification service is requested.

## Vercel setup

1. Configure `OCS_REDIS_REST_URL` and `OCS_REDIS_REST_TOKEN` as described in ADMIN.md. Use a private HTTPS Redis REST endpoint with EVAL support.
2. Set `OCS_ACCOUNT_ORIGIN` to the exact production origin, e.g. `https://opencrypto-shield-v1.vercel.app` (no trailing slash). Preview deployments cannot register/login unless configured for their own exact origin. Local development defaults to its request origin if the variable is omitted.
3. Set `OCS_REGISTRATION_ENABLED=true` only when ready for a limited private alpha. It defaults to false. Redeploy after environment changes. Disabling registration does not disable login for existing accounts.
4. Open `/account`. Create an account with a test email and a unique password of at least 12 characters, then sign in and sign out. Verify refresh preserves the session and logout invalidates it.
5. Never commit real environment credentials. Configure them in Vercel only.

## Architecture and limitations

- Passwords are salted scrypt hashes (N=32768, r=8, p=1); session tokens are random 256-bit values; only their SHA-256 digests are used as Redis keys. Sessions expire after 12 hours and logout deletes the current session.
- Production cookies are Secure, HttpOnly, SameSite=Strict, host-only. Mutations require the configured Origin and JSON.
- Redis is mandatory; failures do not fall back to local memory. Registration is atomic, limited to 500 accounts. Login and registration have Redis-backed per-email/action limits (5 per 10 minutes) plus a shared 30/minute limit. Shared limits can be exhausted by other users; use trusted edge abuse protection before general public launch.
- Email addresses are identifiers, not verified ownership. There is no email verification, password reset, account deletion UI, session-wide revocation, MFA, or billing. Do not offer paid or sensitive services with this alpha. Provide a private support/deletion channel before inviting participants. Accounts contain email and creation date in Redis; no password plaintext is stored. Redis administrator access must be tightly restricted.
- The account plan is a display-only FREE label; developer API keys remain separately managed by admins. No entitlements are enforced by the account system.
- Tests use a fake Redis adapter; live Redis and deployed cookie behavior must be verified separately.
