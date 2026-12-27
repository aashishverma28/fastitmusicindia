"use client";

import { useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Loader2,
  AlertTriangle,
  Send,
  MailCheck,
  RefreshCw,
  Copy,
  Check,
} from "lucide-react";
import { useRouter } from "next/navigation";

interface FallbackCredentials {
  email: string;
  username: string;
  temporaryPassword: string;
}

interface ApplicationSummary {
  id: string;
  status: string;
  credentialsSent?: boolean;
}

export default function ApplicationStatusActions({
  application,
}: {
  application: ApplicationSummary;
}) {
  const [isUpdating, setIsUpdating] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [mailWarning, setMailWarning] = useState<string | null>(null);
  const [mailSuccess, setMailSuccess] = useState<string | null>(null);
  const [fallbackCreds, setFallbackCreds] = useState<FallbackCredentials | null>(null);
  const [copied, setCopied] = useState(false);
  const router = useRouter();

  const updateStatus = async (status: string, reason?: string) => {
    setIsUpdating(true);
    setError(null);
    setMailWarning(null);
    setMailSuccess(null);
    setFallbackCreds(null);
    try {
      const response = await fetch(`/api/applications/${application.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          rejectionReason: reason,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        if (status === "APPROVED") {
          if (data.emailSent === false) {
            setMailWarning(
              data.emailError ||
                "Account approved, but the welcome email could not be delivered."
            );
            if (data.fallbackCredentials) {
              setFallbackCreds(data.fallbackCredentials);
            }
          } else {
            setMailSuccess("Profile approved and login credentials emailed successfully.");
          }
        }
        router.refresh();
        setShowRejectModal(false);
      } else {
        const errorMsg = data.details
          ? `${data.error}: ${data.details}`
          : data.error || "Failed to update status.";
        setError(errorMsg);
      }
    } catch {
      setError("Error connecting to server. Please check your connection.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleResendCredentials = async () => {
    setIsResending(true);
    setMailWarning(null);
    setMailSuccess(null);
    setFallbackCreds(null);

    try {
      const res = await fetch(
        `/api/applications/${application.id}/resend-credentials`,
        { method: "POST" }
      );
      const data = await res.json();

      if (res.ok && data.emailSent) {
        setMailSuccess(`Fresh login credentials emailed to ${data.email}.`);
        router.refresh();
      } else {
        setMailWarning(
          data.error || "Failed to email login credentials. Check RESEND_API_KEY configuration."
        );
        if (data.fallbackCredentials) {
          setFallbackCreds(data.fallbackCredentials);
        }
      }
    } catch {
      setMailWarning("Unable to connect while resending login credentials.");
    } finally {
      setIsResending(false);
    }
  };

  const copyFallbackCredentials = async () => {
    if (!fallbackCreds) return;
    const text = `Fastit Music India Portal Login\nURL: https://fastitmusic.in/login\nEmail: ${fallbackCreds.email}\nUsername: ${fallbackCreds.username}\nTemporary Password: ${fallbackCreds.temporaryPassword}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderFeedbackPanels = () => (
    <>
      {mailSuccess && (
        <div className="p-4 rounded-2xl bg-green-500/10 border border-green-500/20 text-green-400 text-xs font-bold flex items-center gap-2.5 max-w-xl">
          <MailCheck className="w-4 h-4 shrink-0" />
          <span>{mailSuccess}</span>
        </div>
      )}

      {mailWarning && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs space-y-3 max-w-xl text-left">
          <div className="flex items-start gap-2.5 font-bold text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{mailWarning}</span>
          </div>

          {fallbackCreds && (
            <div className="p-3 rounded-xl bg-black/50 border border-white/10 space-y-2 font-mono text-[11px] text-white/85">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-sans font-black uppercase tracking-widest text-amber-300">
                  Fallback Credentials (Share Manually If Urgent)
                </span>
                <button
                  type="button"
                  onClick={copyFallbackCredentials}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-sans font-bold text-[10px] uppercase inline-flex items-center gap-1 cursor-pointer"
                >
                  {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <p>Email: {fallbackCreds.email}</p>
              <p>Username: {fallbackCreds.username}</p>
              <p>Temporary Password: {fallbackCreds.temporaryPassword}</p>
            </div>
          )}
        </div>
      )}
    </>
  );

  if (application.status !== "NEW" && application.status !== "UNDER_REVIEW") {
    const isApproved = application.status === "APPROVED";
    const credsSent = Boolean(application.credentialsSent);

    return (
      <div className="flex flex-col items-start md:items-end gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div
            className={`px-5 py-2.5 rounded-2xl flex items-center gap-2 border ${
              isApproved
                ? "bg-green-500/10 border-green-500/20 text-green-400"
                : "bg-red-500/10 border-red-500/20 text-red-400"
            }`}
          >
            {isApproved ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
            <span className="font-black text-sm uppercase tracking-widest">
              {application.status}
            </span>
          </div>

          {isApproved && (
            <>
              <div
                className={`px-4 py-2.5 rounded-2xl flex items-center gap-2 border text-xs font-bold ${
                  credsSent
                    ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
                    : "bg-amber-500/10 border-amber-500/30 text-amber-300"
                }`}
              >
                {credsSent ? (
                  <MailCheck className="w-4 h-4" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
                <span>{credsSent ? "Credentials Emailed" : "Email Not Sent"}</span>
              </div>

              <button
                type="button"
                onClick={handleResendCredentials}
                disabled={isResending}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl font-black text-xs uppercase tracking-widest transition-all disabled:opacity-50 cursor-pointer ${
                  credsSent
                    ? "bg-white/5 text-white/80 hover:bg-white/10 border border-white/15"
                    : "bg-amber-400 text-black hover:scale-105 active:scale-95"
                }`}
              >
                {isResending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                {isResending ? "Sending..." : "Resend Login Credentials"}
              </button>
            </>
          )}
        </div>

        {renderFeedbackPanels()}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start md:items-end gap-3 relative">
      <div className="flex items-center gap-4">
        <button
          onClick={() => updateStatus("APPROVED")}
          disabled={isUpdating}
          className="flex items-center gap-2 bg-green-500 text-black px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest hover:scale-105 active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
        >
          {isUpdating ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          Approve Profile
        </button>

        <button
          onClick={() => {
            setError(null);
            setShowRejectModal(true);
          }}
          disabled={isUpdating}
          className="flex items-center gap-2 bg-white/5 text-red-500 px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest border border-red-500/10 hover:bg-red-500/10 transition-all disabled:opacity-50 cursor-pointer"
        >
          <XCircle className="w-4 h-4" />
          Reject
        </button>
      </div>

      {error && !showRejectModal && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-500 text-[10px] font-black uppercase px-4 py-2 rounded-xl">
          {error}
        </div>
      )}

      {renderFeedbackPanels()}

      {/* Rejection Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 backdrop-blur-sm bg-black/60">
          <div className="glass w-full max-w-md p-8 rounded-[2.5rem] border border-white/10 space-y-6">
            <div className="space-y-2">
              <h3 className="text-2xl font-black text-white italic tracking-tight">
                Rejection <span className="text-red-500">Notice</span>
              </h3>
              <p className="text-sm text-white/40 font-sans">
                Provide a clear reason for rejection. This will be sent to the applicant.
              </p>
            </div>

            <div className="space-y-2">
              <textarea
                placeholder="e.g. Identity documents are blurry. Please re-upload."
                className={`w-full bg-black/40 border ${rejectionReason ? "border-white/10" : "border-red-500/20"} rounded-2xl p-4 text-white font-sans text-sm focus:border-red-500 outline-none min-h-[120px] transition-all`}
                onChange={(e) => setRejectionReason(e.target.value)}
                value={rejectionReason}
              />
              {!rejectionReason && (
                <p className="text-[10px] font-bold text-red-500/60 uppercase tracking-widest pl-2">
                  Reason is required to send notification
                </p>
              )}
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/20 p-4 rounded-xl text-red-500 text-xs font-bold">
                {error}
              </div>
            )}

            <div className="flex flex-col gap-3">
              <button
                onClick={() => updateStatus("REJECTED", rejectionReason)}
                disabled={isUpdating || !rejectionReason}
                className="flex items-center justify-center gap-2 bg-red-500 text-white py-4 rounded-xl font-bold hover:glow-red transition-all disabled:opacity-50 disabled:grayscale"
              >
                {isUpdating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    Send Rejection <Send className="w-4 h-4" />
                  </>
                )}
              </button>
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  setError(null);
                }}
                className="text-white/40 hover:text-white transition-colors text-sm font-bold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
