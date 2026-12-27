"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Music,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronRight,
  Globe,
  ShieldCheck,
  BadgeCheck,
} from "lucide-react";
import { getReleaseStatusMeta, ReleaseStatusValue } from "@/lib/release-status";
import DeleteEntityButton from "@/components/admin/DeleteEntityButton";

export interface AdminReleaseItem {
  id: string;
  title: string;
  type: string;
  albumTitle: string | null;
  genre: string;
  isrc: string | null;
  status: ReleaseStatusValue | string;
  coverArtUrl: string | null;
  createdAt: string;
  artist: {
    stageName: string;
    user: {
      email: string;
      username: string | null;
    };
  };
  label: {
    labelName: string;
    user: {
      email: string;
      username: string | null;
    };
  } | null;
}

const ADMIN_TABS: Array<{ key: string; label: string; statuses?: string[] }> = [
  { key: "ALL", label: "All" },
  { key: "SUBMITTED", label: "Submitted", statuses: ["SUBMITTED", "DRAFT"] },
  { key: "UNDER_PROCESS", label: "Under Process", statuses: ["UNDER_PROCESS", "UNDER_REVIEW"] },
  { key: "VERIFIED", label: "Verified", statuses: ["VERIFIED"] },
  { key: "APPROVED", label: "Approved", statuses: ["APPROVED"] },
  { key: "LIVE", label: "Live", statuses: ["LIVE"] },
  { key: "CHANGES_REQUESTED", label: "Update Requested", statuses: ["CHANGES_REQUESTED"] },
  { key: "REJECTED", label: "Rejected", statuses: ["REJECTED"] },
  { key: "TAKEN_DOWN", label: "Taken Down", statuses: ["TAKEN_DOWN"] },
];

export default function AdminReleasesTable({
  releases,
  detailBasePath = "/dashboard/admin/releases",
}: {
  releases: AdminReleaseItem[];
  detailBasePath?: string;
}) {
  const [releaseList, setReleaseList] = useState<AdminReleaseItem[]>(releases);
  const [activeTab, setActiveTab] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const countsByTab = useMemo(() => {
    const counts: Record<string, number> = { ALL: releaseList.length };
    for (const tab of ADMIN_TABS) {
      if (!tab.statuses) continue;
      counts[tab.key] = releaseList.filter((r) => tab.statuses!.includes(r.status)).length;
    }
    return counts;
  }, [releaseList]);

  const filteredReleases = useMemo(() => {
    const selectedTab = ADMIN_TABS.find((t) => t.key === activeTab);
    const q = searchQuery.trim().toLowerCase();

    return releaseList.filter((rel) => {
      if (selectedTab?.statuses && !selectedTab.statuses.includes(rel.status)) {
        return false;
      }
      if (!q) return true;
      return (
        rel.title.toLowerCase().includes(q) ||
        (rel.albumTitle || "").toLowerCase().includes(q) ||
        (rel.isrc || "").toLowerCase().includes(q) ||
        rel.genre.toLowerCase().includes(q) ||
        rel.artist.stageName.toLowerCase().includes(q) ||
        (rel.label?.labelName || "").toLowerCase().includes(q)
      );
    });
  }, [releaseList, activeTab, searchQuery]);

  const renderStatusIcon = (status: string) => {
    switch (status) {
      case "SUBMITTED":
      case "DRAFT":
        return <div className="w-2 h-2 rounded-full bg-blue-400" />;
      case "UNDER_PROCESS":
      case "UNDER_REVIEW":
        return <Clock className="w-4 h-4 text-yellow-400" />;
      case "VERIFIED":
        return <ShieldCheck className="w-4 h-4 text-cyan-400" />;
      case "APPROVED":
        return <BadgeCheck className="w-4 h-4 text-emerald-400" />;
      case "LIVE":
        return <CheckCircle2 className="w-4 h-4 text-green-400" />;
      case "CHANGES_REQUESTED":
        return <Clock className="w-4 h-4 text-orange-400" />;
      case "REJECTED":
      case "TAKEN_DOWN":
        return <XCircle className="w-4 h-4 text-red-500" />;
      default:
        return <Clock className="w-4 h-4 text-white/40" />;
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-3xl font-black font-display text-white mb-2 tracking-tight italic">
            Global <span className="text-secondary">Releases</span>
          </h1>
          <p className="text-white/40 text-sm font-sans tracking-tight">
            Review Artist &amp; Label uploads through Under Process, Verified, and Approved stages.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-white/5 px-4 py-2.5 rounded-xl border border-white/10 group focus-within:border-secondary transition-all">
            <Search className="w-4 h-4 text-white/20 group-focus-within:text-secondary" />
            <input
              type="text"
              placeholder="Search Title, Artist, Label or ISRC..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent border-none outline-none text-sm w-56 text-white placeholder:text-white/25"
            />
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-6 border-b border-white/5 pb-px overflow-x-auto custom-scrollbar">
        {ADMIN_TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          const count = countsByTab[tab.key] ?? 0;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`pb-4 px-2 text-sm font-bold whitespace-nowrap transition-all relative flex items-center gap-2 ${
                isActive
                  ? "text-secondary border-b-2 border-secondary"
                  : "text-white/40 hover:text-white"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                  isActive ? "bg-secondary/20 text-secondary" : "bg-white/5 text-white/40"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Releases List */}
      <div className="glass rounded-[2.5rem] border border-white/5 overflow-hidden">
        <div className="hidden md:grid grid-cols-12 gap-4 px-8 py-5 bg-white/5 text-[10px] font-black uppercase tracking-[0.2em] text-white/30">
          <div className="col-span-5">Release Detail</div>
          <div className="col-span-3">Owner (Artist / Label)</div>
          <div className="col-span-2">Status</div>
          <div className="col-span-1">Date</div>
          <div className="col-span-1 text-right">Review</div>
        </div>

        <div className="divide-y divide-white/5">
          {filteredReleases.length > 0 ? (
            filteredReleases.map((rel) => {
              const statusMeta = getReleaseStatusMeta(rel.status);
              return (
                <div
                  key={rel.id}
                  className="grid grid-cols-1 md:grid-cols-12 gap-4 px-8 py-6 items-center hover:bg-white/[0.02] transition-colors group"
                >
                  <div className="md:col-span-5 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-white/5 overflow-hidden flex-shrink-0 relative border border-white/5 group-hover:border-secondary/30 transition-all">
                      {rel.coverArtUrl ? (
                        <img
                          src={rel.coverArtUrl}
                          alt={rel.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Music className="w-5 h-5 text-white/20 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-white group-hover:text-secondary transition-colors truncate">
                        {rel.title}
                      </h3>
                      <p className="text-[10px] font-mono text-white/40 uppercase truncate">
                        {rel.type}
                        {rel.type === "Album" && rel.albumTitle ? ` • ${rel.albumTitle}` : ""} •{" "}
                        {rel.genre}
                      </p>
                    </div>
                  </div>

                  <div className="md:col-span-3">
                    <p className="text-sm font-bold text-white truncate">
                      {rel.artist.stageName}{" "}
                      <span className="text-[10px] font-mono text-primary/60">
                        @{rel.artist.user.username || rel.artist.user.email.split("@")[0]}
                      </span>
                    </p>
                    {rel.label ? (
                      <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest truncate">
                        Label: {rel.label.labelName}
                      </p>
                    ) : (
                      <p className="text-[10px] font-bold text-white/25 uppercase tracking-widest">
                        Independent Artist
                      </p>
                    )}
                  </div>

                  <div className="md:col-span-2 flex items-center gap-2">
                    {renderStatusIcon(rel.status)}
                    <span className={`text-xs font-bold ${statusMeta.textClass}`}>
                      {statusMeta.label}
                    </span>
                  </div>

                  <div className="md:col-span-1 text-xs font-bold text-white/40">
                    {new Date(rel.createdAt).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </div>

                  <div className="md:col-span-1 text-right flex items-center justify-end gap-2">
                    <DeleteEntityButton
                      entityType="release"
                      entityId={rel.id}
                      entityName={rel.title}
                      detailText={`by ${rel.artist.stageName}`}
                      compact
                      onDeleted={(deletedId) => {
                        setReleaseList((prev) => prev.filter((item) => item.id !== deletedId));
                      }}
                    />
                    <Link
                      href={`${detailBasePath}/${rel.id}`}
                      className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white/5 border border-white/5 text-white/40 hover:text-white hover:bg-white/10 hover:border-secondary/30 transition-all"
                      title="Open release review"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </Link>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-24 text-center">
              <Globe className="w-16 h-16 text-white/10 mx-auto mb-6" />
              <p className="text-white/20 font-bold text-xl italic tracking-tight">
                No Releases Found
              </p>
              <p className="text-white/10 text-sm mt-2">
                No uploads match the selected review stage or search filter.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
