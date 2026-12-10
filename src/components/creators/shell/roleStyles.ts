import type { CreatorRole } from "@/data/creators/types";

export const ROLE_META: Record<
  CreatorRole,
  {
    label: string;
    color: string;
    bg: string;
    border: string;
  }
> = {
  producer: {
    label: "Producer",
    color: "#f00a88",
    bg: "rgba(240, 10, 136, 0.12)",
    border: "rgba(240, 10, 136, 0.35)",
  },
  composer: {
    label: "Composer",
    color: "#ffc301",
    bg: "rgba(255, 195, 1, 0.12)",
    border: "rgba(255, 195, 1, 0.35)",
  },
  lyricist: {
    label: "Lyricist",
    color: "#00b0fc",
    bg: "rgba(0, 176, 252, 0.12)",
    border: "rgba(0, 176, 252, 0.35)",
  },
};

export type DashboardTabId =
  | "overview"
  | "catalog"
  | "royalties"
  | "payouts"
  | "contracts"
  | "iprs"
  | "producer"
  | "composer-vault"
  | "composer-sync"
  | "lyricist";

export function isTabAllowedForRoles(
  tab: DashboardTabId,
  roles: CreatorRole[]
): boolean {
  if (tab === "producer") return roles.includes("producer");
  if (tab === "composer-vault" || tab === "composer-sync") {
    return roles.includes("composer");
  }
  if (tab === "lyricist") return roles.includes("lyricist");
  return true;
}
