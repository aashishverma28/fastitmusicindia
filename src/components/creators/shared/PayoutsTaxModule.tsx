"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Landmark,
  Loader2,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { creatorClient } from "@/data/creators/creatorClient";
import {
  formatINR,
  formatShortDate,
  openPrintableDocument,
} from "@/data/creators/formatters";
import type {
  CreatorAccountDTO,
  PayoutsPayloadDTO,
} from "@/data/creators/types";

interface PayoutsTaxModuleProps {
  account: CreatorAccountDTO;
  onAccountUpdated: (updated: CreatorAccountDTO) => void;
}

export function PayoutsTaxModule({
  account,
  onAccountUpdated,
}: PayoutsTaxModuleProps) {
  const [data, setData] = useState<PayoutsPayloadDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Payout Request form
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutMethod, setPayoutMethod] = useState<"NEFT" | "IMPS" | "UPI">(
    "NEFT"
  );
  const [requestingPayout, setRequestingPayout] = useState(false);

  // Bank & KYC form
  const [bankAccountHolder, setBankAccountHolder] = useState(
    account.bankAccountHolder || account.fullName
  );
  const [bankName, setBankName] = useState(account.bankName || "");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [ifscCode, setIfscCode] = useState(account.ifscCode || "");
  const [upiId, setUpiId] = useState(account.upiId || "");
  const [panNumber, setPanNumber] = useState("");
  const [gstin, setGstin] = useState(account.gstin || "");
  const [savingKyc, setSavingKyc] = useState(false);

  const loadPayouts = useCallback(async () => {
    try {
      const res = await creatorClient.getPayouts();
      setData(res);
      if (res.payableBalanceInr >= res.minimumThresholdInr) {
        setPayoutAmount(String(Math.floor(res.payableBalanceInr)));
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load payout data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPayouts();
  }, [loadPayouts]);

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFeedback("");
    setRequestingPayout(true);
    try {
      const res = await creatorClient.requestPayout({
        amountInr: Number(payoutAmount),
        payoutMethod,
      });
      setFeedback(res.message);
      await loadPayouts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to request payout."
      );
    } finally {
      setRequestingPayout(false);
    }
  };

  const handleSaveKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFeedback("");
    setSavingKyc(true);
    try {
      const res = await creatorClient.updateBankKyc({
        bankAccountHolder,
        bankName,
        bankAccountNumber: bankAccountNumber || undefined,
        ifscCode,
        upiId,
        panNumber: panNumber || undefined,
        gstin,
      });
      onAccountUpdated(res.account);
      setBankAccountNumber("");
      setPanNumber("");
      setFeedback("Bank, UPI, and Indian Tax Compliance settings saved.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save bank/KYC details."
      );
    } finally {
      setSavingKyc(false);
    }
  };

  const handleDownloadTdsSummary = () => {
    const rows = data?.tdsSummaries || [];
    const tableRows =
      rows.length > 0
        ? rows
            .map(
              (r) =>
                `<tr><td>${r.financialYear}</td><td>${r.quarter}</td><td>${r.sectionCode}</td><td>${formatINR(r.grossInr)}</td><td>${r.tdsRate}%</td><td>${formatINR(r.tdsDeductedInr)}</td><td>${r.certificateStatus}</td></tr>`
            )
            .join("")
        : `<tr><td colspan="7">No TDS deductions recorded yet for ${account.creatorCode}.</td></tr>`;

    openPrintableDocument(
      `TDS Summary - ${account.creatorCode}`,
      `<h1>TDS Compliance Summary (India)</h1>
       <p class="sub">Creator: ${account.fullName} (${account.creatorCode}) • PAN: ${account.panNumberMasked || "Not Provided"} • GSTIN: ${account.gstin || "N/A"}</p>
       <table>
         <thead><tr><th>FY</th><th>Quarter</th><th>Section</th><th>Gross (INR)</th><th>Rate</th><th>TDS Deducted</th><th>Status</th></tr></thead>
         <tbody>${tableRows}</tbody>
       </table>`
    );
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

  const threshold = data?.minimumThresholdInr ?? 1000;
  const balance = data?.payableBalanceInr ?? 0;
  const canRequestPayout = balance >= threshold;

  return (
    <div className="space-y-6">
      <div>
        <h1
          className="text-2xl md:text-3xl font-display font-black italic tracking-tight"
          style={{ color: "#ffffff" }}
        >
          Payouts &amp;{" "}
          <span className="cp-gradient-text">Tax Compliance (India)</span>
        </h1>
        <p
          className="text-sm mt-1"
          style={{ color: "rgba(255,255,255,0.55)" }}
        >
          Request NEFT/IMPS or UPI settlements (min. {formatINR(threshold)}) and
          manage PAN, GSTIN &amp; TDS records.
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

      {feedback && (
        <div
          className="p-4 rounded-2xl flex items-center gap-2 text-sm"
          style={{
            backgroundColor: "rgba(16,185,129,0.12)",
            border: "1px solid rgba(16,185,129,0.35)",
            color: "#6ee7b7",
          }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Request Payout Card + Bank/KYC Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 cp-glass rounded-3xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Wallet className="w-5 h-5" style={{ color: "#ffc301" }} />
              <h2
                className="text-base font-display font-black italic"
                style={{ color: "#ffffff" }}
              >
                Request Payout
              </h2>
            </div>
            <span
              className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full"
              style={{
                backgroundColor: canRequestPayout
                  ? "rgba(16,185,129,0.14)"
                  : "rgba(255,255,255,0.06)",
                color: canRequestPayout ? "#34d399" : "rgba(255,255,255,0.5)",
              }}
            >
              {canRequestPayout ? "Eligible" : `Min ${formatINR(threshold)}`}
            </span>
          </div>

          <div
            className="p-4 rounded-2xl"
            style={{ backgroundColor: "rgba(255,255,255,0.03)" }}
          >
            <p
              className="text-[10px] font-black uppercase tracking-widest"
              style={{ color: "rgba(255,255,255,0.45)" }}
            >
              Available Payable Balance
            </p>
            <p
              className="text-3xl font-display font-black mt-1"
              style={{ color: "#ffffff" }}
            >
              {formatINR(balance)}
            </p>
          </div>

          <form onSubmit={handleRequestPayout} className="space-y-4">
            <div className="space-y-1.5">
              <label
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "rgba(255,255,255,0.72)" }}
              >
                Amount (INR)
              </label>
              <input
                type="number"
                min={threshold}
                max={Math.max(threshold, Math.floor(balance))}
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                disabled={!canRequestPayout}
                placeholder="1000"
                className="cp-input w-full rounded-xl py-2.5 px-3.5 text-sm font-mono disabled:opacity-50"
              />
            </div>

            <div className="space-y-1.5">
              <label
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "rgba(255,255,255,0.72)" }}
              >
                Settlement Rail
              </label>
              <select
                value={payoutMethod}
                onChange={(e) =>
                  setPayoutMethod(e.target.value as "NEFT" | "IMPS" | "UPI")
                }
                disabled={!canRequestPayout}
                className="cp-input w-full rounded-xl py-2.5 px-3.5 text-sm disabled:opacity-50"
              >
                <option value="NEFT">Bank NEFT</option>
                <option value="IMPS">Bank IMPS</option>
                <option value="UPI">Instant UPI</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={!canRequestPayout || requestingPayout}
              className="cp-btn-portal w-full py-3 rounded-xl text-xs flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              {requestingPayout && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              <span>Request Payout</span>
            </button>
          </form>
        </div>

        {/* Bank + IFSC + UPI + PAN/GSTIN Form */}
        <div className="lg:col-span-7 cp-glass rounded-3xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Landmark className="w-5 h-5" style={{ color: "#00b0fc" }} />
              <h2
                className="text-base font-display font-black italic"
                style={{ color: "#ffffff" }}
              >
                Bank Account, UPI &amp; Indian Tax KYC
              </h2>
            </div>

            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest"
              style={{
                backgroundColor:
                  account.kycStatus === "verified"
                    ? "rgba(16,185,129,0.14)"
                    : "rgba(255,195,1,0.14)",
                color:
                  account.kycStatus === "verified" ? "#34d399" : "#ffc301",
              }}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>PAN KYC: {account.kycStatus}</span>
            </span>
          </div>

          <form onSubmit={handleSaveKyc} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "rgba(255,255,255,0.72)" }}
              >
                Account Holder Name
              </label>
              <input
                type="text"
                value={bankAccountHolder}
                onChange={(e) => setBankAccountHolder(e.target.value)}
                className="cp-input w-full rounded-xl py-2.5 px-3.5 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "rgba(255,255,255,0.72)" }}
              >
                Bank Name
              </label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g., HDFC Bank / SBI"
                className="cp-input w-full rounded-xl py-2.5 px-3.5 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "rgba(255,255,255,0.72)" }}
              >
                Bank Account Number{" "}
                {account.bankAccountNumberMasked &&
                  `(${account.bankAccountNumberMasked})`}
              </label>
              <input
                type="text"
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value)}
                placeholder={
                  account.bankAccountNumberMasked
                    ? "Enter new number to update"
                    : "Account number"
                }
                className="cp-input w-full rounded-xl py-2.5 px-3.5 text-sm font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "rgba(255,255,255,0.72)" }}
              >
                IFSC Code (NEFT/IMPS)
              </label>
              <input
                type="text"
                value={ifscCode}
                onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                placeholder="HDFC0001234"
                className="cp-input w-full rounded-xl py-2.5 px-3.5 text-sm font-mono uppercase"
              />
            </div>

            <div className="space-y-1.5">
              <label
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "rgba(255,255,255,0.72)" }}
              >
                UPI ID
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="creator@okaxis"
                className="cp-input w-full rounded-xl py-2.5 px-3.5 text-sm font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "rgba(255,255,255,0.72)" }}
              >
                PAN Number{" "}
                {account.panNumberMasked && `(${account.panNumberMasked})`}
              </label>
              <input
                type="text"
                value={panNumber}
                onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                placeholder={
                  account.panNumberMasked
                    ? "Update PAN if needed"
                    : "ABCDE1234F"
                }
                className="cp-input w-full rounded-xl py-2.5 px-3.5 text-sm font-mono uppercase"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "rgba(255,255,255,0.72)" }}
              >
                GSTIN (Optional)
              </label>
              <input
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="18AABCU9603R1ZM (optional for GST-registered creators)"
                className="cp-input w-full rounded-xl py-2.5 px-3.5 text-sm font-mono uppercase"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={savingKyc}
                className="cp-btn-gradient px-6 py-2.5 rounded-xl text-xs flex items-center gap-2 cursor-pointer"
              >
                {savingKyc && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Bank &amp; Tax Details</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* TDS Summary & Payout History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 cp-glass rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2
              className="text-base font-display font-black italic"
              style={{ color: "#ffffff" }}
            >
              TDS Summary (India)
            </h2>
            <button
              type="button"
              onClick={handleDownloadTdsSummary}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer"
              style={{
                backgroundColor: "rgba(240,10,136,0.14)",
                color: "#f00a88",
              }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download TDS Summary</span>
            </button>
          </div>

          {data && data.tdsSummaries.length > 0 ? (
            <div className="space-y-2.5">
              {data.tdsSummaries.map((tds) => (
                <div
                  key={tds.id}
                  className="p-3.5 rounded-2xl flex items-center justify-between"
                  style={{ backgroundColor: "rgba(255,255,255,0.03)" }}
                >
                  <div>
                    <p
                      className="text-xs font-bold"
                      style={{ color: "#ffffff" }}
                    >
                      {tds.financialYear} • {tds.quarter} (Sec {tds.sectionCode})
                    </p>
                    <p
                      className="text-[11px]"
                      style={{ color: "rgba(255,255,255,0.52)" }}
                    >
                      Gross: {formatINR(tds.grossInr)} @ {tds.tdsRate}%
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className="text-xs font-mono font-bold"
                      style={{ color: "#ffc301" }}
                    >
                      {formatINR(tds.tdsDeductedInr)}
                    </p>
                    <p
                      className="text-[10px] uppercase"
                      style={{ color: "#34d399" }}
                    >
                      {tds.certificateStatus}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p
              className="py-8 text-center text-xs"
              style={{ color: "rgba(255,255,255,0.48)" }}
            >
              TDS deduction certificates will appear here once settlements are
              processed.
            </p>
          )}
        </div>

        <div className="lg:col-span-7 cp-glass rounded-3xl p-6 space-y-4">
          <h2
            className="text-base font-display font-black italic"
            style={{ color: "#ffffff" }}
          >
            Payout History
          </h2>
          {data && data.payouts.length > 0 ? (
            <div className="overflow-x-auto cp-scrollbar">
              <table className="w-full text-left min-w-[540px]">
                <thead>
                  <tr
                    style={{
                      borderBottom: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    {["Date", "Method", "Gross", "TDS", "Net Paid", "Status"].map(
                      (h) => (
                        <th
                          key={h}
                          className="py-2.5 px-3 text-[10px] font-black uppercase tracking-widest"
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
                  {data.payouts.map((p) => (
                    <tr key={p.id}>
                      <td
                        className="py-3 px-3 text-xs"
                        style={{ color: "rgba(255,255,255,0.8)" }}
                      >
                        {formatShortDate(p.requestedAt)}
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <p className="font-bold" style={{ color: "#ffffff" }}>
                          {p.payoutMethod}
                        </p>
                        <p
                          className="text-[10px] font-mono"
                          style={{ color: "rgba(255,255,255,0.48)" }}
                        >
                          {p.destinationMasked}
                        </p>
                      </td>
                      <td
                        className="py-3 px-3 text-xs font-mono"
                        style={{ color: "#ffffff" }}
                      >
                        {formatINR(p.amountInr)}
                      </td>
                      <td
                        className="py-3 px-3 text-xs font-mono"
                        style={{ color: "rgba(255,255,255,0.55)" }}
                      >
                        {formatINR(p.tdsInr)}
                      </td>
                      <td
                        className="py-3 px-3 text-xs font-mono font-bold"
                        style={{ color: "#34d399" }}
                      >
                        {formatINR(p.netAmountInr)}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase"
                          style={{
                            backgroundColor:
                              p.status === "paid"
                                ? "rgba(16,185,129,0.14)"
                                : "rgba(255,195,1,0.14)",
                            color:
                              p.status === "paid" ? "#34d399" : "#ffc301",
                          }}
                        >
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p
              className="py-8 text-center text-xs"
              style={{ color: "rgba(255,255,255,0.48)" }}
            >
              No payout requests submitted yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
