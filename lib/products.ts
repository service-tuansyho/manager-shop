export const productCategories = ["Tops", "Bottoms", "Layers"] as const;

export type ProductCategory = (typeof productCategories)[number];

export type Product = {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  price: number;
  stock: number;
  image: string;
  imagePublicId?: string;
  alt: string;
  color: string;
  badge: string;
  description: string;
  sizes: string[];
  details: string[];
};

export function isProduct(value: unknown): value is Product {
  if (!value || typeof value !== "object") return false;
  const product = value as Record<string, unknown>;

  return (
    typeof product.id === "string" &&
    typeof product.sku === "string" &&
    typeof product.name === "string" &&
    productCategories.includes(product.category as ProductCategory) &&
    typeof product.price === "number" &&
    Number.isFinite(product.price) &&
    typeof product.stock === "number" &&
    Number.isInteger(product.stock) &&
    typeof product.image === "string" &&
    (product.imagePublicId === undefined ||
      typeof product.imagePublicId === "string") &&
    typeof product.alt === "string" &&
    typeof product.color === "string" &&
    typeof product.badge === "string" &&
    typeof product.description === "string" &&
    Array.isArray(product.sizes) &&
    product.sizes.every((size) => typeof size === "string") &&
    Array.isArray(product.details) &&
    product.details.every((detail) => typeof detail === "string")
  );
}

export function isProductList(value: unknown): value is Product[] {
  return Array.isArray(value) && value.every(isProduct);
}
