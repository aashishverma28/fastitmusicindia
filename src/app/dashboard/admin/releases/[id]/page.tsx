import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import Link from "next/link";
import {
  ArrowLeft,
  Music,
  CheckCircle2,
  Calendar,
  User,
  Building2,
  Tag,
  Disc,
  Download,
  Clock,
  ShieldCheck,
  BadgeCheck,
  AlertCircle,
} from "lucide-react";
import { formatDuration } from "@/lib/release-form";
import { getReleaseStatusMeta, RELEASE_REVIEW_PIPELINE } from "@/lib/release-status";
import AdminLiveReleaseTools from "@/components/admin/AdminLiveReleaseTools";

export const dynamic = "force-dynamic";

export default async function AdminReleaseDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ updated?: string; status?: string }>;
}) {
  const { id } = await params;
  const resolvedSearchParams = await searchParams;
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== "ADMIN") {
    redirect("/login");
  }

  const release = await prisma.release.findUnique({
    where: { id },
    include: {
      artist: true,
      label: true,
      tracks: {
        orderBy: { trackNumber: "asc" },
      },
      revenues: {
        orderBy: { createdAt: "desc" },
        include: {
          track: {
            select: {
              id: true,
              trackNumber: true,
              title: true,
            },
          },
        },
      },
    },
  });

  if (!release) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <h2 className="text-2xl font-bold text-white mb-2">Release Not Found</h2>
        <p className="text-white/40 mb-6">
          The requested release does not exist or has been deleted.
        </p>
        <Link href="/dashboard/admin/releases" className="btn-gradient px-6 py-2 rounded-xl">
          Back to Releases
        </Link>
      </div>
    );
  }

  const currentMeta = getReleaseStatusMeta(release.status);
  const pipelineIndex = RELEASE_REVIEW_PIPELINE.indexOf(
    release.status === "UNDER_REVIEW" ? "UNDER_PROCESS" : (release.status as any)
  );
  const showUpdatedBanner = resolvedSearchParams?.updated === "true";
  const updatedMeta = resolvedSearchParams?.status
    ? getReleaseStatusMeta(resolvedSearchParams.status)
    : currentMeta;

  const stageActions = [
    {
      status: "UNDER_PROCESS",
      label: "Under Process",
      hint: "Audio & metadata inspection active",
      buttonClass:
        "bg-yellow-500/15 text-yellow-400 border border-yellow-500/30 hover:bg-yellow-500 hover:text-black",
    },
    {
      status: "VERIFIED",
      label: "Verified",
      hint: "Credits, rights & .wav QC verified",
      buttonClass:
        "bg-cyan-400/15 text-cyan-300 border border-cyan-400/30 hover:bg-cyan-400 hover:text-black",
    },
    {
      status: "APPROVED",
      label: "Approve Release",
      hint: "Ready for global DSP distribution",
      buttonClass: "btn-gradient text-black shadow-lg shadow-primary/20",
    },
    {
      status: "LIVE",
      label: "Mark Live",
      hint: "Published live on streaming stores",
      buttonClass:
        "bg-green-500/15 text-green-400 border border-green-500/30 hover:bg-green-500 hover:text-black",
    },
  ];

  return (
    <div className="space-y-8 pb-20">
      {showUpdatedBanner && (
        <div className="p-4 rounded-2xl bg-green-500/10 border border-green-500/20 flex items-center gap-3 text-green-400 text-sm font-bold">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          Release status updated to <span className="uppercase">{updatedMeta.label}</span>.
        </div>
      )}

      {/* Header & Back Button */}
      <div className="flex items-center gap-4">
        <Link
          href="/dashboard/admin/releases"
          className="w-10 h-10 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-3xl font-black font-display text-white tracking-tight italic">
            Release <span className="text-secondary">Review</span>
          </h1>
          <p className="text-white/40 text-sm font-sans tracking-tight">
            Evaluate audio masters, credits, and metadata across review stages.
          </p>
        </div>
      </div>

      {/* Review Pipeline Bar */}
      <div className="glass p-6 rounded-[2rem] border border-white/5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {RELEASE_REVIEW_PIPELINE.map((stage, idx) => {
            const meta = getReleaseStatusMeta(stage);
            const isCompleted = pipelineIndex > idx;
            const isCurrent = pipelineIndex === idx;
            return (
              <div key={stage} className="flex items-center gap-3 flex-1 min-w-[130px]">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black border transition-all ${
                    isCurrent
                      ? `${meta.badgeClass} ring-2 ring-white/20`
                      : isCompleted
                      ? "bg-green-500/20 text-green-400 border-green-500/30"
                      : "bg-white/5 text-white/30 border-white/10"
                  }`}
                >
                  {isCompleted ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-xs font-black uppercase tracking-wider truncate ${
                      isCurrent ? meta.textClass : isCompleted ? "text-white" : "text-white/30"
                    }`}
                  >
                    {meta.label}
                  </p>
                </div>
                {idx < RELEASE_REVIEW_PIPELINE.length - 1 && (
                  <div
                    className={`hidden md:block flex-1 h-px ${
                      isCompleted ? "bg-green-500/40" : "bg-white/10"
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Release Overview */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass p-8 rounded-[2.5rem] border border-white/5 flex flex-col md:flex-row gap-8">
            <div className="w-48 h-48 rounded-2xl bg-white/5 border border-white/10 overflow-hidden relative flex-shrink-0">
              {release.coverArtUrl ? (
                <img
                  src={release.coverArtUrl}
                  alt={release.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Music className="w-12 h-12 text-white/10 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
              )}
            </div>

            <div className="space-y-4 flex-grow">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-[10px] font-black px-3 py-1 rounded-full border bg-black/40 text-secondary border-secondary/20">
                    {release.type}
                  </span>
                  <span
                    className={`text-[10px] font-black px-3 py-1 rounded-full border uppercase tracking-wider ${currentMeta.badgeClass}`}
                  >
                    {currentMeta.label}
                  </span>
                </div>
                <h2 className="text-3xl font-black text-white">{release.title}</h2>
                {release.type === "Album" && release.albumTitle && (
                  <p className="text-sm font-bold text-primary mt-1 flex items-center gap-1.5">
                    <Disc className="w-4 h-4" /> Album: {release.albumTitle}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase text-white/30 flex items-center gap-1">
                    <User className="w-3 h-3" /> Account Artist
                  </p>
                  <p className="text-sm font-bold text-white">{release.artist.stageName}</p>
                </div>
                {release.label && (
                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase text-white/30 flex items-center gap-1">
                      <Building2 className="w-3 h-3" /> Label
                    </p>
                    <p className="text-sm font-bold text-white">{release.label.labelName}</p>
                  </div>
                )}
                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase text-white/30 flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> Release Date
                  </p>
                  <p className="text-sm font-bold text-white">
                    {new Date(release.releaseDate).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase text-white/30 flex items-center gap-1">
                    <Tag className="w-3 h-3" /> Genre & Language
                  </p>
                  <p className="text-sm font-bold text-white">
                    {release.genre} {release.subGenre ? `• ${release.subGenre}` : ""} •{" "}
                    {release.language}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase text-white/30 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> © Copyright Line
                  </p>
                  <p className="text-sm font-bold text-white">
                    © {release.copyrightYear} {release.copyrightHolder}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase text-white/30 flex items-center gap-1">
                    <BadgeCheck className="w-3 h-3" /> ℗ Phonographic Line
                  </p>
                  <p className="text-sm font-bold text-white">
                    {release.pLine ? `℗ ${release.copyrightYear} ${release.pLine}` : "Not provided"}
                  </p>
                </div>
              </div>

              {release.description && (
                <div className="mt-4 pt-4 border-t border-white/5">
                  <p className="text-[10px] font-black uppercase text-white/30 mb-2">
                    Description / Press Release
                  </p>
                  <p className="text-sm text-white/60 font-sans leading-relaxed">
                    {release.description}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Tracks, Credits & .wav Audio Masters */}
          <div className="glass rounded-[2.5rem] border border-white/5 overflow-hidden">
            <div className="p-6 border-b border-white/5 bg-white/[0.02] flex items-center justify-between">
              <h3 className="text-xl font-bold text-white italic flex items-center gap-2">
                <Music className="w-5 h-5 text-secondary" /> Tracks, Credits & Audio Masters
              </h3>
              <span className="text-xs font-bold text-white/40">
                {release.tracks.length} {release.tracks.length === 1 ? "Track" : "Tracks"}
              </span>
            </div>
            <div className="p-6 space-y-4">
              {release.tracks.length === 0 ? (
                <p className="text-white/40 text-center italic py-10">No tracks attached to this release.</p>
              ) : (
                release.tracks.map((track) => {
                  const isWavAudio =
                    typeof track.audioFileUrl === "string" &&
                    track.audioFileUrl.split("?")[0].toLowerCase().endsWith(".wav");

                  return (
                    <div
                      key={track.id}
                      className="p-5 rounded-2xl bg-black/30 border border-white/10 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <span className="w-7 h-7 rounded-lg bg-primary/15 text-primary text-xs font-black flex items-center justify-center">
                            {track.trackNumber}
                          </span>
                          <h4 className="text-base font-bold text-white">{track.title}</h4>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-mono text-white/40">
                            {formatDuration(track.duration)}
                          </span>
                          {track.audioFileUrl && isWavAudio && (
                            <a
                              href={track.audioFileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-bold text-white/70 flex items-center gap-1.5 transition-all"
                            >
                              <Download className="w-3.5 h-3.5" /> .wav
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                        <div>
                          <p className="text-[10px] font-black uppercase text-white/30">
                            Artist Name(s)
                          </p>
                          <p className="text-white/80 font-semibold mt-0.5">
                            {track.featuredArtists || release.artist.stageName}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-black uppercase text-white/30">
                            Writer / Lyricist
                          </p>
                          <p className="text-white/80 font-semibold mt-0.5">
                            {track.lyricist || "Not provided"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-black uppercase text-white/30">
                            Music Producer
                          </p>
                          <p className="text-white/80 font-semibold mt-0.5">
                            {track.producer || "Not provided"}
                          </p>
                        </div>
                        {track.composer && (
                          <div>
                            <p className="text-[10px] font-black uppercase text-white/30">Composer</p>
                            <p className="text-white/80 font-semibold mt-0.5">{track.composer}</p>
                          </div>
                        )}
                        {track.mixer && (
                          <div>
                            <p className="text-[10px] font-black uppercase text-white/30">
                              Mixing Engineer
                            </p>
                            <p className="text-white/80 font-semibold mt-0.5">{track.mixer}</p>
                          </div>
                        )}
                        {track.master && (
                          <div>
                            <p className="text-[10px] font-black uppercase text-white/30">
                              Mastering Engineer
                            </p>
                            <p className="text-white/80 font-semibold mt-0.5">{track.master}</p>
                          </div>
                        )}
                      </div>

                      {track.audioFileUrl && isWavAudio ? (
                        <audio controls src={track.audioFileUrl} className="w-full h-10" />
                      ) : track.audioFileUrl ? (
                        <a
                          href={track.audioFileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block text-xs text-primary underline break-all"
                        >
                          {track.audioFileUrl}
                        </a>
                      ) : (
                        <p className="text-xs text-white/40 italic">No audio file URL attached.</p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <AdminLiveReleaseTools
            releaseId={release.id}
            releaseStatus={release.status}
            spotifyUrl={release.spotifyUrl}
            appleMusicUrl={release.appleMusicUrl}
            ytMusicUrl={release.ytMusicUrl}
            jioSaavnUrl={release.jioSaavnUrl}
            isrc={release.isrc}
            upc={release.upc}
            smartlinkUrl={release.smartlinkUrl}
            tracks={release.tracks.map((t) => ({
              id: t.id,
              trackNumber: t.trackNumber,
              title: t.title,
            }))}
            initialRevenues={release.revenues.map((r) => ({
              id: r.id,
              platform: r.platform,
              period: r.period,
              streams: r.streams,
              revenueAmount: r.revenueAmount,
              currency: r.currency,
              track: r.track,
            }))}
          />
        </div>

        {/* Sidebar Status / Action Panel */}
        <div className="space-y-6">
          <div className="glass p-8 rounded-[2.5rem] border border-white/5 space-y-6">
            <div>
              <h3 className="text-xl font-bold text-white italic">Review Workflow</h3>
              <p className="text-sm text-white/40 font-sans mt-1">
                Move this Artist or Label release through Under Process, Verified, and Approved stages.
              </p>
            </div>

            <div className="space-y-4 pt-4 border-t border-white/5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest text-white/30">
                  Current Status
                </span>
                <span
                  className={`text-[10px] font-black px-3 py-1 rounded-full border uppercase tracking-wider ${currentMeta.badgeClass}`}
                >
                  {currentMeta.label}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest text-white/30">
                  Creator Editing
                </span>
                <span
                  className={`text-[10px] font-black px-3 py-1 rounded-full border uppercase tracking-wider ${
                    release.allowEdit
                      ? "bg-orange-500/10 text-orange-400 border-orange-500/20"
                      : "bg-white/5 text-white/50 border-white/10"
                  }`}
                >
                  {release.allowEdit ? "Unlocked (Update Requested)" : "Locked"}
                </span>
              </div>

              {release.adminFeedback && (
                <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-xs text-white/70 space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-widest text-white/40 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> Saved Feedback
                  </p>
                  <p>{release.adminFeedback}</p>
                </div>
              )}

              <div className="space-y-2.5">
                {stageActions.map((action) => {
                  const isCurrentStage = release.status === action.status;
                  return (
                    <form
                      key={action.status}
                      method="POST"
                      action={`/api/admin/releases/${release.id}/status`}
                      className="w-full"
                    >
                      <input type="hidden" name="status" value={action.status} />
                      <button
                        type="submit"
                        disabled={isCurrentStage}
                        className={`w-full py-3 px-4 rounded-xl font-bold text-sm transition-all flex items-center justify-between ${
                          isCurrentStage
                            ? "bg-white/5 border border-white/10 text-white/40 cursor-not-allowed"
                            : action.buttonClass
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          {action.status === "UNDER_PROCESS" && <Clock className="w-4 h-4" />}
                          {action.status === "VERIFIED" && <ShieldCheck className="w-4 h-4" />}
                          {action.status === "APPROVED" && <BadgeCheck className="w-4 h-4" />}
                          {action.status === "LIVE" && <CheckCircle2 className="w-4 h-4" />}
                          {action.label}
                        </span>
                        <span className="text-[10px] font-black uppercase tracking-wider opacity-75">
                          {isCurrentStage ? "Current" : "Set"}
                        </span>
                      </button>
                      <p className="text-[10px] text-white/30 px-1 mt-1">{action.hint}</p>
                    </form>
                  );
                })}
              </div>

              {release.status === "LIVE" && (
                <form
                  method="POST"
                  action={`/api/admin/releases/${release.id}/status`}
                  className="pt-2 border-t border-white/5"
                >
                  <input type="hidden" name="status" value="TAKEN_DOWN" />
                  <button
                    type="submit"
                    className="w-full bg-white/5 text-white/70 border border-white/10 py-2.5 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/20 transition-colors"
                  >
                    Take Down Release
                  </button>
                </form>
              )}

              <div className="pt-3 border-t border-white/5">
                <form
                  method="POST"
                  action={`/api/admin/releases/${release.id}/status`}
                  className="w-full space-y-3"
                >
                  <input type="hidden" name="status" value="CHANGES_REQUESTED" />
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-orange-400 px-1">
                      Ask Artist / Label to Update Details
                    </label>
                    <textarea
                      name="adminFeedback"
                      placeholder="Specify which details, credits, artwork, or .wav audio file need updating..."
                      className="w-full bg-black/40 border border-orange-500/20 rounded-xl p-3 text-xs text-white placeholder:text-white/15 focus:border-orange-400 outline-none h-20 resize-none"
                      required
                    ></textarea>
                  </div>
                  <button
                    type="submit"
                    className="w-full bg-orange-500/15 text-orange-300 border border-orange-500/30 py-3 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-orange-500 hover:text-black transition-colors"
                  >
                    Ask to Update &amp; Unlock Edit
                  </button>
                </form>
              </div>

              <div className="pt-3 border-t border-white/5">
                <form
                  method="POST"
                  action={`/api/admin/releases/${release.id}/status`}
                  className="w-full space-y-3"
                >
                  <input type="hidden" name="status" value="REJECTED" />
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/30 px-1">
                      Rejection Reason / Feedback
                    </label>
                    <textarea
                      name="adminFeedback"
                      placeholder="e.g. Artwork size too small, or .wav audio file corrupted..."
                      className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-xs text-white placeholder:text-white/10 focus:border-secondary/50 outline-none h-24 resize-none"
                      required
                    ></textarea>
                  </div>
                  <button
                    type="submit"
                    className="w-full bg-red-500/10 text-red-500 border border-red-500/20 py-3 rounded-xl font-bold text-sm hover:bg-red-500/20 transition-colors"
                  >
                    Reject / Request Changes
                  </button>
                </form>
              </div>
            </div>
          </div>

          <div className="glass p-8 rounded-[2.5rem] border border-white/5 space-y-4">
            <h3 className="text-lg font-bold text-white italic">Release Checklist</h3>
            <ul className="space-y-3 text-sm text-white/60">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-secondary" /> Master .wav audio uploaded
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-secondary" /> Artist names & credits verified
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-secondary" /> Copyright holder verified
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-secondary" /> Explicit content tagged properly
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
