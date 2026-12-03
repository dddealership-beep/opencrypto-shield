"use client";

import { useState } from "react";
import {
  Activity, ArrowUpRight, ShieldAlert,
  Loader2, Download, FlaskConical
} from "lucide-react";

type Report = {
  network: string;
  blockNumber: string;
  executionStatus: string;
  executionError: string;
  nativeBalance: string;
  requestedNativeValue: string;
  risk: string;
  riskScore: number;
  warnings: string[];
  changes: {
    asset: string;
    type: string;
    amount: string;
    recipient: string;
    confidence: string;
  }[];
};

export default function AssetSimulation() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState("0x");
  const [value, setValue] = useState("0");
  const [network, setNetwork] = useState("ethereum");
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const field =
    "w-full bg-[#070d17] border border-slate-700 rounded-xl p-4 mt-2 mb-4";

  function example() {
    setFrom("0x1111111111111111111111111111111111111111");
    setTo("0xdAC17F958D2ee523a2206206994597C13D831ec7");
    setData(
      "0x095ea7b3" +
      "0".repeat(24) +
      "2".repeat(40) +
      "f".repeat(64)
    );
    setValue("0");
    setNetwork("ethereum");
    setReport(null);
    setError("");
  }

  async function simulate() {
    setLoading(true);
    setError("");
    setReport(null);

    try {
      const response = await fetch("/api/asset-simulation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from, to, data, value, network
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Simulation failed");
      }

      setReport(result);

    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Simulation failed"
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
    link.download = "asset-simulation-report.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="mt-12">

      <div className="flex items-center gap-2 text-emerald-400">
        <FlaskConical size={22}/>
        <span className="text-xs tracking-widest">
          TRANSACTION SIMULATION
        </span>
      </div>

      <h2 className="text-3xl font-bold mt-3">
        Asset Change Preview
      </h2>

      <p className="text-slate-400 mt-2 mb-6">
        Preview requested asset movements and check
        transaction execution without broadcasting.
      </p>

      <div className="grid lg:grid-cols-2 gap-6">

        <div className="bg-[#101a29] border border-slate-800 rounded-2xl p-6">

          <fieldset disabled={loading}>

            <label className="text-sm text-slate-400">
              Network
            </label>

            <select className={field}
              value={network}
              onChange={e => setNetwork(e.target.value)}>
              <option value="ethereum">Ethereum</option>
              <option value="base">Base</option>
              <option value="arbitrum">Arbitrum</option>
            </select>

            <label className="text-sm text-slate-400">
              Sender address
            </label>

            <input className={field}
              value={from}
              onChange={e => setFrom(e.target.value)}
              placeholder="0x..."
            />

            <label className="text-sm text-slate-400">
              Destination address
            </label>

            <input className={field}
              value={to}
              onChange={e => setTo(e.target.value)}
              placeholder="0x..."
            />

            <label className="text-sm text-slate-400">
              Transaction calldata
            </label>

            <textarea className={field + " font-mono text-xs"}
              rows={5}
              value={data}
              onChange={e => setData(e.target.value)}
            />

            <label className="text-sm text-slate-400">
              Native value (Wei)
            </label>

            <input className={field}
              value={value}
              onChange={e => setValue(e.target.value)}
            />

            <button
              onClick={example}
              className="text-emerald-400 text-sm mb-5"
            >
              Load approval example
            </button>

          </fieldset>

          <button
            onClick={simulate}
            disabled={loading || !from || !to}
            className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold rounded-xl p-4 flex items-center justify-center gap-2"
          >
            {loading
              ? <Loader2 className="animate-spin"/>
              : <Activity size={20}/>
            }
            {loading ? "Simulating..." : "Simulate Transaction"}
          </button>

          {error && (
            <div className="bg-red-950 text-red-300 p-4 rounded-xl mt-4">
              {error}
            </div>
          )}

        </div>

        <div className="bg-[#101a29] border border-slate-800 rounded-2xl p-6">

          <h3 className="text-xl font-bold mb-6">
            Simulation Report
          </h3>

          {!report ? (
            <div className="py-24 text-center text-slate-500">
              <FlaskConical size={56}
                className="mx-auto mb-4"/>
              No simulation performed.
            </div>
          ) : (
            <>

              <div className="grid grid-cols-2 gap-3">

                {[
                  ["Risk", report.risk],
                  ["Risk score", `${report.riskScore}/100`],
                  ["Native balance", `${report.nativeBalance} ETH`],
                  ["Requested value", `${report.requestedNativeValue} ETH`]
                ].map(([label, val]) => (
                  <div key={label}
                    className="bg-[#070d17] rounded-xl p-4">
                    <p className="text-xs text-slate-400">
                      {label}
                    </p>
                    <p className="text-lg font-bold mt-2 break-all">
                      {val}
                    </p>
                  </div>
                ))}

              </div>

              <div className="bg-[#070d17] rounded-xl p-4 mt-4">
                <p className="text-xs text-slate-400">
                  Execution check
                </p>
                <p className="font-bold mt-2 break-all">
                  {report.executionStatus}
                </p>
                <p className="text-xs text-slate-400 mt-2">
                  Block: {report.blockNumber}
                </p>
              </div>

              {report.executionError && (
                <p className="text-xs text-red-300 break-all mt-4">
                  {report.executionError}
                </p>
              )}

              <h3 className="font-bold mt-6 mb-4">
                Requested Asset Changes
              </h3>

              {report.changes.length === 0 && (
                <p className="text-sm text-slate-400">
                  No supported asset changes identified.
                  Additional effects may exist.
                </p>
              )}

              {report.changes.map((change, i) => (
                <div key={i}
                  className="bg-[#070d17] border border-slate-700 rounded-xl p-4 mb-3">

                  <div className="flex items-center gap-2">
                    <ArrowUpRight className="text-amber-400"/>
                    <p className="font-bold break-all">
                      {change.asset}
                    </p>
                  </div>

                  <p className="text-xs text-amber-400 mt-2">
                    {change.type}
                  </p>

                  <p className="text-xl font-bold mt-2 break-all">
                    {change.amount}
                  </p>

                  <p className="text-xs text-slate-400 mt-3 break-all">
                    Recipient: {change.recipient}
                  </p>

                  <p className="text-xs text-slate-500 mt-2">
                    Evidence: {change.confidence}
                  </p>

                </div>
              ))}

              {report.warnings.map((warning, i) => (
                <div key={i}
                  className="flex gap-2 bg-amber-950/30 text-amber-300 rounded-xl p-3 mt-3 text-sm">
                  <ShieldAlert size={18} className="shrink-0"/>
                  {warning}
                </div>
              ))}

              <button
                onClick={download}
                className="w-full border border-slate-600 rounded-xl p-4 mt-5 flex items-center justify-center gap-2"
              >
                <Download size={18}/>
                Download Simulation Report
              </button>

            </>
          )}

        </div>

      </div>

      <p className="text-xs text-slate-500 mt-4">
        Partial simulation only. Requested changes are not
        verified balance differences. Gas costs and internal
        state changes are not included. No transaction submitted.
      </p>

    </section>
  );
}
