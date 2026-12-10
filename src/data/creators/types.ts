export type CreatorRole = "producer" | "composer" | "lyricist";

export type TrackStatus = "In Production" | "Mastering" | "Scheduled" | "Live";
export type RoyaltyStream = "master" | "publishing" | "sync";
export type DspPlatform =
  | "Spotify"
  | "Apple Music"
  | "YouTube Music"
  | "JioSaavn"
  | "Gaana"
  | "Wynk";

export interface CreatorAccountDTO {
  id: number;
  creatorCode: string;
  email: string;
  fullName: string;
  stageName: string | null;
  phone?: string | null;
  roles: CreatorRole[];
  mustResetPassword: boolean;
  status: "active" | "inactive";
  iprsMemberId: string | null;
  ipiCaeNumber: string | null;
  kycStatus: "pending" | "submitted" | "verified" | "rejected";
  panNumberMasked: string | null;
  gstin: string | null;
  bankAccountHolder: string | null;
  bankAccountNumberMasked: string | null;
  ifscCode: string | null;
  upiId: string | null;
  bankName: string | null;
  lastLoginAt: string | null;
}

export interface AdminCreatorAccountDTO extends CreatorAccountDTO {
  phone: string | null;
  createdByAdminEmail: string;
  createdByLabel: "Founder" | "Co-Founder" | "Admin";
  createdAt: string;
}

export interface CreatorNotificationDTO {
  id: number;
  category: string;
  title: string;
  body: string;
  targetTab: string;
  isRead: boolean;
  createdAt: string;
}

export interface ActivityLogDTO {
  id: number;
  actionType: string;
  summary: string;
  createdAt: string;
}

export interface ActionRequiredItemDTO {
  id: string;
  title: string;
  description: string;
  severity: "high" | "medium";
  targetTab: string;
  actionLabel: string;
}

export interface CatalogTrackDTO {
  id: number;
  title: string;
  primaryArtist: string;
  language: string;
  status: TrackStatus;
  isrc: string | null;
  iswc: string | null;
  cLine: string;
  pLine: string;
  creditedRoles: CreatorRole[];
  dspLinks: {
    spotify: string | null;
    appleMusic: string | null;
    youtubeMusic: string | null;
    jiosaavn: string | null;
    gaana: string | null;
    wynk: string | null;
  };
  audioPreviewUrl: string | null;
  releaseDate: string | null;
}

export interface CreditDiscrepancyDTO {
  id: number;
  trackId: number;
  trackTitle: string;
  claimedRole: string;
  description: string;
  status: string;
  createdAt: string;
}

export interface RoyaltyDspAggregate {
  platform: DspPlatform;
  amountInr: number;
  streams: number;
}

export interface RoyaltyMonthPoint {
  periodMonth: string;
  Spotify: number;
  "Apple Music": number;
  "YouTube Music": number;
  JioSaavn: number;
  Gaana: number;
  Wynk: number;
  totalInr: number;
}

export interface RoyaltyStatementDTO {
  id: number;
  periodLabel: string;
  periodType: "monthly" | "quarterly";
  totalInr: number;
  tdsDeductedInr: number;
  netPayableInr: number;
  statementUrl: string | null;
  issuedAt: string;
}

export interface AdvanceRecoupmentDTO {
  id: number;
  title: string;
  advanceAmountInr: number;
  recoupedInr: number;
  status: "recouping" | "recouped";
}

export interface RoyaltiesPayloadDTO {
  totalsByStream: Record<RoyaltyStream, number>;
  dspBreakdown: Record<RoyaltyStream, RoyaltyDspAggregate[]>;
  monthlySeries: Record<RoyaltyStream, RoyaltyMonthPoint[]>;
  statements: RoyaltyStatementDTO[];
  advances: AdvanceRecoupmentDTO[];
}

export interface PayoutRequestDTO {
  id: number;
  amountInr: number;
  payoutMethod: "NEFT" | "IMPS" | "UPI";
  destinationMasked: string;
  tdsInr: number;
  netAmountInr: number;
  status: "requested" | "processing" | "paid" | "rejected";
  utrReference: string | null;
  requestedAt: string;
  processedAt: string | null;
}

export interface TdsSummaryDTO {
  id: number;
  financialYear: string;
  quarter: string;
  sectionCode: string;
  grossInr: number;
  tdsRate: number;
  tdsDeductedInr: number;
  certificateStatus: string;
}

export interface PayoutsPayloadDTO {
  payableBalanceInr: number;
  lifetimeRoyaltiesInr: number;
  minimumThresholdInr: number;
  payouts: PayoutRequestDTO[];
  tdsSummaries: TdsSummaryDTO[];
}

export interface SplitSheetShareDTO {
  id: number;
  creatorId: number | null;
  contributorName: string;
  role: string;
  percentage: number;
  approvalStatus: "pending" | "approved" | "disputed";
  disputeReason: string | null;
  respondedAt: string | null;
  isCurrentUser: boolean;
}

export interface SplitSheetDTO {
  id: number;
  trackId: number;
  trackTitle: string;
  isrc: string | null;
  title: string;
  createdAt: string;
  shares: SplitSheetShareDTO[];
}

export interface SignedAgreementDTO {
  id: number;
  trackId: number | null;
  trackTitle: string | null;
  title: string;
  agreementType: "Producer Agreement" | "Publishing Deal" | "Work-for-Hire";
  effectiveDate: string;
  filePath: string | null;
  status: "signed" | "pending_signature";
}

export interface ContractsPayloadDTO {
  splitSheets: SplitSheetDTO[];
  agreements: SignedAgreementDTO[];
}

export interface IprsRegistrationDTO {
  id: number;
  trackId: number;
  trackTitle: string;
  isrc: string | null;
  iswc: string | null;
  iprsWorkId: string | null;
  registrationStatus: "Registered" | "Pending" | "Action Needed";
  updatedAt: string;
}

export interface IprsPayloadDTO {
  iprsMemberId: string | null;
  ipiCaeNumber: string | null;
  registrations: IprsRegistrationDTO[];
}

export interface ProducerDeliverableDTO {
  id: number;
  trackId: number | null;
  trackTitle: string | null;
  title: string;
  assetType: "WAV Master" | "Stems" | "Instrumental";
  versionLabel: string;
  sampleRate: string;
  bitDepth: string;
  lufs: number | null;
  storagePath: string;
  fileSizeBytes: number;
  createdAt: string;
}

export interface AudioQcItemDTO {
  id: number;
  deliverableId: number | null;
  trackId: number | null;
  checkKey: string;
  label: string;
  specTarget: string;
  isPassed: boolean;
  sampleClearanceRequired: boolean;
  sampleClearanceNotes: string | null;
  clearanceDocPath: string | null;
  updatedAt: string;
}

export interface TimestampNoteDTO {
  id: number;
  deliverableId: number | null;
  trackId: number | null;
  authorName: string;
  authorRole: string;
  timestampSeconds: number;
  note: string;
  isResolved: boolean;
  creatorReply: string | null;
  createdAt: string;
}

export interface ProducerStudioPayloadDTO {
  deliverables: ProducerDeliverableDTO[];
  qcItems: AudioQcItemDTO[];
  timestampNotes: TimestampNoteDTO[];
  tracks: { id: number; title: string; audioPreviewUrl: string | null }[];
}

export interface ComposerAssetDTO {
  id: number;
  trackId: number | null;
  trackTitle: string | null;
  title: string;
  assetKind: "Melody Demo" | "Vocal Guide" | "MIDI" | "Chord Sheet";
  versionLabel: string;
  bpm: number | null;
  musicalKey: string | null;
  storagePath: string;
  createdAt: string;
}

export interface SyncBriefDTO {
  id: number;
  title: string;
  briefType: "Film" | "OTT" | "Ad";
  clientProject: string;
  language: string;
  moodTags: string[];
  budgetInr: number;
  deadline: string | null;
  description: string;
  status: "open" | "closed";
  myPitchStatus: string | null;
}

export interface SyncPitchDTO {
  id: number;
  briefId: number;
  briefTitle: string;
  assetId: number | null;
  assetTitle: string | null;
  pitchNote: string;
  status: "submitted" | "shortlisted" | "selected" | "declined";
  createdAt: string;
}

export interface ComposerStudioPayloadDTO {
  assets: ComposerAssetDTO[];
  briefs: SyncBriefDTO[];
  pitches: SyncPitchDTO[];
  tracks: { id: number; title: string }[];
}

export interface LyricVersionDTO {
  id: number;
  versionNumber: number;
  lyricsUtf8: string;
  lrcContent: string;
  changeSummary: string | null;
  createdAt: string;
}

export interface LyricCommentDTO {
  id: number;
  lineNumber: number;
  lineExcerpt: string | null;
  reviewerName: string;
  comment: string;
  status: "open" | "resolved";
  createdAt: string;
}

export interface LyricWorkDTO {
  id: number;
  trackId: number | null;
  trackTitle: string | null;
  title: string;
  scriptLanguage: "Assamese" | "Bengali" | "Hindi" | "Romanised";
  currentVersion: number;
  lyricsUtf8: string;
  lrcContent: string;
  approvalStatus: "draft" | "submitted" | "revision_requested" | "approved";
  updatedAt: string;
  versions: LyricVersionDTO[];
  comments: LyricCommentDTO[];
}

export interface LyricistStudioPayloadDTO {
  works: LyricWorkDTO[];
  tracks: { id: number; title: string }[];
}

export interface DashboardOverviewDTO {
  kpis: {
    lifetimeRoyaltiesInr: number;
    payableBalanceInr: number;
    activeProjects: number;
    liveReleases: number;
  };
  actionRequired: ActionRequiredItemDTO[];
  recentActivity: ActivityLogDTO[];
  notifications: CreatorNotificationDTO[];
  globalSearchIndex: {
    id: string;
    label: string;
    sublabel: string;
    targetTab: string;
    kind: "track" | "contract" | "statement";
  }[];
}
