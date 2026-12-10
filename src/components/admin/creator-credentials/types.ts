import type {
  AdminCreatorAccountDTO,
  CreatorRole,
} from "@/data/creators/types";

export const ROLE_OPTIONS: {
  id: CreatorRole;
  label: string;
  shortLabel: string;
  color: string;
  bg: string;
  border: string;
}[] = [
  {
    id: "producer",
    label: "Music Producer",
    shortLabel: "Producer",
    color: "#f00a88",
    bg: "rgba(240, 10, 136, 0.14)",
    border: "rgba(240, 10, 136, 0.35)",
  },
  {
    id: "composer",
    label: "Composer",
    shortLabel: "Composer",
    color: "#ffc301",
    bg: "rgba(255, 195, 1, 0.14)",
    border: "rgba(255, 195, 1, 0.35)",
  },
  {
    id: "lyricist",
    label: "Lyricist",
    shortLabel: "Lyricist",
    color: "#00b0fc",
    bg: "rgba(0, 176, 252, 0.14)",
    border: "rgba(0, 176, 252, 0.35)",
  },
];

export interface HandoffCredentialsPayload {
  account: AdminCreatorAccountDTO;
  temporaryPassword: string;
  mode: "created" | "reset";
}

function secureRandomIndex(max: number): number {
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0] % max;
  }
  return Math.floor(Math.random() * max);
}

export function generateClientTempPassword(length: number = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*?";
  const all = upper + lower + digits + symbols;

  const chars = [
    upper[secureRandomIndex(upper.length)],
    lower[secureRandomIndex(lower.length)],
    digits[secureRandomIndex(digits.length)],
    symbols[secureRandomIndex(symbols.length)],
  ];

  while (chars.length < length) {
    chars.push(all[secureRandomIndex(all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = secureRandomIndex(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join("");
}

export function formatWhatsAppOnboardingMessage(params: {
  email: string;
  creatorCode: string;
  temporaryPassword: string;
}): string {
  return [
    "Welcome to Fastit Music India Creator Portal. Your login credentials have been created:",
    "Portal: https://www.fastitmusic.in/creators/login",
    `Email / ID: ${params.email} / ${params.creatorCode}`,
    `Temporary Password: ${params.temporaryPassword}`,
    "(You will be asked to set a new password on your first login.)",
  ].join("\n");
}

export function getAccountStatusCategory(
  account: AdminCreatorAccountDTO
): "Suspended" | "Pending First Login" | "Active" {
  if (account.status !== "active") return "Suspended";
  if (account.mustResetPassword) return "Pending First Login";
  return "Active";
}
