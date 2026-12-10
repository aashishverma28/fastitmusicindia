import crypto from "crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getAuthenticatedCreator } from "@/data/creators/authSession";

export const dynamic = "force-dynamic";

const ALLOWED_CATEGORIES = new Set([
  "deliverables",
  "compositions",
  "lyrics",
  "clearance",
]);

export async function POST(req: Request) {
  try {
    const auth = await getAuthenticatedCreator();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: "Supabase storage environment variables are not configured." },
        { status: 500 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const rawCategory = String(formData.get("category") ?? "deliverables");
    const category = ALLOWED_CATEGORIES.has(rawCategory)
      ? rawCategory
      : "deliverables";

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Please attach a valid file to upload." },
        { status: 400 }
      );
    }

    const maxBytes = 100 * 1024 * 1024;
    if (file.size > maxBytes) {
      return NextResponse.json(
        { error: "File exceeds the 100 MB upload limit." },
        { status: 400 }
      );
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const objectPath = `${auth.account.creatorCode}/${category}/${crypto.randomUUID()}-${safeName}`;
    const arrayBuffer = await file.arrayBuffer();

    const supabase = createClient(supabaseUrl, supabaseKey);
    const { error } = await supabase.storage
      .from("creator-assets")
      .upload(objectPath, arrayBuffer, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });

    if (error) {
      return NextResponse.json(
        { error: `Storage upload failed: ${error.message}` },
        { status: 500 }
      );
    }

    const { data: publicData } = supabase.storage
      .from("creator-assets")
      .getPublicUrl(objectPath);

    return NextResponse.json(
      {
        storagePath: publicData.publicUrl,
        fileSizeBytes: file.size,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[CREATORS_STORAGE_UPLOAD_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to upload file to Supabase Storage." },
      { status: 500 }
    );
  }
}
