"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSignature,
  Flag,
  Loader2,
  PieChart,
  X,
} from "lucide-react";
import { creatorClient } from "@/data/creators/creatorClient";
import {
  formatShortDate,
  openPrintableDocument,
} from "@/data/creators/formatters";
import type { ContractsPayloadDTO } from "@/data/creators/types";

interface ContractsSplitsModuleProps {
  onActivity: () => void;
}

export function ContractsSplitsModule({
  onActivity,
}: ContractsSplitsModuleProps) {
  const [data, setData] = useState<ContractsPayloadDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [disputeShareId, setDisputeShareId] = useState<number | null>(null);
  const [disputeReason, setDisputeReason] = useState("");
  const [busyShareId, setBusyShareId] = useState<number | null>(null);

  const loadContracts = useCallback(async () => {
    try {
      const res = await creatorClient.getContracts();
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load contracts."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContracts();
  }, [loadContracts]);

  const handleApprove = async (shareId: number) => {
    setError("");
    setBusyShareId(shareId);
    try {
      await creatorClient.respondToSplitShare({ shareId, action: "approved" });
      await loadContracts();
      onActivity();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to approve split share."
      );
    } finally {
      setBusyShareId(null);
    }
  };

  const handleDisputeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeShareId || !disputeReason.trim()) return;
    setError("");
    setBusyShareId(disputeShareId);
    try {
      await creatorClient.respondToSplitShare({
        shareId: disputeShareId,
        action: "disputed",
        disputeReason: disputeReason.trim(),
      });
      setDisputeShareId(null);
      setDisputeReason("");
      await loadContracts();
      onActivity();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to flag split share."
      );
    } finally {
      setBusyShareId(null);
    }
  };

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

  return (
    <div className="space-y-6">
      <div>
        <h1
          className="text-2xl md:text-3xl font-display font-black italic tracking-tight"
          style={{ color: "#ffffff" }}
        >
          Contracts &amp;{" "}
          <span className="cp-gradient-text">Split Sheets</span>
        </h1>
        <p
          className="text-sm mt-1"
          style={{ color: "rgba(255,255,255,0.55)" }}
        >
          Approve or flag track royalty split shares and download signed
          agreements.
        </p>
      </div>

      {error && (
        <div
          className="p-4 rounded-2xl flex items-center gap-2 text-sm"
          style={{
            backgroundColor: "rgba(239,68,68,0.12)",
            border: "1px solid rgba(239,68,68,0.35)",
            color: "#fca5a5",
          }}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Split Sheets Section */}
      <section className="space-y-4">
        <h2
          className="text-base font-display font-black italic flex items-center gap-2"
          style={{ color: "#ffffff" }}
        >
          <PieChart className="w-5 h-5" style={{ color: "#f00a88" }} />
          <span>Interactive Split Sheets</span>
        </h2>

        {data && data.splitSheets.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {data.splitSheets.map((sheet) => {
              const myShare = sheet.shares.find((s) => s.isCurrentUser);
              return (
                <div
                  key={sheet.id}
                  className="cp-glass rounded-3xl p-6 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p
                        className="text-base font-bold"
                        style={{ color: "#ffffff" }}
                      >
                        {sheet.title}
                      </p>
                      <p
                        className="text-xs font-mono mt-0.5"
                        style={{ color: "rgba(255,255,255,0.5)" }}
                      >
                        Track: {sheet.trackTitle} • {sheet.isrc || "ISRC Pending"}
                      </p>
                    </div>
                  </div>

                  {/* Contributor shares */}
                  <div className="space-y-2">
                    {sheet.shares.map((sh) => (
                      <div
                        key={sh.id}
                        className="p-3 rounded-2xl flex items-center justify-between gap-3"
                        style={{
                          backgroundColor: sh.isCurrentUser
                            ? "rgba(240,10,136,0.08)"
                            : "rgba(255,255,255,0.03)",
                          border: sh.isCurrentUser
                            ? "1px solid rgba(240,10,136,0.3)"
                            : "1px solid rgba(255,255,255,0.06)",
                        }}
                      >
                        <div className="min-w-0">
                          <p
                            className="text-xs font-bold truncate"
                            style={{ color: "#ffffff" }}
                          >
                            {sh.contributorName}{" "}
                            {sh.isCurrentUser && (
                              <span style={{ color: "#f00a88" }}>(You)</span>
                            )}
                          </p>
                          <p
                            className="text-[11px]"
                            style={{ color: "rgba(255,255,255,0.55)" }}
                          >
                            {sh.role}
                          </p>
                          {sh.disputeReason && (
                            <p className="text-[11px] text-amber-300 mt-1">
                              Flag reason: {sh.disputeReason}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span
                            className="text-sm font-display font-black"
                            style={{ color: "#ffc301" }}
                          >
                            {sh.percentage}%
                          </span>
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase"
                            style={{
                              backgroundColor:
                                sh.approvalStatus === "approved"
                                  ? "rgba(16,185,129,0.14)"
                                  : sh.approvalStatus === "disputed"
                                    ? "rgba(239,68,68,0.16)"
                                    : "rgba(255,195,1,0.14)",
                              color:
                                sh.approvalStatus === "approved"
                                  ? "#34d399"
                                  : sh.approvalStatus === "disputed"
                                    ? "#fca5a5"
                                    : "#ffc301",
                            }}
                          >
                            {sh.approvalStatus}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {myShare && (
                    <div
                      className="pt-3 flex flex-wrap items-center justify-end gap-2.5"
                      style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}
                    >
                      <button
                        type="button"
                        disabled={
                          busyShareId === myShare.id ||
                          myShare.approvalStatus === "approved"
                        }
                        onClick={() => handleApprove(myShare.id)}
                        className="px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                        style={{
                          backgroundColor: "rgba(16,185,129,0.16)",
                          border: "1px solid rgba(16,185,129,0.4)",
                          color: "#34d399",
                        }}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {myShare.approvalStatus === "approved"
                            ? "Approved"
                            : "Approve Split"}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={busyShareId === myShare.id}
                        onClick={() => {
                          setDisputeShareId(myShare.id);
                          setDisputeReason(myShare.disputeReason || "");
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        style={{
                          backgroundColor: "rgba(240,10,136,0.14)",
                          border: "1px solid rgba(240,10,136,0.35)",
                          color: "#f00a88",
                        }}
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>Flag / Dispute</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="cp-glass rounded-3xl p-8 text-center text-xs" style={{ color: "rgba(255,255,255,0.5)" }}>
            No split sheets assigned to your account yet.
          </div>
        )}
      </section>

      {/* Signed Agreements Vault */}
      <section className="cp-glass rounded-3xl p-6 space-y-4">
        <h2
          className="text-base font-display font-black italic flex items-center gap-2"
          style={{ color: "#ffffff" }}
        >
          <FileSignature className="w-5 h-5" style={{ color: "#00b0fc" }} />
          <span>Signed Agreements Vault</span>
        </h2>

        {data && data.agreements.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.agreements.map((agr) => (
              <div
                key={agr.id}
                className="p-4 rounded-2xl flex items-center justify-between gap-4"
                style={{
                  backgroundColor: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.08)",
                }}
              >
                <div className="min-w-0">
                  <span
                    className="text-[10px] font-black uppercase tracking-wider"
                    style={{ color: "#ffc301" }}
                  >
                    {agr.agreementType}
                  </span>
                  <p
                    className="text-sm font-bold truncate mt-0.5"
                    style={{ color: "#ffffff" }}
                  >
                    {agr.title}
                  </p>
                  <p
                    className="text-[11px] mt-0.5"
                    style={{ color: "rgba(255,255,255,0.5)" }}
                  >
                    {agr.trackTitle ? `Track: ${agr.trackTitle} • ` : ""}
                    Effective {formatShortDate(agr.effectiveDate)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (agr.filePath) {
                      window.open(agr.filePath, "_blank", "noopener,noreferrer");
                    } else {
                      openPrintableDocument(
                        agr.title,
                        `<h1>${agr.title}</h1>
                         <p class="sub">${agr.agreementType} • Status: ${agr.status.toUpperCase()} • Effective ${formatShortDate(agr.effectiveDate)}</p>
                         <p>Executed between Fastit Music India and Contributor.</p>`
                      );
                    }
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  style={{
                    backgroundColor: "rgba(0,176,252,0.14)",
                    color: "#00b0fc",
                  }}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p
            className="py-6 text-center text-xs"
            style={{ color: "rgba(255,255,255,0.48)" }}
          >
            No Producer Agreements, Publishing Deals, or Work-for-Hire PDFs
            uploaded yet.
          </p>
        )}
      </section>

      {/* Dispute Modal */}
      {disputeShareId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{
            backgroundColor: "rgba(8,8,9,0.82)",
            backdropFilter: "blur(8px)",
          }}
        >
          <div className="cp-card-neubrutalist w-full max-w-md rounded-2xl p-6 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 cp-pop-stripes" />
            <div className="flex items-center justify-between mb-4">
              <h3
                className="text-lg font-display font-black uppercase"
                style={{ color: "#ffffff" }}
              >
                Flag / Dispute Split Share
              </h3>
              <button
                type="button"
                onClick={() => setDisputeShareId(null)}
                className="p-1.5 cursor-pointer"
                style={{ color: "rgba(255,255,255,0.6)" }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleDisputeSubmit} className="space-y-4">
              <textarea
                rows={4}
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                required
                placeholder="Explain the percentage discrepancy or missing co-writer..."
                className="cp-input w-full rounded-xl p-3 text-sm"
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDisputeShareId(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor: "rgba(255,255,255,0.07)",
                    color: "rgba(255,255,255,0.8)",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="cp-btn-portal px-5 py-2 rounded-xl text-xs cursor-pointer"
                >
                  Submit Flag
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
