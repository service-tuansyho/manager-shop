import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { isLocalSameOriginRequest } from "@/lib/local-request";
import {
  maxDesignDimension,
  maxDesignImageBytes,
  isSavedDesign,
  type SavedDesign,
} from "@/lib/designs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const designsDirectory = path.join(process.cwd(), "content/designs");
const maxFormBytes = maxDesignImageBytes + 16 * 1024;
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function getPngDimensions(data: Buffer): { width: number; height: number } | null {
  if (
    data.length < 24 ||
    !data.subarray(0, pngSignature.length).equals(pngSignature) ||
    data.toString("ascii", 12, 16) !== "IHDR"
  ) {
    return null;
  }
  const width = data.readUInt32BE(16);
  const height = data.readUInt32BE(20);
  if (
    width === 0 ||
    height === 0 ||
    width > maxDesignDimension ||
    height > maxDesignDimension
  ) {
    return null;
  }
  return { width, height };
}

async function listSavedDesigns(): Promise<SavedDesign[]> {
  await mkdir(designsDirectory, { recursive: true });
  const files = await readdir(designsDirectory);
  const designs = await Promise.all(
    files
      .filter((file) => file.endsWith(".json"))
      .map(async (file) => {
        const content = await readFile(path.join(designsDirectory, file), "utf8");
        const value: unknown = JSON.parse(content);
        if (!isSavedDesign(value) || value.id !== file.slice(0, -".json".length)) {
          throw new Error(`Saved design metadata is invalid: ${file}`);
        }
        return value;
      }),
  );
  return designs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function GET() {
  try {
    return Response.json(await listSavedDesigns(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Could not read saved product designs.", error);
    return Response.json(
      { error: "Could not load saved designs." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  if (!isLocalSameOriginRequest(request)) {
    return Response.json(
      { error: "Designs can only be saved from the local manager app." },
      { status: 403 },
    );
  }
  if (!request.headers.get("content-type")?.includes("multipart/form-data")) {
    return Response.json(
      { error: "Send the design as multipart form data." },
      { status: 415 },
    );
  }
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > maxFormBytes) {
    return Response.json({ error: "Design PNG must be 8 MB or smaller." }, { status: 413 });
  }

  let name = "";
  let image: File;
  try {
    const formData = await request.formData();
    const rawName = formData.get("name");
    const file = formData.get("image");
    name = typeof rawName === "string" ? rawName.trim().slice(0, 100) : "";
    if (typeof File === "undefined" || !(file instanceof File)) {
      return Response.json({ error: "Choose a design image to save." }, { status: 400 });
    }
    image = file;
  } catch {
    return Response.json({ error: "Design data could not be read." }, { status: 400 });
  }

  if (!name) {
    return Response.json({ error: "Enter a name for this design." }, { status: 400 });
  }
  if (image.size === 0 || image.size > maxDesignImageBytes) {
    return Response.json({ error: "Design PNG must be between 1 byte and 8 MB." }, { status: 400 });
  }
  if (image.type !== "image/png") {
    return Response.json({ error: "Designs must be saved as PNG images." }, { status: 400 });
  }

  try {
    const data = Buffer.from(await image.arrayBuffer());
    const dimensions = getPngDimensions(data);
    if (!dimensions) {
      return Response.json(
        { error: `Use a valid PNG no larger than ${maxDesignDimension} × ${maxDesignDimension}.` },
        { status: 400 },
      );
    }

    await mkdir(designsDirectory, { recursive: true });
    const id = randomUUID();
    const createdAt = new Date().toISOString();
    const design: SavedDesign = {
      id,
      name,
      createdAt,
      bytes: data.byteLength,
      ...dimensions,
    };
    const imagePath = path.join(designsDirectory, `${id}.png`);
    const metadataPath = path.join(designsDirectory, `${id}.json`);
    await writeFile(imagePath, data, { flag: "wx" });
    try {
      await writeFile(metadataPath, `${JSON.stringify(design, null, 2)}\n`, {
        flag: "wx",
      });
    } catch (error) {
      await rm(imagePath, { force: true });
      throw error;
    }
    return Response.json(design, { status: 201 });
  } catch (error) {
    console.error("Could not save product design.", error);
    return Response.json({ error: "Could not save this design." }, { status: 500 });
  }
}
