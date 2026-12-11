/**
 * Shared ReleaseStatus definitions, labels, badge classes, and pipeline order
 * across Admin, Artist, and Label release workflows.
 */

export type ReleaseStatusValue =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_PROCESS"
  | "UNDER_REVIEW"
  | "VERIFIED"
  | "APPROVED"
  | "LIVE"
  | "CHANGES_REQUESTED"
  | "REJECTED"
  | "TAKEN_DOWN";

export const VALID_RELEASE_STATUSES: readonly ReleaseStatusValue[] = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_PROCESS",
  "UNDER_REVIEW",
  "VERIFIED",
  "APPROVED",
  "LIVE",
  "CHANGES_REQUESTED",
  "REJECTED",
  "TAKEN_DOWN",
] as const;

export const RELEASE_REVIEW_PIPELINE: readonly ReleaseStatusValue[] = [
  "SUBMITTED",
  "UNDER_PROCESS",
  "VERIFIED",
  "APPROVED",
  "LIVE",
] as const;

export interface ReleaseStatusMeta {
  value: ReleaseStatusValue;
  label: string;
  badgeClass: string;
  textClass: string;
  dotClass: string;
  description: string;
}

export const RELEASE_STATUS_META: Record<ReleaseStatusValue, ReleaseStatusMeta> = {
  DRAFT: {
    value: "DRAFT",
    label: "Draft",
    badgeClass: "bg-white/5 text-white/50 border-white/10",
    textClass: "text-white/50",
    dotClass: "bg-white/40",
    description: "Saved as draft and not yet submitted.",
  },
  SUBMITTED: {
    value: "SUBMITTED",
    label: "Submitted",
    badgeClass: "bg-blue-400/10 text-blue-400 border-blue-400/20",
    textClass: "text-blue-400",
    dotClass: "bg-blue-400",
    description: "Queued for initial Admin inspection.",
  },
  UNDER_PROCESS: {
    value: "UNDER_PROCESS",
    label: "Under Process",
    badgeClass: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    textClass: "text-yellow-400",
    dotClass: "bg-yellow-400",
    description: "Audio masters, artwork, and metadata are currently being processed.",
  },
  UNDER_REVIEW: {
    value: "UNDER_REVIEW",
    label: "Under Review",
    badgeClass: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
    textClass: "text-yellow-500",
    dotClass: "bg-yellow-500",
    description: "Currently under review by the distribution desk.",
  },
  VERIFIED: {
    value: "VERIFIED",
    label: "Verified",
    badgeClass: "bg-cyan-400/10 text-cyan-400 border-cyan-400/20",
    textClass: "text-cyan-400",
    dotClass: "bg-cyan-400",
    description: "Audio quality, credits, and rights verification passed.",
  },
  APPROVED: {
    value: "APPROVED",
    label: "Approved",
    badgeClass: "bg-emerald-400/10 text-emerald-400 border-emerald-400/20",
    textClass: "text-emerald-400",
    dotClass: "bg-emerald-400",
    description: "Approved by Admin and ready for DSP distribution.",
  },
  LIVE: {
    value: "LIVE",
    label: "Live",
    badgeClass: "bg-green-500/10 text-green-400 border-green-500/20",
    textClass: "text-green-400",
    dotClass: "bg-green-400",
    description: "Published live across streaming platforms.",
  },
  CHANGES_REQUESTED: {
    value: "CHANGES_REQUESTED",
    label: "Update Requested",
    badgeClass: "bg-orange-500/10 text-orange-400 border-orange-500/20",
    textClass: "text-orange-400",
    dotClass: "bg-orange-400",
    description: "Admin requested updates. Editing is unlocked for the creator.",
  },
  REJECTED: {
    value: "REJECTED",
    label: "Rejected",
    badgeClass: "bg-red-500/10 text-red-400 border-red-500/20",
    textClass: "text-red-500",
    dotClass: "bg-red-500",
    description: "Requires changes before resubmission.",
  },
  TAKEN_DOWN: {
    value: "TAKEN_DOWN",
    label: "Taken Down",
    badgeClass: "bg-red-500/10 text-red-400 border-red-500/20",
    textClass: "text-red-500",
    dotClass: "bg-red-500",
    description: "Removed from active distribution.",
  },
};

/**
 * Resolves metadata and badge styling safely for any ReleaseStatus value.
 */
export function getReleaseStatusMeta(status: string | null | undefined): ReleaseStatusMeta {
  if (status && status in RELEASE_STATUS_META) {
    return RELEASE_STATUS_META[status as ReleaseStatusValue];
  }
  return {
    value: "SUBMITTED",
    label: (status || "UNKNOWN").replaceAll("_", " "),
    badgeClass: "bg-white/5 text-white/40 border-white/10",
    textClass: "text-white/40",
    dotClass: "bg-white/40",
    description: "",
  };
}

/**
 * Formats an internal notification message when Admin updates a release status.
 */
export function buildReleaseStatusNotification(
  releaseTitle: string,
  status: ReleaseStatusValue,
  adminFeedback?: string | null
): { title: string; message: string } {
  const meta = RELEASE_STATUS_META[status];
  const note = adminFeedback ? ` Note: ${adminFeedback}` : "";

  switch (status) {
    case "UNDER_PROCESS":
      return {
        title: "Release Under Process",
        message: `"${releaseTitle}" is now Under Process for audio and metadata review.${note}`,
      };
    case "VERIFIED":
      return {
        title: "Release Verified",
        message: `"${releaseTitle}" passed verification (audio & credits verified) and is awaiting final approval.${note}`,
      };
    case "APPROVED":
      return {
        title: "Release Approved",
        message: `Congratulations! "${releaseTitle}" has been Approved for distribution.${note}`,
      };
    case "LIVE":
      return {
        title: "Release Live",
        message: `"${releaseTitle}" is now Live across streaming platforms!`,
      };
    case "CHANGES_REQUESTED":
      return {
        title: "Release Update Requested",
        message: `Admin asked you to update details for "${releaseTitle}". Editing is now unlocked.${note}`,
      };
    case "REJECTED":
      return {
        title: "Release Needs Changes",
        message: `"${releaseTitle}" was Rejected.${note || " Please review feedback and resubmit."}`,
      };
    default:
      return {
        title: `Release Status: ${meta.label}`,
        message: `"${releaseTitle}" status updated to ${meta.label}.${note}`,
      };
  }
}
