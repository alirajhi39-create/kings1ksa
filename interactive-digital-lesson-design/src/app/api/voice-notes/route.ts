import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { voiceNotes } from "@/db/schema";
import { ensureDb } from "@/db/ensure";

export async function GET(req: Request) {
  await ensureDb();
  const url = new URL(req.url);
  const publishedOnly = url.searchParams.get("published") === "1";
  const rows = publishedOnly
    ? await db.select().from(voiceNotes).where(eq(voiceNotes.isPublished, true)).orderBy(desc(voiceNotes.createdAt))
    : await db.select().from(voiceNotes).orderBy(desc(voiceNotes.createdAt));
  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  await ensureDb();
  const body = await req.json();
  if (!body.title) return NextResponse.json({ error: "العنوان مطلوب" }, { status: 400 });
  const audio = body.audioData ? String(body.audioData) : null;
  if (audio && audio.length > 4_500_000) return NextResponse.json({ error: "التسجيل طويل جدًا" }, { status: 413 });
  const [row] = await db
    .insert(voiceNotes)
    .values({
      title: String(body.title).slice(0, 120),
      body: String(body.body || ""),
      targetSection: String(body.targetSection || "intro"),
      audioData: audio,
      isPublished: body.isPublished !== false,
    })
    .returning();
  return NextResponse.json(row, { status: 201 });
}

export async function PATCH(req: Request) {
  await ensureDb();
  const body = await req.json();
  const patch: Partial<typeof voiceNotes.$inferInsert> = {};
  if (body.isPublished !== undefined) patch.isPublished = !!body.isPublished;
  if (body.title !== undefined) patch.title = String(body.title).slice(0, 120);
  if (body.body !== undefined) patch.body = String(body.body);
  if (body.targetSection !== undefined) patch.targetSection = String(body.targetSection);
  if (body.audioData !== undefined) patch.audioData = body.audioData ? String(body.audioData) : null;
  const [row] = await db
    .update(voiceNotes)
    .set(patch)
    .where(eq(voiceNotes.id, Number(body.id)))
    .returning();
  return NextResponse.json(row);
}

export async function DELETE(req: Request) {
  await ensureDb();
  const url = new URL(req.url);
  const id = Number(url.searchParams.get("id"));
  await db.delete(voiceNotes).where(eq(voiceNotes.id, id));
  return NextResponse.json({ ok: true });
}
