"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from "lucide-react";

interface ChangePasswordCardProps {
  accent?: "primary" | "secondary";
}

/**
 * Shared password update card backed by POST /api/user/change-password.
 */
export default function ChangePasswordCard({ accent = "primary" }: ChangePasswordCardProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const focusClass =
    accent === "primary" ? "focus:border-primary/50" : "focus:border-secondary/50";
  const iconAccentClass = accent === "primary" ? "text-primary" : "text-secondary";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (newPassword.length < 8) {
      setFeedback({ type: "error", text: "New password must be at least 8 characters long." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ type: "error", text: "New password and confirmation do not match." });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/user/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const data = await res.json();

      if (res.ok) {
        setFeedback({ type: "success", text: data.message || "Password updated successfully." });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        setFeedback({ type: "error", text: data.error || "Failed to update password." });
      }
    } catch {
      setFeedback({ type: "error", text: "Connection error while updating password." });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="glass p-8 md:p-10 rounded-[2.5rem] border border-white/10 space-y-6">
      <div className="flex items-center gap-3 pb-4 border-b border-white/5">
        <div className={`w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center ${iconAccentClass}`}>
          <KeyRound className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl font-black text-white italic uppercase tracking-tight">
            Password &amp; Security
          </h2>
          <p className="text-xs text-white/40">
            Update your portal password regularly to keep your catalog secure.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-2xl border flex items-center gap-3 text-xs font-bold ${
            feedback.type === "success"
              ? "bg-green-500/10 border-green-500/20 text-green-400"
              : "bg-red-500/10 border-red-500/20 text-red-400"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
        <div className="space-y-1.5">
          <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
            Current Password *
          </label>
          <input
            type="password"
            required
            placeholder="Enter current password"
            className={`w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none ${focusClass}`}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
            New Password (8+ chars) *
          </label>
          <input
            type="password"
            required
            minLength={8}
            placeholder="Enter new password"
            className={`w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none ${focusClass}`}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
            Confirm New Password *
          </label>
          <input
            type="password"
            required
            minLength={8}
            placeholder="Confirm new password"
            className={`w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none ${focusClass}`}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>

        <div className="md:col-span-3 flex justify-end pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-gradient px-8 py-3.5 rounded-xl text-black font-black text-xs uppercase tracking-widest flex items-center gap-2 hover:scale-[1.01] transition-all disabled:opacity-50"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
            Update Password
          </button>
        </div>
      </form>
    </div>
  );
}
