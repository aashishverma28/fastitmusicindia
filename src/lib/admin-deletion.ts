/**
 * Shared role guard and transactional deletion helpers for Admin and Staff portals.
 * Because Prisma child tables (Tracks, Revenues, Tickets, Notifications, etc.) do not
 * all cascade automatically, these helpers remove dependent records in foreign-key order.
 */

export function canManageAccountsAndReleases(role?: string | null): boolean {
  return role === "ADMIN" || role === "SUB_ADMIN" || role === "EMPLOYEE";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function clearUserSharedRecordsTx(tx: any, userId: string): Promise<void> {
  await tx.serviceRequest.deleteMany({
    where: { requesterUserId: userId },
  });

  const userTickets = await tx.supportTicket.findMany({
    where: { userId },
    select: { id: true },
  });
  const ticketIds = userTickets.map((t: { id: string }) => t.id);

  await tx.ticketMessage.deleteMany({
    where: {
      OR: [
        { senderId: userId },
        ...(ticketIds.length > 0 ? [{ ticketId: { in: ticketIds } }] : []),
      ],
    },
  });

  if (ticketIds.length > 0) {
    await tx.supportTicket.deleteMany({
      where: { id: { in: ticketIds } },
    });
  }

  await tx.notification.deleteMany({ where: { userId } });
  await tx.payment.deleteMany({ where: { userId } });
}

/**
 * Deletes one or more uploaded Releases along with their Tracks, DistributionPlatform,
 * and Revenue records inside an active Prisma transaction.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function deleteReleasesTx(tx: any, releaseIds: string[]): Promise<number> {
  if (releaseIds.length === 0) return 0;

  const tracks = await tx.track.findMany({
    where: { releaseId: { in: releaseIds } },
    select: { id: true },
  });
  const trackIds = tracks.map((t: { id: string }) => t.id);

  await tx.revenue.deleteMany({
    where: {
      OR: [
        { releaseId: { in: releaseIds } },
        ...(trackIds.length > 0 ? [{ trackId: { in: trackIds } }] : []),
      ],
    },
  });

  await tx.distributionPlatform.deleteMany({
    where: { releaseId: { in: releaseIds } },
  });

  await tx.serviceRequest.updateMany({
    where: { releaseId: { in: releaseIds } },
    data: { releaseId: null },
  });

  if (trackIds.length > 0) {
    await tx.track.deleteMany({
      where: { id: { in: trackIds } },
    });
  }

  const deleted = await tx.release.deleteMany({
    where: { id: { in: releaseIds } },
  });

  return deleted.count;
}

/**
 * Permanently deletes an Artist User account, their ArtistProfile, all owned Releases,
 * and associated records inside an active Prisma transaction.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function deleteArtistAccountTx(tx: any, userId: string): Promise<void> {
  const artistProfile = await tx.artistProfile.findUnique({
    where: { userId },
    select: { id: true },
  });

  if (artistProfile) {
    const artistReleases = await tx.release.findMany({
      where: { artistId: artistProfile.id },
      select: { id: true },
    });
    const releaseIds = artistReleases.map((r: { id: string }) => r.id);

    await deleteReleasesTx(tx, releaseIds);

    await tx.revenue.deleteMany({ where: { artistId: artistProfile.id } });
    await tx.serviceRequest.deleteMany({ where: { artistId: artistProfile.id } });
    await tx.artistProfile.delete({ where: { id: artistProfile.id } });
  }

  await clearUserSharedRecordsTx(tx, userId);
  await tx.user.delete({ where: { id: userId } });
}

/**
 * Permanently deletes a Record Label User account, its LabelProfile, and Label-owned Releases.
 * By default detaches roster artists (`labelId: null`) unless `deleteRosterArtists` is true.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function deleteLabelAccountTx(
  tx: any,
  userId: string,
  deleteRosterArtists = false
): Promise<{ detachedArtists: number; deletedArtists: number }> {
  let detachedArtists = 0;
  let deletedArtists = 0;

  const labelProfile = await tx.labelProfile.findUnique({
    where: { userId },
    select: { id: true },
  });

  if (labelProfile) {
    if (deleteRosterArtists) {
      const roster = await tx.artistProfile.findMany({
        where: { labelId: labelProfile.id },
        select: { userId: true },
      });
      for (const member of roster) {
        await deleteArtistAccountTx(tx, member.userId);
        deletedArtists += 1;
      }
    } else {
      const detached = await tx.artistProfile.updateMany({
        where: { labelId: labelProfile.id },
        data: { labelId: null },
      });
      detachedArtists = detached.count;
    }

    const labelReleases = await tx.release.findMany({
      where: { labelId: labelProfile.id },
      select: { id: true },
    });
    const releaseIds = labelReleases.map((r: { id: string }) => r.id);

    await deleteReleasesTx(tx, releaseIds);

    await tx.revenue.deleteMany({ where: { labelId: labelProfile.id } });
    await tx.serviceRequest.deleteMany({ where: { labelId: labelProfile.id } });
    await tx.labelProfile.delete({ where: { id: labelProfile.id } });
  }

  await clearUserSharedRecordsTx(tx, userId);
  await tx.user.delete({ where: { id: userId } });

  return { detachedArtists, deletedArtists };
}
