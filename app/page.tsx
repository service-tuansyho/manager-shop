"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  isProductList,
  productCategories,
  type Product,
  type ProductCategory,
} from "@/lib/products";
import {
  isSavedDesign,
  isSavedDesignList,
  type SavedDesign,
} from "@/lib/designs";

type OrderStatus = "Processing" | "Shipped" | "Delivered";

type Order = {
  id: string;
  customer: string;
  email: string;
  date: string;
  items: OrderItem[];
  totalCents: number;
  status: OrderStatus;
  initials: string;
  color: string;
  shippingAddress: Record<string, string> | null;
};

type OrderItem = {
  productId: string;
  name: string;
  size: string;
  quantity: number;
  unitPriceCents: number;
};

type ManagedImage = {
  publicId: string;
  secureUrl: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
  createdAt: string;
};

type ManagedImagePage = {
  images: ManagedImage[];
  nextCursor: string | null;
};

const productTones = ["peach", "lavender", "mint", "blue", "yellow"];
const allowedImageTypes = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];
const maxDesignerImageBytes = 10 * 1024 * 1024;
const designerBackgrounds = ["#f1e9dc", "#e4ece5", "#e5e9f4", "#f0e2e0", "#25283a"];
const designerAccents = ["#6f79df", "#bd795b", "#5a8b70", "#c4849b", "#e2b96f"];

type DesignerPalette = {
  background: string;
  accent: string;
};

function drawProductArt(
  canvas: HTMLCanvasElement,
  title: string,
  subtitle: string,
  palette: DesignerPalette,
  imageUrl: string,
  image: HTMLImageElement | null,
) {
  const context = canvas.getContext("2d");
  if (!context) return;

  const width = 1200;
  const height = 1200;
  canvas.width = width;
  canvas.height = height;

  context.fillStyle = palette.background;
  context.fillRect(0, 0, width, height);

  const backgroundRgb = palette.background.match(/^#([0-9a-f]{6})$/i)?.[1];
  const backgroundLuminance = backgroundRgb
    ? (Number.parseInt(backgroundRgb.slice(0, 2), 16) * 299 +
        Number.parseInt(backgroundRgb.slice(2, 4), 16) * 587 +
        Number.parseInt(backgroundRgb.slice(4, 6), 16) * 114) /
      1000
    : 255;
  const isDark = backgroundLuminance < 130;
  const foreground = isDark ? "#fffaf2" : "#292b36";
  const quietForeground = isDark ? "#e5e1dc" : "#6e6c6a";
  const decor = context.createRadialGradient(930, 330, 10, 930, 330, 520);
  decor.addColorStop(0, `${palette.accent}48`);
  decor.addColorStop(1, `${palette.accent}00`);
  context.fillStyle = decor;
  context.fillRect(400, 0, 800, 850);

  context.fillStyle = foreground;
  context.font = "600 21px 'DM Sans', Arial, sans-serif";
  context.textAlign = "left";
  context.fillText("SUNDAY SUPPLY", 82, 91);
  context.fillStyle = palette.accent;
  context.fillRect(82, 117, 52, 5);

  if (image && imageUrl) {
    const maxWidth = 740;
    const maxHeight = 690;
    const scale = Math.min(maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
    const imageWidth = image.naturalWidth * scale;
    const imageHeight = image.naturalHeight * scale;
    const x = (width - imageWidth) / 2;
    const y = 155 + (690 - imageHeight) / 2;

    context.save();
    context.shadowColor = "#1f21331c";
    context.shadowBlur = 35;
    context.shadowOffsetY = 18;
    context.drawImage(image, x, y, imageWidth, imageHeight);
    context.restore();
  } else {
    context.fillStyle = `${palette.accent}18`;
    context.beginPath();
    context.arc(600, 465, 240, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = `${palette.accent}55`;
    context.lineWidth = 4;
    context.setLineDash([12, 12]);
    context.beginPath();
    context.arc(600, 465, 188, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    context.fillStyle = palette.accent;
    context.font = "500 24px 'DM Sans', Arial, sans-serif";
    context.textAlign = "center";
    context.fillText("ADD A PRODUCT IMAGE", 600, 470);
  }

  context.textAlign = "left";
  context.fillStyle = palette.accent;
  context.font = "700 18px 'DM Sans', Arial, sans-serif";
  context.fillText("THE EVERYDAY COLLECTION", 82, 900);
  context.fillStyle = foreground;
  context.font = "700 66px Manrope, Arial, sans-serif";
  const rawTitle = title.trim() || "Your product title";
  const safeTitle =
    rawTitle.length > 44 ? `${rawTitle.slice(0, 41).trimEnd()}…` : rawTitle;
  const titleWords = safeTitle.split(/\s+/);
  let titleLine = "";
  let titleY = 984;
  for (const word of titleWords) {
    const nextLine = titleLine ? `${titleLine} ${word}` : word;
    if (context.measureText(nextLine).width > 1020 && titleLine) {
      context.fillText(titleLine, 82, titleY);
      titleLine = word;
      titleY += 76;
    } else {
      titleLine = nextLine;
    }
  }
  if (titleLine) {
    if (context.measureText(titleLine).width > 1020) {
      while (
        titleLine.length > 1 &&
        context.measureText(`${titleLine}…`).width > 1020
      ) {
        titleLine = titleLine.slice(0, -1);
      }
      titleLine += "…";
    }
    context.fillText(titleLine, 82, titleY);
  }

  context.fillStyle = quietForeground;
  context.font = "400 27px 'DM Sans', Arial, sans-serif";
  const safeSubtitle = subtitle.trim() || "A little detail makes it yours.";
  context.fillText(
    safeSubtitle.slice(0, 58),
    84,
    Math.min(titleY + 53, 1128),
  );
}

function isSavedDesignListResponse(value: unknown): value is SavedDesign[] {
  return isSavedDesignList(value);
}

const productInitials = (name: string) =>
  name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

const productTone = (id: string) =>
  productTones[id.charCodeAt(0) % productTones.length];

function isManagedImage(value: unknown): value is ManagedImage {
  if (!value || typeof value !== "object") return false;
  const image = value as Record<string, unknown>;
  return (
    typeof image.publicId === "string" &&
    typeof image.secureUrl === "string" &&
    typeof image.width === "number" &&
    typeof image.height === "number" &&
    typeof image.format === "string" &&
    typeof image.bytes === "number" &&
    typeof image.createdAt === "string"
  );
}

function isManagedImagePage(value: unknown): value is ManagedImagePage {
  if (!value || typeof value !== "object") return false;
  const page = value as Record<string, unknown>;
  return (
    Array.isArray(page.images) &&
    page.images.every(isManagedImage) &&
    (typeof page.nextCursor === "string" || page.nextCursor === null)
  );
}

async function requestImagePage(cursor?: string): Promise<ManagedImagePage> {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  const response = await fetch(`/api/images${query}`, { cache: "no-store" });
  const result: unknown = await response.json();
  if (!response.ok) {
    const message =
      result && typeof result === "object" && "error" in result
        ? String(result.error)
        : "Could not load Cloudinary images.";
    throw new Error(message);
  }
  if (!isManagedImagePage(result)) {
    throw new Error("Cloudinary returned an invalid image list.");
  }
  return result;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const money = (amount: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);

function isOrderStatus(value: unknown): value is OrderStatus {
  return value === "Processing" || value === "Shipped" || value === "Delivered";
}

function isOrderItem(value: unknown): value is OrderItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.productId === "string" &&
    typeof item.name === "string" &&
    typeof item.size === "string" &&
    typeof item.quantity === "number" &&
    typeof item.unitPriceCents === "number"
  );
}

function isOrder(value: unknown): value is Order {
  if (!value || typeof value !== "object") return false;
  const order = value as Record<string, unknown>;
  return (
    typeof order.id === "string" &&
    typeof order.customer === "string" &&
    typeof order.email === "string" &&
    typeof order.date === "string" &&
    Array.isArray(order.items) &&
    order.items.every(isOrderItem) &&
    typeof order.totalCents === "number" &&
    isOrderStatus(order.status) &&
    (order.shippingAddress === null ||
      (!!order.shippingAddress &&
        typeof order.shippingAddress === "object" &&
        !Array.isArray(order.shippingAddress)))
  );
}

function Icon({ name }: { name: string }) {
  const paths: Record<string, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></>,
    box: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 8 9 5 9-5M3 8v9l9 5 9-5V8M12 13v9" /></>,
    cart: <><path d="M3 3h2l2.2 11.2a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.6L21 8H6" /><circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></>,
    image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></>,
    chart: <><path d="M3 3v18h18" /><path d="m7 14 4-4 4 3 6-7" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`status-badge status-${status.toLowerCase()}`}><span />{status}</span>;
}

export default function Home() {
  const [activeSection, setActiveSection] = useState("Overview");
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersError, setOrdersError] = useState("");
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [orderFilter, setOrderFilter] = useState("All orders");
  const [authState, setAuthState] = useState<"loading" | "signed-out" | "signed-in">("loading");
  const [authConfigured, setAuthConfigured] = useState(false);
  const [authError, setAuthError] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productName, setProductName] = useState("");
  const [productCategory, setProductCategory] = useState<ProductCategory>("Tops");
  const [productPrice, setProductPrice] = useState("");
  const [productStock, setProductStock] = useState("");
  const [productColor, setProductColor] = useState("");
  const [productImage, setProductImage] = useState("");
  const [productImageFile, setProductImageFile] = useState<File | null>(null);
  const [productImagePreview, setProductImagePreview] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [saveError, setSaveError] = useState("");
  const [savingProduct, setSavingProduct] = useState(false);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const productImageInput = useRef<HTMLInputElement>(null);
  const productImagePreviewUrl = useRef("");
  const [images, setImages] = useState<ManagedImage[]>([]);
  const [nextImageCursor, setNextImageCursor] = useState<string | null>(null);
  const [loadingImages, setLoadingImages] = useState(false);
  const [loadingMoreImages, setLoadingMoreImages] = useState(false);
  const [imageError, setImageError] = useState("");
  const [imageNotice, setImageNotice] = useState("");
  const [galleryFile, setGalleryFile] = useState<File | null>(null);
  const [galleryPreview, setGalleryPreview] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [deletingImageId, setDeletingImageId] = useState<string | null>(null);
  const [copiedImageId, setCopiedImageId] = useState<string | null>(null);
  const galleryFileInput = useRef<HTMLInputElement>(null);
  const galleryPreviewUrl = useRef("");
  const [designerTitle, setDesignerTitle] = useState("Everyday, made better");
  const [designerSubtitle, setDesignerSubtitle] = useState("Thoughtful pieces for every day.");
  const [designerBackground, setDesignerBackground] = useState(designerBackgrounds[0]);
  const [designerAccent, setDesignerAccent] = useState(designerAccents[0]);
  const [designerImageUrl, setDesignerImageUrl] = useState("");
  const [designerImageName, setDesignerImageName] = useState("");
  const [designerImageError, setDesignerImageError] = useState("");
  const [designerSaveError, setDesignerSaveError] = useState("");
  const [savingDesign, setSavingDesign] = useState(false);
  const [savedDesigns, setSavedDesigns] = useState<SavedDesign[]>([]);
  const [loadingDesigns, setLoadingDesigns] = useState(false);
  const [designsError, setDesignsError] = useState("");
  const [deletingDesignId, setDeletingDesignId] = useState<string | null>(null);
  const designerCanvas = useRef<HTMLCanvasElement>(null);
  const designerImageInput = useRef<HTMLInputElement>(null);
  const designerImageUrlRef = useRef("");

  useEffect(() => {
    let active = true;
    async function checkSession() {
      try {
        const response = await fetch("/api/auth", { cache: "no-store" });
        const result: unknown = await response.json();
        if (!response.ok || !result || typeof result !== "object") {
          throw new Error("Could not check the manager sign-in status.");
        }
        const auth = result as Record<string, unknown>;
        if (active) {
          setAuthConfigured(auth.configured === true);
          setAuthState(auth.authenticated === true ? "signed-in" : "signed-out");
        }
      } catch (error) {
        if (active) {
          setAuthError(
            error instanceof Error ? error.message : "Could not check manager sign-in.",
          );
          setAuthState("signed-out");
        }
      }
    }

    void checkSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (authState !== "signed-in") return;
    let active = true;

    async function loadOrders() {
      setLoadingOrders(true);
      setOrdersError("");
      try {
        const response = await fetch("/api/orders", { cache: "no-store" });
        const result: unknown = await response.json();
        if (!response.ok) {
          const message =
            result && typeof result === "object" && "error" in result
              ? String(result.error)
              : "Could not load customer orders.";
          throw new Error(message);
        }
        if (!Array.isArray(result) || !result.every(isOrder)) {
          throw new Error("The customer order response has an invalid format.");
        }
        if (active) setOrders(result);
      } catch (error) {
        if (active) {
          setOrdersError(
            error instanceof Error ? error.message : "Could not load customer orders.",
          );
        }
      } finally {
        if (active) setLoadingOrders(false);
      }
    }

    void loadOrders();
    return () => {
      active = false;
    };
  }, [authState]);

  useEffect(() => {
    let active = true;

    async function loadProducts() {
      try {
        const response = await fetch("/api/products", { cache: "no-store" });
        const result: unknown = await response.json();
        if (!response.ok) {
          const message =
            result && typeof result === "object" && "error" in result
              ? String(result.error)
              : "Could not load the product catalog.";
          throw new Error(message);
        }
        if (!isProductList(result)) {
          throw new Error("The product catalog response has an invalid format.");
        }
        if (active) {
          setProducts(result);
          setProductsError("");
        }
      } catch (error) {
        if (active) {
          setProductsError(
            error instanceof Error ? error.message : "Could not load the product catalog.",
          );
        }
      } finally {
        if (active) setLoadingProducts(false);
      }
    }

    void loadProducts();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => () => {
    if (productImagePreviewUrl.current) {
      URL.revokeObjectURL(productImagePreviewUrl.current);
    }
    if (galleryPreviewUrl.current) {
      URL.revokeObjectURL(galleryPreviewUrl.current);
    }
    if (designerImageUrlRef.current) {
      URL.revokeObjectURL(designerImageUrlRef.current);
    }
  }, []);

  useEffect(() => {
    const canvas = designerCanvas.current;
    if (!canvas) return;
    if (!designerImageUrl) {
      drawProductArt(
        canvas,
        designerTitle,
        designerSubtitle,
        { background: designerBackground, accent: designerAccent },
        "",
        null,
      );
      return;
    }

    let active = true;
    const image = new Image();
    image.onload = () => {
      if (!active) return;
      drawProductArt(
        canvas,
        designerTitle,
        designerSubtitle,
        { background: designerBackground, accent: designerAccent },
        designerImageUrl,
        image,
      );
    };
    image.onerror = () => {
      if (active) setDesignerImageError("Could not load this product image.");
    };
    image.src = designerImageUrl;
    return () => {
      active = false;
      image.onload = null;
      image.onerror = null;
    };
  }, [
    designerAccent,
    designerBackground,
    designerImageUrl,
    designerSubtitle,
    designerTitle,
  ]);

  const filteredProducts = useMemo(() => products.filter((product) =>
    `${product.name} ${product.sku} ${product.category}`.toLowerCase().includes(search.toLowerCase())
  ), [products, search]);

  const filteredOrders = useMemo(() => orders.filter((order) => {
    const matchesText = `${order.id} ${order.customer} ${order.email}`.toLowerCase().includes(search.toLowerCase());
    return matchesText && (orderFilter === "All orders" || order.status === orderFilter);
  }), [orders, orderFilter, search]);

  const lowStock = products.filter((product) => product.stock > 0 && product.stock <= 10).length;
  const inStock = products.filter((product) => product.stock > 0).length;
  const section = activeSection;

  async function loadImagePage(cursor?: string, append = false) {
    if (append) setLoadingMoreImages(true);
    else setLoadingImages(true);
    setImageError("");
    try {
      const page = await requestImagePage(cursor);
      setImages((current) => append ? [...current, ...page.images] : page.images);
      setNextImageCursor(page.nextCursor);
    } catch (error) {
      setImageError(
        error instanceof Error ? error.message : "Could not load Cloudinary images.",
      );
    } finally {
      setLoadingImages(false);
      setLoadingMoreImages(false);
    }
  }

  async function loadSavedDesigns() {
    setLoadingDesigns(true);
    setDesignsError("");
    try {
      const response = await fetch("/api/designs", { cache: "no-store" });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result && typeof result === "object" && "error" in result
            ? String(result.error)
            : "Could not load saved designs.";
        throw new Error(message);
      }
      if (!isSavedDesignListResponse(result)) {
        throw new Error("The saved design list has an invalid format.");
      }
      setSavedDesigns(result);
    } catch (error) {
      setDesignsError(
        error instanceof Error ? error.message : "Could not load saved designs.",
      );
    } finally {
      setLoadingDesigns(false);
    }
  }

  function chooseDesignerImage(file: File | null) {
    if (designerImageUrlRef.current) {
      URL.revokeObjectURL(designerImageUrlRef.current);
      designerImageUrlRef.current = "";
    }
    setDesignerImageError("");
    if (!file) {
      setDesignerImageUrl("");
      setDesignerImageName("");
      return;
    }
    if (file.size === 0 || file.size > maxDesignerImageBytes) {
      setDesignerImageError("Choose an image smaller than 10 MB.");
      if (designerImageInput.current) designerImageInput.current.value = "";
      return;
    }
    if (!allowedImageTypes.includes(file.type)) {
      setDesignerImageError("Use a JPG, PNG, WebP, AVIF, or GIF image.");
      if (designerImageInput.current) designerImageInput.current.value = "";
      return;
    }
    const url = URL.createObjectURL(file);
    designerImageUrlRef.current = url;
    setDesignerImageUrl(url);
    setDesignerImageName(file.name);
  }

  function downloadProductArt() {
    const canvas = designerCanvas.current;
    if (!canvas) return;
    const anchor = document.createElement("a");
    anchor.download = `${designerTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "product-design"}.png`;
    anchor.href = canvas.toDataURL("image/png");
    anchor.click();
  }

  async function saveProductArt() {
    const canvas = designerCanvas.current;
    const name = designerTitle.trim();
    if (!canvas || !name) {
      setDesignerSaveError("Add a title before saving your design.");
      return;
    }
    setSavingDesign(true);
    setDesignerSaveError("");
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/png"),
      );
      if (!blob) throw new Error("Could not export the design as a PNG.");
      const formData = new FormData();
      formData.set("name", name);
      formData.set("image", blob, "product-design.png");
      const response = await fetch("/api/designs", {
        method: "POST",
        body: formData,
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result && typeof result === "object" && "error" in result
            ? String(result.error)
            : "Could not save your design.";
        throw new Error(message);
      }
      if (!isSavedDesign(result)) {
        throw new Error("The saved design response has an invalid format.");
      }
      setSavedDesigns((current) => [
        result,
        ...current.filter((design) => design.id !== result.id),
      ]);
      setDesignerSaveError("");
    } catch (error) {
      setDesignerSaveError(
        error instanceof Error ? error.message : "Could not save your design.",
      );
    } finally {
      setSavingDesign(false);
    }
  }

  async function deleteSavedDesign(design: SavedDesign) {
    if (!window.confirm(`Delete "${design.name}"? This cannot be undone.`)) {
      return;
    }
    setDeletingDesignId(design.id);
    setDesignsError("");
    try {
      const response = await fetch(`/api/designs/${design.id}`, {
        method: "DELETE",
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result && typeof result === "object" && "error" in result
            ? String(result.error)
            : "Could not delete the design.";
        throw new Error(message);
      }
      setSavedDesigns((current) =>
        current.filter((savedDesign) => savedDesign.id !== design.id),
      );
    } catch (error) {
      setDesignsError(
        error instanceof Error ? error.message : "Could not delete the design.",
      );
    } finally {
      setDeletingDesignId(null);
    }
  }

  function chooseGalleryImage(file: File | null) {
    if (galleryPreviewUrl.current) {
      URL.revokeObjectURL(galleryPreviewUrl.current);
      galleryPreviewUrl.current = "";
    }
    setGalleryFile(file);
    if (file) {
      const previewUrl = URL.createObjectURL(file);
      galleryPreviewUrl.current = previewUrl;
      setGalleryPreview(previewUrl);
    } else {
      setGalleryPreview("");
    }
  }

  function handleGalleryFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setImageNotice("");
    setImageError("");
    if (!file) return;
    chooseGalleryImage(null);
    if (file.size === 0 || file.size > 10 * 1024 * 1024) {
      setImageError("Choose an image smaller than 10 MB.");
      return;
    }
    if (!allowedImageTypes.includes(file.type)) {
      setImageError("Use a JPG, PNG, WebP, AVIF, or GIF image.");
      return;
    }
    chooseGalleryImage(file);
  }

  async function uploadGalleryImage() {
    if (!galleryFile) return;
    setUploadingImage(true);
    setImageError("");
    setImageNotice("");
    try {
      const formData = new FormData();
      formData.set("file", galleryFile);
      const response = await fetch("/api/images", {
        method: "POST",
        body: formData,
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result && typeof result === "object" && "error" in result
            ? String(result.error)
            : "Could not upload the image.";
        throw new Error(message);
      }
      if (!isManagedImage(result)) {
        throw new Error("Cloudinary returned invalid image details.");
      }
      setImages((current) => [
        result,
        ...current.filter((image) => image.publicId !== result.publicId),
      ]);
      chooseGalleryImage(null);
      if (galleryFileInput.current) galleryFileInput.current.value = "";
      setImageNotice("Image uploaded to Cloudinary.");
    } catch (error) {
      setImageError(
        error instanceof Error ? error.message : "Could not upload the image.",
      );
    } finally {
      setUploadingImage(false);
    }
  }

  async function deleteGalleryImage(image: ManagedImage) {
    const isInUse = products.some(
      (product) =>
        product.imagePublicId === image.publicId ||
        product.image === image.secureUrl,
    );
    if (isInUse || !window.confirm(`Delete ${image.publicId}? This cannot be undone.`)) {
      return;
    }
    setDeletingImageId(image.publicId);
    setImageError("");
    setImageNotice("");
    try {
      const response = await fetch("/api/images", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicId: image.publicId,
          secureUrl: image.secureUrl,
        }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result && typeof result === "object" && "error" in result
            ? String(result.error)
            : "Could not delete the image.";
        throw new Error(message);
      }
      setImages((current) =>
        current.filter((currentImage) => currentImage.publicId !== image.publicId),
      );
      setImageNotice("Image deleted from Cloudinary.");
    } catch (error) {
      setImageError(
        error instanceof Error ? error.message : "Could not delete the image.",
      );
    } finally {
      setDeletingImageId(null);
    }
  }

  async function copyImageUrl(image: ManagedImage) {
    try {
      await navigator.clipboard.writeText(image.secureUrl);
      setCopiedImageId(image.publicId);
      window.setTimeout(() => setCopiedImageId(null), 1800);
    } catch {
      setImageError("Could not copy the image URL. Check clipboard permissions.");
    }
  }

  function chooseProductImage(file: File | null) {
    if (productImagePreviewUrl.current) {
      URL.revokeObjectURL(productImagePreviewUrl.current);
      productImagePreviewUrl.current = "";
    }
    setProductImageFile(file);
    if (file) {
      const previewUrl = URL.createObjectURL(file);
      productImagePreviewUrl.current = previewUrl;
      setProductImagePreview(previewUrl);
    } else {
      setProductImagePreview("");
    }
  }

  function resetProductForm() {
    setEditingProduct(null);
    setProductName("");
    setProductCategory("Tops");
    setProductPrice("");
    setProductStock("");
    setProductColor("");
    setProductImage("");
    setProductDescription("");
    setSaveError("");
    chooseProductImage(null);
    if (productImageInput.current) productImageInput.current.value = "";
  }

  function editProduct(product: Product) {
    resetProductForm();
    setEditingProduct(product);
    setProductName(product.name);
    setProductCategory(product.category);
    setProductPrice(String(product.price));
    setProductStock(String(product.stock));
    setProductColor(product.color);
    setProductImage(product.image);
    setProductDescription(product.description);
    setShowProductForm(true);
  }

  function closeProductForm() {
    resetProductForm();
    setShowProductForm(false);
  }

  async function saveProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingProduct(true);
    setSaveError("");
    setProductsError("");
    try {
      const formData = new FormData();
      formData.set("name", productName);
      formData.set("category", productCategory);
      formData.set("price", productPrice);
      formData.set("stock", productStock);
      formData.set("color", productColor);
      formData.set("image", productImage);
      formData.set("description", productDescription);
      if (productImageFile) formData.set("imageFile", productImageFile);

      const response = await fetch(
        editingProduct
          ? `/api/products?id=${encodeURIComponent(editingProduct.id)}`
          : "/api/products",
        {
          method: editingProduct ? "PUT" : "POST",
          body: formData,
        },
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result && typeof result === "object" && "error" in result
            ? String(result.error)
            : "Could not save the product.";
        throw new Error(message);
      }
      if (!isProductList(result)) {
        throw new Error("The saved product response has an invalid format.");
      }
      setProducts(result);
      resetProductForm();
      setShowProductForm(false);
      setActiveSection("Products");
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Could not save the product.",
      );
    } finally {
      setSavingProduct(false);
    }
  }

  async function deleteProduct(product: Product) {
    if (!window.confirm(`Delete "${product.name}"? This cannot be undone.`)) {
      return;
    }

    setDeletingProductId(product.id);
    setProductsError("");
    try {
      const response = await fetch(
        `/api/products?id=${encodeURIComponent(product.id)}`,
        { method: "DELETE" },
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result && typeof result === "object" && "error" in result
            ? String(result.error)
            : "Could not delete the product.";
        throw new Error(message);
      }
      if (!isProductList(result)) {
        throw new Error("The deleted product response has an invalid format.");
      }
      setProducts(result);
    } catch (error) {
      setProductsError(
        error instanceof Error ? error.message : "Could not delete the product.",
      );
    } finally {
      setDeletingProductId(null);
    }
  }

  async function signIn() {
    setLoggingIn(true);
    setAuthError("");
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: loginPassword }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result && typeof result === "object" && "error" in result
            ? String(result.error)
            : "Could not sign in.";
        throw new Error(message);
      }
      setLoginPassword("");
      setAuthState("signed-in");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Could not sign in.");
    } finally {
      setLoggingIn(false);
    }
  }

  async function signOut() {
    const response = await fetch("/api/auth", { method: "DELETE" });
    if (!response.ok) {
      setAuthError("Could not sign out. Please try again.");
      return;
    }
    setOrders([]);
    setAuthState("signed-out");
  }

  async function advanceOrder(orderId: string) {
    const order = orders.find((item) => item.id === orderId);
    if (!order || order.status === "Delivered") return;
    const status: OrderStatus =
      order.status === "Processing" ? "Shipped" : "Delivered";
    setUpdatingOrderId(orderId);
    setOrdersError("");
    try {
      const response = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: orderId, status }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result && typeof result === "object" && "error" in result
            ? String(result.error)
            : "Could not update the order.";
        throw new Error(message);
      }
      setOrders((current) =>
        current.map((item) => (item.id === orderId ? { ...item, status } : item)),
      );
    } catch (error) {
      setOrdersError(
        error instanceof Error ? error.message : "Could not update the order.",
      );
    } finally {
      setUpdatingOrderId(null);
    }
  }

  if (authState === "loading") {
    return <main className="auth-page"><p>Checking manager sign-in...</p></main>;
  }

  if (authState === "signed-out") {
    return (
      <main className="auth-page">
        <form
          className="auth-card"
          onSubmit={(event) => {
            event.preventDefault();
            void signIn();
          }}
        >
          <span className="brand-mark">s<span>.</span></span>
          <p className="eyebrow">SHOPKEEPER</p>
          <h1>Manager sign in</h1>
          <p className="heading-subtitle">
            Sign in to manage products and view customer orders.
          </p>
          {!authConfigured && (
            <p className="form-error" role="alert">
              Set a MANAGER_PASSWORD of at least 12 characters and a random
              MANAGER_SESSION_SECRET of at least 32 characters in
              manager-shop/.env.local, then restart the app.
            </p>
          )}
          {authError && <p className="form-error" role="alert">{authError}</p>}
          <label>
            Manager password
            <input
              type="password"
              autoComplete="current-password"
              value={loginPassword}
              onChange={(event) => setLoginPassword(event.target.value)}
              required
              disabled={!authConfigured || loggingIn}
            />
          </label>
          <button
            className="primary-button"
            type="submit"
            disabled={!authConfigured || loggingIn}
          >
            {loggingIn ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={() => setActiveSection("Overview")}>
          <span className="brand-mark">s<span>.</span></span><span>shopkeeper</span>
        </a>
        <div className="store-switcher">
          <div className="store-avatar">S</div>
          <div className="store-copy"><strong>Sunday Supply</strong><span>Store dashboard</span></div>
          <span className="chevron">⌄</span>
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {[
            ["Overview", "grid"],
            ["Products", "box"],
            ["Orders", "cart"],
            ["Designer", "image"],
            ["Images", "image"],
            ["Analytics", "chart"],
          ].map(([label, icon]) => (
            <button key={label} className={`nav-item ${activeSection === label ? "active" : ""}`} onClick={() => { setActiveSection(label); setSearch(""); if (label === "Images") { void loadImagePage(); void loadSavedDesigns(); } }}>
              <Icon name={icon} /><span>{label}</span>
              {label === "Orders" && orders.length > 0 && <span className="nav-count">{orders.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className="nav-item" onClick={() => setActiveSection("Settings")}><Icon name="settings" /><span>Settings</span></button>
          <div className="profile-card">
            <div className="profile-avatar">AM</div>
            <div className="profile-copy"><strong>Alex Morgan</strong><span>Store owner</span></div>
            <span className="profile-menu">···</span>
          </div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <button className="mobile-menu" aria-label="Open menu"><Icon name="menu" /></button>
          <div className="breadcrumbs"><span>Store</span><span className="crumb-slash">/</span><strong>{section}</strong></div>
          <div className="topbar-actions">
            <span className="today-label">{new Date().toLocaleDateString()}</span>
            <button className="icon-button notification-button" aria-label="Notifications"><span className="bell">♧</span><i /></button>
            <div className="top-avatar">AM</div>
            <button className="secondary-button" onClick={() => void signOut()}>Sign out</button>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">{section === "Overview" ? "YOUR STORE AT A GLANCE" : section === "Images" ? "IMAGE LIBRARY" : section === "Designer" ? "PRODUCT ART STUDIO" : "STORE MANAGEMENT"}</p>
              <h1>{section === "Overview" ? "Good morning, Alex" : section}</h1>
              <p className="heading-subtitle">{section === "Overview" ? "Here’s what’s happening with your store today." : section === "Products" ? "Keep your catalog organized and up to date." : section === "Images" ? "Upload, browse, copy, and remove your product images." : section === "Designer" ? "Create a branded product graphic, preview it, and save it to your library." : "Track and fulfill your customer orders."}</p>
            </div>
            {section === "Images" ? <button className="primary-button" onClick={() => galleryFileInput.current?.click()}><Icon name="plus" /> Upload image</button> : section !== "Designer" && <button className="primary-button" onClick={() => { resetProductForm(); setShowProductForm(true); }}><Icon name="plus" /> Add product</button>}
          </div>

          {(section === "Overview" || section === "Products") && (
            <section className="stats-grid" aria-label="Store statistics">
              <article className="stat-card">
                <div className="stat-top"><span>Total sales</span><span className="stat-icon sales-icon">$</span></div>
                <div className="stat-value">$4,280</div><div className="stat-foot"><span className="trend"><Icon name="arrow" /> 12.8%</span><span>vs. last month</span></div>
                <div className="sparkline spark-one"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
              </article>
              <article className="stat-card">
                <div className="stat-top"><span>Orders</span><span className="stat-icon orders-icon"><Icon name="cart" /></span></div>
                <div className="stat-value">64</div><div className="stat-foot"><span className="trend"><Icon name="arrow" /> 8.2%</span><span>vs. last month</span></div>
                <div className="sparkline spark-two"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
              </article>
              <article className="stat-card">
                <div className="stat-top"><span>Products</span><span className="stat-icon products-icon"><Icon name="box" /></span></div>
                <div className="stat-value">{products.length}</div><div className="stat-foot"><span className="neutral-trend">{inStock} in stock</span><span>across your catalog</span></div>
                <div className="sparkline spark-three"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
              </article>
              <article className="stat-card">
                <div className="stat-top"><span>Low stock</span><span className="stat-icon stock-icon">!</span></div>
                <div className="stat-value">{lowStock}</div><div className="stat-foot"><span className="warning-trend">Needs attention</span><span>{lowStock} {lowStock === 1 ? "item" : "items"} running low</span></div>
                <div className="sparkline spark-four"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
              </article>
            </section>
          )}

          {section === "Overview" && <section className="chart-card">
            <div className="section-heading">
              <div><h2>Sales overview</h2><p>Your revenue performance over time</p></div>
              <select aria-label="Sales period" className="period-select" defaultValue="Last 7 days"><option>Last 7 days</option><option>Last 30 days</option><option>This year</option></select>
            </div>
            <div className="chart-area">
              <div className="chart-y-labels"><span>$1,200</span><span>$900</span><span>$600</span><span>$300</span><span>$0</span></div>
              <div className="chart-plot">
                <div className="chart-grid"><i /><i /><i /><i /><i /></div>
                <svg className="sales-chart" viewBox="0 0 800 190" preserveAspectRatio="none" role="img" aria-label="Sales are trending upward over the last seven days">
                  <defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#7985ed" stopOpacity=".23" /><stop offset="100%" stopColor="#7985ed" stopOpacity="0" /></linearGradient></defs>
                  <path d="M0 148 C45 138 60 118 105 128 S158 147 205 108 S258 125 305 88 S360 108 405 78 S458 94 505 58 S560 76 605 64 S655 83 700 40 S754 56 800 19 L800 190 L0 190 Z" fill="url(#fill)" />
                  <path d="M0 148 C45 138 60 118 105 128 S158 147 205 108 S258 125 305 88 S360 108 405 78 S458 94 505 58 S560 76 605 64 S655 83 700 40 S754 56 800 19" fill="none" stroke="#7480e9" strokeWidth="3" vectorEffect="non-scaling-stroke" />
                </svg>
                <div className="chart-x-labels"><span>May 14</span><span>May 15</span><span>May 16</span><span>May 17</span><span>May 18</span><span>May 19</span><span>May 20</span></div>
              </div>
            </div>
          </section>}

          {(section === "Overview" || section === "Orders") && <section className="table-card">
            <div className="table-heading">
              <div><h2>{section === "Overview" ? "Recent orders" : "All orders"} <span className="result-count">{orders.length}</span></h2><p>{section === "Overview" ? "Keep up with the latest activity in your store." : "Manage your customer orders and fulfillment."}</p></div>
              <div className="table-controls">
                <label className="search-field"><Icon name="search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search orders..." /></label>
                <select className="filter-select" aria-label="Filter orders by status" value={orderFilter} onChange={(event) => setOrderFilter(event.target.value)}><option>All orders</option><option>Processing</option><option>Shipped</option><option>Delivered</option></select>
                {section === "Overview" && <button className="text-button" onClick={() => { setActiveSection("Orders"); setSearch(""); }}>View all <span>→</span></button>}
              </div>
            </div>
            {ordersError && <p className="form-error order-feedback" role="alert">{ordersError}</p>}
            <div className="table-scroll"><table>
              <thead><tr><th>ORDER</th><th>CUSTOMER</th><th>DATE</th><th>ITEMS</th><th>TOTAL</th><th>STATUS</th><th /></tr></thead>
              <tbody>{filteredOrders.slice(0, section === "Overview" ? 4 : undefined).map((order) => (
                <tr key={order.id}>
                  <td className="order-id">{order.id}</td>
                  <td>
                    <div className="customer-cell">
                      <span className={`customer-avatar avatar-${order.color}`}>{order.initials}</span>
                      <div className="customer-copy">
                        <strong>{order.customer}</strong>
                        {order.email && <span>{order.email}</span>}
                        <details>
                          <summary>Order details</summary>
                          {order.shippingAddress && (
                            <p>
                              Ship to: {Object.values(order.shippingAddress).join(", ")}
                            </p>
                          )}
                          <ul>
                            {order.items.map((item, index) => (
                              <li key={`${item.productId}-${item.size}-${index}`}>
                                {item.name} · {item.size} · Qty {item.quantity}
                              </li>
                            ))}
                          </ul>
                        </details>
                      </div>
                    </div>
                  </td>
                  <td className="muted-cell">{new Date(order.date).toLocaleString()}</td>
                  <td className="muted-cell">{order.items.reduce((sum, item) => sum + item.quantity, 0)} items</td>
                  <td className="total-cell">{money(order.totalCents / 100)}</td>
                  <td><StatusBadge status={order.status} /></td>
                  <td><button className="row-action" disabled={order.status === "Delivered" || updatingOrderId === order.id} title={order.status === "Processing" ? "Mark as shipped" : "Mark as delivered"} aria-label={`${order.status === "Processing" ? "Mark as shipped" : "Mark as delivered"} ${order.id}`} onClick={() => void advanceOrder(order.id)}>···</button></td>
                </tr>
              ))}</tbody>
            </table>
            {loadingOrders ? <div className="empty-state">Loading customer orders...</div> : filteredOrders.length === 0 && <div className="empty-state">{orders.length === 0 ? "No completed orders yet." : "No orders match your search."}</div>}
            </div>
            {section === "Orders" && <div className="table-footer"><span>Showing {filteredOrders.length} of {orders.length} orders</span><span className="table-tip">Use ··· to update fulfillment status.</span></div>}
          </section>}

          {section === "Products" && <section className="table-card products-card">
            <div className="table-heading">
              <div><h2>Product catalog <span className="result-count">{products.length}</span></h2><p>Manage your inventory, pricing, and product details.</p></div>
              <label className="search-field"><Icon name="search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products..." /></label>
            </div>
            <div className="table-scroll"><table>
              <thead><tr><th>PRODUCT</th><th>SKU</th><th>CATEGORY</th><th>PRICE</th><th>INVENTORY</th><th>STATUS</th><th>ACTIONS</th></tr></thead>
              <tbody>{filteredProducts.map((product) => (
                <tr key={product.id}>
                  <td><div className="product-cell"><span className={`product-thumb thumb-${productTone(product.id)}`}>{productInitials(product.name)}</span><strong>{product.name}</strong></div></td>
                  <td className="muted-cell">{product.sku}</td><td className="muted-cell">{product.category}</td><td className="total-cell">{money(product.price)}</td><td className="muted-cell">{product.stock} in stock</td>
                  <td>{product.stock === 0 ? <span className="product-status out">Out of stock</span> : product.stock <= 10 ? <span className="product-status low">Low stock</span> : <span className="product-status in">In stock</span>}</td>
                  <td><div className="product-actions"><button type="button" className="secondary-button" onClick={() => editProduct(product)}>Edit</button><button type="button" className="delete-image-button" disabled={deletingProductId !== null} onClick={() => void deleteProduct(product)}>{deletingProductId === product.id ? "Deleting..." : "Delete"}</button></div></td>
                </tr>
              ))}</tbody>
            </table>
            {productsError ? <div className="empty-state error-state">{productsError}</div> : loadingProducts ? <div className="empty-state">Loading products…</div> : filteredProducts.length === 0 && <div className="empty-state">{search ? "No products match your search." : "No products yet. Add your first product."}</div>}
            </div>
            <div className="table-footer"><span>Showing {filteredProducts.length} of {products.length} products</span><span className="table-tip">Products are saved to both project content folders.</span></div>
          </section>}

          {section === "Designer" && <section className="designer-layout">
            <div className="designer-preview-panel">
              <div className="designer-preview-heading"><div><h2>Live preview</h2><p>Square product artwork · 1200 × 1200 px</p></div><span className="preview-live"><i /> Live</span></div>
              <div className="designer-canvas-wrap"><canvas ref={designerCanvas} className="designer-canvas" aria-label="Live preview of product artwork" /></div>
              <div className="designer-actions">
                <button className="secondary-button" onClick={downloadProductArt}>Download PNG</button>
                <button className="primary-button" disabled={savingDesign || !designerTitle.trim()} onClick={() => void saveProductArt()}>{savingDesign ? "Saving..." : "Save to image library"}</button>
              </div>
              {designerSaveError && <p className="image-feedback error-feedback" role="alert">{designerSaveError}</p>}
            </div>
            <div className="designer-controls">
              <div className="designer-control-heading"><h2>Design your artwork</h2><p>Personalize your product launch graphic.</p></div>
              <label className="designer-label">Product image
                <input ref={designerImageInput} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" onChange={(event) => chooseDesignerImage(event.target.files?.[0] ?? null)} />
              </label>
              {designerImageName && <div className="designer-file-row"><span>{designerImageName}</span><button className="text-button" onClick={() => { chooseDesignerImage(null); if (designerImageInput.current) designerImageInput.current.value = ""; }}>Remove</button></div>}
              {designerImageError && <p className="image-feedback error-feedback" role="alert">{designerImageError}</p>}
              <label className="designer-label">Headline
                <input maxLength={100} value={designerTitle} onChange={(event) => { setDesignerTitle(event.target.value); setDesignerSaveError(""); }} placeholder="Everyday, made better" />
              </label>
              <label className="designer-label">Supporting text
                <input maxLength={100} value={designerSubtitle} onChange={(event) => setDesignerSubtitle(event.target.value)} placeholder="Thoughtful pieces for every day." />
              </label>
              <div className="designer-color-field">
                <span>Background</span>
                <div className="color-swatches">{designerBackgrounds.map((color) => <button key={color} type="button" className={`color-swatch ${designerBackground === color ? "selected" : ""}`} style={{ backgroundColor: color }} aria-label={`Set background ${color}`} aria-pressed={designerBackground === color} onClick={() => setDesignerBackground(color)} />)}<label className="custom-color-swatch" title="Custom background color"><span>+</span><input type="color" aria-label="Custom background color" value={designerBackground} onChange={(event) => setDesignerBackground(event.target.value)} /></label></div>
              </div>
              <div className="designer-color-field">
                <span>Accent</span>
                <div className="color-swatches">{designerAccents.map((color) => <button key={color} type="button" className={`color-swatch ${designerAccent === color ? "selected" : ""}`} style={{ backgroundColor: color }} aria-label={`Set accent ${color}`} aria-pressed={designerAccent === color} onClick={() => setDesignerAccent(color)} />)}<label className="custom-color-swatch" title="Custom accent color"><span>+</span><input type="color" aria-label="Custom accent color" value={designerAccent} onChange={(event) => setDesignerAccent(event.target.value)} /></label></div>
              </div>
              <p className="designer-tip">Upload an image from your device, then adjust the colors and copy. Save finished PNGs in the Images tab.</p>
            </div>
          </section>}

          {section === "Images" && <section className="image-library">
            <div className="saved-designs-section">
              <div className="image-library-heading">
                <div><h2>Saved product designs <span className="result-count">{savedDesigns.length}</span></h2><p>Artwork saved on this computer in manager-shop/content/designs.</p></div>
                <button className="secondary-button" disabled={loadingDesigns} onClick={() => void loadSavedDesigns()}>{loadingDesigns ? "Refreshing..." : "Refresh designs"}</button>
              </div>
              {designsError && <p className="image-feedback error-feedback" role="alert">{designsError}</p>}
              {loadingDesigns && savedDesigns.length === 0 ? <div className="image-empty-state">Loading saved designs…</div> : savedDesigns.length ? <div className="image-grid">
                {savedDesigns.map((design) => <article className="image-card" key={design.id}>
                  <a className="saved-design-preview" href={`/api/designs/${design.id}`} target="_blank" rel="noreferrer" aria-label={`Open ${design.name}`} style={{ backgroundImage: `url("/api/designs/${design.id}")` }} />
                  <div className="image-card-body">
                    <strong title={design.name}>{design.name}</strong>
                    <span>{design.width} × {design.height} · PNG · {formatBytes(design.bytes)}</span>
                    <span>{new Date(design.createdAt).toLocaleDateString()}</span>
                    <div className="image-card-actions">
                      <a className="secondary-button design-download" href={`/api/designs/${design.id}`} download={`${design.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.png`}>Download</a>
                      <button className="delete-image-button" disabled={deletingDesignId === design.id} onClick={() => void deleteSavedDesign(design)}>{deletingDesignId === design.id ? "Deleting..." : "Delete"}</button>
                    </div>
                  </div>
                </article>)}
              </div> : !designsError && !loadingDesigns ? <div className="image-empty-state">No saved product designs yet. Create one in the Designer tab.</div> : null}
            </div>
            <div className="cloudinary-library-heading"><h2>Cloudinary image library</h2><p>Manage your uploaded product photos below.</p></div>
            <div className="image-library-heading">
              <div><h2>Cloudinary library <span className="result-count">{images.length}</span></h2><p>Images in manager-shop/products. Product images in use cannot be deleted.</p></div>
              <button className="secondary-button" disabled={loadingImages} onClick={() => void loadImagePage()}>{loadingImages ? "Refreshing..." : "Refresh"}</button>
            </div>
            <div className="image-upload-panel">
              <div className="image-upload-copy"><h3>Upload an image</h3><p>JPG, PNG, WebP, AVIF, or GIF · up to 10 MB</p></div>
              <div className="image-upload-controls">
                <input ref={galleryFileInput} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" aria-label="Choose image to upload" onChange={handleGalleryFileChange} />
                <button className="primary-button" disabled={!galleryFile || uploadingImage} onClick={() => void uploadGalleryImage()}><Icon name="plus" /> {uploadingImage ? "Uploading..." : "Upload to Cloudinary"}</button>
              </div>
              {galleryFile && <div className="selected-image">
                <div className="selected-image-preview" role="img" aria-label={`Preview of ${galleryFile.name}`} style={{ backgroundImage: `url("${galleryPreview}")` }} />
                <div className="selected-image-copy"><strong>{galleryFile.name}</strong><span>{formatBytes(galleryFile.size)}</span></div>
                <button className="text-button" disabled={uploadingImage} onClick={() => { chooseGalleryImage(null); if (galleryFileInput.current) galleryFileInput.current.value = ""; }}>Remove</button>
              </div>}
            </div>
            {imageNotice && <p className="image-feedback success-feedback" role="status">{imageNotice}</p>}
            {imageError && <p className="image-feedback error-feedback" role="alert">{imageError}</p>}
            {loadingImages && images.length === 0 ? <div className="image-empty-state">Loading Cloudinary images…</div> : images.length > 0 ? <div className="image-grid">
              {images.map((image) => {
                const isInUse = products.some((product) => product.imagePublicId === image.publicId || product.image === image.secureUrl);
                return <article className="image-card" key={image.publicId}>
                  <div className="image-card-preview" role="img" aria-label={`Image ${image.publicId}`} style={{ backgroundImage: `url("${image.secureUrl}")` }} />
                  <div className="image-card-body">
                    <strong title={image.publicId}>{image.publicId.split("/").at(-1)}</strong>
                    <span>{image.width} × {image.height} · {image.format.toUpperCase()} · {formatBytes(image.bytes)}</span>
                    <span>{new Date(image.createdAt).toLocaleDateString()}</span>
                    {isInUse && <span className="image-in-use">Used by a product</span>}
                    <div className="image-card-actions">
                      <button className="secondary-button" onClick={() => void copyImageUrl(image)}>{copiedImageId === image.publicId ? "Copied" : "Copy URL"}</button>
                      <button className="delete-image-button" disabled={isInUse || deletingImageId === image.publicId} title={isInUse ? "Change the product image before deleting this asset" : "Delete image"} onClick={() => void deleteGalleryImage(image)}>{deletingImageId === image.publicId ? "Deleting..." : "Delete"}</button>
                    </div>
                  </div>
                </article>;
              })}
            </div> : !imageError && !loadingImages ? <div className="image-empty-state">No images found. Upload your first image to get started.</div> : null}
            {nextImageCursor && <div className="image-pagination"><button className="secondary-button" disabled={loadingMoreImages} onClick={() => void loadImagePage(nextImageCursor, true)}>{loadingMoreImages ? "Loading..." : "Load more images"}</button></div>}
          </section>}

          {section === "Analytics" && <div className="placeholder-card"><div className="placeholder-symbol"><Icon name="chart" /></div><h2>Analytics are on the way</h2><p>Your store performance insights will live here. For now, keep an eye on sales and orders from your overview.</p><button className="secondary-button" onClick={() => setActiveSection("Overview")}>Back to overview</button></div>}
          {section === "Settings" && <div className="placeholder-card"><div className="placeholder-symbol"><Icon name="settings" /></div><h2>Store settings</h2><p>Store profile and preferences will be available here soon.</p><button className="secondary-button" onClick={() => setActiveSection("Overview")}>Back to overview</button></div>}
        </div>
      </section>

      {showProductForm && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingProduct) closeProductForm(); }}>
        <form className="product-modal" onSubmit={saveProduct}>
          <div className="modal-heading"><div><p className="eyebrow">PRODUCT CATALOG</p><h2>{editingProduct ? "Edit product" : "Add a product"}</h2></div><button type="button" className="modal-close" aria-label="Close dialog" disabled={savingProduct} onClick={closeProductForm}>×</button></div>
          <label>Product name<input autoFocus required value={productName} onChange={(event) => setProductName(event.target.value)} placeholder="e.g. Handmade ceramic bowl" /></label>
          <div className="form-row"><label>Category<select required value={productCategory} onChange={(event) => { const selected = productCategories.find((category) => category === event.target.value); if (selected) setProductCategory(selected); }}>{productCategories.map((category) => <option key={category}>{category}</option>)}</select></label><label>Price (USD)<input type="number" min="0" max="1000000" step="0.01" required value={productPrice} onChange={(event) => setProductPrice(event.target.value)} placeholder="0.00" /></label></div>
          <div className="form-row"><label>Stock quantity<input type="number" min="0" max="10000000" step="1" required value={productStock} onChange={(event) => setProductStock(event.target.value)} placeholder="0" /></label><label>Color<input maxLength={60} value={productColor} onChange={(event) => setProductColor(event.target.value)} placeholder="e.g. Oat" /></label></div>
          <label>Upload image to Cloudinary<input ref={productImageInput} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" onChange={(event) => { const file = event.target.files?.[0] ?? null; if (!file) return; if (file.size > 10 * 1024 * 1024) { setSaveError("Choose an image smaller than 10 MB."); return; } if (!["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"].includes(file.type)) { setSaveError("Use a JPG, PNG, WebP, AVIF, or GIF image."); return; } setSaveError(""); chooseProductImage(file); }} /></label>
          {productImagePreview ? <div className="image-preview" role="img" aria-label={`Preview of ${productImageFile?.name ?? "selected product image"}`} style={{ backgroundImage: `url("${productImagePreview}")` }} /> : editingProduct && productImage && <div className="image-preview" role="img" aria-label={`Current image for ${editingProduct.name}`} style={{ backgroundImage: `url("${productImage}")` }} />}
          <p className="modal-note">Uploads use server-only Cloudinary credentials. The selected file is uploaded when you save the product.</p>
          <label>Image URL (optional; uploaded file takes priority)<input type="text" inputMode="url" value={productImage} onChange={(event) => setProductImage(event.target.value)} placeholder="Optional — uses a placeholder if empty" /></label>
          <label>Description<textarea rows={3} maxLength={2000} value={productDescription} onChange={(event) => setProductDescription(event.target.value)} placeholder="Describe the product for your storefront" /></label>
          <p className="modal-note">Saves to manager-shop/content/products.json and shop/src/content/products.json.</p>
          {saveError && <p className="form-error" role="alert">{saveError}</p>}
          <div className="modal-actions"><button type="button" className="secondary-button" disabled={savingProduct} onClick={closeProductForm}>Cancel</button><button type="submit" className="primary-button" disabled={savingProduct}><Icon name={editingProduct ? "settings" : "plus"} /> {savingProduct ? "Saving..." : editingProduct ? "Save changes" : "Save product"}</button></div>
        </form>
      </div>}
    </main>
  );
}
