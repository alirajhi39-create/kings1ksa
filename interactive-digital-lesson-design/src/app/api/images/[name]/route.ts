import { LESSON_IMAGES } from "@/lib/lesson-images";

export async function GET(
  _req: Request,
  context: { params: Promise<{ name: string }> }
) {
  const { name } = await context.params;
  const key = `/images/${name}`;
  const dataUrl = LESSON_IMAGES[key] || LESSON_IMAGES["/images/masmak.jpg"];
  const base64 = dataUrl.replace(/^data:image\/\w+;base64,/, "");
  const buffer = Buffer.from(base64, "base64");

  return new Response(buffer, {
    status: 200,
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
