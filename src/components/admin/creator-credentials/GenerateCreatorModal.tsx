"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  UserPlus,
  X,
} from "lucide-react";
import type { CreatorRole } from "@/data/creators/types";
import {
  generateClientTempPassword,
  type HandoffCredentialsPayload,
  ROLE_OPTIONS,
} from "./types";

interface GenerateCreatorModalProps {
  open: boolean;
  nextCreatorCode: string;
  existingEmails: string[];
  onClose: () => void;
  onCreated: (
    payload: HandoffCredentialsPayload,
    nextCreatorCode: string
  ) => void;
}

export function GenerateCreatorModal({
  open,
  nextCreatorCode,
  existingEmails,
  onClose,
  onCreated,
}: GenerateCreatorModalProps) {
  const [fullName, setFullName] = useState("");
  const [stageName, setStageName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [roles, setRoles] = useState<CreatorRole[]>(["producer"]);
  const [temporaryPassword, setTemporaryPassword] = useState(() =>
    generateClientTempPassword(12)
  );
  const [showPassword, setShowPassword] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setError("");
      setTemporaryPassword(generateClientTempPassword(12));
    }
  }, [open]);

  if (!open) return null;

  const toggleRole = (role: CreatorRole) => {
    setRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      setError("Full Name is required.");
      return;
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid Email Address.");
      return;
    }

    if (existingEmails.some((em) => em.toLowerCase() === trimmedEmail)) {
      setError("A creator account with this email already exists.");
      return;
    }

    if (roles.length === 0) {
      setError("Select at least one creator role.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/creators/admin/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: trimmedName,
          stageName: stageName.trim() || null,
          email: trimmedEmail,
          phone: phone.trim() || null,
          roles,
          temporaryPassword,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Failed to generate creator credentials.");
        return;
      }

      onCreated(
        {
          account: data.account,
          temporaryPassword: data.temporaryPassword || temporaryPassword,
          mode: "created",
        },
        data.nextCreatorCode || nextCreatorCode
      );

      setFullName("");
      setStageName("");
      setEmail("");
      setPhone("");
      setRoles(["producer"]);
      setTemporaryPassword(generateClientTempPassword(12));
    } catch {
      setError("Network error while generating credentials. Please try again.");
    } finally {
      setSubmitting(false);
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
        aria-labelledby="generate-creator-title"
        className="w-full max-w-xl rounded-2xl p-6 md:p-8 relative border shadow-2xl max-h-[92vh] overflow-y-auto"
        style={{
          background: "var(--card-bg)",
          borderColor: "var(--glass-border)",
        }}
      >
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div
              className="p-2.5 rounded-xl"
              style={{ background: "rgba(240, 10, 136, 0.14)" }}
            >
              <UserPlus className="w-5 h-5" style={{ color: "#f00a88" }} />
            </div>
            <div>
              <h2
                id="generate-creator-title"
                className="text-xl font-display font-black text-foreground"
              >
                Generate New Creator Login
              </h2>
              <p className="text-xs text-foreground/50 mt-0.5">
                Creator will be prompted to set a new password on first login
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

        {error && (
          <div
            className="mb-5 p-3.5 rounded-xl flex items-center gap-2.5 text-xs font-semibold"
            style={{
              background: "rgba(239, 68, 68, 0.12)",
              border: "1px solid rgba(239, 68, 68, 0.3)",
              color: "#fca5a5",
            }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-foreground/60">
                Full Name *
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                placeholder="e.g., Rohan Kalita"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm text-foreground outline-none"
                style={{
                  background: "var(--background)",
                  border: "1px solid var(--glass-border)",
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-foreground/60">
                Stage / Credit Name (Optional)
              </label>
              <input
                type="text"
                value={stageName}
                onChange={(e) => setStageName(e.target.value)}
                placeholder="DSP credit name"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm text-foreground outline-none"
                style={{
                  background: "var(--background)",
                  border: "1px solid var(--glass-border)",
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-foreground/60">
                Email Address *
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="creator@fastitmusic.in"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm text-foreground outline-none"
                style={{
                  background: "var(--background)",
                  border: "1px solid var(--glass-border)",
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-foreground/60">
                Phone / WhatsApp (+91 Optional)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm text-foreground outline-none font-mono"
                style={{
                  background: "var(--background)",
                  border: "1px solid var(--glass-border)",
                }}
              />
            </div>
          </div>

          {/* Multi-role Checkboxes */}
          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-foreground/60">
              Role Assignment * (Select at least 1)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {ROLE_OPTIONS.map((role) => {
                const checked = roles.includes(role.id);
                return (
                  <label
                    key={role.id}
                    className="flex items-center gap-2.5 p-3 rounded-xl cursor-pointer transition-all select-none"
                    style={{
                      background: checked ? role.bg : "var(--background)",
                      border: checked
                        ? `1.5px solid ${role.border}`
                        : "1px solid var(--glass-border)",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRole(role.id)}
                      className="w-4 h-4 rounded accent-[#f00a88] cursor-pointer"
                    />
                    <span
                      className="text-xs font-bold"
                      style={{
                        color: checked ? role.color : "var(--foreground)",
                      }}
                    >
                      {role.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Auto-Generated Creator ID & Temporary Password */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-foreground/60">
                Auto-Generated Creator ID
              </label>
              <div
                className="w-full px-3.5 py-2.5 rounded-xl text-sm font-mono font-bold flex items-center gap-2 text-foreground/80"
                style={{
                  background: "var(--background)",
                  border: "1px solid var(--glass-border)",
                }}
              >
                <KeyRound className="w-4 h-4 shrink-0 text-secondary" />
                <span>{nextCreatorCode}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-foreground/60">
                Temporary Password (12-Char)
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={temporaryPassword}
                  onChange={(e) => setTemporaryPassword(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 pr-16 rounded-xl text-sm font-mono text-foreground outline-none"
                  style={{
                    background: "var(--background)",
                    border: "1px solid rgba(255, 195, 1, 0.45)",
                  }}
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="p-1.5 rounded-lg text-foreground/50 hover:text-foreground cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setTemporaryPassword(generateClientTempPassword(12))
                    }
                    title="Regenerate temporary password"
                    aria-label="Regenerate temporary password"
                    className="p-1.5 rounded-lg cursor-pointer"
                    style={{ color: "#ffc301" }}
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-foreground/50">
            Account will be created with{" "}
            <code className="font-mono text-foreground/80">
              must_reset_password: true
            </code>{" "}
            enforcing password setup on first sign-in at{" "}
            <span className="font-mono">/creators/login</span>.
          </p>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-foreground/70 hover:text-foreground cursor-pointer"
              style={{
                background: "var(--background)",
                border: "1px solid var(--glass-border)",
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-black flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              style={{
                background: "linear-gradient(90deg, #ffc301, #f00a88)",
              }}
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Generate Credentials</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
