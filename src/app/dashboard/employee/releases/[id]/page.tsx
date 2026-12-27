import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import Link from "next/link";
import { fetchAdminReleaseDetail } from "@/lib/admin-releases";
import ReleaseDetailView from "@/components/admin/ReleaseDetailView";

export const dynamic = "force-dynamic";

export default async function EmployeeReleaseDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ updated?: string; status?: string }>;
}) {
  const { id } = await params;
  const resolvedSearchParams = await searchParams;
  const session = await getServerSession(authOptions);

  if (!session || (session.user.role !== "EMPLOYEE" && session.user.role !== "ADMIN")) {
    redirect("/staff/login");
  }

  const release = await fetchAdminReleaseDetail(id);

  if (!release) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <h2 className="text-2xl font-bold text-white mb-2">Release Not Found</h2>
        <p className="text-white/40 mb-6">
          The requested release does not exist or has been deleted.
        </p>
        <Link href="/dashboard/employee/releases" className="btn-gradient px-6 py-2 rounded-xl">
          Back to Releases
        </Link>
      </div>
    );
  }

  return (
    <ReleaseDetailView
      release={release}
      basePath="/dashboard/employee/releases"
      showUpdatedBanner={resolvedSearchParams?.updated === "true"}
      updatedStatus={resolvedSearchParams?.status}
    />
  );
}
