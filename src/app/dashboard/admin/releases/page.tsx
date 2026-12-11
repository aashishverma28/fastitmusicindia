import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import AdminReleasesTable, { AdminReleaseItem } from "@/components/admin/AdminReleasesTable";

export const dynamic = "force-dynamic";

export default async function AdminReleasesPage() {
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== "ADMIN") {
    redirect("/login");
  }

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

  const serializedReleases: AdminReleaseItem[] = releases.map((rel) => ({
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

  return <AdminReleasesTable releases={serializedReleases} />;
}
