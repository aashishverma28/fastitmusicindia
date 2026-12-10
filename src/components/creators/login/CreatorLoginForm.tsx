"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  Loader2,
  Lock,
  Mail,
  ShieldAlert,
  X,
} from "lucide-react";
import { creatorClient } from "@/data/creators/creatorClient";
import type { CreatorAccountDTO } from "@/data/creators/types";
import { BrandMark } from "../BrandMark";

interface CreatorLoginFormProps {
  onLoginSuccess: (account: CreatorAccountDTO, mustReset: boolean) => void;
}

export function CreatorLoginForm({ onLoginSuccess }: CreatorLoginFormProps) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [inactiveNotice, setInactiveNotice] = useState(false);

  // Forgot Password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotIdentifier, setForgotIdentifier] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState("");
  const [forgotSuccess, setForgotSuccess] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInactiveNotice(false);

    const trimmed = identifier.trim();
    if (!trimmed) {
      setError("Please enter your Email Address or Creator ID.");
      return;
    }
    if (trimmed.includes("@") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Please enter a valid email address or Creator ID.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);
    try {
      const res = await creatorClient.login({
        identifier: trimmed,
        password,
        rememberMe,
      });
      onLoginSuccess(res.account, res.mustResetPassword);
    } catch (err) {
      const eWithMeta = err as Error & { code?: string; status?: number };
      if (eWithMeta.code === "ACCOUNT_INACTIVE" || eWithMeta.status === 403) {
        setInactiveNotice(true);
        setError(
          "Your account is inactive. Please contact Fastit Music Support."
        );
      } else {
        setError(eWithMeta.message || "Invalid email or password.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError("");
    setForgotSuccess("");

    if (!forgotIdentifier.trim()) {
      setForgotError("Enter your registered Email Address or Creator ID.");
      return;
    }

    setForgotLoading(true);
    try {
      const res = await creatorClient.forgotPassword(forgotIdentifier.trim());
      setForgotSuccess(res.message);
    } catch (err) {
      setForgotError(
        err instanceof Error
          ? err.message
          : "Unable to submit reset request right now."
      );
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <>
      <div className="cp-card-neubrutalist rounded-2xl p-7 md:p-9 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1.5 cp-pop-stripes" />

        {/* Portal status bar matching sysadmin/staff portals */}
        <div
          className="flex justify-between items-center text-[10px] font-mono pb-4 mb-7"
          style={{
            color: "rgba(255,255,255,0.45)",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          <div className="flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-full animate-pulse"
              style={{ backgroundColor: "#10b981" }}
            />
            <span className="tracking-wider">PORTAL_AUTH // ACTIVE</span>
          </div>
          <span className="tracking-wider">NODE: FST-IN-CR</span>
        </div>

        {/* Branding Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="mb-5">
            <BrandMark />
          </div>
          <h1
            className="text-3xl font-display font-black uppercase tracking-tight"
            style={{ color: "#ffffff" }}
          >
            Creator <span className="cp-gradient-text">Portal</span>
          </h1>
          <p
            className="mt-2 text-xs font-mono tracking-[0.16em] uppercase px-3.5 py-1.5 rounded-md"
            style={{
              color: "#ffc301",
              backgroundColor: "rgba(255, 195, 1, 0.08)",
              border: "1px solid rgba(255, 195, 1, 0.25)",
            }}
          >
            For Music Producers, Composers &amp; Lyricists
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {error && (
            <div
              role="alert"
              className="p-4 rounded-xl flex items-start gap-3 text-sm"
              style={{
                backgroundColor: inactiveNotice
                  ? "rgba(255, 171, 0, 0.12)"
                  : "rgba(239, 68, 68, 0.12)",
                border: inactiveNotice
                  ? "1.5px solid rgba(255, 171, 0, 0.4)"
                  : "1.5px solid rgba(239, 68, 68, 0.35)",
                color: inactiveNotice ? "#fde68a" : "#fca5a5",
              }}
            >
              {inactiveNotice ? (
                <ShieldAlert
                  className="w-5 h-5 shrink-0 mt-0.5"
                  style={{ color: "#ffab00" }}
                />
              ) : (
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-400" />
              )}
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-2">
            <label
              htmlFor="creator-identifier"
              className="block text-xs font-bold tracking-widest uppercase ml-1"
              style={{ color: "rgba(255,255,255,0.78)" }}
            >
              Email Address or Creator ID
            </label>
            <div className="relative">
              <Mail
                className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4"
                style={{ color: "rgba(255,255,255,0.4)" }}
              />
              <input
                id="creator-identifier"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@fastitmusic.in or FMI-CR-101"
                autoComplete="username"
                required
                className="cp-input w-full rounded-xl py-3.5 pl-11 pr-4 text-sm font-mono"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <label
                htmlFor="creator-password"
                className="text-xs font-bold tracking-widest uppercase"
                style={{ color: "rgba(255,255,255,0.78)" }}
              >
                Password
              </label>
              <button
                type="button"
                onClick={() => {
                  setForgotIdentifier(identifier);
                  setForgotError("");
                  setForgotSuccess("");
                  setForgotOpen(true);
                }}
                className="text-xs font-bold hover:underline cursor-pointer"
                style={{ color: "#f00a88" }}
              >
                Forgot Password?
              </button>
            </div>
            <div className="relative">
              <Lock
                className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4"
                style={{ color: "rgba(255,255,255,0.4)" }}
              />
              <input
                id="creator-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                autoComplete="current-password"
                required
                className="cp-input w-full rounded-xl py-3.5 pl-11 pr-11 text-sm font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 transition-colors cursor-pointer"
                style={{ color: "rgba(255,255,255,0.45)" }}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer select-none px-1">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded accent-[#f00a88] cursor-pointer"
            />
            <span
              className="text-xs font-medium"
              style={{ color: "rgba(255,255,255,0.72)" }}
            >
              Remember me on this device for 30 days
            </span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="cp-btn-portal w-full py-4 rounded-xl text-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Signing In...</span>
              </>
            ) : (
              "Sign In"
            )}
          </button>
        </form>

        {/* Required Admin-Only Access Footer Notice — No Public Sign-Up */}
        <div
          className="mt-8 pt-6 text-xs leading-relaxed rounded-xl p-4 flex items-start gap-3"
          style={{
            backgroundColor: "rgba(255, 255, 255, 0.03)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            color: "rgba(255, 255, 255, 0.62)",
          }}
        >
          <ShieldAlert
            className="w-4 h-4 shrink-0 mt-0.5"
            style={{ color: "#00b0fc" }}
          />
          <p>
            Account credentials are generated exclusively by Fastit Music India
            Admins and Super Admins. If you are a contributor and need portal
            access, contact{" "}
            <a
              href="mailto:contact@fastitmusic.in"
              className="font-bold underline underline-offset-2"
              style={{ color: "#ffc301" }}
            >
              contact@fastitmusic.in
            </a>
            .
          </p>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{
            backgroundColor: "rgba(8, 8, 9, 0.82)",
            backdropFilter: "blur(8px)",
          }}
        >
          <div
            className="cp-card-neubrutalist w-full max-w-md rounded-2xl p-6 md:p-7 relative overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-labelledby="forgot-modal-title"
          >
            <div className="absolute top-0 left-0 right-0 h-1 cp-pop-stripes" />
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="flex items-center gap-2.5">
                <div
                  className="p-2 rounded-xl"
                  style={{ backgroundColor: "rgba(240, 10, 136, 0.14)" }}
                >
                  <HelpCircle
                    className="w-5 h-5"
                    style={{ color: "#f00a88" }}
                  />
                </div>
                <div>
                  <h2
                    id="forgot-modal-title"
                    className="text-lg font-display font-black uppercase tracking-tight"
                    style={{ color: "#ffffff" }}
                  >
                    Password Reset Request
                  </h2>
                  <p
                    className="text-xs"
                    style={{ color: "rgba(255,255,255,0.55)" }}
                  >
                    Verified by Fastit Music India Admin Desk
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg cursor-pointer"
                style={{ color: "rgba(255,255,255,0.55)" }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {forgotSuccess ? (
              <div className="space-y-4">
                <div
                  className="p-4 rounded-xl flex items-start gap-3 text-sm"
                  style={{
                    backgroundColor: "rgba(16, 185, 129, 0.12)",
                    border: "1px solid rgba(16, 185, 129, 0.35)",
                    color: "#6ee7b7",
                  }}
                >
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>{forgotSuccess}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="cp-btn-portal w-full py-3 rounded-xl text-xs cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: "rgba(255,255,255,0.68)" }}
                >
                  Enter your Email Address or Creator ID. Our Admins will verify
                  your contributor profile and send temporary reset credentials.
                </p>
                {forgotError && (
                  <p className="text-xs font-semibold text-red-400">
                    {forgotError}
                  </p>
                )}
                <input
                  type="text"
                  value={forgotIdentifier}
                  onChange={(e) => setForgotIdentifier(e.target.value)}
                  placeholder="name@fastitmusic.in or FMI-CR-101"
                  required
                  className="cp-input w-full rounded-xl py-3 px-4 text-sm font-mono"
                />
                <div className="flex items-center justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setForgotOpen(false)}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: "rgba(255,255,255,0.06)",
                      color: "rgba(255,255,255,0.75)",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="cp-btn-portal px-5 py-2.5 rounded-xl text-xs flex items-center gap-2 cursor-pointer"
                  >
                    {forgotLoading && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>Request Reset</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
