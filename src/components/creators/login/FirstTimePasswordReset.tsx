"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { creatorClient } from "@/data/creators/creatorClient";
import type { CreatorAccountDTO } from "@/data/creators/types";

interface FirstTimePasswordResetProps {
  account: CreatorAccountDTO;
  onSuccess: (updatedAccount: CreatorAccountDTO) => void;
}

export function FirstTimePasswordReset({
  account,
  onSuccess,
}: FirstTimePasswordResetProps) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const rules = [
    { label: "At least 8 characters", ok: newPassword.length >= 8 },
    { label: "One uppercase letter (A-Z)", ok: /[A-Z]/.test(newPassword) },
    { label: "One lowercase letter (a-z)", ok: /[a-z]/.test(newPassword) },
    { label: "One number (0-9)", ok: /[0-9]/.test(newPassword) },
    {
      label: "One special symbol (!@#$...)",
      ok: /[^A-Za-z0-9]/.test(newPassword),
    },
  ];

  const passedCount = rules.filter((r) => r.ok).length;
  const allValid =
    passedCount === rules.length &&
    confirmPassword.length > 0 &&
    newPassword === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (passedCount < rules.length) {
      setError("Please satisfy all password security requirements.");
      return;
    }

    setLoading(true);
    try {
      const data = await creatorClient.completeFirstReset({
        newPassword,
        confirmPassword,
      });
      onSuccess(data.account);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to set password. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="cp-card-neubrutalist rounded-2xl p-7 md:p-9 relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-1.5 cp-pop-stripes" />

      <div
        className="flex justify-between items-center text-[10px] font-mono pb-4 mb-6"
        style={{
          color: "rgba(255,255,255,0.48)",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <div className="flex items-center gap-2">
          <span
            className="w-2 h-2 rounded-full animate-pulse"
            style={{ backgroundColor: "#ffc301" }}
          />
          <span>FIRST_LOGIN // SETUP_REQUIRED</span>
        </div>
        <span>{account.creatorCode}</span>
      </div>

      <div className="text-center mb-6">
        <div
          className="w-14 h-14 mx-auto mb-4 rounded-2xl flex items-center justify-center border-2"
          style={{
            backgroundColor: "rgba(255, 195, 1, 0.12)",
            borderColor: "rgba(255, 195, 1, 0.4)",
          }}
        >
          <KeyRound className="w-7 h-7" style={{ color: "#ffc301" }} />
        </div>
        <h1
          className="text-2xl font-display font-black uppercase tracking-tight"
          style={{ color: "#ffffff" }}
        >
          Set New Password
        </h1>
        <p
          className="text-sm mt-2 leading-relaxed"
          style={{ color: "rgba(255,255,255,0.68)" }}
        >
          Welcome,{" "}
          <span className="font-bold" style={{ color: "#ffffff" }}>
            {account.fullName}
          </span>
          . Your account uses temporary admin-issued credentials. Set a personal
          password before accessing your Creator Dashboard.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div
            className="p-3.5 rounded-xl flex items-center gap-3 text-sm"
            style={{
              backgroundColor: "rgba(239, 68, 68, 0.12)",
              border: "1.5px solid rgba(239, 68, 68, 0.38)",
              color: "#fca5a5",
            }}
          >
            <AlertCircle className="w-5 h-5 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-2">
          <label
            htmlFor="new-password"
            className="block text-xs font-bold uppercase tracking-widest ml-1"
            style={{ color: "rgba(255,255,255,0.78)" }}
          >
            New Password
          </label>
          <div className="relative">
            <Lock
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4"
              style={{ color: "rgba(255,255,255,0.4)" }}
            />
            <input
              id="new-password"
              type={showNew ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Create a strong password"
              autoComplete="new-password"
              required
              className="cp-input w-full rounded-xl py-3.5 pl-11 pr-11 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              aria-label={showNew ? "Hide password" : "Show password"}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 transition-colors"
              style={{ color: "rgba(255,255,255,0.45)" }}
            >
              {showNew ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Strength bar & checklist */}
        <div
          className="p-3.5 rounded-xl space-y-2.5"
          style={{
            backgroundColor: "rgba(255,255,255,0.03)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
            <span style={{ color: "rgba(255,255,255,0.55)" }}>
              Security Strength
            </span>
            <span
              style={{
                color:
                  passedCount === 5
                    ? "#34d399"
                    : passedCount >= 3
                      ? "#ffc301"
                      : "#f00a88",
              }}
            >
              {passedCount}/5 Met
            </span>
          </div>
          <div
            className="h-1.5 rounded-full overflow-hidden"
            style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
          >
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${(passedCount / 5) * 100}%`,
                background:
                  passedCount === 5
                    ? "#10b981"
                    : "linear-gradient(90deg, #f00a88, #ffc301)",
              }}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
            {rules.map((r) => (
              <div
                key={r.label}
                className="flex items-center gap-1.5 text-xs"
                style={{
                  color: r.ok ? "#34d399" : "rgba(255,255,255,0.48)",
                }}
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{r.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="confirm-password"
            className="block text-xs font-bold uppercase tracking-widest ml-1"
            style={{ color: "rgba(255,255,255,0.78)" }}
          >
            Confirm New Password
          </label>
          <div className="relative">
            <ShieldCheck
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4"
              style={{ color: "rgba(255,255,255,0.4)" }}
            />
            <input
              id="confirm-password"
              type={showConfirm ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your new password"
              autoComplete="new-password"
              required
              className="cp-input w-full rounded-xl py-3.5 pl-11 pr-11 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              aria-label={showConfirm ? "Hide password" : "Show password"}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 transition-colors"
              style={{ color: "rgba(255,255,255,0.45)" }}
            >
              {showConfirm ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || !allValid}
          className="cp-btn-portal w-full py-4 rounded-xl text-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            "Save Password & Enter Dashboard"
          )}
        </button>
      </form>
    </div>
  );
}
