# Shopkeeper

A shop-management dashboard for managing products, inventory, and customer orders.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Current scope

The dashboard includes sample sales and order data, searchable product and order tables, order status updates, and an add-product form. New products are written to `manager-shop/content/products.json` and mirrored to `shop/src/content/products.json`; the storefront reads its product catalog from that JSON file. Restart or rebuild the `shop` app to include newly added products in a production build.

Product saves write to the local workspace, so run the manager locally with access to the sibling `shop` folder. This is file-based storage, not a hosted database, and there is no sign-in yet.

## Checks

```bash
npm run lint
npm run build
```
