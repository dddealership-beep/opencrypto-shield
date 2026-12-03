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

Requires Node.js 20.9 or newer, subject to
the installed Next.js version.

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
