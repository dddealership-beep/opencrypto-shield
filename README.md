# OpenCrypto Shield

Open-source pre-signing security intelligence
for Ethereum and supported Layer 2 networks.

## Mission

OpenCrypto Shield aims to help Web3 users and
developers identify potentially dangerous transaction
permissions before signing.

## Features

- Blockchain Contract Scanner
- ERC-20 Approval Analysis
- Live Token Allowance Checks
- Transaction Risk Detection
- Wallet Approval Discovery
- EIP-712 Signature Analysis
- Historical Transaction Analysis
- Asset Change Preview
- Developer API
- OpenAPI Documentation
- Basic API Rate Limiting

## Supported Networks

- Ethereum Mainnet
- Base
- Arbitrum One

## Technology Stack

- Next.js
- TypeScript
- React
- Tailwind CSS
- Viem
- Zod
- Vitest

## Local Installation

Use Node.js 22 (22.12 or newer within the 22.x series), consistent with the CI configuration.

npm install
npm run dev

Open http://localhost:3000

## Developer Documentation

Open /developers for the API reference.

OpenAPI specification: /openapi.json

## Testing

npx tsc --noEmit
npx vitest run
npm run build

## Security Architecture

OpenCrypto Shield operates as a read-only
blockchain analysis tool.

It does not request private keys, seed phrases,
wallet signatures or broadcast transactions.

## Current Limitations

This is experimental alpha software.

Risk scores are heuristic indicators, not
probabilities of malicious activity.

Wallet approval discovery has limited historical
coverage.

Full state-diff simulation is not implemented.

Typed-data analysis does not fully verify
cryptographic validity or contract behavior.

The project has not undergone an independent
security audit.

Historical attack detection accuracy has not
yet been independently benchmarked.

## Roadmap

- Historical attack benchmark dataset
- Improved transaction decoding
- Full asset state-diff simulation
- Wallet integration SDK
- Persistent approval indexing
- Independent security review
- Developer adoption

## Funding

The project is seeking ecosystem support.
No grant funding is currently confirmed.

## Contact

Telegram: https://t.me/gujito77

## License

MIT
# opencrypto-shield

## SDK and browser extension

Run `node --test sdk/test.mjs` for SDK mock tests. Import `ShieldClient` from `./sdk/index.mjs` in Node 22+. API keys are provisioned by the maintainer; the optional SDK bearer header is supported. See [API key setup](docs/API-KEYS.md). Do not embed private keys in browser code.

Chrome: open chrome://extensions, enable Developer mode, select Load unpacked and choose `extension/`. The extension sends manually entered public transaction data to the hosted API; it does not intercept wallet requests.

## Release verification

Use Node 22+, then run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. The test command runs the application and verification suites. Run `node --test sdk/test.mjs` for the SDK checks. This release has not been independently audited. Public rate limits are process-local and shared by default; account-owned API keys use Redis quotas.

## V1.7 operator console

`/admin` supports protected key inventory, optional Redis-backed managed key issuance
and revocation, and seven-day admission analytics. See [setup](docs/ADMIN.md).
The console is disabled until a server-only admin secret hash is configured.
The public scanner remains available by default. Persistent analytics require Redis.

## V1.8 accounts

Optional Redis-backed alpha registration, login and private profile dashboard at `/account`. Setup and limitations: [docs/ACCOUNTS.md](docs/ACCOUNTS.md). Registration is disabled until explicitly enabled. V2.1 adds optional email verification and password recovery. Billing remains test-only.

## V1.9 pilot plans

Public `/pricing`, account-owned API keys, Redis-backed per-minute and daily quotas, and operator-controlled pilot plan assignment. Proposed prices are not active subscriptions. See [docs/PLANS.md](docs/PLANS.md).

## V2.0 billing sandbox

Optional Stripe hosted test checkout and customer portal, verified webhook reconciliation, and test entitlement expiry. No live payments. See [Billing setup](docs/BILLING.md).

## V2.1 security and navigation

Sticky top navigation on every page, plus direct links to all security tools on the scanner. Email verification and password recovery are optional server-side services configured via [ACCOUNTS.md](docs/ACCOUNTS.md). Single-use hashed recovery codes, session invalidation and key revocation on reset, and streamed JSON request byte limits for analysis endpoints. Stripe remains sandbox-only. Registration, sign-in, email verification, and password recovery have been exercised on the production deployment. An independent security audit and detection benchmarking are pending.
