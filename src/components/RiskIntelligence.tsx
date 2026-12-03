"use client";

import { useState } from "react";
import {
  ShieldAlert, ShieldCheck, AlertTriangle,
  Loader2, Download, Fingerprint
} from "lucide-react";

type Finding = {
  title: string;
  severity: string;
  description: string;
};

type Report = {
  destination: string;
  score: number;
  risk: string;
  recognized: boolean;
  findings: Finding[];
  warning: string;
  transactionSubmitted: boolean;
};

export default function RiskIntelligence() {
  const [to, setTo] = useState("");
  const [data, setData] = useState("0x");
  const [value, setValue] = useState("0");
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function analyze() {
    setLoading(true);
    setError("");
    setReport(null);

    try {
      const response = await fetch("/api/drainer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ to, data, value })
      });

      const json = await response.json();

      if (!response.ok) {
        throw new Error(json.error || "Analysis failed");
      }

      setReport(json);

    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Request failed"
      );
    } finally {
      setLoading(false);
    }
  }

  function loadExample() {
    setTo("0xdAC17F958D2ee523a2206206994597C13D831ec7");
    setData(
      "0x095ea7b3" +
      "0".repeat(24) +
      "1".repeat(40) +
      "f".repeat(64)
    );
    setValue("0");
    setReport(null);
    setError("");
  }

  function download() {
    if (!report) return;

    const blob = new Blob([
      JSON.stringify({
        product: "OpenCrypto Shield",
        version: "0.4",
        timestamp: new Date().toISOString(),
        report
      }, null, 2)
    ], {
      type: "application/json"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "opencrypto-risk-report.json";
    link.click();

    URL.revokeObjectURL(url);
  }

  const color =
    report?.risk === "HIGH" ? "#ef4444" :
    report?.risk === "MEDIUM" ? "#f59e0b" :
    report?.risk === "LOW" ? "#10b981" :
    "#94a3b8";

  const field =
    "w-full bg-[#070d17] border border-slate-700 rounded-xl p-4 mt-2 mb-5 text-white";

  return (
    <section className="mt-12">

      <div className="mb-6">
        <div className="flex items-center gap-2 text-emerald-400">
          <Fingerprint size={18}/>
          <span className="text-xs tracking-widest">
            RISK INTELLIGENCE
          </span>
        </div>

        <h2 className="text-3xl font-bold mt-3">
          Transaction Threat Detection
        </h2>

        <p className="text-slate-400 mt-2">
          Identify potentially dangerous transaction permissions
          before signing.
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">

        <div className="bg-[#101a29] border border-slate-800 rounded-2xl p-6">

          <ShieldAlert className="text-emerald-400 mb-4" size={30}/>

          <label className="text-sm text-slate-400">
            Destination address
          </label>

          <input
            className={field}
            value={to}
            disabled={loading}
            placeholder="0x..."
            onChange={e => setTo(e.target.value)}
          />

          <label className="text-sm text-slate-400">
            Transaction calldata
          </label>

          <textarea
            className={field + " font-mono text-sm"}
            rows={5}
            value={data}
            disabled={loading}
            onChange={e => setData(e.target.value)}
          />

          <label className="text-sm text-slate-400">
            Native currency value (Wei)
          </label>

          <input
            className={field}
            value={value}
            disabled={loading}
            onChange={e => setValue(e.target.value)}
          />

          <button
            onClick={loadExample}
            disabled={loading}
            className="text-sm text-emerald-400 mb-5"
          >
            Load unlimited approval example
          </button>

          <button
            onClick={analyze}
            disabled={loading || !to}
            className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold rounded-xl p-4 flex justify-center items-center gap-2"
          >
            {loading
              ? <Loader2 className="animate-spin"/>
              : <ShieldCheck size={20}/>
            }

            {loading ? "Analyzing..." : "Detect Threats"}
          </button>

          {error && (
            <div className="mt-4 p-4 bg-red-950 rounded-xl text-red-300">
              {error}
            </div>
          )}

        </div>

        <div className="bg-[#101a29] border border-slate-800 rounded-2xl p-6">

          <h3 className="text-xl font-bold">
            Threat Assessment
          </h3>

          {!report ? (

            <div className="py-24 text-center text-slate-500">
              <ShieldCheck size={64} className="mx-auto mb-4"/>
              No transaction analyzed.
            </div>

          ) : (

            <>

              <div className="flex justify-center py-8">

                <div
                  className="relative w-48 h-48 rounded-full flex items-center justify-center"
                  style={{
                    background: `conic-gradient(${color} ${report.score}%, #263344 0)`
                  }}
                >

                  <div className="w-40 h-40 rounded-full bg-[#101a29] flex flex-col items-center justify-center">

                    <span
                      className="text-5xl font-bold"
                      style={{ color }}
                    >
                      {report.recognized ? report.score : "?"}
                    </span>

                    <span className="text-xs text-slate-400 mt-2">
                      HEURISTIC SCORE / 100
                    </span>

                  </div>
                </div>
              </div>

              <div
                className="text-center text-2xl font-bold mb-6"
                style={{ color }}
              >
                {report.risk} RISK
              </div>

              <div className="grid grid-cols-2 gap-3 mb-6">

                <div className="bg-[#070d17] rounded-xl p-4">
                  <p className="text-xs text-slate-400">
                    Findings
                  </p>
                  <p className="text-2xl font-bold mt-2">
                    {report.findings.length}
                  </p>
                </div>

                <div className="bg-[#070d17] rounded-xl p-4">
                  <p className="text-xs text-slate-400">
                    Recognized calldata
                  </p>
                  <p className="text-xl font-bold mt-2">
                    {report.recognized ? "YES" : "NO"}
                  </p>
                </div>

              </div>

              {report.findings.map((finding, i) => (

                <div
                  key={i}
                  className="bg-[#070d17] border border-slate-700 rounded-xl p-4 mb-3"
                >

                  <div className="flex items-center gap-2 mb-2">

                    <AlertTriangle
                      size={18}
                      className={
                        finding.severity === "HIGH"
                          ? "text-red-400"
                          : "text-amber-400"
                      }
                    />

                    <h4 className="font-bold">
                      {finding.title}
                    </h4>

                  </div>

                  <p className="text-sm text-slate-400 break-all">
                    {finding.description}
                  </p>

                  <p className="text-xs mt-3 text-slate-300">
                    Severity: {finding.severity}
                  </p>

                </div>

              ))}

              <div className="border border-slate-700 rounded-xl p-4 mt-5 text-sm text-slate-400">
                {report.warning}
              </div>

              <div className="bg-[#070d17] rounded-xl p-4 mt-4">

                <h4 className="font-bold mb-2">
                  Security recommendation
                </h4>

                <p className="text-sm text-slate-400">

                  {report.risk === "HIGH"
                    ? "Do not sign until you independently verify the recipient and requested permissions."
                    : report.risk === "UNKNOWN"
                    ? "This transaction is not fully understood. Obtain additional analysis before signing."
                    : "Review the destination and permissions. This result does not establish safety."
                  }

                </p>

              </div>

              <button
                onClick={download}
                className="w-full border border-slate-600 rounded-xl p-4 mt-5 flex items-center justify-center gap-2"
              >
                <Download size={18}/>
                Download Risk Report
              </button>

            </>

          )}

        </div>
      </div>

      <p className="text-xs text-slate-500 mt-4">
        Experimental heuristic analysis.
        Scores are not probabilities of malicious activity.
        No wallet connection or transaction signing is required.
      </p>

    </section>
  );
}
