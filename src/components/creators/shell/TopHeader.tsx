"use client";

import { useMemo, useRef, useState, useEffect } from "react";
import {
  Bell,
  ChevronDown,
  KeyRound,
  Landmark,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
} from "lucide-react";
import type {
  CreatorAccountDTO,
  CreatorNotificationDTO,
  DashboardOverviewDTO,
} from "@/data/creators/types";
import { formatShortDate } from "@/data/creators/formatters";
import { ROLE_META, type DashboardTabId } from "./roleStyles";

interface TopHeaderProps {
  account: CreatorAccountDTO;
  notifications: CreatorNotificationDTO[];
  searchIndex: DashboardOverviewDTO["globalSearchIndex"];
  isDesktopCollapsed: boolean;
  onToggleDesktopCollapse: () => void;
  onOpenMobileMenu: () => void;
  onSelectTab: (tab: DashboardTabId) => void;
  onMarkNotificationRead: (id?: number) => void;
  onOpenChangePassword: () => void;
  onLogout: () => void;
}

export function TopHeader({
  account,
  notifications,
  searchIndex,
  isDesktopCollapsed,
  onToggleDesktopCollapse,
  onOpenMobileMenu,
  onSelectTab,
  onMarkNotificationRead,
  onOpenChangePassword,
  onLogout,
}: TopHeaderProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", onOutsideClick);
    return () => document.removeEventListener("mousedown", onOutsideClick);
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const filteredSearch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return searchIndex
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.sublabel.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [searchIndex, searchQuery]);

  const initials = (account.stageName || account.fullName)
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header
      className="h-16 sticky top-0 z-30 px-4 md:px-6 flex items-center justify-between gap-3"
      style={{
        backgroundColor: "rgba(8, 8, 9, 0.88)",
        backdropFilter: "blur(14px)",
        borderBottom: "1px solid rgba(255,255,255,0.08)",
      }}
    >
      {/* Left: Toggle + Global Search */}
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open menu"
          className="lg:hidden p-2 rounded-xl cursor-pointer"
          style={{
            backgroundColor: "rgba(255,255,255,0.05)",
            color: "rgba(255,255,255,0.8)",
          }}
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onToggleDesktopCollapse}
          aria-label={
            isDesktopCollapsed ? "Expand sidebar" : "Collapse sidebar"
          }
          className="hidden lg:flex p-2 rounded-xl cursor-pointer"
          style={{
            backgroundColor: "rgba(255,255,255,0.05)",
            color: "rgba(255,255,255,0.7)",
          }}
        >
          {isDesktopCollapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>

        {/* Global Search */}
        <div ref={searchRef} className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: "rgba(255,255,255,0.4)" }}
          />
          <input
            type="search"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchFocused(true);
            }}
            placeholder="Search tracks, ISRC/ISWC, contracts..."
            aria-label="Global creator search"
            className="cp-input w-full rounded-xl py-2 pl-10 pr-3 text-xs md:text-sm"
          />
          {searchFocused && searchQuery.trim().length > 0 && (
            <div
              className="absolute left-0 right-0 mt-2 rounded-2xl p-2 shadow-2xl z-50"
              style={{
                backgroundColor: "#111113",
                border: "1px solid rgba(255,255,255,0.14)",
              }}
            >
              {filteredSearch.length > 0 ? (
                filteredSearch.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.targetTab as DashboardTabId);
                      setSearchFocused(false);
                      setSearchQuery("");
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    style={{ color: "#ffffff" }}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{item.label}</p>
                      <p
                        className="text-[11px] font-mono truncate"
                        style={{ color: "rgba(255,255,255,0.48)" }}
                      >
                        {item.sublabel}
                      </p>
                    </div>
                    <span
                      className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md shrink-0"
                      style={{
                        backgroundColor: "rgba(240,10,136,0.14)",
                        color: "#f00a88",
                      }}
                    >
                      {item.kind}
                    </span>
                  </button>
                ))
              ) : (
                <p
                  className="px-3 py-3 text-xs text-center"
                  style={{ color: "rgba(255,255,255,0.48)" }}
                >
                  No matching tracks, ISRC/ISWC codes, or contracts.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Role Badges, Notifications, Profile */}
      <div className="flex items-center gap-2.5 md:gap-4 shrink-0">
        {/* Role Badges */}
        <div className="hidden md:flex items-center gap-1.5">
          {account.roles.map((role) => {
            const meta = ROLE_META[role];
            return (
              <span
                key={role}
                className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest"
                style={{
                  color: meta.color,
                  backgroundColor: meta.bg,
                  border: `1px solid ${meta.border}`,
                }}
              >
                {meta.label}
              </span>
            );
          })}
        </div>

        {/* Notifications Bell */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
            aria-label="Notifications"
            className="relative p-2.5 rounded-xl transition-colors cursor-pointer"
            style={{
              backgroundColor: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.09)",
              color: "#ffffff",
            }}
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span
                className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-black flex items-center justify-center"
                style={{ backgroundColor: "#f00a88", color: "#ffffff" }}
              >
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div
              className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl p-3 shadow-2xl z-50"
              style={{
                backgroundColor: "#111113",
                border: "1px solid rgba(255,255,255,0.14)",
              }}
            >
              <div
                className="flex items-center justify-between pb-2.5 mb-2"
                style={{ borderBottom: "1px solid rgba(255,255,255,0.08)" }}
              >
                <span
                  className="text-xs font-black uppercase tracking-widest"
                  style={{ color: "#ffffff" }}
                >
                  Notifications ({unreadCount} unread)
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onMarkNotificationRead()}
                    className="text-[11px] font-bold hover:underline cursor-pointer"
                    style={{ color: "#ffc301" }}
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-72 overflow-y-auto cp-scrollbar space-y-1.5">
                {notifications.length > 0 ? (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        if (!n.isRead) onMarkNotificationRead(n.id);
                        onSelectTab((n.targetTab || "overview") as DashboardTabId);
                        setNotifOpen(false);
                      }}
                      className="w-full text-left p-2.5 rounded-xl transition-colors cursor-pointer"
                      style={{
                        backgroundColor: n.isRead
                          ? "transparent"
                          : "rgba(240, 10, 136, 0.08)",
                        border: "1px solid rgba(255,255,255,0.06)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className="text-xs font-bold"
                          style={{ color: "#ffffff" }}
                        >
                          {n.title}
                        </p>
                        {!n.isRead && (
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: "#f00a88" }}
                          />
                        )}
                      </div>
                      <p
                        className="text-[11px] mt-1 leading-relaxed"
                        style={{ color: "rgba(255,255,255,0.62)" }}
                      >
                        {n.body}
                      </p>
                      <p
                        className="text-[10px] font-mono mt-1"
                        style={{ color: "rgba(255,255,255,0.4)" }}
                      >
                        {formatShortDate(n.createdAt)}
                      </p>
                    </button>
                  ))
                ) : (
                  <p
                    className="py-6 text-xs text-center"
                    style={{ color: "rgba(255,255,255,0.45)" }}
                  >
                    No notifications yet.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Profile Dropdown */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2.5 p-1.5 pr-2.5 rounded-xl cursor-pointer"
            style={{
              backgroundColor: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.09)",
            }}
          >
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black"
              style={{
                background: "linear-gradient(135deg, #f00a88, #ffc301)",
                color: "#080809",
              }}
            >
              {initials}
            </div>
            <div className="hidden sm:block text-left">
              <p
                className="text-xs font-bold leading-tight max-w-[120px] truncate"
                style={{ color: "#ffffff" }}
              >
                {account.stageName || account.fullName}
              </p>
              <p
                className="text-[10px] font-mono"
                style={{ color: "rgba(255,255,255,0.48)" }}
              >
                {account.creatorCode}
              </p>
            </div>
            <ChevronDown
              className="w-3.5 h-3.5"
              style={{ color: "rgba(255,255,255,0.5)" }}
            />
          </button>

          {profileOpen && (
            <div
              className="absolute right-0 mt-2 w-60 rounded-2xl p-2 shadow-2xl z-50"
              style={{
                backgroundColor: "#111113",
                border: "1px solid rgba(255,255,255,0.14)",
              }}
            >
              <div
                className="px-3 py-2.5 mb-1"
                style={{ borderBottom: "1px solid rgba(255,255,255,0.08)" }}
              >
                <p
                  className="text-xs font-bold truncate"
                  style={{ color: "#ffffff" }}
                >
                  {account.fullName}
                </p>
                <p
                  className="text-[11px] truncate"
                  style={{ color: "rgba(255,255,255,0.5)" }}
                >
                  {account.email}
                </p>
                {/* Mobile role badges inside profile menu */}
                <div className="flex flex-wrap gap-1 mt-2 md:hidden">
                  {account.roles.map((r) => (
                    <span
                      key={r}
                      className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase"
                      style={{
                        color: ROLE_META[r].color,
                        backgroundColor: ROLE_META[r].bg,
                      }}
                    >
                      {ROLE_META[r].label}
                    </span>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onSelectTab("payouts");
                  setProfileOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                style={{ color: "rgba(255,255,255,0.82)" }}
              >
                <Landmark className="w-4 h-4" style={{ color: "#ffc301" }} />
                <span>KYC &amp; Bank Settings</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenChangePassword();
                  setProfileOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                style={{ color: "rgba(255,255,255,0.82)" }}
              >
                <KeyRound className="w-4 h-4" style={{ color: "#00b0fc" }} />
                <span>Change Password</span>
              </button>

              <div
                className="my-1"
                style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}
              />

              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onLogout();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
                style={{ color: "#fca5a5" }}
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
