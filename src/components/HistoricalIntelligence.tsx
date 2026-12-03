"use client";

import { useState } from "react";
import {
  History, Search, ShieldAlert,
  Loader2, Download, ExternalLink
} from "lucide-react";

type Report = {
  hash: string;
  network: string;
  risk: string;
  score?: number;
  from?: string;
  to?: string;
  blockNumber?: string;
  transactionStatus?: string;
  value?: string;
  gasUsed?: string;
  warning: string;
  findings?: {
    title: string;
    severity: string;
    description: string;
  }[];
};

export default function HistoricalIntelligence() {
  const [hash, setHash] = useState("");
  const [network, setNetwork] = useState("ethereum");
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const explorers: Record<string, string> = {
    ethereum: "https://etherscan.io",
    base: "https://basescan.org",
    arbitrum: "https://arbiscan.io"
  };

  async function analyze() {
    setLoading(true);
    setError("");
    setReport(null);

    try {
      const response = await fetch("/api/historical", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ hash, network })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Analysis failed");
      }

      setReport(result);

    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Analysis failed"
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
    link.download = "historical-security-report.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="mt-12">

      <div className="flex items-center gap-2 text-emerald-400">
        <History size={22}/>
        <span className="text-xs tracking-widest">
          HISTORICAL INTELLIGENCE
        </span>
      </div>

      <h2 className="text-3xl font-bold mt-3">
        Historical Transaction Analysis
      </h2>

      <p className="text-slate-400 mt-2 mb-6">
        Inspect confirmed blockchain transactions and
        identify potentially dangerous permissions.
      </p>

      <div className="bg-[#101a29] border border-slate-800 rounded-2xl p-6">

        <div className="grid md:grid-cols-4 gap-3">

          <input
            value={hash}
            disabled={loading}
            onChange={e => setHash(e.target.value)}
            placeholder="Transaction hash: 0x..."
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
            onClick={analyze}
            disabled={loading || !hash}
            className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold rounded-xl p-4 flex items-center justify-center gap-2"
          >
            {loading
              ? <Loader2 className="animate-spin"/>
              : <Search size={20}/>
            }
            {loading ? "Analyzing..." : "Analyze"}
          </button>

        </div>

        {error && (
          <div className="bg-red-950 text-red-300 rounded-xl p-4 mt-5">
            {error}
          </div>
        )}

        {report && (
          <div className="mt-8">

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">

              {[
                ["Risk", report.risk],
                ["Risk score", report.score ?? "Unknown"],
                ["Transaction status", report.transactionStatus ?? "Unknown"],
                ["Value (ETH)", report.value ?? "Unknown"]
              ].map(([label, value]) => (
                <div key={label}
                  className="bg-[#070d17] rounded-xl p-5">
                  <p className="text-xs text-slate-400">
                    {label}
                  </p>
                  <p className="text-xl font-bold mt-3 break-all">
                    {value}
                  </p>
                </div>
              ))}

            </div>

            <div className="bg-[#070d17] rounded-xl p-5 mt-5">

              {[
                ["Transaction hash", report.hash],
                ["Sender", report.from],
                ["Destination", report.to],
                ["Block", report.blockNumber],
                ["Gas used", report.gasUsed]
              ].map(([label, value]) => (
                <div key={label}
                  className="border-b border-slate-800 py-3">
                  <p className="text-xs text-slate-400">
                    {label}
                  </p>
                  <p className="text-sm break-all mt-2">
                    {value ?? "Unknown"}
                  </p>
                </div>
              ))}

            </div>

            {report.findings?.map((finding, i) => (
              <div key={i}
                className="bg-[#070d17] border border-slate-700 rounded-xl p-5 mt-4">

                <div className="flex items-center gap-2">
                  <ShieldAlert className="text-amber-400"/>
                  <h3 className="font-bold">
                    {finding.title}
                  </h3>
                </div>

                <p className="text-sm text-slate-400 mt-3 break-all">
                  {finding.description}
                </p>

                <p className="text-xs text-amber-400 mt-3">
                  Severity: {finding.severity}
                </p>

              </div>
            ))}

            <div className="bg-amber-950/30 border border-amber-800 text-amber-200 rounded-xl p-4 mt-5 text-sm">
              {report.warning}
            </div>

            <div className="grid md:grid-cols-2 gap-3 mt-5">

              <a
                href={`${explorers[report.network]}/tx/${report.hash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="border border-slate-600 rounded-xl p-4 flex justify-center items-center gap-2"
              >
                <ExternalLink size={18}/>
                View on Explorer
              </a>

              <button
                onClick={download}
                className="border border-slate-600 rounded-xl p-4 flex justify-center items-center gap-2"
              >
                <Download size={18}/>
                Download Report
              </button>

            </div>

          </div>
        )}

      </div>

    </section>
  );
}
