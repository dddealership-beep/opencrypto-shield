"use client";

import { useState } from "react";
import {
  Fingerprint, ShieldAlert,
  Loader2, Download
} from "lucide-react";

type Report = {
  primaryType: string;
  domainName: string;
  verifyingContract: string;
  chainId: string;
  score: number;
  risk: string;
  warning: string;
  findings: {
    title: string;
    severity: string;
    description: string;
  }[];
};

export default function SignatureSecurity() {
  const [data, setData] = useState("");
  const [chain, setChain] = useState("1");
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function example() {
    setChain("1");

    setData(JSON.stringify({
      types: {
        EIP712Domain: [
          { name: "name", type: "string" },
          { name: "version", type: "string" },
          { name: "chainId", type: "uint256" },
          { name: "verifyingContract", type: "address" }
        ],
        Permit: [
          { name: "owner", type: "address" },
          { name: "spender", type: "address" },
          { name: "value", type: "uint256" },
          { name: "nonce", type: "uint256" },
          { name: "deadline", type: "uint256" }
        ]
      },
      primaryType: "Permit",
      domain: {
        name: "Example Token",
        version: "1",
        chainId: 1,
        verifyingContract:
          "0x3333333333333333333333333333333333333333"
      },
      message: {
        owner:
          "0x1111111111111111111111111111111111111111",
        spender:
          "0x2222222222222222222222222222222222222222",
        value:
          "115792089237316195423570985008687907853269984665640564039457584007913129639935",
        nonce: "0",
        deadline: "4102444800"
      }
    }, null, 2));

    setReport(null);
    setError("");
  }

  async function analyze() {
    setLoading(true);
    setReport(null);
    setError("");

    try {
      const typedData = JSON.parse(data);

      const response = await fetch("/api/signature", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          typedData,
          expectedChainId: Number(chain)
        })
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
    link.download = "signature-security-report.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="mt-12">

      <div className="flex items-center gap-2 text-emerald-400">
        <Fingerprint size={22}/>
        <span className="text-xs tracking-widest">
          SIGNATURE SECURITY
        </span>
      </div>

      <h2 className="text-3xl font-bold mt-3">
        EIP-712 Signature Analyzer
      </h2>

      <p className="text-slate-400 mt-2 mb-6">
        Inspect typed-data signing requests before authorization.
      </p>

      <div className="grid lg:grid-cols-2 gap-6">

        <div className="bg-[#101a29] border border-slate-800 rounded-2xl p-6">

          <label className="text-sm text-slate-400">
            Expected network
          </label>

          <select
            value={chain}
            disabled={loading}
            onChange={e => setChain(e.target.value)}
            className="w-full bg-[#070d17] border border-slate-700 rounded-xl p-3 mt-2 mb-5"
          >
            <option value="1">Ethereum</option>
            <option value="8453">Base</option>
            <option value="42161">Arbitrum</option>
          </select>

          <label className="text-sm text-slate-400">
            EIP-712 typed data JSON
          </label>

          <textarea
            rows={14}
            value={data}
            disabled={loading}
            onChange={e => setData(e.target.value)}
            placeholder="Paste typed-data JSON..."
            className="w-full bg-[#070d17] border border-slate-700 rounded-xl p-4 mt-2 font-mono text-xs"
          />

          <button
            onClick={example}
            disabled={loading}
            className="text-emerald-400 text-sm mt-4"
          >
            Load synthetic Permit example
          </button>

          <button
            onClick={analyze}
            disabled={loading || !data}
            className="w-full mt-5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold rounded-xl p-4 flex items-center justify-center gap-2"
          >
            {loading
              ? <Loader2 className="animate-spin"/>
              : <ShieldAlert size={20}/>
            }
            {loading ? "Analyzing..." : "Analyze Signature"}
          </button>

          {error && (
            <div className="mt-4 bg-red-950 text-red-300 p-4 rounded-xl">
              {error}
            </div>
          )}

        </div>

        <div className="bg-[#101a29] border border-slate-800 rounded-2xl p-6">

          <h3 className="text-xl font-bold mb-6">
            Signature Risk Report
          </h3>

          {!report ? (
            <div className="py-24 text-center text-slate-500">
              <Fingerprint size={52} className="mx-auto mb-4"/>
              No signature analyzed.
            </div>
          ) : (
            <>
              <div className={`rounded-xl p-6 mb-5 ${
                report.risk === "HIGH"
                  ? "bg-red-950 text-red-300"
                  : "bg-slate-900 text-slate-300"
              }`}>
                <p className="text-xs">HEURISTIC RISK SCORE</p>

                <p className="text-5xl font-bold mt-3">
                  {report.score}/100
                </p>

                <p className="font-bold mt-3">
                  {report.risk} RISK
                </p>
              </div>

              <div className="text-sm text-slate-400 mb-5">
                <p>Type: {report.primaryType}</p>
                <p>Domain: {report.domainName}</p>
                <p>Chain ID: {report.chainId}</p>
                <p className="break-all">
                  Contract: {report.verifyingContract}
                </p>
              </div>

              {report.findings.map((finding, i) => (
                <div
                  key={i}
                  className="bg-[#070d17] border border-slate-700 rounded-xl p-4 mb-3"
                >
                  <p className="text-xs text-amber-400">
                    {finding.severity}
                  </p>

                  <h4 className="font-bold mt-2">
                    {finding.title}
                  </h4>

                  <p className="text-sm text-slate-400 mt-2 break-all">
                    {finding.description}
                  </p>
                </div>
              ))}

              <p className="text-xs text-slate-400 mt-5">
                {report.warning}
              </p>

              <button
                onClick={download}
                className="w-full border border-slate-600 rounded-xl p-4 mt-5 flex items-center justify-center gap-2"
              >
                <Download size={18}/>
                Download Signature Report
              </button>
            </>
          )}

        </div>
      </div>

      <p className="text-xs text-slate-500 mt-4">
        No wallet connection, signature or transaction required.
        Never enter a seed phrase or private key.
      </p>

    </section>
  );
}
