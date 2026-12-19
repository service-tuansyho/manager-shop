import { createHash } from "node:crypto";

const imageFolder = "manager-shop/products";
const maxImageBytes = 10 * 1024 * 1024;
const allowedImageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

export type CloudinaryImage = {
  publicId: string;
  secureUrl: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
  createdAt: string;
};

export type CloudinaryImagePage = {
  images: CloudinaryImage[];
  nextCursor: string | null;
};

export class CloudinaryConfigurationError extends Error {}
export class CloudinaryImageValidationError extends Error {}
export class CloudinaryServiceError extends Error {}

type CloudinaryConfig = {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
};

function getCloudinaryConfig(): CloudinaryConfig {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new CloudinaryConfigurationError(
      "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.",
    );
  }
  if (!/^[A-Za-z0-9_-]+$/.test(cloudName)) {
    throw new CloudinaryConfigurationError("CLOUDINARY_CLOUD_NAME is invalid.");
  }
  return { cloudName, apiKey, apiSecret };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function cloudinaryMessage(value: unknown): string {
  return isRecord(value) &&
    isRecord(value.error) &&
    typeof value.error.message === "string"
    ? value.error.message
    : "Cloudinary returned an unsuccessful response.";
}

async function readCloudinaryResponse(response: Response): Promise<unknown> {
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new CloudinaryServiceError(
      "Cloudinary returned an unreadable response.",
    );
  }
  if (!response.ok) {
    throw new CloudinaryServiceError(cloudinaryMessage(result));
  }
  return result;
}

function mapCloudinaryImage(value: unknown): CloudinaryImage {
  if (
    !isRecord(value) ||
    typeof value.public_id !== "string" ||
    typeof value.secure_url !== "string" ||
    typeof value.width !== "number" ||
    typeof value.height !== "number" ||
    typeof value.format !== "string" ||
    typeof value.bytes !== "number" ||
    typeof value.created_at !== "string"
  ) {
    throw new CloudinaryServiceError(
      "Cloudinary returned an image with invalid metadata.",
    );
  }
  const url = new URL(value.secure_url);
  if (
    url.protocol !== "https:" ||
    url.hostname !== "res.cloudinary.com" ||
    !value.public_id.startsWith(`${imageFolder}/`)
  ) {
    throw new CloudinaryServiceError(
      "Cloudinary returned an image outside the managed product folder.",
    );
  }
  return {
    publicId: value.public_id,
    secureUrl: url.toString(),
    width: value.width,
    height: value.height,
    format: value.format,
    bytes: value.bytes,
    createdAt: value.created_at,
  };
}

export async function uploadImageToCloudinary(
  file: File,
): Promise<CloudinaryImage> {
  if (file.size === 0 || file.size > maxImageBytes) {
    throw new CloudinaryImageValidationError(
      "Choose an image smaller than 10 MB.",
    );
  }
  if (!allowedImageTypes.has(file.type)) {
    throw new CloudinaryImageValidationError(
      "Use a JPG, PNG, WebP, AVIF, or GIF image.",
    );
  }

  const config = getCloudinaryConfig();
  const timestamp = Math.floor(Date.now() / 1000);
  const signatureBase = `folder=${imageFolder}&timestamp=${timestamp}${config.apiSecret}`;
  const signature = createHash("sha1").update(signatureBase).digest("hex");
  const formData = new FormData();
  formData.set("file", file, file.name);
  formData.set("api_key", config.apiKey);
  formData.set("timestamp", String(timestamp));
  formData.set("folder", imageFolder);
  formData.set("signature", signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
    { method: "POST", body: formData },
  );
  const result = await readCloudinaryResponse(response);
  return mapCloudinaryImage(result);
}

export async function listCloudinaryImages(
  cursor: string | null,
): Promise<CloudinaryImagePage> {
  const config = getCloudinaryConfig();
  const url = new URL(
    `https://api.cloudinary.com/v1_1/${config.cloudName}/resources/image/upload`,
  );
  url.searchParams.set("prefix", `${imageFolder}/`);
  url.searchParams.set("max_results", "50");
  url.searchParams.set(
    "fields",
    "public_id,secure_url,width,height,format,bytes,created_at",
  );
  if (cursor) url.searchParams.set("next_cursor", cursor);

  const response = await fetch(url, {
    headers: {
      Authorization: `Basic ${Buffer.from(
        `${config.apiKey}:${config.apiSecret}`,
      ).toString("base64")}`,
    },
    cache: "no-store",
  });
  const result = await readCloudinaryResponse(response);
  if (!isRecord(result) || !Array.isArray(result.resources)) {
    throw new CloudinaryServiceError(
      "Cloudinary returned an invalid image list.",
    );
  }

  return {
    images: result.resources.map(mapCloudinaryImage),
    nextCursor:
      typeof result.next_cursor === "string" ? result.next_cursor : null,
  };
}

export async function deleteCloudinaryImage(
  publicId: string,
): Promise<void> {
  const config = getCloudinaryConfig();
  if (
    !publicId.startsWith(`${imageFolder}/`) ||
    publicId.includes("..") ||
    publicId.length > 255
  ) {
    throw new CloudinaryImageValidationError(
      "Choose an image from the managed product folder.",
    );
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signatureBase = `public_id=${publicId}&timestamp=${timestamp}${config.apiSecret}`;
  const signature = createHash("sha1").update(signatureBase).digest("hex");
  const formData = new FormData();
  formData.set("public_id", publicId);
  formData.set("timestamp", String(timestamp));
  formData.set("api_key", config.apiKey);
  formData.set("signature", signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${config.cloudName}/image/destroy`,
    { method: "POST", body: formData },
  );
  const result = await readCloudinaryResponse(response);
  if (!isRecord(result) || result.result !== "ok") {
    throw new CloudinaryServiceError("Cloudinary did not delete the image.");
  }
}
