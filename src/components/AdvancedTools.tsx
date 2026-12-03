"use client";

import { useState } from "react";
import {
  ShieldAlert, Activity, Loader2,
  ShieldCheck, Download
} from "lucide-react";

export default function AdvancedTools() {
  const [mode, setMode] = useState("approvals");
  const [network, setNetwork] = useState("ethereum");
  const [wallet, setWallet] = useState("");
  const [token, setToken] = useState("");
  const [spender, setSpender] = useState("");
  const [data, setData] = useState("0x");
  const [value, setValue] = useState("0");
  const [result, setResult] =
    useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function runAnalysis() {
    setLoading(true);
    setResult(null);
    setError("");

    try {
      const body = mode === "approvals"
        ? { wallet, token, spender, network }
        : { from: wallet, to: token, data, value, network };

      const response = await fetch(
        mode === "approvals"
          ? "/api/approvals"
          : "/api/execute-check",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        }
      );

      const json = await response.json();

      if (!response.ok && !json.status) {
        throw new Error(json.error || "Analysis failed");
      }

      setResult(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  function loadExample() {
    setNetwork("ethereum");
    setWallet("0x1111111111111111111111111111111111111111");
    setToken("0xdAC17F958D2ee523a2206206994597C13D831ec7");
    setSpender("0x2222222222222222222222222222222222222222");
    setData("0x18160ddd");
    setValue("0");
    setResult(null);
    setError("");
  }

  function downloadReport() {
    if (!result) return;

    const blob = new Blob([
      JSON.stringify({
        product: "OpenCrypto Shield",
        generatedAt: new Date().toISOString(),
        analysis: result
      }, null, 2)
    ], { type: "application/json" });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "opencrypto-security-report.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  const field =
    "w-full bg-[#070d17] border border-slate-700 rounded-xl p-3 mt-2 mb-4 text-white";

  return (
    <section className="mt-10">
      <div className="mb-6">
        <p className="text-emerald-400 text-xs tracking-widest">
          ADVANCED SECURITY
        </p>
        <h2 className="text-3xl font-bold mt-2">
          Blockchain Security Tools
        </h2>
        <p className="text-slate-400 mt-2">
          Inspect active permissions and simulate contract calls.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-[#101a29] border border-slate-800 rounded-2xl p-6">

          <div className="flex gap-2 mb-6">
            {[
              ["approvals", "Live Approvals"],
              ["simulate", "Execution Check"]
            ].map(([id, title]) => (
              <button
                key={id}
                disabled={loading}
                onClick={() => {
                  setMode(id);
                  setResult(null);
                  setError("");
                }}
                className={`flex-1 rounded-xl p-3 text-sm ${
                  mode === id
                    ? "bg-emerald-500 text-black"
                    : "bg-slate-800"
                }`}>
                {title}
              </button>
            ))}
          </div>

          <ShieldAlert className="text-emerald-400 mb-4"/>

          <label className="text-sm text-slate-400">Network</label>
          <select
            className={field}
            value={network}
            onChange={e => setNetwork(e.target.value)}>
            <option value="ethereum">Ethereum</option>
            <option value="base">Base</option>
            <option value="arbitrum">Arbitrum</option>
          </select>

          <label className="text-sm text-slate-400">
            {mode === "approvals" ? "Wallet owner" : "Sender"}
          </label>
          <input className={field} value={wallet}
            placeholder="0x..."
            onChange={e => setWallet(e.target.value)}/>

          <label className="text-sm text-slate-400">
            {mode === "approvals" ? "Token contract" : "Destination"}
          </label>
          <input className={field} value={token}
            placeholder="0x..."
            onChange={e => setToken(e.target.value)}/>

          {mode === "approvals" ? (
            <>
              <label className="text-sm text-slate-400">
                Spender address
              </label>
              <input className={field} value={spender}
                placeholder="0x..."
                onChange={e => setSpender(e.target.value)}/>
            </>
          ) : (
            <>
              <label className="text-sm text-slate-400">
                Transaction calldata
              </label>
              <textarea className={field} value={data}
                rows={4}
                onChange={e => setData(e.target.value)}/>

              <label className="text-sm text-slate-400">
                Native currency value (Wei)
              </label>
              <input className={field} value={value}
                onChange={e => setValue(e.target.value)}/>
            </>
          )}

          <button onClick={loadExample}
            disabled={loading}
            className="text-emerald-400 text-sm mb-4">
            Load Ethereum test example
          </button>

          <button
            onClick={runAnalysis}
            disabled={loading}
            className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black font-bold rounded-xl p-4 flex justify-center items-center gap-2">
            {loading
              ? <Loader2 className="animate-spin"/>
              : <ShieldCheck size={20}/>}
            {loading ? "Analyzing..." : "Run Security Analysis"}
          </button>

          {error && (
            <div className="mt-4 p-4 bg-red-950 rounded-xl text-red-300">
              {error}
            </div>
          )}
        </div>

        <div className="bg-[#101a29] border border-slate-800 rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-6">
            <Activity className="text-emerald-400"/>
            <h3 className="text-xl font-bold">Security Report</h3>
          </div>

          {!result ? (
            <div className="py-20 text-center text-slate-500">
              <ShieldCheck size={48} className="mx-auto mb-4"/>
              No analysis performed yet.
            </div>
          ) : (
            <>
              <div className={`rounded-xl p-5 mb-5 border ${
                result.risk === "HIGH"
                  ? "bg-red-950 border-red-800 text-red-300"
                  : result.risk === "MEDIUM"
                  ? "bg-amber-950 border-amber-800 text-amber-300"
                  : "bg-slate-900 border-slate-700"
              }`}>
                <p className="text-xs uppercase">Risk classification</p>
                <h3 className="text-3xl font-bold mt-2">
                  {String(result.risk || "UNKNOWN")}
                </h3>
                <p className="text-sm mt-2">
                  {String(result.warning || "")}
                </p>
              </div>

              {Object.entries(result)
                .filter(([key]) => key !== "risk" && key !== "warning")
                .map(([key, val]) => (
                  <div key={key}
                    className="border-b border-slate-800 py-3">
                    <p className="text-xs text-slate-400 uppercase">
                      {key}
                    </p>
                    <p className="text-sm break-all mt-1">
                      {String(val)}
                    </p>
                  </div>
                ))}

              <button onClick={downloadReport}
                className="w-full mt-6 border border-slate-600 rounded-xl p-3 flex justify-center items-center gap-2">
                <Download size={18}/>
                Download JSON Report
              </button>
            </>
          )}
        </div>
      </div>

      <p className="text-xs text-slate-500 mt-4">
        Read-only analysis. No transactions are submitted.
        Risk classifications are limited heuristics.
        Raw token amounts are not decimal-adjusted.
      </p>
    </section>
  );
}
