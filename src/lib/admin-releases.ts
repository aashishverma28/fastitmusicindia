import { prisma } from "@/lib/db";
import type { AdminReleaseItem } from "@/components/admin/AdminReleasesTable";

/**
 * Fetches all uploaded Artist & Label releases serialized for Admin and Staff tables.
 */
export async function fetchSerializedAdminReleases(): Promise<AdminReleaseItem[]> {
  const releases = await prisma.release.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      artist: {
        include: {
          user: {
            select: {
              email: true,
              username: true,
            },
          },
        },
      },
      label: {
        include: {
          user: {
            select: {
              email: true,
              username: true,
            },
          },
        },
      },
    },
  });

  return releases.map((rel) => ({
    id: rel.id,
    title: rel.title,
    type: rel.type,
    albumTitle: rel.albumTitle,
    genre: rel.genre,
    isrc: rel.isrc,
    status: rel.status,
    coverArtUrl: rel.coverArtUrl,
    createdAt: rel.createdAt.toISOString(),
    artist: {
      stageName: rel.artist.stageName,
      user: {
        email: rel.artist.user.email,
        username: rel.artist.user.username,
      },
    },
    label: rel.label
      ? {
          labelName: rel.label.labelName,
          user: {
            email: rel.label.user.email,
            username: rel.label.user.username,
          },
        }
      : null,
  }));
}

/**
 * Fetches a full uploaded Release record (with artist, label, tracks, revenues) for review/deletion.
 */
export async function fetchAdminReleaseDetail(id: string) {
  return prisma.release.findUnique({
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
}
