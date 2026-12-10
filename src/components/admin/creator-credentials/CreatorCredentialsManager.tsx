"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import {
  AlertTriangle,
  CheckCheck,
  Copy,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldOff,
  Sliders,
  UserPlus,
  Users,
} from "lucide-react";
import type {
  AdminCreatorAccountDTO,
  CreatorRole,
} from "@/data/creators/types";
import { CredentialsHandoffModal } from "./CredentialsHandoffModal";
import { EditRolesModal } from "./EditRolesModal";
import { GenerateCreatorModal } from "./GenerateCreatorModal";
import {
  getAccountStatusCategory,
  type HandoffCredentialsPayload,
  ROLE_OPTIONS,
} from "./types";

export function CreatorCredentialsManager() {
  const { data: session, status: sessionStatus } = useSession();
  const [accounts, setAccounts] = useState<AdminCreatorAccountDTO[]>([]);
  const [nextCreatorCode, setNextCreatorCode] = useState(
    `FMI-CR-${new Date().getFullYear()}-001`
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | CreatorRole>("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "Active" | "Pending First Login" | "Suspended"
  >("all");

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [handoffPayload, setHandoffPayload] =
    useState<HandoffCredentialsPayload | null>(null);
  const [editRolesAccount, setEditRolesAccount] =
    useState<AdminCreatorAccountDTO | null>(null);

  const userRole = (session?.user as { role?: string } | undefined)?.role;
  const isAuthorizedAdmin =
    sessionStatus === "authenticated" &&
    (userRole === "ADMIN" || userRole === "SUB_ADMIN");

  const fetchAccounts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/creators/admin/accounts", {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Unable to fetch creator accounts.");
        return;
      }
      setAccounts(data.accounts || []);
      if (data.nextCreatorCode) {
        setNextCreatorCode(data.nextCreatorCode);
      }
    } catch {
      setError("Network error while fetching creator directory.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthorizedAdmin) {
      fetchAccounts();
    } else if (sessionStatus !== "loading") {
      setLoading(false);
    }
  }, [fetchAccounts, isAuthorizedAdmin, sessionStatus]);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (q) {
        const hay = `${acc.fullName} ${acc.stageName || ""} ${acc.email} ${acc.creatorCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (roleFilter !== "all" && !acc.roles.includes(roleFilter)) {
        return false;
      }
      if (
        statusFilter !== "all" &&
        getAccountStatusCategory(acc) !== statusFilter
      ) {
        return false;
      }
      return true;
    });
  }, [accounts, roleFilter, search, statusFilter]);

  const stats = useMemo(() => {
    let active = 0;
    let pending = 0;
    let suspended = 0;
    for (const acc of accounts) {
      const cat = getAccountStatusCategory(acc);
      if (cat === "Active") active++;
      else if (cat === "Pending First Login") pending++;
      else suspended++;
    }
    return { total: accounts.length, active, pending, suspended };
  }, [accounts]);

  const handleResetPassword = async (account: AdminCreatorAccountDTO) => {
    setBusyId(account.id);
    setError("");
    try {
      const res = await fetch(`/api/creators/admin/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_password" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Failed to reset temporary password.");
        return;
      }
      setAccounts((prev) =>
        prev.map((a) => (a.id === account.id ? data.account : a))
      );
      setHandoffPayload({
        account: data.account,
        temporaryPassword: data.temporaryPassword,
        mode: "reset",
      });
    } catch {
      setError("Network error while resetting password.");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleStatus = async (account: AdminCreatorAccountDTO) => {
    setBusyId(account.id);
    setError("");
    const nextStatus = account.status === "active" ? "inactive" : "active";
    try {
      const res = await fetch(`/api/creators/admin/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_status", status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Failed to update account status.");
        return;
      }
      setAccounts((prev) =>
        prev.map((a) => (a.id === account.id ? data.account : a))
      );
    } catch {
      setError("Network error while updating account status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  // Access Control Guard
  if (sessionStatus === "loading") {
    return (
      <div className="py-20 flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <div
        className="rounded-2xl p-10 text-center border max-w-lg mx-auto mt-10"
        style={{
          background: "var(--card-bg)",
          borderColor: "rgba(239, 68, 68, 0.3)",
        }}
      >
        <AlertTriangle className="w-10 h-10 mx-auto mb-3 text-red-400" />
        <h2 className="text-lg font-display font-black text-foreground">
          Restricted Access
        </h2>
        <p className="text-xs text-foreground/60 mt-1">
          Only authenticated Fastit Music India Founders, Co-Founders, and
          Admins can generate or manage Creator Portal credentials.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span
              className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest"
              style={{
                background: "rgba(240, 10, 136, 0.14)",
                color: "#f00a88",
              }}
            >
              Founder &amp; Co-Founder Control
            </span>
          </div>
          <h1 className="text-3xl font-black font-display text-foreground tracking-tight">
            Creator <span className="gradient-text">Credentials</span>
          </h1>
          <p className="text-foreground/50 text-sm mt-1">
            Generate, share, and revoke Creator Portal logins for Producers,
            Composers &amp; Lyricists.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="flex items-center gap-2 px-5 py-3 rounded-xl font-black text-xs uppercase tracking-wider text-black transition-all hover:scale-[1.02] cursor-pointer self-start sm:self-auto"
          style={{ background: "linear-gradient(90deg, #ffc301, #f00a88)" }}
        >
          <UserPlus className="w-4 h-4" />
          <span>Generate New Creator Login</span>
        </button>
      </div>

      {error && (
        <div
          className="p-4 rounded-xl flex items-center gap-2.5 text-xs font-semibold"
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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Creators", value: stats.total, color: "#00b0fc" },
          { label: "Active", value: stats.active, color: "#34d399" },
          {
            label: "Pending First Login",
            value: stats.pending,
            color: "#ffc301",
          },
          { label: "Suspended", value: stats.suspended, color: "#f00a88" },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl p-5 border"
            style={{
              background: "var(--card-bg)",
              borderColor: "var(--glass-border)",
            }}
          >
            <p className="text-[10px] font-black uppercase tracking-widest text-foreground/45">
              {item.label}
            </p>
            <p
              className="text-3xl font-display font-black mt-1"
              style={{ color: item.color }}
            >
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Search & Filters */}
      <div
        className="rounded-2xl p-4 border flex flex-col lg:flex-row gap-3 lg:items-center justify-between"
        style={{
          background: "var(--card-bg)",
          borderColor: "var(--glass-border)",
        }}
      >
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/40" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Name, Email, or Creator ID..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl text-xs md:text-sm text-foreground outline-none"
            style={{
              background: "var(--background)",
              border: "1px solid var(--glass-border)",
            }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={roleFilter}
            onChange={(e) =>
              setRoleFilter(e.target.value as "all" | CreatorRole)
            }
            aria-label="Filter by role"
            className="px-3.5 py-2.5 rounded-xl text-xs font-bold text-foreground outline-none"
            style={{
              background: "var(--background)",
              border: "1px solid var(--glass-border)",
            }}
          >
            <option value="all">All Roles</option>
            <option value="producer">Producer</option>
            <option value="composer">Composer</option>
            <option value="lyricist">Lyricist</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value as
                  | "all"
                  | "Active"
                  | "Pending First Login"
                  | "Suspended"
              )
            }
            aria-label="Filter by status"
            className="px-3.5 py-2.5 rounded-xl text-xs font-bold text-foreground outline-none"
            style={{
              background: "var(--background)",
              border: "1px solid var(--glass-border)",
            }}
          >
            <option value="all">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Pending First Login">Pending First Login</option>
            <option value="Suspended">Suspended</option>
          </select>
        </div>
      </div>

      {/* Directory Table */}
      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-20 rounded-2xl animate-pulse border"
              style={{
                background: "var(--card-bg)",
                borderColor: "var(--glass-border)",
              }}
            />
          ))}
        </div>
      ) : filteredAccounts.length === 0 ? (
        <div
          className="rounded-2xl p-14 text-center border border-dashed"
          style={{
            background: "var(--card-bg)",
            borderColor: "var(--glass-border)",
          }}
        >
          <Users className="w-10 h-10 mx-auto mb-3 text-foreground/25" />
          <p className="text-sm font-bold text-foreground/70">
            {accounts.length === 0
              ? "No creator accounts generated yet"
              : "No creator accounts match the active search or filters"}
          </p>
          <p className="text-xs text-foreground/45 mt-1">
            Click &ldquo;Generate New Creator Login&rdquo; to issue credentials
            for Producers, Composers, or Lyricists.
          </p>
        </div>
      ) : (
        <div
          className="rounded-2xl border overflow-hidden"
          style={{
            background: "var(--card-bg)",
            borderColor: "var(--glass-border)",
          }}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left min-w-[920px]">
              <thead>
                <tr
                  className="border-b text-[10px] font-black uppercase tracking-widest text-foreground/45"
                  style={{
                    background: "rgba(255,255,255,0.02)",
                    borderColor: "var(--glass-border)",
                  }}
                >
                  <th className="py-4 px-5">Creator &amp; Stage Name</th>
                  <th className="py-4 px-5">Creator ID &amp; Email</th>
                  <th className="py-4 px-5">Assigned Roles</th>
                  <th className="py-4 px-5">Status</th>
                  <th className="py-4 px-5">Generated By &amp; Date</th>
                  <th className="py-4 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody
                className="divide-y"
                style={{ borderColor: "var(--glass-border)" }}
              >
                {filteredAccounts.map((acc) => {
                  const statusCategory = getAccountStatusCategory(acc);
                  const isSuspended = statusCategory === "Suspended";
                  const isBusy = busyId === acc.id;

                  return (
                    <tr key={acc.id} className="hover:bg-foreground/[0.02]">
                      <td className="py-4 px-5">
                        <p className="text-sm font-bold text-foreground">
                          {acc.fullName}
                        </p>
                        <p className="text-xs text-foreground/50">
                          {acc.stageName
                            ? `Stage: ${acc.stageName}`
                            : "No stage name"}
                          {acc.phone ? ` • ${acc.phone}` : ""}
                        </p>
                      </td>

                      <td className="py-4 px-5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-foreground">
                            {acc.creatorCode}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyText(
                                `${acc.email} / ${acc.creatorCode}`,
                                `id-${acc.id}`
                              )
                            }
                            title="Copy email & Creator ID"
                            className="p-1 rounded text-foreground/40 hover:text-foreground cursor-pointer"
                          >
                            {copiedId === `id-${acc.id}` ? (
                              <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        <p className="text-xs font-mono text-foreground/55 mt-0.5">
                          {acc.email}
                        </p>
                      </td>

                      <td className="py-4 px-5">
                        <div className="flex flex-wrap gap-1.5">
                          {acc.roles.map((role) => {
                            const meta = ROLE_OPTIONS.find(
                              (opt) => opt.id === role
                            );
                            return (
                              <span
                                key={role}
                                className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider"
                                style={{
                                  color: meta?.color || "#fff",
                                  background:
                                    meta?.bg || "rgba(255,255,255,0.08)",
                                  border: `1px solid ${meta?.border || "transparent"}`,
                                }}
                              >
                                {meta?.shortLabel || role}
                              </span>
                            );
                          })}
                        </div>
                      </td>

                      <td className="py-4 px-5">
                        <span
                          className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider inline-block"
                          style={{
                            background:
                              statusCategory === "Active"
                                ? "rgba(16, 185, 129, 0.14)"
                                : statusCategory === "Pending First Login"
                                  ? "rgba(255, 195, 1, 0.14)"
                                  : "rgba(239, 68, 68, 0.14)",
                            color:
                              statusCategory === "Active"
                                ? "#34d399"
                                : statusCategory === "Pending First Login"
                                  ? "#ffc301"
                                  : "#f87171",
                          }}
                        >
                          {statusCategory}
                        </span>
                      </td>

                      <td className="py-4 px-5">
                        <p className="text-xs font-bold text-foreground">
                          {acc.createdByLabel}
                        </p>
                        <p className="text-[11px] font-mono text-foreground/45">
                          {new Date(acc.createdAt).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      </td>

                      <td className="py-4 px-5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setEditRolesAccount(acc)}
                            title="Edit Roles"
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            style={{
                              background: "rgba(0, 176, 252, 0.12)",
                              color: "#00b0fc",
                            }}
                          >
                            <Sliders className="w-3.5 h-3.5" />
                            <span>Edit Roles</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleResetPassword(acc)}
                            title="Reset Temporary Password"
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            style={{
                              background: "rgba(255, 195, 1, 0.14)",
                              color: "#ffc301",
                            }}
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="w-3.5 h-3.5" />
                            )}
                            <span>Reset Password</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleStatus(acc)}
                            title={
                              isSuspended
                                ? "Reactivate Account"
                                : "Suspend Account"
                            }
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            style={{
                              background: isSuspended
                                ? "rgba(16, 185, 129, 0.14)"
                                : "rgba(240, 10, 136, 0.14)",
                              color: isSuspended ? "#34d399" : "#f00a88",
                            }}
                          >
                            {isSuspended ? (
                              <>
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>Reactivate</span>
                              </>
                            ) : (
                              <>
                                <ShieldOff className="w-3.5 h-3.5" />
                                <span>Suspend</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Portal URL Reference Callout */}
      <div
        className="rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border"
        style={{
          background: "rgba(240, 10, 136, 0.06)",
          borderColor: "rgba(240, 10, 136, 0.2)",
        }}
      >
        <div className="flex items-start gap-3">
          <KeyRound
            className="w-5 h-5 shrink-0 mt-0.5"
            style={{ color: "#f00a88" }}
          />
          <div>
            <p className="text-sm font-bold text-foreground">
              Creator Portal Login URL
            </p>
            <p className="text-xs font-mono text-foreground/60 mt-0.5">
              {typeof window !== "undefined"
                ? `${window.location.origin}/creators/login`
                : "https://www.fastitmusic.in/creators/login"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            handleCopyText(
              `${typeof window !== "undefined" ? window.location.origin : "https://www.fastitmusic.in"}/creators/login`,
              "portal-url"
            )
          }
          className="px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          style={{
            background: "rgba(240, 10, 136, 0.14)",
            border: "1px solid rgba(240, 10, 136, 0.3)",
            color: "#f00a88",
          }}
        >
          {copiedId === "portal-url" ? (
            <>
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Login URL</span>
            </>
          )}
        </button>
      </div>

      {/* Modals */}
      <GenerateCreatorModal
        open={createOpen}
        nextCreatorCode={nextCreatorCode}
        existingEmails={accounts.map((a) => a.email)}
        onClose={() => setCreateOpen(false)}
        onCreated={(payload, nextCode) => {
          setCreateOpen(false);
          setAccounts((prev) => [payload.account, ...prev]);
          setNextCreatorCode(nextCode);
          setHandoffPayload(payload);
        }}
      />

      <CredentialsHandoffModal
        payload={handoffPayload}
        onClose={() => setHandoffPayload(null)}
      />

      <EditRolesModal
        account={editRolesAccount}
        onClose={() => setEditRolesAccount(null)}
        onUpdated={(updated) =>
          setAccounts((prev) =>
            prev.map((a) => (a.id === updated.id ? updated : a))
          )
        }
      />
    </div>
  );
}
