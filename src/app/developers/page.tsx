"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Code2, ShieldCheck, Copy,
  Check, ArrowLeft, Download
} from "lucide-react";

const endpoints = [
  ["GET", "/api/health", "Application health"],
  ["POST", "/api/scan", "Blockchain address scanner"],
  ["POST", "/api/simulate", "Calldata decoder"],
  ["POST", "/api/approvals", "Live token allowance"],
  ["POST", "/api/execute-check", "Read-only execution check"],
  ["POST", "/api/drainer", "Transaction risk indicators"],
  ["POST", "/api/wallet-discovery", "Recent wallet approvals"],
  ["POST", "/api/signature", "EIP-712 typed data analysis"],
  ["POST", "/api/historical", "Historical transaction analysis"],
  ["POST", "/api/asset-simulation", "Requested asset changes"]
];

export default function Developers() {
  const [copied, setCopied] = useState(false);

  const example = `curl -X POST /api/drainer \\
-H "Content-Type: application/json" \\
-d '{
  "to": "0x1111111111111111111111111111111111111111",
  "data": "0x",
  "value": "0"
}'`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(
        example.replace(
          "/api/drainer",
          window.location.origin + "/api/drainer"
        )
      );

      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#070d17] text-white">

      <div className="max-w-6xl mx-auto px-6 py-12">

        <Link href="/"
          className="flex items-center gap-2 text-slate-400 mb-10">
          <ArrowLeft size={18}/>
          Back to OpenCrypto Shield
        </Link>

        <div className="flex items-center gap-3 text-emerald-400">
          <Code2 size={26}/>
          DEVELOPER PLATFORM
        </div>

        <h1 className="text-5xl font-bold mt-5">
          Build safer Web3 applications.
        </h1>

        <p className="text-slate-400 text-lg mt-5 max-w-3xl">
          Integrate experimental blockchain security analysis
          into wallets, applications and developer tools.
        </p>

        <div className="grid md:grid-cols-3 gap-4 mt-10">

          {[
            ["API Version", "2.1 Alpha"],
            ["Supported Networks", "3"],
            ["Authentication", "Optional API key"]
          ].map(([label, value]) => (
            <div key={label}
              className="bg-[#101a29] border border-slate-800 rounded-2xl p-6">

              <p className="text-sm text-slate-400">
                {label}
              </p>

              <p className="text-2xl font-bold mt-3">
                {value}
              </p>

            </div>
          ))}

        </div>

        <section className="mt-10 rounded-2xl border border-emerald-500/25 bg-[#101a29] p-6">
          <h2 className="text-2xl font-bold">Developer API keys</h2>
          <p className="mt-3 text-sm text-slate-400">Public requests share a basic rate limit. Provisioned developer keys receive a separate configurable per-process limit. Contact the project maintainer for a pilot key.</p>
          <pre className="mt-4 overflow-auto rounded-xl bg-[#070d17] p-4 text-sm text-emerald-300">Authorization: Bearer YOUR_API_KEY</pre><p className="mt-3 text-sm text-slate-400">Account-owned keys and Redis-backed plan quotas are available from <a href="/account" className="text-emerald-400 underline">your account</a>. See <a href="/pricing" className="text-emerald-400 underline">pilot plans</a>. Test billing only. Verify your email before creating an account API key.</p>
          <p className="mt-3 text-xs text-slate-400">Keep keys on your server, not in browser JavaScript or public repositories. Keys are issued and revoked by the maintainer. Limits are not persistent or billing-grade.</p>
          <a href="https://t.me/gujito77" target="_blank" rel="noopener noreferrer" className="mt-5 inline-block rounded-xl border border-emerald-500/40 px-4 py-3 text-sm font-bold text-emerald-400">Request a pilot API key</a>
        </section>

        <section className="mt-12">

          <h2 className="text-2xl font-bold mb-5">
            API Reference
          </h2>

          <div className="bg-[#101a29] border border-slate-800 rounded-2xl overflow-hidden">

            {endpoints.map(([method, path, desc]) => (
              <div key={path}
                className="border-b border-slate-800 p-5 flex flex-wrap items-center gap-4">

                <span className="bg-emerald-950 text-emerald-400 text-xs font-bold rounded px-3 py-2">
                  {method}
                </span>

                <code className="text-sm break-all">
                  {path}
                </code>

                <span className="text-sm text-slate-400 md:ml-auto">
                  {desc}
                </span>

              </div>
            ))}

          </div>

        </section>

        <section className="mt-12">

          <h2 className="text-2xl font-bold mb-5">
            Quick Start
          </h2>

          <div className="bg-[#101a29] border border-slate-800 rounded-2xl p-6">

            <div className="flex justify-between mb-4">
              <span className="text-slate-400">cURL example</span>

              <button onClick={copy}
                className="flex items-center gap-2 text-emerald-400">

                {copied ? <Check size={18}/> : <Copy size={18}/>}
                {copied ? "Copied" : "Copy"}

              </button>
            </div>

            <pre className="text-sm text-emerald-300 overflow-auto whitespace-pre-wrap">
              {example}
            </pre>

          </div>

        </section>

        <a href="/openapi.json"
          download
          className="mt-8 inline-flex items-center gap-3 bg-emerald-500 text-black font-bold px-6 py-4 rounded-xl">

          <Download size={20}/>
          Download OpenAPI Specification

        </a>

        <div className="mt-10 border border-amber-800 bg-amber-950/20 rounded-xl p-6">

          <div className="flex gap-2 text-amber-400 font-bold">
            <ShieldCheck size={20}/>
            Security and limitations
          </div>

          <p className="text-slate-400 text-sm mt-4">
            Experimental API. Heuristic scores are not probabilities
            of malicious activity. No security guarantee is provided.
            Full state-diff simulation is not available.
            Rate limits and RPC availability may restrict requests.
          </p>

        </div>

      </div>

    <div className="mx-auto max-w-6xl px-6 pb-8"><a href="/admin" className="text-sm text-slate-400 hover:text-white">Administrator console →</a></div>
</main>
  );
}
