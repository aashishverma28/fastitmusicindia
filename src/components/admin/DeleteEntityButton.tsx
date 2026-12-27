"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";

export type DeletableEntityType = "artist" | "label" | "release";

interface DeleteEntityButtonProps {
  entityType: DeletableEntityType;
  entityId: string;
  entityName: string;
  detailText?: string;
  buttonLabel?: string;
  compact?: boolean;
  redirectTo?: string;
  onDeleted?: (id: string) => void;
}

const ENTITY_COPY: Record<
  DeletableEntityType,
  {
    heading: string;
    summary: string;
  }
> = {
  artist: {
    heading: "Delete Artist Account",
    summary:
      "This permanently removes the artist's login account, profile, uploaded releases, track records, revenue logs, notifications, and support tickets.",
  },
  label: {
    heading: "Delete Record Label Account",
    summary:
      "This permanently removes the record label's login account, profile, and label-owned releases.",
  },
  release: {
    heading: "Delete Release",
    summary:
      "This permanently removes the release, its track credits/audio references, distribution mappings, and release revenue logs.",
  },
};

/**
 * Reusable destructive delete trigger and confirmation modal shared by Admin and Staff portals.
 */
export default function DeleteEntityButton({
  entityType,
  entityId,
  entityName,
  detailText,
  buttonLabel,
  compact = false,
  redirectTo,
  onDeleted,
}: DeleteEntityButtonProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteRosterArtists, setDeleteRosterArtists] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const copy = ENTITY_COPY[entityType];
  const label = buttonLabel ?? (compact ? "" : "Delete");

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    setError(null);

    try {
      const endpoint =
        entityType === "release"
          ? `/api/admin/releases/${entityId}`
          : `/api/admin/users/${entityId}${
              entityType === "label" && deleteRosterArtists
                ? "?deleteRosterArtists=true"
                : ""
            }`;

      const res = await fetch(endpoint, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || "Unable to complete deletion.");
        return;
      }

      setIsOpen(false);
      if (onDeleted) {
        onDeleted(entityId);
      }
      if (redirectTo) {
        router.push(redirectTo);
      }
      router.refresh();
    } catch {
      setError("Network error while connecting to server.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setDeleteRosterArtists(false);
          setIsOpen(true);
        }}
        title={`${copy.heading}: ${entityName}`}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-500/20 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white transition-all font-bold cursor-pointer ${
          compact ? "w-9 h-9" : "px-3 py-1.5 text-xs"
        }`}
      >
        <Trash2 className="w-3.5 h-3.5 shrink-0" />
        {label && <span>{label}</span>}
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm text-left">
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#111113] p-6 sm:p-8 shadow-2xl space-y-5 relative">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              disabled={isDeleting}
              aria-label="Close confirmation dialog"
              className="absolute top-5 right-5 p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-start gap-3.5 pr-6">
              <div className="w-11 h-11 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-black text-white">{copy.heading}</h3>
                <p className="text-xs font-bold text-red-300 mt-0.5 break-all">{entityName}</p>
                {detailText && (
                  <p className="text-[11px] text-white/45 font-mono break-all">{detailText}</p>
                )}
              </div>
            </div>

            <p className="text-xs text-white/70 leading-relaxed">{copy.summary}</p>

            {entityType === "label" && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs text-white/75 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deleteRosterArtists}
                  onChange={(e) => setDeleteRosterArtists(e.target.checked)}
                  className="mt-0.5 accent-red-500"
                />
                <span>
                  Also permanently delete all roster Artist accounts under this label (otherwise
                  roster artists remain intact as independent accounts).
                </span>
              </label>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs font-semibold">
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                disabled={isDeleting}
                className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white/75 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-5 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-black uppercase tracking-wider inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                {isDeleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
