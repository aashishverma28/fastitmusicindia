"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Lock, X } from "lucide-react";
import { creatorClient } from "@/data/creators/creatorClient";

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
}

export function ChangePasswordModal({ open, onClose }: ChangePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await creatorClient.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setSuccess(res.message);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update password."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{
        backgroundColor: "rgba(8, 8, 9, 0.8)",
        backdropFilter: "blur(8px)",
      }}
    >
      <div
        className="cp-card-neubrutalist w-full max-w-md rounded-2xl p-6 relative overflow-hidden"
        role="dialog"
        aria-modal="true"
      >
        <div className="absolute top-0 left-0 right-0 h-1 cp-pop-stripes" />
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <Lock className="w-5 h-5" style={{ color: "#f00a88" }} />
            <h2
              className="text-lg font-display font-black uppercase"
              style={{ color: "#ffffff" }}
            >
              Change Password
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg cursor-pointer"
            style={{ color: "rgba(255,255,255,0.6)" }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              className="p-3 rounded-xl flex items-center gap-2 text-xs"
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
          {success && (
            <div
              className="p-3 rounded-xl flex items-center gap-2 text-xs"
              style={{
                backgroundColor: "rgba(16,185,129,0.12)",
                border: "1px solid rgba(16,185,129,0.35)",
                color: "#6ee7b7",
              }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              className="block text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "rgba(255,255,255,0.72)" }}
            >
              Current Password
            </label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              className="cp-input w-full rounded-xl py-2.5 px-3.5 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label
              className="block text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "rgba(255,255,255,0.72)" }}
            >
              New Password (8+ chars, upper, lower, number, symbol)
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              className="cp-input w-full rounded-xl py-2.5 px-3.5 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label
              className="block text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "rgba(255,255,255,0.72)" }}
            >
              Confirm New Password
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="cp-input w-full rounded-xl py-2.5 px-3.5 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: "rgba(255,255,255,0.07)",
                color: "rgba(255,255,255,0.78)",
              }}
            >
              Close
            </button>
            <button
              type="submit"
              disabled={loading}
              className="cp-btn-portal px-5 py-2 rounded-xl text-xs flex items-center gap-2 cursor-pointer"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Update Password</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
