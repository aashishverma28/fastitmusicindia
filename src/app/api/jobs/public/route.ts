import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getPublicApiHeaders } from "@/lib/cache-headers";

export const revalidate = 60;

export async function GET() {
  try {
    const jobs = await prisma.job.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ jobs }, { headers: getPublicApiHeaders() });
  } catch (error: any) {
    console.error("Error fetching public jobs:", error);
    return NextResponse.json({ error: "Failed to fetch jobs" }, { status: 500 });
  }
}
