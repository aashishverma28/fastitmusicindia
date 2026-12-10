"use client";

import Image from "next/image";
import {
  AudioLines,
  Award,
  Briefcase,
  Disc3,
  FileSignature,
  FileText,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Music2,
  Sliders,
  Wallet,
  X,
} from "lucide-react";
import type { CreatorAccountDTO } from "@/data/creators/types";
import type { DashboardTabId } from "./roleStyles";

interface SidebarProps {
  account: CreatorAccountDTO;
  activeTab: DashboardTabId;
  onSelectTab: (tab: DashboardTabId) => void;
  isDesktopCollapsed: boolean;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onLogout: () => void;
}

interface NavItem {
  id: DashboardTabId;
  label: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  accentColor?: string;
}

export function Sidebar({
  account,
  activeTab,
  onSelectTab,
  isDesktopCollapsed,
  isMobileOpen,
  onCloseMobile,
  onLogout,
}: SidebarProps) {
  const sharedItems: NavItem[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "catalog", label: "My Catalog & Credits", icon: Disc3 },
    { id: "royalties", label: "Royalties & Earnings", icon: IndianRupee },
    { id: "payouts", label: "Payouts & Tax", icon: Wallet },
    { id: "contracts", label: "Contracts & Splits", icon: FileSignature },
    { id: "iprs", label: "PRO / IPRS Profile", icon: Award },
  ];

  const roleItems: NavItem[] = [];
  if (account.roles.includes("producer")) {
    roleItems.push({
      id: "producer",
      label: "Studio Deliverables",
      icon: Sliders,
      accentColor: "#f00a88",
    });
  }
  if (account.roles.includes("composer")) {
    roleItems.push({
      id: "composer-vault",
      label: "Composition Vault",
      icon: Music2,
      accentColor: "#ffc301",
    });
    roleItems.push({
      id: "composer-sync",
      label: "Sync Briefs Board",
      icon: Briefcase,
      accentColor: "#ffab00",
    });
  }
  if (account.roles.includes("lyricist")) {
    roleItems.push({
      id: "lyricist",
      label: "Lyric Editor & .LRC",
      icon: FileText,
      accentColor: "#00b0fc",
    });
  }

  const handleNavClick = (tab: DashboardTabId) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const renderNavItem = (item: NavItem) => {
    const isActive = activeTab === item.id;
    const accent = item.accentColor || "#f00a88";
    const Icon = item.icon;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleNavClick(item.id)}
        title={isDesktopCollapsed ? item.label : undefined}
        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-left cursor-pointer"
        style={{
          backgroundColor: isActive
            ? `${accent}1f`
            : "transparent",
          border: isActive
            ? `1px solid ${accent}55`
            : "1px solid transparent",
          color: isActive ? "#ffffff" : "rgba(255,255,255,0.62)",
          justifyContent: isDesktopCollapsed ? "center" : "flex-start",
        }}
      >
        <Icon
          className="w-5 h-5 shrink-0 transition-colors"
          style={{
            color: isActive ? accent : "rgba(255,255,255,0.45)",
          }}
        />
        {!isDesktopCollapsed && (
          <span className="text-sm font-bold truncate">{item.label}</span>
        )}
      </button>
    );
  };

  return (
    <>
      {/* Mobile / Tablet Overlay Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="lg:hidden fixed inset-0 z-40"
          style={{
            backgroundColor: "rgba(8, 8, 9, 0.72)",
            backdropFilter: "blur(4px)",
          }}
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen flex flex-col shrink-0 transition-all duration-300 ${
          isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        } ${isDesktopCollapsed ? "lg:w-20 w-68" : "w-68"}`}
        style={{
          backgroundColor: "#080809",
          borderRight: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        {/* Top brand stripe matching main website */}
        <div className="h-1 w-full cp-pop-stripes shrink-0" />

        {/* Brand header */}
        <div
          className="h-16 px-4 flex items-center justify-between gap-3 shrink-0"
          style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
        >
          <div
            className={`flex items-center gap-3 min-w-0 ${
              isDesktopCollapsed ? "lg:mx-auto" : ""
            }`}
          >
            <div
              className="relative w-9 h-9 rounded-lg border shrink-0 overflow-hidden"
              style={{
                backgroundColor: "#111113",
                borderColor: "rgba(255,255,255,0.22)",
                boxShadow: "2px 2px 0px 0px #f00a88",
              }}
            >
              <Image
                src="/logo.png"
                alt="Fastit Music India"
                fill
                sizes="36px"
                className="object-contain p-1"
              />
            </div>
            {!isDesktopCollapsed && (
              <div className="min-w-0">
                <p
                  className="font-display font-black text-base tracking-tight leading-none truncate"
                  style={{ color: "#ffffff" }}
                >
                  FASTIT{" "}
                  <span style={{ color: "#f00a88" }}>CREATOR</span>
                </p>
                <p
                  className="text-[10px] font-mono tracking-widest mt-1 truncate"
                  style={{ color: "rgba(255,255,255,0.45)" }}
                >
                  {account.creatorCode}
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation drawer"
            className="lg:hidden p-1.5 rounded-lg cursor-pointer"
            style={{ color: "rgba(255,255,255,0.65)" }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Sections */}
        <nav className="flex-1 overflow-y-auto cp-scrollbar p-3.5 space-y-5">
          <div className="space-y-1">
            {!isDesktopCollapsed && (
              <p
                className="px-3 pb-1 text-[10px] font-black uppercase tracking-[0.2em]"
                style={{ color: "rgba(255,255,255,0.34)" }}
              >
                Portal
              </p>
            )}
            {sharedItems.map(renderNavItem)}
          </div>

          {roleItems.length > 0 && (
            <div
              className="space-y-1 pt-4"
              style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}
            >
              {!isDesktopCollapsed && (
                <div className="px-3 pb-1 flex items-center gap-1.5">
                  <AudioLines
                    className="w-3 h-3"
                    style={{ color: "#ffc301" }}
                  />
                  <p
                    className="text-[10px] font-black uppercase tracking-[0.2em]"
                    style={{ color: "#ffc301" }}
                  >
                    Studio Workspace
                  </p>
                </div>
              )}
              {roleItems.map(renderNavItem)}
            </div>
          )}
        </nav>

        {/* Bottom Actions */}
        <div
          className="p-3.5 shrink-0"
          style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}
        >
          <button
            type="button"
            onClick={onLogout}
            title={isDesktopCollapsed ? "Logout" : undefined}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors cursor-pointer"
            style={{
              color: "#fca5a5",
              backgroundColor: "rgba(239, 68, 68, 0.08)",
              border: "1px solid rgba(239, 68, 68, 0.2)",
              justifyContent: isDesktopCollapsed ? "center" : "flex-start",
            }}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!isDesktopCollapsed && (
              <span className="text-xs font-bold uppercase tracking-wider">
                Sign Out
              </span>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
