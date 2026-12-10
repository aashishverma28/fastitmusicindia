"use client";

import { useState } from "react";
import {
  CheckCheck,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import {
  formatWhatsAppOnboardingMessage,
  type HandoffCredentialsPayload,
  ROLE_OPTIONS,
} from "./types";

interface CredentialsHandoffModalProps {
  payload: HandoffCredentialsPayload | null;
  onClose: () => void;
}

export function CredentialsHandoffModal({
  payload,
  onClose,
}: CredentialsHandoffModalProps) {
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailToast, setEmailToast] = useState("");
  const [emailError, setEmailError] = useState("");

  if (!payload) return null;

  const { account, temporaryPassword, mode } = payload;
  const whatsappMessage = formatWhatsAppOnboardingMessage({
    email: account.email,
    creatorCode: account.creatorCode,
    temporaryPassword,
  });

  const handleCopyForWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2500);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleSendEmail = async () => {
    setSendingEmail(true);
    setEmailToast("");
    setEmailError("");
    try {
      const res = await fetch("/api/creators/admin/accounts/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: account.email,
          fullName: account.fullName,
          creatorCode: account.creatorCode,
          temporaryPassword,
          roles: account.roles,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setEmailError(data?.error || "Failed to send credentials email.");
        return;
      }
      setEmailToast(data.message || `Credentials sent to ${account.email}.`);
    } catch {
      setEmailError("Unable to contact email dispatch service.");
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="handoff-modal-title"
        className="w-full max-w-lg rounded-2xl p-6 md:p-8 relative border shadow-2xl"
        style={{
          background: "var(--card-bg)",
          borderColor: "rgba(255, 195, 1, 0.35)",
        }}
      >
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <div
              className="p-2.5 rounded-xl"
              style={{ background: "rgba(255, 195, 1, 0.16)" }}
            >
              <Sparkles className="w-5 h-5" style={{ color: "#ffc301" }} />
            </div>
            <div>
              <h2
                id="handoff-modal-title"
                className="text-xl font-display font-black text-foreground"
              >
                {mode === "reset"
                  ? "Temporary Password Reset"
                  : "Creator Credentials Ready"}
              </h2>
              <p className="text-xs text-foreground/50">
                Instant Onboarding Handoff • {account.creatorCode}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-foreground/50 hover:text-foreground cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary Card */}
        <div
          className="rounded-xl p-4 space-y-3 border text-sm"
          style={{
            background: "var(--background)",
            borderColor: "var(--glass-border)",
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-foreground/50">Creator Name</span>
            <span className="font-bold text-foreground">
              {account.fullName}
              {account.stageName ? ` (${account.stageName})` : ""}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-foreground/50">Assigned Roles</span>
            <div className="flex flex-wrap justify-end gap-1.5">
              {account.roles.map((r) => {
                const meta = ROLE_OPTIONS.find((opt) => opt.id === r);
                return (
                  <span
                    key={r}
                    className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase"
                    style={{
                      color: meta?.color || "#fff",
                      background: meta?.bg || "rgba(255,255,255,0.08)",
                      border: `1px solid ${meta?.border || "transparent"}`,
                    }}
                  >
                    {meta?.shortLabel || r}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-foreground/50">Creator ID</span>
            <span className="font-mono font-bold text-foreground">
              {account.creatorCode}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-foreground/50">Email</span>
            <span className="font-mono text-xs text-foreground">
              {account.email}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-foreground/50">
              Temporary Password
            </span>
            <code
              className="font-mono font-black px-2.5 py-1 rounded-md text-xs"
              style={{
                background: "rgba(255, 195, 1, 0.14)",
                color: "#ffc301",
              }}
            >
              {temporaryPassword}
            </code>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-foreground/50">Portal Login URL</span>
            <a
              href="/creators/login"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-xs font-bold inline-flex items-center gap-1 hover:underline"
              style={{ color: "#00b0fc" }}
            >
              <span>/creators/login</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* Security Notice */}
        <div
          className="mt-4 p-3.5 rounded-xl flex items-start gap-2.5 text-xs"
          style={{
            background: "rgba(240, 10, 136, 0.1)",
            border: "1px solid rgba(240, 10, 136, 0.28)",
            color: "var(--foreground)",
          }}
        >
          <ShieldAlert
            className="w-4 h-4 shrink-0 mt-0.5"
            style={{ color: "#f00a88" }}
          />
          <span>
            Save or share this password now. For security, it will not be
            displayed in plain text again.
          </span>
        </div>

        {emailToast && (
          <div
            className="mt-3 p-3 rounded-xl text-xs font-semibold"
            style={{
              background: "rgba(16, 185, 129, 0.14)",
              border: "1px solid rgba(16, 185, 129, 0.35)",
              color: "#34d399",
            }}
          >
            {emailToast}
          </div>
        )}
        {emailError && (
          <p className="mt-3 text-xs font-semibold text-red-400">
            {emailError}
          </p>
        )}

        {/* Action Buttons */}
        <div className="mt-5 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={handleCopyForWhatsApp}
            className="flex-1 px-4 py-3 rounded-xl text-xs font-black uppercase tracking-wider text-black flex items-center justify-center gap-2 cursor-pointer"
            style={{
              background: "linear-gradient(90deg, #ffc301, #f00a88)",
            }}
          >
            {copiedMsg ? (
              <>
                <CheckCheck className="w-4 h-4" />
                <span>Copied Message!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy Credentials for WhatsApp / Email</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={sendingEmail}
            onClick={handleSendEmail}
            className="px-4 py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            style={{
              background: "rgba(0, 176, 252, 0.14)",
              border: "1px solid rgba(0, 176, 252, 0.35)",
              color: "#00b0fc",
            }}
          >
            {sendingEmail ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Mail className="w-4 h-4" />
            )}
            <span>Send Credentials via Email</span>
          </button>
        </div>
      </div>
    </div>
  );
}
