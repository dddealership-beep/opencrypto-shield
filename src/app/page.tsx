"use client";

import { useState } from "react";
import AdvancedTools from "@/components/AdvancedTools";
import RiskIntelligence from "@/components/RiskIntelligence";
import WalletDiscovery from "@/components/WalletDiscovery";
import SignatureSecurity from "@/components/SignatureSecurity";
import HistoricalIntelligence from "@/components/HistoricalIntelligence";
import AssetSimulation from "@/components/AssetSimulation";
import {
  ShieldCheck, ScanSearch, ShieldAlert,
  Activity, Globe, Loader2, Code2, Lock
} from "lucide-react";

export default function Home() {
  const [mode, setMode] = useState("scan");
  const [network, setNetwork] = useState("ethereum");
  const [address, setAddress] = useState("");
  const [data, setData] = useState("");
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function analyze() {
    setLoading(true);
    setResult(null);
    setError("");

    try {
      const response = await fetch(
        mode === "scan" ? "/api/scan" : "/api/simulate",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            mode === "scan" ? { address, network } : { data }
          )
        }
      );

      const json = await response.json();

      if (!response.ok) {
        throw new Error(json.error || "Request failed");
      }

      setResult(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#070d17] text-white">


      <section className="max-w-7xl mx-auto px-6 py-12">
        <div className="mb-10">
          <p className="text-emerald-400 text-sm tracking-widest">
            OPEN SOURCE SECURITY · V2.1 ALPHA
          </p>
          <h1 className="text-4xl md:text-5xl font-bold mt-4">
            Understand before you sign.
          </h1>
          <p className="text-slate-400 mt-4 max-w-2xl">
            Inspect blockchain addresses and identify potentially
            dangerous transaction permissions before signing.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-4 mb-8">
          {[
            { icon: Globe, title: "3 Networks", desc: "Ethereum, Base, Arbitrum" },
            { icon: Lock, title: "Read Only", desc: "No private keys required" },
            { icon: Code2, title: "Security API", desc: "JSON analysis endpoints" }
          ].map(item => (
            <div key={item.title}
              className="bg-[#101a29] border border-slate-800 rounded-2xl p-6">
              <item.icon className="text-emerald-400 mb-4"/>
              <h3 className="font-bold text-lg">{item.title}</h3>
              <p className="text-slate-400 text-sm mt-2">{item.desc}</p>
            </div>
          ))}
        </div>

        <nav aria-label="Security tools" className="mb-8 rounded-2xl border border-slate-800 bg-[#101a29] p-4 sm:p-5">
          <p className="mb-3 text-xs font-semibold tracking-widest text-emerald-400">QUICK ACCESS · SECURITY TOOLS</p>
          <div className="flex flex-wrap gap-2">
            {[
              ["contract-scanner", "Contract & Approval Scanner"],
              ["live-approvals", "Live Approvals & Execution"],
              ["risk-intelligence", "Drainer Risk"],
              ["wallet-discovery", "Wallet Discovery"],
              ["signature-security", "Signature Security"],
              ["historical-analysis", "Historical Analysis"],
              ["asset-preview", "Asset Preview"]
            ].map(([id,label]) => (
              <a key={id} href={`#${id}`} className="rounded-lg border border-slate-700 bg-[#070d17] px-3 py-2 text-sm text-slate-300 hover:border-emerald-500 hover:text-emerald-300 focus-visible:outline-2 focus-visible:outline-emerald-400">{label}</a>
            ))}
          </div>
        </nav>

        <div id="contract-scanner" className="tool-anchor grid md:grid-cols-2 gap-6">
          <div className="bg-[#101a29] border border-slate-800 rounded-2xl p-6">
            <div className="flex gap-2 mb-6">
              <button onClick={() => {setMode("scan");setResult(null);setError("");}}
                className={`flex-1 rounded-xl p-3 text-sm ${mode === "scan" ? "bg-emerald-500 text-black" : "bg-slate-800"}`}>
                Contract Scanner
              </button>
              <button onClick={() => {setMode("approval");setResult(null);setError("");}}
                className={`flex-1 rounded-xl p-3 text-sm ${mode === "approval" ? "bg-emerald-500 text-black" : "bg-slate-800"}`}>
                Approval Analyzer
              </button>
            </div>

            {mode === "scan" ? (
              <>
                <ScanSearch className="text-emerald-400 mb-3"/>
                <h3 className="text-xl font-bold mb-5">
                  Inspect Blockchain Address
                </h3>
                <label className="text-sm text-slate-400">Network</label>
                <select value={network}
                  onChange={e => setNetwork(e.target.value)}
                  className="w-full bg-[#070d17] border border-slate-700 rounded-xl p-3 mt-2 mb-5">
                  <option value="ethereum">Ethereum</option>
                  <option value="base">Base</option>
                  <option value="arbitrum">Arbitrum</option>
                </select>
                <label className="text-sm text-slate-400">Address</label>
                <input value={address}
                  onChange={e => setAddress(e.target.value)}
                  placeholder="0x..."
                  className="w-full bg-[#070d17] border border-slate-700 rounded-xl p-4 mt-2"/>
                <button onClick={() => setAddress("0xdAC17F958D2ee523a2206206994597C13D831ec7")}
                  className="text-xs text-emerald-400 mt-3">
                  Load USDT example (Ethereum)
                </button>
              </>
            ) : (
              <>
                <ShieldAlert className="text-emerald-400 mb-3"/>
                <h3 className="text-xl font-bold mb-5">
                  Transaction Permission Analysis
                </h3>
                <textarea value={data}
                  onChange={e => setData(e.target.value)}
                  placeholder="Paste transaction calldata: 0x..."
                  rows={7}
                  className="w-full bg-[#070d17] border border-slate-700 rounded-xl p-4 font-mono text-sm"/>
                <button onClick={() => setData("0x095ea7b3" + "0".repeat(24) + "1".repeat(40) + "f".repeat(64))}
                  className="text-xs text-emerald-400 mt-3">
                  Load unlimited approval example
                </button>
              </>
            )}

            <button onClick={analyze}
              disabled={loading || !(mode === "scan" ? address : data)}
              className="w-full mt-6 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold rounded-xl p-4 flex justify-center items-center gap-2">
              {loading ? <Loader2 className="animate-spin"/> : <ShieldCheck size={20}/>}
              {loading ? "Analyzing..." : "Analyze"}
            </button>

            {error && (
              <div className="mt-4 p-4 bg-red-950 border border-red-800 rounded-xl text-red-300">
                {error}
              </div>
            )}
          </div>

          <div className="bg-[#101a29] border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <Activity className="text-emerald-400"/>
              <h3 className="text-xl font-bold">Analysis Results</h3>
            </div>

            {!result ? (
              <div className="py-16 text-center text-slate-500">
                <ShieldCheck size={52} className="mx-auto mb-4"/>
                Run an analysis to view results.
              </div>
            ) : (
              <>
                <div className={`rounded-xl p-5 mb-5 border ${
                  result.risk === "HIGH"
                    ? "bg-red-950 border-red-800 text-red-300"
                    : "bg-slate-900 border-slate-700 text-slate-300"
                }`}>
                  <p className="text-xs uppercase">Risk classification</p>
                  <h3 className="text-3xl font-bold mt-2">
                    {String(result.risk)}
                  </h3>
                  <p className="text-sm mt-2">
                    {String(result.warning)}
                  </p>
                </div>

                {Object.entries(result).filter(([key]) =>
                  key !== "risk" && key !== "warning"
                ).map(([key, value]) => (
                  <div key={key} className="border-b border-slate-800 py-3">
                    <p className="text-xs uppercase text-slate-400">{key}</p>
                    <p className="text-sm break-all mt-1">{String(value)}</p>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

        <div id="live-approvals" className="tool-anchor"><AdvancedTools /></div>
        <div id="risk-intelligence" className="tool-anchor"><RiskIntelligence /></div>
        <div id="wallet-discovery" className="tool-anchor"><WalletDiscovery /></div>
        <div id="signature-security" className="tool-anchor"><SignatureSecurity /></div>
        <div id="historical-analysis" className="tool-anchor"><HistoricalIntelligence /></div>
        <div id="asset-preview" className="tool-anchor"><AssetSimulation /></div>
        <footer className="mt-10 border-t border-slate-800 pt-6 text-sm text-slate-500">
          OpenCrypto Shield — Experimental security tool.
          Analysis does not guarantee transaction safety.
          No transactions are submitted.
        </footer>
      </section>
    </main>
  );
}
