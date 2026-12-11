import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { Disc, Music, ExternalLink, Calendar, Globe, Headphones } from "lucide-react";
import { formatDuration } from "@/lib/release-form";

export const dynamic = "force-dynamic";

function toSpotifyEmbedUrl(spotifyUrl: string): string | null {
  try {
    const parsed = new URL(spotifyUrl);
    if (parsed.hostname !== "open.spotify.com") return null;
    const match = parsed.pathname.match(/\/(?:intl-[a-z-]+\/)?(track|album|playlist)\/([a-zA-Z0-9]+)/i);
    if (!match) return null;
    return `https://open.spotify.com/embed/${match[1].toLowerCase()}/${match[2]}`;
  } catch {
    return null;
  }
}

export default async function SmartlinkPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const release = await prisma.release.findUnique({
    where: { smartlinkSlug: slug },
    include: {
      artist: { select: { stageName: true } },
      label: { select: { labelName: true } },
      tracks: { orderBy: { trackNumber: "asc" } },
    },
  });

  if (!release || release.status !== "LIVE" || !release.spotifyUrl) {
    notFound();
  }

  const embedUrl = toSpotifyEmbedUrl(release.spotifyUrl);
  const storeButtons = [
    { name: "Spotify", url: release.spotifyUrl, primary: true },
    { name: "Apple Music", url: release.appleMusicUrl, primary: false },
    { name: "YouTube Music", url: release.ytMusicUrl, primary: false },
    { name: "JioSaavn", url: release.jioSaavnUrl, primary: false },
  ].filter((item): item is { name: string; url: string; primary: boolean } => Boolean(item.url));

  const mainArtistDisplay =
    release.tracks[0]?.featuredArtists || release.artist.stageName;

  return (
    <div className="min-h-screen bg-[#080809] text-white py-16 px-4 relative overflow-hidden">
      {release.coverArtUrl && (
        <div
          className="absolute inset-0 bg-cover bg-center opacity-20 blur-3xl scale-110 pointer-events-none"
          style={{ backgroundImage: `url(${release.coverArtUrl})` }}
        />
      )}

      <div className="max-w-xl mx-auto relative z-10 space-y-8">
        <div className="glass rounded-[2.5rem] border border-white/10 p-8 space-y-6 shadow-2xl bg-black/70 backdrop-blur-xl">
          {/* Artwork & Title */}
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="w-56 h-56 rounded-3xl overflow-hidden border-2 border-white/15 bg-white/5 shadow-2xl flex items-center justify-center">
              {release.coverArtUrl ? (
                <img
                  src={release.coverArtUrl}
                  alt={release.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Music className="w-16 h-16 text-white/20" />
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-primary/15 border border-primary/30 text-primary">
                  {release.type}
                </span>
                <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white/60">
                  {release.genre}
                </span>
              </div>
              <h1 className="text-3xl font-black tracking-tight text-white">
                {release.title}
              </h1>
              {release.type === "Album" && release.albumTitle && (
                <p className="text-xs font-bold text-primary flex items-center justify-center gap-1">
                  <Disc className="w-3.5 h-3.5" /> {release.albumTitle}
                </p>
              )}
              <p className="text-base font-bold text-white/80">{mainArtistDisplay}</p>
              <p className="text-xs text-white/40 flex items-center justify-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                {new Date(release.releaseDate).toLocaleDateString(undefined, {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
                {release.label ? ` • ${release.label.labelName}` : ""}
              </p>
            </div>
          </div>

          {/* Embedded Spotify Player */}
          {embedUrl && (
            <iframe
              src={embedUrl}
              width="100%"
              height="152"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              className="rounded-2xl border border-white/10"
              title={`${release.title} Spotify Player`}
            />
          )}

          {/* Streaming Platform Buttons */}
          <div className="space-y-3">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40 flex items-center justify-center gap-1.5">
              <Headphones className="w-3.5 h-3.5 text-primary" /> Choose Music Service
            </p>
            <div className="space-y-2.5">
              {storeButtons.map((store) => (
                <a
                  key={store.name}
                  href={store.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`w-full py-4 px-5 rounded-2xl font-black text-sm flex items-center justify-between transition-all ${
                    store.primary
                      ? "bg-[#1DB954] text-black hover:opacity-95 shadow-lg shadow-[#1DB954]/20"
                      : "bg-white/5 border border-white/10 text-white hover:border-primary/50 hover:bg-white/10"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Globe className="w-4 h-4" /> Listen on {store.name}
                  </span>
                  <ExternalLink className="w-4 h-4 opacity-75" />
                </a>
              ))}
            </div>
          </div>

          {/* Track Credits */}
          {release.tracks.length > 0 && (
            <div className="pt-4 border-t border-white/10 space-y-3">
              <p className="text-[10px] font-black uppercase tracking-widest text-white/30">
                Tracks &amp; Credits
              </p>
              <div className="space-y-2">
                {release.tracks.map((track) => (
                  <div
                    key={track.id}
                    className="p-3 rounded-xl bg-white/[0.03] border border-white/5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-bold text-white">
                      <span>
                        {track.trackNumber}. {track.title}
                      </span>
                      <span className="text-white/40 font-mono">{formatDuration(track.duration)}</span>
                    </div>
                    <p className="text-[11px] text-white/50">
                      {[
                        track.featuredArtists ? `Artist: ${track.featuredArtists}` : null,
                        track.lyricist ? `Writer: ${track.lyricist}` : null,
                        track.producer ? `Producer: ${track.producer}` : null,
                        track.composer ? `Composer: ${track.composer}` : null,
                      ]
                        .filter(Boolean)
                        .join(" • ")}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="text-center pt-2">
            <Link
              href="/"
              className="text-[10px] font-black uppercase tracking-widest text-white/30 hover:text-primary transition-colors"
            >
              Distributed via Fastit Music India
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
