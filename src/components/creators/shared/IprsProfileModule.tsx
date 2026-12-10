"use client";

import { useEffect, useState } from "react";
import { Award, CheckCircle2, Loader2 } from "lucide-react";
import { creatorClient } from "@/data/creators/creatorClient";
import { formatShortDate } from "@/data/creators/formatters";
import type { IprsPayloadDTO } from "@/data/creators/types";

interface IprsProfileModuleProps {
  onUpdated: () => void;
}

export function IprsProfileModule({ onUpdated }: IprsProfileModuleProps) {
  const [data, setData] = useState<IprsPayloadDTO | null>(null);
  const [iprsMemberId, setIprsMemberId] = useState("");
  const [ipiCaeNumber, setIpiCaeNumber] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    creatorClient
      .getIprs()
      .then((res) => {
        setData(res);
        setIprsMemberId(res.iprsMemberId || "");
        setIpiCaeNumber(res.ipiCaeNumber || "");
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load IPRS.")
      )
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg("");
    setError("");
    try {
      await creatorClient.updateIprsProfile({
        iprsMemberId: iprsMemberId.trim(),
        ipiCaeNumber: ipiCaeNumber.trim(),
      });
      setSavedMsg("PRO / IPRS identifiers saved to your creator profile.");
      onUpdated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save IPRS profile."
      );
    } finally {
      setSaving(false);
    }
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

  return (
    <div className="space-y-6">
      <div>
        <h1
          className="text-2xl md:text-3xl font-display font-black italic tracking-tight"
          style={{ color: "#ffffff" }}
        >
          PRO / <span className="cp-gradient-text">IPRS Profile</span>
        </h1>
        <p
          className="text-sm mt-1"
          style={{ color: "rgba(255,255,255,0.55)" }}
        >
          Manage your Indian Performing Right Society (IPRS) Membership ID,
          IPI/CAE number, and track-level PRO clearance.
        </p>
      </div>

      {error && (
        <p className="text-sm text-red-400 font-semibold">{error}</p>
      )}
      {savedMsg && (
        <div
          className="p-3.5 rounded-2xl flex items-center gap-2 text-xs"
          style={{
            backgroundColor: "rgba(16,185,129,0.12)",
            color: "#6ee7b7",
          }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      <div className="cp-glass rounded-3xl p-6">
        <form
          onSubmit={handleSave}
          className="grid grid-cols-1 md:grid-cols-2 gap-5"
        >
          <div className="space-y-1.5">
            <label
              className="block text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "rgba(255,255,255,0.75)" }}
            >
              IPRS Membership ID
            </label>
            <input
              type="text"
              value={iprsMemberId}
              onChange={(e) => setIprsMemberId(e.target.value)}
              placeholder="e.g., IPRS-MEM-2026-8841"
              className="cp-input w-full rounded-xl py-3 px-4 text-sm font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <label
              className="block text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "rgba(255,255,255,0.75)" }}
            >
              IPI / CAE Number
            </label>
            <input
              type="text"
              value={ipiCaeNumber}
              onChange={(e) => setIpiCaeNumber(e.target.value)}
              placeholder="e.g., 00849201742"
              className="cp-input w-full rounded-xl py-3 px-4 text-sm font-mono"
            />
          </div>

          <div className="md:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="cp-btn-gradient px-6 py-2.5 rounded-xl text-xs flex items-center gap-2 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save PRO Identifiers</span>
            </button>
          </div>
        </form>
      </div>

      {/* Track Registration Status */}
      <div className="cp-glass rounded-3xl p-6 space-y-4">
        <h2
          className="text-base font-display font-black italic flex items-center gap-2"
          style={{ color: "#ffffff" }}
        >
          <Award className="w-5 h-5" style={{ color: "#ffc301" }} />
          <span>Per-Track IPRS Registration Status</span>
        </h2>

        {data && data.registrations.length > 0 ? (
          <div className="overflow-x-auto cp-scrollbar">
            <table className="w-full text-left min-w-[600px]">
              <thead>
                <tr
                  style={{
                    borderBottom: "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  {["Track", "ISRC", "ISWC", "IPRS Work ID", "Status", "Updated"].map(
                    (h) => (
                      <th
                        key={h}
                        className="py-3 px-3 text-[10px] font-black uppercase tracking-widest"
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
                {data.registrations.map((reg) => (
                  <tr key={reg.id}>
                    <td
                      className="py-3 px-3 text-xs font-bold"
                      style={{ color: "#ffffff" }}
                    >
                      {reg.trackTitle}
                    </td>
                    <td
                      className="py-3 px-3 text-xs font-mono"
                      style={{ color: "rgba(255,255,255,0.72)" }}
                    >
                      {reg.isrc || "—"}
                    </td>
                    <td
                      className="py-3 px-3 text-xs font-mono"
                      style={{ color: "rgba(255,255,255,0.72)" }}
                    >
                      {reg.iswc || "—"}
                    </td>
                    <td
                      className="py-3 px-3 text-xs font-mono"
                      style={{ color: "#ffc301" }}
                    >
                      {reg.iprsWorkId || "Pending"}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase"
                        style={{
                          backgroundColor:
                            reg.registrationStatus === "Registered"
                              ? "rgba(16,185,129,0.14)"
                              : reg.registrationStatus === "Action Needed"
                                ? "rgba(240,10,136,0.14)"
                                : "rgba(255,195,1,0.14)",
                          color:
                            reg.registrationStatus === "Registered"
                              ? "#34d399"
                              : reg.registrationStatus === "Action Needed"
                                ? "#f00a88"
                                : "#ffc301",
                        }}
                      >
                        {reg.registrationStatus}
                      </span>
                    </td>
                    <td
                      className="py-3 px-3 text-xs font-mono"
                      style={{ color: "rgba(255,255,255,0.45)" }}
                    >
                      {formatShortDate(reg.updatedAt)}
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
            No IPRS work registrations linked to your tracks yet.
          </p>
        )}
      </div>
    </div>
  );
}
