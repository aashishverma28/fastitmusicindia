"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { creatorClient } from "@/data/creators/creatorClient";
import type {
  CreatorAccountDTO,
  DashboardOverviewDTO,
} from "@/data/creators/types";
import { Sidebar } from "./Sidebar";
import { TopHeader } from "./TopHeader";
import { ChangePasswordModal } from "./ChangePasswordModal";
import { isTabAllowedForRoles, type DashboardTabId } from "./roleStyles";
import { OverviewModule } from "../shared/OverviewModule";
import { CatalogModule } from "../shared/CatalogModule";
import { RoyaltiesModule } from "../shared/RoyaltiesModule";
import { PayoutsTaxModule } from "../shared/PayoutsTaxModule";
import { ContractsSplitsModule } from "../shared/ContractsSplitsModule";
import { IprsProfileModule } from "../shared/IprsProfileModule";
import { ProducerStudioModule } from "../roles/ProducerStudioModule";
import { ComposerVaultModule } from "../roles/ComposerVaultModule";
import { LyricistEditorModule } from "../roles/LyricistEditorModule";

export function DashboardShell() {
  const router = useRouter();
  const [account, setAccount] = useState<CreatorAccountDTO | null>(null);
  const [overview, setOverview] = useState<DashboardOverviewDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<DashboardTabId>("overview");
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [changePwOpen, setChangePwOpen] = useState(false);

  const refreshOverview = useCallback(async () => {
    const ov = await creatorClient.getOverview();
    setOverview(ov);
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const me = await creatorClient.getMe();
        if (!active) return;
        if (me.account.mustResetPassword) {
          router.replace("/creators/login");
          return;
        }
        setAccount(me.account);
        const ov = await creatorClient.getOverview();
        if (!active) return;
        setOverview(ov);
      } catch {
        if (active) {
          router.replace("/creators/login");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    bootstrap();
    return () => {
      active = false;
    };
  }, [router]);

  const handleSelectTab = (tab: DashboardTabId) => {
    if (account && isTabAllowedForRoles(tab, account.roles)) {
      setActiveTab(tab);
    }
  };

  const handleMarkNotificationRead = async (id?: number) => {
    try {
      await creatorClient.markNotificationRead(id);
      setOverview((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          notifications: prev.notifications.map((n) =>
            id === undefined || n.id === id ? { ...n, isRead: true } : n
          ),
        };
      });
    } catch {
      // Ignore transient UI error
    }
  };

  const handleLogout = async () => {
    await creatorClient.logout().catch(() => {});
    router.replace("/creators/login");
  };

  if (loading || !account || !overview) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3">
        <Loader2
          className="w-8 h-8 animate-spin"
          style={{ color: "#f00a88" }}
        />
        <p
          className="text-xs font-mono uppercase tracking-widest"
          style={{ color: "rgba(255,255,255,0.6)" }}
        >
          Loading Fastit Creator Workspace...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex relative overflow-x-hidden">
      <Sidebar
        account={account}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        isDesktopCollapsed={isDesktopCollapsed}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        onLogout={handleLogout}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <TopHeader
          account={account}
          notifications={overview.notifications}
          searchIndex={overview.globalSearchIndex}
          isDesktopCollapsed={isDesktopCollapsed}
          onToggleDesktopCollapse={() => setIsDesktopCollapsed((v) => !v)}
          onOpenMobileMenu={() => setIsMobileOpen(true)}
          onSelectTab={handleSelectTab}
          onMarkNotificationRead={handleMarkNotificationRead}
          onOpenChangePassword={() => setChangePwOpen(true)}
          onLogout={handleLogout}
        />

        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeTab === "overview" && (
            <OverviewModule
              account={account}
              overview={overview}
              onSelectTab={handleSelectTab}
            />
          )}
          {activeTab === "catalog" && (
            <CatalogModule account={account} onActivity={refreshOverview} />
          )}
          {activeTab === "royalties" && <RoyaltiesModule />}
          {activeTab === "payouts" && (
            <PayoutsTaxModule
              account={account}
              onAccountUpdated={(updated) => {
                setAccount(updated);
                refreshOverview();
              }}
            />
          )}
          {activeTab === "contracts" && (
            <ContractsSplitsModule onActivity={refreshOverview} />
          )}
          {activeTab === "iprs" && (
            <IprsProfileModule
              onUpdated={() => {
                creatorClient.getMe().then((r) => setAccount(r.account)).catch(() => {});
                refreshOverview();
              }}
            />
          )}
          {activeTab === "producer" &&
            account.roles.includes("producer") && (
              <ProducerStudioModule onActivity={refreshOverview} />
            )}
          {(activeTab === "composer-vault" || activeTab === "composer-sync") &&
            account.roles.includes("composer") && (
              <ComposerVaultModule
                initialSection={
                  activeTab === "composer-sync" ? "briefs" : "vault"
                }
                onActivity={refreshOverview}
              />
            )}
          {activeTab === "lyricist" &&
            account.roles.includes("lyricist") && (
              <LyricistEditorModule onActivity={refreshOverview} />
            )}
        </main>
      </div>

      <ChangePasswordModal
        open={changePwOpen}
        onClose={() => setChangePwOpen(false)}
      />
    </div>
  );
}
