import { randomUUID } from "node:crypto";
import {
  mkdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import {
  isProductList,
  productCategories,
  type Product,
  type ProductCategory,
} from "@/lib/products";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const managerProductsFile = path.join(process.cwd(), "content/products.json");
const shopProductsFile = path.resolve(
  process.cwd(),
  "../shop/src/content/products.json",
);

let writeQueue: Promise<void> = Promise.resolve();

function serializeWrite<T>(operation: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(operation, operation);
  writeQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

async function readProducts(): Promise<Product[]> {
  const raw = await readFile(managerProductsFile, "utf8");
  const products: unknown = JSON.parse(raw);
  if (!isProductList(products)) {
    throw new Error("The manager product catalog has an invalid format.");
  }
  return products;
}

async function writeProductFiles(products: Product[]): Promise<void> {
  await Promise.all([
    mkdir(path.dirname(managerProductsFile), { recursive: true }),
    mkdir(path.dirname(shopProductsFile), { recursive: true }),
  ]);
  const previousManagerContent = await readFile(managerProductsFile, "utf8");
  const content = `${JSON.stringify(products, null, 2)}\n`;
  const managerTemporaryFile = `${managerProductsFile}.${randomUUID()}.tmp`;
  const shopTemporaryFile = `${shopProductsFile}.${randomUUID()}.tmp`;
  let managerReplaced = false;

  try {
    await Promise.all(
      [
        writeFile(managerTemporaryFile, content, { encoding: "utf8", flag: "wx" }),
        writeFile(shopTemporaryFile, content, { encoding: "utf8", flag: "wx" }),
      ],
    );

    await rename(managerTemporaryFile, managerProductsFile);
    managerReplaced = true;
    await rename(shopTemporaryFile, shopProductsFile);
  } catch (error) {
    const rollbackErrors: unknown[] = [];
    if (managerReplaced) {
      const rollbackFile = `${managerProductsFile}.${randomUUID()}.rollback`;
      try {
        await writeFile(rollbackFile, previousManagerContent, {
          encoding: "utf8",
          flag: "wx",
        });
        await rename(rollbackFile, managerProductsFile);
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
        await rm(rollbackFile, { force: true });
      }
    }
    if (rollbackErrors.length > 0) {
      throw new AggregateError(
        [error, ...rollbackErrors],
        "Product save failed and one or more catalog files could not be restored.",
      );
    }
    throw error;
  } finally {
    await Promise.all(
      [
        rm(managerTemporaryFile, { force: true }),
        rm(shopTemporaryFile, { force: true }),
      ],
    );
  }
}

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isLocalSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  try {
    const requestUrl = new URL(request.url);
    const originUrl = new URL(origin);
    const requestHost = request.headers.get("host");
    if (!requestHost) return false;
    const hostUrl = new URL(`${requestUrl.protocol}//${requestHost}`);
    const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);
    return (
      localHosts.has(hostUrl.hostname) &&
      originUrl.origin === hostUrl.origin
    );
  } catch {
    return false;
  }
}

function validateInput(value: unknown):
  | { input: { name: string; category: ProductCategory; price: number; stock: number; color: string; image: string; description: string } }
  | { error: string } {
  if (!isRecord(value)) return { error: "Product data must be an object." };

  const name = typeof value.name === "string" ? value.name.trim() : "";
  const category = value.category;
  const price = value.price;
  const stock = value.stock;
  const color =
    typeof value.color === "string" ? value.color.trim().slice(0, 60) : "";
  const image =
    typeof value.image === "string" && value.image.trim()
      ? value.image.trim()
      : "/images/image-placeholder.png";
  const description =
    typeof value.description === "string"
      ? value.description.trim().slice(0, 2000)
      : "";

  if (!name || name.length > 120) {
    return { error: "Product name is required and must be 120 characters or fewer." };
  }
  if (
    typeof category !== "string" ||
    !productCategories.includes(category as ProductCategory)
  ) {
    return { error: "Choose Tops, Bottoms, or Layers for the product category." };
  }
  if (typeof price !== "number" || !Number.isFinite(price) || price < 0 || price > 1000000) {
    return { error: "Enter a valid product price between 0 and 1,000,000." };
  }
  if (typeof stock !== "number" || !Number.isInteger(stock) || stock < 0 || stock > 10000000) {
    return { error: "Enter a whole-number stock quantity between 0 and 10,000,000." };
  }
  if (image.length > 2048) return { error: "Image URL is too long." };
  if (!image.startsWith("/images/")) {
    try {
      const parsedImage = new URL(image);
      if (parsedImage.protocol !== "https:" && parsedImage.protocol !== "http:") {
        return { error: "Image URL must use HTTP or HTTPS." };
      }
    } catch {
      return { error: "Enter a valid image URL." };
    }
  }

  return {
    input: {
      name,
      category: category as ProductCategory,
      price,
      stock,
      color: color || "Natural",
      image,
      description: description || `${name}, made for everyday wear.`,
    },
  };
}

export async function GET() {
  try {
    const products = await readProducts();
    return Response.json(products, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Could not read the manager product catalog.", error);
    return Response.json(
      { error: "Could not load the product catalog. Check content/products.json." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  if (!isLocalSameOriginRequest(request)) {
    return Response.json(
      { error: "Product files can only be updated from the local manager app." },
      { status: 403 },
    );
  }

  if (!request.headers.get("content-type")?.includes("application/json")) {
    return Response.json(
      { error: "Send product details as JSON." },
      { status: 415 },
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 16_384) {
    return Response.json({ error: "Product details are too large." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Product details are not valid JSON." }, { status: 400 });
  }

  const validated = validateInput(body);
  if ("error" in validated) {
    return Response.json({ error: validated.error }, { status: 400 });
  }

  try {
    const products = await serializeWrite(async () => {
      const currentProducts = await readProducts();
      const baseId = slugify(validated.input.name) || "product";
      let id = baseId;
      let suffix = 2;
      while (currentProducts.some((product) => product.id === id)) {
        id = `${baseId}-${suffix}`;
        suffix += 1;
      }

      const product: Product = {
        ...validated.input,
        id,
        sku: `APP-${String(currentProducts.length + 1).padStart(3, "0")}`,
        alt: validated.input.name,
        badge: "",
        sizes:
          validated.input.category === "Bottoms"
            ? ["24", "26", "28", "30", "32"]
            : ["XS", "S", "M", "L", "XL"],
        details: ["Designed for everyday wear", "See product label for care instructions"],
      };
      const nextProducts = [product, ...currentProducts];
      await writeProductFiles(nextProducts);
      return nextProducts;
    });

    return Response.json(products, { status: 201 });
  } catch (error) {
    console.error("Could not save product to both content catalogs.", error);
    return Response.json(
      {
        error:
          "Could not save the product to both folders. Check write permissions and try again.",
      },
      { status: 500 },
    );
  }
}
