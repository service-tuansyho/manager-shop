import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  CloudinaryConfigurationError,
  CloudinaryImageValidationError,
  deleteCloudinaryImage,
  listCloudinaryImages,
  uploadImageToCloudinary,
} from "@/lib/cloudinary";
import { isLocalSameOriginRequest } from "@/lib/local-request";
import { isProductList } from "@/lib/products";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const managerProductsFile = path.join(process.cwd(), "content/products.json");
const maxFormBytes = 10 * 1024 * 1024 + 64 * 1024;
const managedFolderPrefix = "manager-shop/products/";

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function cloudinaryErrorResponse(error: unknown, action: string) {
  console.error(`Cloudinary ${action} failed.`, error);
  const message =
    error instanceof Error ? error.message : `Cloudinary ${action} failed.`;
  const status =
    error instanceof CloudinaryConfigurationError
      ? 503
      : error instanceof CloudinaryImageValidationError
        ? 400
        : 502;
  return Response.json({ error: message }, { status });
}

export async function GET(request: Request) {
  const cursor = new URL(request.url).searchParams.get("cursor");
  if (cursor && cursor.length > 2048) {
    return Response.json({ error: "Image page cursor is invalid." }, { status: 400 });
  }

  try {
    const page = await listCloudinaryImages(cursor);
    return Response.json(page, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return cloudinaryErrorResponse(error, "image listing");
  }
}

export async function POST(request: Request) {
  if (!isLocalSameOriginRequest(request)) {
    return Response.json(
      { error: "Images can only be uploaded from the local manager app." },
      { status: 403 },
    );
  }
  if (!request.headers.get("content-type")?.includes("multipart/form-data")) {
    return Response.json(
      { error: "Upload an image using multipart form data." },
      { status: 415 },
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > maxFormBytes) {
    return Response.json({ error: "Image must be 10 MB or smaller." }, { status: 413 });
  }

  let file: File;
  try {
    const formData = await request.formData();
    const value = formData.get("file");
    if (typeof File === "undefined" || !(value instanceof File)) {
      return Response.json({ error: "Choose an image file to upload." }, { status: 400 });
    }
    file = value;
  } catch {
    return Response.json({ error: "The image upload could not be read." }, { status: 400 });
  }

  try {
    const image = await uploadImageToCloudinary(file);
    return Response.json(image, { status: 201 });
  } catch (error) {
    return cloudinaryErrorResponse(error, "image upload");
  }
}

export async function DELETE(request: Request) {
  if (!isLocalSameOriginRequest(request)) {
    return Response.json(
      { error: "Images can only be managed from the local manager app." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Image details are not valid JSON." }, { status: 400 });
  }
  if (!isRecord(body) || typeof body.publicId !== "string") {
    return Response.json({ error: "Choose an image to delete." }, { status: 400 });
  }
  const publicId = body.publicId;
  const secureUrl = typeof body.secureUrl === "string" ? body.secureUrl : "";
  if (!publicId.startsWith(managedFolderPrefix)) {
    return Response.json(
      { error: "Only images in the managed product folder can be deleted." },
      { status: 400 },
    );
  }

  let normalizedSecureUrl = "";
  try {
    const imageUrl = new URL(secureUrl);
    if (imageUrl.protocol !== "https:" || imageUrl.hostname !== "res.cloudinary.com") {
      return Response.json({ error: "Image URL is invalid." }, { status: 400 });
    }
    normalizedSecureUrl = imageUrl.toString();
  } catch {
    return Response.json({ error: "Image URL is invalid." }, { status: 400 });
  }

  try {
    const rawProducts = await readFile(managerProductsFile, "utf8");
    const products: unknown = JSON.parse(rawProducts);
    if (!isProductList(products)) {
      throw new Error("The manager product catalog has an invalid format.");
    }
    if (
      products.some(
        (product) =>
          product.imagePublicId === publicId ||
          product.image === normalizedSecureUrl,
      )
    ) {
      return Response.json(
        { error: "This image is used by a product. Change that product image before deleting it." },
        { status: 409 },
      );
    }
  } catch (error) {
    console.error("Could not check product image references before deletion.", error);
    return Response.json(
      { error: "Could not verify whether a product uses this image." },
      { status: 500 },
    );
  }

  try {
    await deleteCloudinaryImage(publicId);
    return Response.json({ deleted: true, publicId });
  } catch (error) {
    return cloudinaryErrorResponse(error, "image deletion");
  }
}
