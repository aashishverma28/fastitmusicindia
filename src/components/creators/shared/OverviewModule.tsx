"use client";

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { RealIcon, RealIconName } from "@/components/shared/RealIcon";
import { formatINR, formatShortDate } from "@/data/creators/formatters";
import type {
  CreatorAccountDTO,
  DashboardOverviewDTO,
} from "@/data/creators/types";
import type { DashboardTabId } from "../shell/roleStyles";

interface OverviewModuleProps {
  account: CreatorAccountDTO;
  overview: DashboardOverviewDTO;
  onSelectTab: (tab: DashboardTabId) => void;
}

export function OverviewModule({
  account,
  overview,
  onSelectTab,
}: OverviewModuleProps) {
  const kpiCards: {
    label: string;
    value: string;
    icon: RealIconName;
    accent: string;
    bg: string;
    hint: string;
  }[] = [
    {
      label: "Lifetime Royalties Earned",
      value: formatINR(overview.kpis.lifetimeRoyaltiesInr),
      icon: "payout",
      accent: "#f00a88",
      bg: "rgba(240, 10, 136, 0.14)",
      hint: "Gross verified INR",
    },
    {
      label: "Payable Balance",
      value: formatINR(overview.kpis.payableBalanceInr),
      icon: "chart",
      accent: "#ffc301",
      bg: "rgba(255, 195, 1, 0.14)",
      hint: "Min. ₹1,000 for payout",
    },
    {
      label: "Active Projects",
      value: String(overview.kpis.activeProjects),
      icon: "sliders",
      accent: "#00b0fc",
      bg: "rgba(0, 176, 252, 0.14)",
      hint: "Production & mastering",
    },
    {
      label: "Live Releases",
      value: String(overview.kpis.liveReleases),
      icon: "disc",
      accent: "#10b981",
      bg: "rgba(16, 185, 129, 0.14)",
      hint: "Distributed on DSPs",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Banner matching dashboard/artist */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1
            className="text-3xl md:text-4xl font-display font-black italic tracking-tight"
            style={{ color: "#ffffff" }}
          >
            Welcome back,{" "}
            <span className="cp-gradient-text">
              {account.stageName || account.fullName}
            </span>
          </h1>
          <p
            className="text-sm mt-1"
            style={{ color: "rgba(255,255,255,0.55)" }}
          >
            Fastit Music India Creator Command Center • Credits, INR royalties,
            splits &amp; studio deliverables.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSelectTab("catalog")}
          className="cp-btn-gradient px-5 py-2.5 rounded-xl text-xs inline-flex items-center gap-2 self-start md:self-auto cursor-pointer"
        >
          <RealIcon name="disc" size={16} />
          <span>View Catalog</span>
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {kpiCards.map((card) => {
          return (
            <div
              key={card.label}
              className="cp-glass rounded-3xl p-6 space-y-4 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between">
                <div
                  className="p-3 rounded-2xl"
                  style={{ backgroundColor: card.bg }}
                >
                  <RealIcon name={card.icon} size={22} />
                </div>
                <span
                  className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md"
                  style={{
                    backgroundColor: "rgba(255,255,255,0.05)",
                    color: card.accent,
                  }}
                >
                  {card.hint}
                </span>
              </div>
              <div>
                <p
                  className="text-[10px] font-black uppercase tracking-widest mb-1"
                  style={{ color: "rgba(255,255,255,0.45)" }}
                >
                  {card.label}
                </p>
                <h2
                  className="text-2xl md:text-3xl font-display font-black tracking-tight"
                  style={{ color: "#ffffff" }}
                >
                  {card.value}
                </h2>
              </div>
            </div>
          );
        })}
      </div>

      {/* Action Required & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Action Required */}
        <section className="lg:col-span-7 cp-glass rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2
              className="text-lg font-display font-black italic flex items-center gap-2.5"
              style={{ color: "#ffffff" }}
            >
              <AlertTriangle
                className="w-5 h-5"
                style={{ color: "#ffc301" }}
              />
              <span>Action Required</span>
            </h2>
            <span
              className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full"
              style={{
                backgroundColor: "rgba(255,195,1,0.12)",
                color: "#ffc301",
              }}
            >
              {overview.actionRequired.length} Pending
            </span>
          </div>

          {overview.actionRequired.length > 0 ? (
            <div className="space-y-3">
              {overview.actionRequired.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  style={{
                    backgroundColor: "rgba(255,255,255,0.03)",
                    border:
                      item.severity === "high"
                        ? "1px solid rgba(240,10,136,0.3)"
                        : "1px solid rgba(255,195,1,0.22)",
                  }}
                >
                  <div className="space-y-1">
                    <p
                      className="text-sm font-bold"
                      style={{ color: "#ffffff" }}
                    >
                      {item.title}
                    </p>
                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: "rgba(255,255,255,0.6)" }}
                    >
                      {item.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectTab(item.targetTab as DashboardTabId)}
                    className="px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    style={{
                      backgroundColor:
                        item.severity === "high"
                          ? "rgba(240,10,136,0.16)"
                          : "rgba(255,195,1,0.14)",
                      color:
                        item.severity === "high" ? "#f00a88" : "#ffc301",
                      border:
                        item.severity === "high"
                          ? "1px solid rgba(240,10,136,0.4)"
                          : "1px solid rgba(255,195,1,0.35)",
                    }}
                  >
                    <span>{item.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div
              className="p-8 rounded-2xl text-center space-y-2"
              style={{ backgroundColor: "rgba(16,185,129,0.06)" }}
            >
              <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-400" />
              <p className="text-sm font-bold" style={{ color: "#ffffff" }}>
                All Compliance &amp; Split Approvals Clear
              </p>
              <p
                className="text-xs"
                style={{ color: "rgba(255,255,255,0.55)" }}
              >
                No pending split-sheets, unsigned contracts, or KYC blocks.
              </p>
            </div>
          )}
        </section>

        {/* Recent Activity Timeline */}
        <section className="lg:col-span-5 cp-glass rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2
              className="text-lg font-display font-black italic flex items-center gap-2.5"
              style={{ color: "#ffffff" }}
            >
              <Clock className="w-5 h-5" style={{ color: "#00b0fc" }} />
              <span>Recent Activity</span>
            </h2>
          </div>

          {overview.recentActivity.length > 0 ? (
            <div className="space-y-3">
              {overview.recentActivity.map((act) => (
                <div
                  key={act.id}
                  className="flex items-start gap-3 pb-3 last:pb-0"
                  style={{
                    borderBottom: "1px solid rgba(255,255,255,0.06)",
                  }}
                >
                  <span
                    className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                    style={{ backgroundColor: "#00b0fc" }}
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className="text-xs font-semibold leading-relaxed"
                      style={{ color: "rgba(255,255,255,0.85)" }}
                    >
                      {act.summary}
                    </p>
                    <p
                      className="text-[10px] font-mono mt-0.5"
                      style={{ color: "rgba(255,255,255,0.42)" }}
                    >
                      {formatShortDate(act.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p
              className="py-10 text-center text-xs"
              style={{ color: "rgba(255,255,255,0.45)" }}
            >
              Activity events will appear here as you manage credits, splits, and
              studio deliverables.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
