import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { CreatorCredentialsManager } from "@/components/admin/creator-credentials/CreatorCredentialsManager";

export default async function AdminCreatorCredentialsPage() {
  const session = await getServerSession(authOptions);

  if (
    !session?.user ||
    (session.user.role !== "ADMIN" && session.user.role !== "SUB_ADMIN")
  ) {
    redirect("/login");
  }

  return <CreatorCredentialsManager />;
}
