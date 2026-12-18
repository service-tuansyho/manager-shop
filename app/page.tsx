"use client";

import { useEffect, useMemo, useState } from "react";
import {
  isProductList,
  productCategories,
  type Product,
  type ProductCategory,
} from "@/lib/products";

type OrderStatus = "Processing" | "Shipped" | "Delivered";

type Order = {
  id: string;
  customer: string;
  date: string;
  items: number;
  total: number;
  status: OrderStatus;
  initials: string;
  color: string;
};

const productTones = ["peach", "lavender", "mint", "blue", "yellow"];

const productInitials = (name: string) =>
  name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

const productTone = (id: string) =>
  productTones[id.charCodeAt(0) % productTones.length];

const initialOrders: Order[] = [
  { id: "#1048", customer: "Olivia Martin", date: "Today, 10:42 AM", items: 2, total: 56, status: "Processing", initials: "OM", color: "peach" },
  { id: "#1047", customer: "Jackson Lee", date: "Today, 9:18 AM", items: 1, total: 32, status: "Shipped", initials: "JL", color: "blue" },
  { id: "#1046", customer: "Isabella Nguyen", date: "Yesterday", items: 3, total: 74, status: "Delivered", initials: "IN", color: "lavender" },
  { id: "#1045", customer: "William Kim", date: "Yesterday", items: 2, total: 42, status: "Processing", initials: "WK", color: "mint" },
  { id: "#1044", customer: "Sophia Chen", date: "May 18, 2025", items: 1, total: 28, status: "Delivered", initials: "SC", color: "yellow" },
];

const money = (amount: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(amount);

function Icon({ name }: { name: string }) {
  const paths: Record<string, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></>,
    box: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 8 9 5 9-5M3 8v9l9 5 9-5V8M12 13v9" /></>,
    cart: <><path d="M3 3h2l2.2 11.2a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.6L21 8H6" /><circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></>,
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
  const [orders, setOrders] = useState(initialOrders);
  const [search, setSearch] = useState("");
  const [orderFilter, setOrderFilter] = useState("All orders");
  const [showProductForm, setShowProductForm] = useState(false);
  const [productName, setProductName] = useState("");
  const [productCategory, setProductCategory] = useState<ProductCategory>("Tops");
  const [productPrice, setProductPrice] = useState("");
  const [productStock, setProductStock] = useState("");
  const [productColor, setProductColor] = useState("");
  const [productImage, setProductImage] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [saveError, setSaveError] = useState("");
  const [savingProduct, setSavingProduct] = useState(false);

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

  const filteredProducts = useMemo(() => products.filter((product) =>
    `${product.name} ${product.sku} ${product.category}`.toLowerCase().includes(search.toLowerCase())
  ), [products, search]);

  const filteredOrders = useMemo(() => orders.filter((order) => {
    const matchesText = `${order.id} ${order.customer}`.toLowerCase().includes(search.toLowerCase());
    return matchesText && (orderFilter === "All orders" || order.status === orderFilter);
  }), [orders, orderFilter, search]);

  const lowStock = products.filter((product) => product.stock > 0 && product.stock <= 10).length;
  const inStock = products.filter((product) => product.stock > 0).length;
  const section = activeSection;

  async function addProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingProduct(true);
    setSaveError("");
    try {
      const response = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: productName,
          category: productCategory,
          price: Number(productPrice),
          stock: Number(productStock),
          color: productColor,
          image: productImage,
          description: productDescription,
        }),
      });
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
      setProductName("");
      setProductCategory("Tops");
      setProductPrice("");
      setProductStock("");
      setProductColor("");
      setProductImage("");
      setProductDescription("");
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

  function advanceOrder(orderId: string) {
    setOrders((current) => current.map((order) => order.id !== orderId ? order : {
      ...order,
      status: order.status === "Processing" ? "Shipped" : order.status === "Shipped" ? "Delivered" : "Delivered",
    }));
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
            ["Analytics", "chart"],
          ].map(([label, icon]) => (
            <button key={label} className={`nav-item ${activeSection === label ? "active" : ""}`} onClick={() => { setActiveSection(label); setSearch(""); }}>
              <Icon name={icon} /><span>{label}</span>
              {label === "Orders" && <span className="nav-count">8</span>}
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
            <span className="today-label">Tuesday, May 20, 2025</span>
            <button className="icon-button notification-button" aria-label="Notifications"><span className="bell">♧</span><i /></button>
            <div className="top-avatar">AM</div>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">{section === "Overview" ? "YOUR STORE AT A GLANCE" : "STORE MANAGEMENT"}</p>
              <h1>{section === "Overview" ? "Good morning, Alex" : section}</h1>
              <p className="heading-subtitle">{section === "Overview" ? "Here’s what’s happening with your store today." : section === "Products" ? "Keep your catalog organized and up to date." : "Track and fulfill your customer orders."}</p>
            </div>
            <button className="primary-button" onClick={() => { setProductName(""); setProductCategory("Tops"); setProductPrice(""); setProductStock(""); setProductColor(""); setProductImage(""); setProductDescription(""); setSaveError(""); setShowProductForm(true); }}><Icon name="plus" /> Add product</button>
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
            <div className="table-scroll"><table>
              <thead><tr><th>ORDER</th><th>CUSTOMER</th><th>DATE</th><th>ITEMS</th><th>TOTAL</th><th>STATUS</th><th /></tr></thead>
              <tbody>{filteredOrders.slice(0, section === "Overview" ? 4 : undefined).map((order) => (
                <tr key={order.id}>
                  <td className="order-id">{order.id}</td>
                  <td><div className="customer-cell"><span className={`customer-avatar avatar-${order.color}`}>{order.initials}</span><span>{order.customer}</span></div></td>
                  <td className="muted-cell">{order.date}</td><td className="muted-cell">{order.items} {order.items === 1 ? "item" : "items"}</td><td className="total-cell">{money(order.total)}</td>
                  <td><StatusBadge status={order.status} /></td>
                  <td><button className="row-action" title={order.status === "Processing" ? "Mark as shipped" : "Advance order status"} aria-label={`${order.status === "Processing" ? "Mark as shipped" : "Advance status for"} ${order.id}`} onClick={() => advanceOrder(order.id)}>···</button></td>
                </tr>
              ))}</tbody>
            </table>
            {filteredOrders.length === 0 && <div className="empty-state">No orders match your search.</div>}
            </div>
            {section === "Orders" && <div className="table-footer"><span>Showing {filteredOrders.length} of {orders.length} orders</span><span className="table-tip">Tip: use ··· to move an order to its next status.</span></div>}
          </section>}

          {section === "Products" && <section className="table-card products-card">
            <div className="table-heading">
              <div><h2>Product catalog <span className="result-count">{products.length}</span></h2><p>Manage your inventory, pricing, and product details.</p></div>
              <label className="search-field"><Icon name="search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products..." /></label>
            </div>
            <div className="table-scroll"><table>
              <thead><tr><th>PRODUCT</th><th>SKU</th><th>CATEGORY</th><th>PRICE</th><th>INVENTORY</th><th>STATUS</th></tr></thead>
              <tbody>{filteredProducts.map((product) => (
                <tr key={product.id}>
                  <td><div className="product-cell"><span className={`product-thumb thumb-${productTone(product.id)}`}>{productInitials(product.name)}</span><strong>{product.name}</strong></div></td>
                  <td className="muted-cell">{product.sku}</td><td className="muted-cell">{product.category}</td><td className="total-cell">{money(product.price)}</td><td className="muted-cell">{product.stock} in stock</td>
                  <td>{product.stock === 0 ? <span className="product-status out">Out of stock</span> : product.stock <= 10 ? <span className="product-status low">Low stock</span> : <span className="product-status in">In stock</span>}</td>
                </tr>
              ))}</tbody>
            </table>
            {productsError ? <div className="empty-state error-state">{productsError}</div> : loadingProducts ? <div className="empty-state">Loading products…</div> : filteredProducts.length === 0 && <div className="empty-state">{search ? "No products match your search." : "No products yet. Add your first product."}</div>}
            </div>
            <div className="table-footer"><span>Showing {filteredProducts.length} of {products.length} products</span><span className="table-tip">Products are saved to both project content folders.</span></div>
          </section>}

          {section === "Analytics" && <div className="placeholder-card"><div className="placeholder-symbol"><Icon name="chart" /></div><h2>Analytics are on the way</h2><p>Your store performance insights will live here. For now, keep an eye on sales and orders from your overview.</p><button className="secondary-button" onClick={() => setActiveSection("Overview")}>Back to overview</button></div>}
          {section === "Settings" && <div className="placeholder-card"><div className="placeholder-symbol"><Icon name="settings" /></div><h2>Store settings</h2><p>Store profile and preferences will be available here soon.</p><button className="secondary-button" onClick={() => setActiveSection("Overview")}>Back to overview</button></div>}
        </div>
      </section>

      {showProductForm && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingProduct) setShowProductForm(false); }}>
        <form className="product-modal" onSubmit={addProduct}>
          <div className="modal-heading"><div><p className="eyebrow">PRODUCT CATALOG</p><h2>Add a product</h2></div><button type="button" className="modal-close" aria-label="Close dialog" disabled={savingProduct} onClick={() => setShowProductForm(false)}>×</button></div>
          <label>Product name<input autoFocus required value={productName} onChange={(event) => setProductName(event.target.value)} placeholder="e.g. Handmade ceramic bowl" /></label>
          <div className="form-row"><label>Category<select required value={productCategory} onChange={(event) => { const selected = productCategories.find((category) => category === event.target.value); if (selected) setProductCategory(selected); }}>{productCategories.map((category) => <option key={category}>{category}</option>)}</select></label><label>Price (USD)<input type="number" min="0" max="1000000" step="0.01" required value={productPrice} onChange={(event) => setProductPrice(event.target.value)} placeholder="0.00" /></label></div>
          <div className="form-row"><label>Stock quantity<input type="number" min="0" max="10000000" step="1" required value={productStock} onChange={(event) => setProductStock(event.target.value)} placeholder="0" /></label><label>Color<input maxLength={60} value={productColor} onChange={(event) => setProductColor(event.target.value)} placeholder="e.g. Oat" /></label></div>
          <label>Image URL<input type="url" value={productImage} onChange={(event) => setProductImage(event.target.value)} placeholder="Optional — uses a placeholder if empty" /></label>
          <label>Description<textarea rows={3} maxLength={2000} value={productDescription} onChange={(event) => setProductDescription(event.target.value)} placeholder="Describe the product for your storefront" /></label>
          <p className="modal-note">Saves to manager-shop/content/products.json and shop/src/content/products.json.</p>
          {saveError && <p className="form-error" role="alert">{saveError}</p>}
          <div className="modal-actions"><button type="button" className="secondary-button" disabled={savingProduct} onClick={() => setShowProductForm(false)}>Cancel</button><button type="submit" className="primary-button" disabled={savingProduct}><Icon name="plus" /> {savingProduct ? "Saving..." : "Save product"}</button></div>
        </form>
      </div>}
    </main>
  );
}
