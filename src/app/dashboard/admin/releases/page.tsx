import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import AdminReleasesTable from "@/components/admin/AdminReleasesTable";
import { fetchSerializedAdminReleases } from "@/lib/admin-releases";

export const dynamic = "force-dynamic";

export default async function AdminReleasesPage() {
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== "ADMIN") {
    redirect("/login");
  }

  const serializedReleases = await fetchSerializedAdminReleases();

  return (
    <AdminReleasesTable
      releases={serializedReleases}
      detailBasePath="/dashboard/admin/releases"
    />
  );
}
