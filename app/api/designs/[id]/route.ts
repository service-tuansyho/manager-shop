import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import { isLocalSameOriginRequest } from "@/lib/local-request";
import { designIdPattern } from "@/lib/designs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const designsDirectory = path.join(process.cwd(), "content/designs");

function isValidId(id: string): boolean {
  return designIdPattern.test(id);
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isValidId(id)) {
    return Response.json({ error: "Design not found." }, { status: 404 });
  }
  try {
    const image = await readFile(path.join(designsDirectory, `${id}.png`));
    return new Response(new Uint8Array(image), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return Response.json({ error: "Design not found." }, { status: 404 });
    }
    console.error("Could not read saved product design.", error);
    return Response.json({ error: "Could not read this design." }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isLocalSameOriginRequest(request)) {
    return Response.json(
      { error: "Designs can only be removed from the local manager app." },
      { status: 403 },
    );
  }
  const { id } = await context.params;
  if (!isValidId(id)) {
    return Response.json({ error: "Design not found." }, { status: 404 });
  }

  try {
    await Promise.all([
      rm(path.join(designsDirectory, `${id}.png`)),
      rm(path.join(designsDirectory, `${id}.json`)),
    ]);
    return Response.json({ deleted: true, id });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return Response.json({ error: "Design not found." }, { status: 404 });
    }
    console.error("Could not delete saved product design.", error);
    return Response.json({ error: "Could not delete this design." }, { status: 500 });
  }
}
