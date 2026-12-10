"use client";

import { useEffect, useState } from "react";
import { Loader2, Sliders, X } from "lucide-react";
import type {
  AdminCreatorAccountDTO,
  CreatorRole,
} from "@/data/creators/types";
import { ROLE_OPTIONS } from "./types";

interface EditRolesModalProps {
  account: AdminCreatorAccountDTO | null;
  onClose: () => void;
  onUpdated: (updated: AdminCreatorAccountDTO) => void;
}

export function EditRolesModal({
  account,
  onClose,
  onUpdated,
}: EditRolesModalProps) {
  const [roles, setRoles] = useState<CreatorRole[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (account) {
      setRoles(account.roles);
      setError("");
    }
  }, [account]);

  if (!account) return null;

  const toggleRole = (role: CreatorRole) => {
    setRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (roles.length === 0) {
      setError("At least one role must remain assigned.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/creators/admin/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "edit_roles", roles }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Failed to update roles.");
        return;
      }
      onUpdated(data.account);
      onClose();
    } catch {
      setError("Network error while saving roles.");
    } finally {
      setSaving(false);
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
        className="w-full max-w-md rounded-2xl p-6 relative border shadow-2xl"
        style={{
          background: "var(--card-bg)",
          borderColor: "var(--glass-border)",
        }}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5" style={{ color: "#ffc301" }} />
            <div>
              <h2 className="text-lg font-display font-black text-foreground">
                Edit Creator Roles
              </h2>
              <p className="text-xs text-foreground/50">
                {account.fullName} ({account.creatorCode})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-foreground/50 hover:text-foreground cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <p className="mb-3 text-xs font-semibold text-red-400">{error}</p>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-2">
            {ROLE_OPTIONS.map((role) => {
              const checked = roles.includes(role.id);
              return (
                <label
                  key={role.id}
                  className="flex items-center justify-between p-3 rounded-xl cursor-pointer"
                  style={{
                    background: checked ? role.bg : "var(--background)",
                    border: checked
                      ? `1.5px solid ${role.border}`
                      : "1px solid var(--glass-border)",
                  }}
                >
                  <span
                    className="text-sm font-bold"
                    style={{
                      color: checked ? role.color : "var(--foreground)",
                    }}
                  >
                    {role.label}
                  </span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleRole(role.id)}
                    className="w-4 h-4 accent-[#f00a88] cursor-pointer"
                  />
                </label>
              );
            })}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-foreground/70 cursor-pointer"
              style={{
                background: "var(--background)",
                border: "1px solid var(--glass-border)",
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-xs font-black uppercase tracking-wider text-black flex items-center gap-2 cursor-pointer"
              style={{
                background: "linear-gradient(90deg, #ffc301, #f00a88)",
              }}
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Roles</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
