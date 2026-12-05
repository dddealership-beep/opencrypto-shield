"use client";

import { useState } from "react";
import {
  Wallet, ShieldAlert, Search,
  Loader2, ExternalLink, Download
} from "lucide-react";

type Approval = {
  token: string;
  spender: string;
  symbol: string;
  allowance: string;
  exposed: string;
  decimalsKnown: boolean;
  unlimited: boolean;
  risk: string;
};

type Report = {
  wallet: string;
  network: string;
  activeApprovals: number;
  highRisk: number;
  discoveredPairs: number;
  checkedPairs: number;
  failedChecks: number;
  failedRanges: string[];
  truncated: boolean;
  fromBlock: string;
  toBlock: string;
  approvals: Approval[];
  warning: string;
};

export default function WalletDiscovery() {
  const [wallet, setWallet] = useState("");
  const [network, setNetwork] = useState("ethereum");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<Report | null>(null);

  async function scan() {
    setLoading(true);
    setError("");
    setReport(null);

    try {
      const response = await fetch("/api/wallet-discovery", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ wallet, network })
      });

      const json = await response.json();

      if (!response.ok) {
        throw new Error(json.error || "Scan failed");
      }

      setReport(json);

    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Scan failed"
      );
    } finally {
      setLoading(false);
    }
  }

  function download() {
    if (!report) return;

    const blob = new Blob(
      [JSON.stringify(report, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "wallet-security-report.json";
    link.click();

    URL.revokeObjectURL(url);
  }

  const explorers: Record<string, string> = {
    ethereum: "https://etherscan.io",
    base: "https://basescan.org",
    arbitrum: "https://arbiscan.io"
  };

  return (
    <section className="mt-12">

      <div className="flex items-center gap-2 text-emerald-400">
        <Wallet size={20}/>
        <span className="text-xs tracking-widest">
          WALLET INTELLIGENCE
        </span>
      </div>

      <h2 className="text-3xl font-bold mt-3">
        Wallet Approval Discovery
      </h2>

      <p className="text-slate-400 mt-2 mb-6">
        Discover recent token permissions and verify
        their current allowances on-chain.
      </p>

      <div className="bg-[#101a29] border border-slate-800 rounded-2xl p-6">

        <div className="grid md:grid-cols-4 gap-3">

          <input
            value={wallet}
            disabled={loading}
            onChange={e => setWallet(e.target.value)}
            placeholder="Enter wallet address: 0x..."
            className="md:col-span-2 bg-[#070d17] border border-slate-700 rounded-xl p-4"
          />

          <select
            value={network}
            disabled={loading}
            onChange={e => setNetwork(e.target.value)}
            className="bg-[#070d17] border border-slate-700 rounded-xl p-4"
          >
            <option value="ethereum">Ethereum</option>
            <option value="base">Base</option>
            <option value="arbitrum">Arbitrum</option>
          </select>

          <button
            onClick={scan}
            disabled={loading || !wallet}
            className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold rounded-xl p-4 flex items-center justify-center gap-2"
          >
            {loading
              ? <Loader2 className="animate-spin"/>
              : <Search size={20}/>
            }
            {loading ? "Scanning..." : "Scan Wallet"}
          </button>

        </div>

        <p className="text-xs text-slate-500 mt-4">
          Recent 2,001 blocks at most. No wallet connection
          or private key required.
        </p>

        {loading && (
          <div className="py-12 text-center text-emerald-400">
            <Loader2 size={36}
              className="animate-spin mx-auto mb-4"/>
            Reading blockchain approval events...
          </div>
        )}

        {error && (
          <div className="bg-red-950 text-red-300 rounded-xl p-4 mt-5">
            {error}
          </div>
        )}

        {report && (
          <div className="mt-8">

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">

              {[
                ["Discovered pairs", report.discoveredPairs],
                ["Checked pairs", report.checkedPairs],
                ["Active approvals", report.activeApprovals],
                ["High risk", report.highRisk]
              ].map(([label, count]) => (
                <div key={label}
                  className="bg-[#070d17] rounded-xl p-5">
                  <p className="text-xs text-slate-400">
                    {label}
                  </p>
                  <p className="text-3xl font-bold mt-3">
                    {count}
                  </p>
                </div>
              ))}

            </div>

            <div className="bg-amber-950/40 border border-amber-800 rounded-xl p-4 mb-5 text-amber-200 text-sm">

              <p>{report.warning}</p>

              <p className="mt-2">
                Blocks: {report.fromBlock} - {report.toBlock}
              </p>

              <p className="mt-2">
                Failed ranges: {report.failedRanges.length}
                {" | "}
                Failed checks: {report.failedChecks}
              </p>

              {report.truncated && (
                <p className="mt-2">
                  Results truncated to 30 discovered pairs.
                </p>
              )}

            </div>

            {report.approvals.length === 0 && (
              <div className="text-center py-10 text-slate-400">
                {report.failedRanges.length || report.failedChecks
                  ? "The scan was incomplete. Retry to check for active approvals."
                  : "No active approvals found in the blocks checked."}
              </div>
            )}

            {report.approvals.map((approval, i) => (

              <div key={i}
                className="bg-[#070d17] border border-slate-800 rounded-xl p-5 mb-4">

                <div className="flex items-center justify-between">

                  <h3 className="font-bold text-lg">
                    {approval.symbol}
                  </h3>

                  <span className={`text-xs rounded-full px-3 py-1 ${
                    approval.unlimited
                      ? "bg-red-950 text-red-400"
                      : "bg-amber-950 text-amber-400"
                  }`}>
                    {approval.risk}
                  </span>

                </div>

                <div className="grid md:grid-cols-2 gap-4 mt-4">

                  <div>
                    <p className="text-xs text-slate-400">
                      Allowance
                    </p>
                    <p className="break-all mt-1">
                      {approval.allowance}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">
                      Potential token exposure
                    </p>
                    <p className="break-all mt-1">
                      {approval.exposed}
                      {!approval.decimalsKnown && " (raw units)"}
                    </p>
                  </div>

                </div>

                <p className="text-xs text-slate-400 mt-4">
                  Token contract
                </p>

                <p className="text-xs break-all mt-1">
                  {approval.token}
                </p>

                <p className="text-xs text-slate-400 mt-4">
                  Spender
                </p>

                <a
                  href={`${explorers[report.network]}/address/${approval.spender}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-400 text-xs break-all flex items-center gap-2 mt-1"
                >
                  {approval.spender}
                  <ExternalLink size={14}/>
                </a>

                {approval.unlimited && (
                  <div className="flex gap-2 text-red-400 text-sm mt-4">
                    <ShieldAlert size={18}/>
                    Unlimited spending permission detected.
                  </div>
                )}

              </div>

            ))}

            <button
              onClick={download}
              className="w-full border border-slate-600 rounded-xl p-4 flex justify-center items-center gap-2"
            >
              <Download size={18}/>
              Download Wallet Report
            </button>

          </div>
        )}

      </div>

    </section>
  );
}
