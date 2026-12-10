import type {
  CatalogTrackDTO,
  ComposerStudioPayloadDTO,
  ContractsPayloadDTO,
  CreatorAccountDTO,
  CreditDiscrepancyDTO,
  DashboardOverviewDTO,
  IprsPayloadDTO,
  LyricistStudioPayloadDTO,
  PayoutsPayloadDTO,
  ProducerStudioPayloadDTO,
  RoyaltiesPayloadDTO,
} from "./types";

async function apiRequest<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const isFormData =
    typeof FormData !== "undefined" && options?.body instanceof FormData;

  const res = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: isFormData
      ? options?.headers
      : {
          "Content-Type": "application/json",
          ...(options?.headers || {}),
        },
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof json?.error === "string"
        ? json.error
        : `Request failed (${res.status})`;
    const err = new Error(message) as Error & { status?: number; code?: string };
    err.status = res.status;
    err.code = json?.code;
    throw err;
  }
  return json as T;
}

export const creatorClient = {
  login: (payload: {
    identifier: string;
    password: string;
    rememberMe: boolean;
  }) =>
    apiRequest<{
      account: CreatorAccountDTO;
      mustResetPassword: boolean;
    }>("/api/creators/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  completeFirstReset: (payload: {
    newPassword: string;
    confirmPassword: string;
  }) =>
    apiRequest<{ account: CreatorAccountDTO }>(
      "/api/creators/auth/complete-first-reset",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  forgotPassword: (identifier: string) =>
    apiRequest<{ message: string }>("/api/creators/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ identifier }),
    }),

  changePassword: (payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) =>
    apiRequest<{ message: string }>("/api/creators/auth/change-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  logout: () =>
    apiRequest<{ success: boolean }>("/api/creators/auth/logout", {
      method: "POST",
    }),

  getMe: () =>
    apiRequest<{ account: CreatorAccountDTO }>("/api/creators/auth/me"),

  getOverview: () =>
    apiRequest<DashboardOverviewDTO>("/api/creators/dashboard"),

  markNotificationRead: (notificationId?: number) =>
    apiRequest<{ success: boolean }>("/api/creators/notifications", {
      method: "PATCH",
      body: JSON.stringify({ notificationId }),
    }),

  getCatalog: () =>
    apiRequest<{
      tracks: CatalogTrackDTO[];
      discrepancies: CreditDiscrepancyDTO[];
    }>("/api/creators/catalog"),

  reportDiscrepancy: (payload: {
    trackId: number;
    claimedRole: string;
    description: string;
  }) =>
    apiRequest<{ discrepancy: CreditDiscrepancyDTO }>("/api/creators/catalog", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getRoyalties: () =>
    apiRequest<RoyaltiesPayloadDTO>("/api/creators/royalties"),

  getPayouts: () => apiRequest<PayoutsPayloadDTO>("/api/creators/payouts"),

  requestPayout: (payload: {
    amountInr: number;
    payoutMethod: "NEFT" | "IMPS" | "UPI";
  }) =>
    apiRequest<{ success: boolean; message: string }>("/api/creators/payouts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateBankKyc: (payload: {
    bankAccountHolder: string;
    bankName: string;
    bankAccountNumber?: string;
    ifscCode: string;
    upiId: string;
    panNumber?: string;
    gstin?: string;
  }) =>
    apiRequest<{ account: CreatorAccountDTO }>("/api/creators/payouts", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  getContracts: () =>
    apiRequest<ContractsPayloadDTO>("/api/creators/contracts"),

  respondToSplitShare: (payload: {
    shareId: number;
    action: "approved" | "disputed";
    disputeReason?: string;
  }) =>
    apiRequest<{ success: boolean }>("/api/creators/contracts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getIprs: () => apiRequest<IprsPayloadDTO>("/api/creators/iprs"),

  updateIprsProfile: (payload: {
    iprsMemberId: string;
    ipiCaeNumber: string;
  }) =>
    apiRequest<{ success: boolean }>("/api/creators/iprs", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  uploadStudioFile: (file: File, category: string) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("category", category);
    return apiRequest<{ storagePath: string; fileSizeBytes: number }>(
      "/api/creators/storage/upload",
      {
        method: "POST",
        body: formData,
      }
    );
  },

  getProducerStudio: () =>
    apiRequest<ProducerStudioPayloadDTO>("/api/creators/studio/producer"),

  createDeliverable: (payload: {
    trackId: number | null;
    title: string;
    assetType: "WAV Master" | "Stems" | "Instrumental";
    versionLabel: string;
    sampleRate: string;
    bitDepth: string;
    lufs: number;
    storagePath: string;
    fileSizeBytes: number;
  }) =>
    apiRequest<{ success: boolean }>("/api/creators/studio/producer", {
      method: "POST",
      body: JSON.stringify({ action: "create_deliverable", ...payload }),
    }),

  toggleQcItem: (payload: {
    qcItemId: number;
    isPassed: boolean;
    sampleClearanceRequired?: boolean;
    sampleClearanceNotes?: string;
  }) =>
    apiRequest<{ success: boolean }>("/api/creators/studio/producer", {
      method: "POST",
      body: JSON.stringify({ action: "update_qc", ...payload }),
    }),

  addTimestampNote: (payload: {
    deliverableId: number | null;
    trackId: number | null;
    timestampSeconds: number;
    note: string;
  }) =>
    apiRequest<{ success: boolean }>("/api/creators/studio/producer", {
      method: "POST",
      body: JSON.stringify({ action: "add_note", ...payload }),
    }),

  replyTimestampNote: (payload: {
    noteId: number;
    creatorReply: string;
    isResolved: boolean;
  }) =>
    apiRequest<{ success: boolean }>("/api/creators/studio/producer", {
      method: "POST",
      body: JSON.stringify({ action: "reply_note", ...payload }),
    }),

  getComposerStudio: () =>
    apiRequest<ComposerStudioPayloadDTO>("/api/creators/studio/composer"),

  createComposerAsset: (payload: {
    trackId: number | null;
    title: string;
    assetKind: "Melody Demo" | "Vocal Guide" | "MIDI" | "Chord Sheet";
    versionLabel: string;
    bpm: number | null;
    musicalKey: string | null;
    storagePath: string;
  }) =>
    apiRequest<{ success: boolean }>("/api/creators/studio/composer", {
      method: "POST",
      body: JSON.stringify({ action: "create_asset", ...payload }),
    }),

  submitSyncPitch: (payload: {
    briefId: number;
    assetId: number | null;
    pitchNote: string;
  }) =>
    apiRequest<{ success: boolean }>("/api/creators/studio/composer", {
      method: "POST",
      body: JSON.stringify({ action: "submit_pitch", ...payload }),
    }),

  getLyricistStudio: () =>
    apiRequest<LyricistStudioPayloadDTO>("/api/creators/studio/lyricist"),

  saveLyricWork: (payload: {
    workId?: number;
    trackId?: number | null;
    title: string;
    scriptLanguage: "Assamese" | "Bengali" | "Hindi" | "Romanised";
    lyricsUtf8: string;
    lrcContent: string;
    changeSummary: string;
    approvalStatus?: "draft" | "submitted";
  }) =>
    apiRequest<{ success: boolean; workId: number }>(
      "/api/creators/studio/lyricist",
      {
        method: "POST",
        body: JSON.stringify({ action: "save_work", ...payload }),
      }
    ),

  resolveLyricComment: (commentId: number, status: "open" | "resolved") =>
    apiRequest<{ success: boolean }>("/api/creators/studio/lyricist", {
      method: "POST",
      body: JSON.stringify({ action: "resolve_comment", commentId, status }),
    }),
};
