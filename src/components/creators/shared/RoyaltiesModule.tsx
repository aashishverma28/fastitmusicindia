"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Download,
  FileSpreadsheet,
  IndianRupee,
  Loader2,
  TrendingUp,
} from "lucide-react";
import { creatorClient } from "@/data/creators/creatorClient";
import {
  downloadTextFile,
  formatINR,
  formatIndianNumber,
  formatShortDate,
  generateCsvContent,
  openPrintableDocument,
} from "@/data/creators/formatters";
import type {
  DspPlatform,
  RoyaltiesPayloadDTO,
  RoyaltyStream,
} from "@/data/creators/types";

const STREAM_TABS: { id: RoyaltyStream; label: string }[] = [
  { id: "master", label: "Master Royalties" },
  { id: "publishing", label: "Publishing Royalties" },
  { id: "sync", label: "Sync Licensing" },
];

const DSP_COLORS: Record<DspPlatform, string> = {
  Spotify: "#f00a88",
  "Apple Music": "#ffc301",
  "YouTube Music": "#00b0fc",
  JioSaavn: "#10b981",
  Gaana: "#ffab00",
  Wynk: "#a855f7",
};

export function RoyaltiesModule() {
  const [data, setData] = useState<RoyaltiesPayloadDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeStream, setActiveStream] = useState<RoyaltyStream>("master");

  useEffect(() => {
    creatorClient
      .getRoyalties()
      .then(setData)
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : "Failed to load royalties."
        )
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center">
        <Loader2
          className="w-7 h-7 animate-spin"
          style={{ color: "#f00a88" }}
        />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="cp-glass rounded-3xl p-8 text-center text-sm text-red-400">
        {error || "Unable to load royalty records."}
      </div>
    );
  }

  const currentDspRows = data.dspBreakdown[activeStream] || [];
  const currentMonthly = data.monthlySeries[activeStream] || [];
  const hasDspEarnings = currentDspRows.some((d) => d.amountInr > 0);

  const handleDownloadCsv = (stmtId: number) => {
    const stmt = data.statements.find((s) => s.id === stmtId);
    if (!stmt) return;
    const csv = generateCsvContent(
      [
        "Statement Period",
        "Type",
        "Gross Royalties (INR)",
        "TDS Deducted (INR)",
        "Net Payable (INR)",
        "Issued Date",
      ],
      [
        [
          stmt.periodLabel,
          stmt.periodType,
          stmt.totalInr,
          stmt.tdsDeductedInr,
          stmt.netPayableInr,
          formatShortDate(stmt.issuedAt),
        ],
      ]
    );
    downloadTextFile(
      `Fastit-Royalty-${stmt.periodLabel.replace(/\s+/g, "-")}.csv`,
      csv,
      "text/csv;charset=utf-8"
    );
  };

  const handleDownloadPdf = (stmtId: number) => {
    const stmt = data.statements.find((s) => s.id === stmtId);
    if (!stmt) return;
    if (stmt.statementUrl) {
      window.open(stmt.statementUrl, "_blank", "noopener,noreferrer");
      return;
    }
    openPrintableDocument(
      `Royalty Statement - ${stmt.periodLabel}`,
      `<h1>Royalty Statement — ${stmt.periodLabel}</h1>
       <p class="sub">Statement Type: ${stmt.periodType.toUpperCase()} • Issued ${formatShortDate(stmt.issuedAt)}</p>
       <table>
         <thead><tr><th>Metric</th><th>Amount (INR)</th></tr></thead>
         <tbody>
           <tr><td>Gross Royalties</td><td>${formatINR(stmt.totalInr)}</td></tr>
           <tr><td>TDS Deducted</td><td>${formatINR(stmt.tdsDeductedInr)}</td></tr>
           <tr><td><strong>Net Payable</strong></td><td><strong>${formatINR(stmt.netPayableInr)}</strong></td></tr>
         </tbody>
       </table>`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1
            className="text-2xl md:text-3xl font-display font-black italic tracking-tight"
            style={{ color: "#ffffff" }}
          >
            Royalties &amp; <span className="cp-gradient-text">Earnings</span>
          </h1>
          <p
            className="text-sm mt-1"
            style={{ color: "rgba(255,255,255,0.55)" }}
          >
            DSP earnings in ₹ (INR) across Spotify, Apple Music, YouTube Music,
            JioSaavn, Gaana, and Wynk.
          </p>
        </div>

        {/* Royalty Stream Tabs */}
        <div
          className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl"
          style={{
            backgroundColor: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          {STREAM_TABS.map((tab) => {
            const active = activeStream === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveStream(tab.id)}
                className="px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
                style={{
                  background: active
                    ? "linear-gradient(90deg, #f00a88, #ffc301)"
                    : "transparent",
                  color: active ? "#080809" : "rgba(255,255,255,0.62)",
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Stream Summary Pills */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {STREAM_TABS.map((t, idx) => {
          const colors = ["#f00a88", "#ffc301", "#00b0fc"];
          return (
            <div
              key={t.id}
              className="cp-glass rounded-2xl p-5 flex items-center justify-between"
            >
              <div>
                <p
                  className="text-[10px] font-black uppercase tracking-widest"
                  style={{ color: "rgba(255,255,255,0.45)" }}
                >
                  {t.label}
                </p>
                <p
                  className="text-2xl font-display font-black mt-1"
                  style={{ color: "#ffffff" }}
                >
                  {formatINR(data.totalsByStream[t.id] || 0)}
                </p>
              </div>
              <IndianRupee
                className="w-6 h-6"
                style={{ color: colors[idx] }}
              />
            </div>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* DSP Earnings Breakdown */}
        <div className="lg:col-span-6 cp-glass rounded-3xl p-6 space-y-4 min-w-0">
          <div className="flex items-center justify-between">
            <h2
              className="text-base font-display font-black italic flex items-center gap-2"
              style={{ color: "#ffffff" }}
            >
              <TrendingUp className="w-4 h-4" style={{ color: "#f00a88" }} />
              <span>Earnings by DSP (₹ INR)</span>
            </h2>
          </div>

          {hasDspEarnings ? (
            <div className="h-[290px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={currentDspRows} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis
                    dataKey="platform"
                    tick={{ fill: "rgba(255,255,255,0.65)", fontSize: 11 }}
                    axisLine={{ stroke: "rgba(255,255,255,0.12)" }}
                  />
                  <YAxis
                    tick={{ fill: "rgba(255,255,255,0.65)", fontSize: 11 }}
                    axisLine={{ stroke: "rgba(255,255,255,0.12)" }}
                    tickFormatter={(v) => `₹${formatIndianNumber(Number(v))}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#111113",
                      border: "1px solid rgba(255,255,255,0.18)",
                      borderRadius: "12px",
                      color: "#ffffff",
                    }}
                    formatter={(val) => [formatINR(Number(val ?? 0)), "Royalties"]}
                  />
                  <Bar dataKey="amountInr" radius={[8, 8, 0, 0]}>
                    {currentDspRows.map((entry) => (
                      <Cell
                        key={entry.platform}
                        fill={DSP_COLORS[entry.platform]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[240px] flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm font-bold" style={{ color: "#ffffff" }}>
                No DSP earnings recorded for {STREAM_TABS.find((s) => s.id === activeStream)?.label} yet
              </p>
              <p
                className="text-xs mt-1"
                style={{ color: "rgba(255,255,255,0.5)" }}
              >
                Live DSP royalty ingestion rows from Supabase will chart across
                all 6 platforms here.
              </p>
            </div>
          )}
        </div>

        {/* Monthly Trend Across DSPs */}
        <div className="lg:col-span-6 cp-glass rounded-3xl p-6 space-y-4 min-w-0">
          <h2
            className="text-base font-display font-black italic"
            style={{ color: "#ffffff" }}
          >
            Monthly DSP Performance (₹ INR)
          </h2>

          {currentMonthly.length > 0 ? (
            <div className="h-[290px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={currentMonthly} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis
                    dataKey="periodMonth"
                    tick={{ fill: "rgba(255,255,255,0.65)", fontSize: 11 }}
                  />
                  <YAxis
                    tick={{ fill: "rgba(255,255,255,0.65)", fontSize: 11 }}
                    tickFormatter={(v) => `₹${formatIndianNumber(Number(v))}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#111113",
                      border: "1px solid rgba(255,255,255,0.18)",
                      borderRadius: "12px",
                      color: "#ffffff",
                    }}
                    formatter={(val) => formatINR(Number(val ?? 0))}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {(Object.keys(DSP_COLORS) as DspPlatform[]).map((dsp) => (
                    <Bar
                      key={dsp}
                      dataKey={dsp}
                      stackId="a"
                      fill={DSP_COLORS[dsp]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[240px] flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm font-bold" style={{ color: "#ffffff" }}>
                Monthly trend timeline awaiting statements
              </p>
              <p
                className="text-xs mt-1"
                style={{ color: "rgba(255,255,255,0.5)" }}
              >
                Monthly Spotify, Apple Music, YouTube Music, JioSaavn, Gaana &amp;
                Wynk cycles appear here automatically.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Advance Recoupment Tracker & Statements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 cp-glass rounded-3xl p-6 space-y-4">
          <h2
            className="text-base font-display font-black italic"
            style={{ color: "#ffffff" }}
          >
            Advance Recoupment Tracker
          </h2>
          {data.advances.length > 0 ? (
            <div className="space-y-4">
              {data.advances.map((adv) => {
                const pct =
                  adv.advanceAmountInr > 0
                    ? Math.min(
                        100,
                        Math.round(
                          (adv.recoupedInr / adv.advanceAmountInr) * 100
                        )
                      )
                    : 100;
                const remaining = Math.max(
                  0,
                  adv.advanceAmountInr - adv.recoupedInr
                );
                return (
                  <div
                    key={adv.id}
                    className="p-4 rounded-2xl space-y-2.5"
                    style={{ backgroundColor: "rgba(255,255,255,0.03)" }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className="text-xs font-bold"
                        style={{ color: "#ffffff" }}
                      >
                        {adv.title}
                      </p>
                      <span
                        className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor:
                            adv.status === "recouped"
                              ? "rgba(16,185,129,0.14)"
                              : "rgba(255,195,1,0.14)",
                          color:
                            adv.status === "recouped" ? "#34d399" : "#ffc301",
                        }}
                      >
                        {adv.status} ({pct}%)
                      </span>
                    </div>
                    <div
                      className="h-2 rounded-full overflow-hidden"
                      style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                    >
                      <div
                        className="h-full"
                        style={{
                          width: `${pct}%`,
                          background:
                            "linear-gradient(90deg, #f00a88, #ffc301)",
                        }}
                      />
                    </div>
                    <div
                      className="flex justify-between text-[11px] font-mono"
                      style={{ color: "rgba(255,255,255,0.58)" }}
                    >
                      <span>Recouped: {formatINR(adv.recoupedInr)}</span>
                      <span>Remaining: {formatINR(remaining)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p
              className="py-8 text-center text-xs"
              style={{ color: "rgba(255,255,255,0.48)" }}
            >
              No active production or publishing advances on your account.
            </p>
          )}
        </div>

        {/* Downloadable Royalty Statements */}
        <div className="lg:col-span-7 cp-glass rounded-3xl p-6 space-y-4">
          <h2
            className="text-base font-display font-black italic"
            style={{ color: "#ffffff" }}
          >
            Monthly &amp; Quarterly Royalty Statements
          </h2>

          {data.statements.length > 0 ? (
            <div className="overflow-x-auto cp-scrollbar">
              <table className="w-full text-left min-w-[540px]">
                <thead>
                  <tr
                    style={{
                      borderBottom: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    {["Period", "Gross", "TDS", "Net Payable", "Export"].map(
                      (h) => (
                        <th
                          key={h}
                          className="py-3 px-3 text-[10px] font-black uppercase tracking-widest"
                          style={{ color: "rgba(255,255,255,0.45)" }}
                        >
                          {h}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody
                  className="divide-y"
                  style={{ borderColor: "rgba(255,255,255,0.06)" }}
                >
                  {data.statements.map((stmt) => (
                    <tr key={stmt.id}>
                      <td className="py-3 px-3">
                        <p
                          className="text-xs font-bold"
                          style={{ color: "#ffffff" }}
                        >
                          {stmt.periodLabel}
                        </p>
                        <p
                          className="text-[10px] uppercase"
                          style={{ color: "#ffc301" }}
                        >
                          {stmt.periodType}
                        </p>
                      </td>
                      <td
                        className="py-3 px-3 text-xs font-mono"
                        style={{ color: "rgba(255,255,255,0.85)" }}
                      >
                        {formatINR(stmt.totalInr)}
                      </td>
                      <td
                        className="py-3 px-3 text-xs font-mono"
                        style={{ color: "rgba(255,255,255,0.55)" }}
                      >
                        {formatINR(stmt.tdsDeductedInr)}
                      </td>
                      <td
                        className="py-3 px-3 text-xs font-mono font-bold"
                        style={{ color: "#34d399" }}
                      >
                        {formatINR(stmt.netPayableInr)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(stmt.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer"
                            style={{
                              backgroundColor: "rgba(240,10,136,0.14)",
                              color: "#f00a88",
                            }}
                          >
                            <Download className="w-3 h-3" />
                            <span>PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadCsv(stmt.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer"
                            style={{
                              backgroundColor: "rgba(0,176,252,0.14)",
                              color: "#00b0fc",
                            }}
                          >
                            <FileSpreadsheet className="w-3 h-3" />
                            <span>CSV</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p
              className="py-10 text-center text-xs"
              style={{ color: "rgba(255,255,255,0.48)" }}
            >
              No royalty statements issued yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
