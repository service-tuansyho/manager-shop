# Shopkeeper

A shop-management dashboard for managing products, inventory, and customer orders.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Cloudinary image uploads

1. Copy `.env.example` to `.env.local`.
2. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` from your Cloudinary account.
3. Restart the manager app.

Uploads are signed on the server and stored in the `manager-shop/products` Cloudinary folder. The **Images** tab lets you browse, copy URLs, and delete unused images; assets used by products are protected from deletion. The API secret is never sent to the browser. JPG, PNG, WebP, AVIF, and GIF files up to 10 MB are supported. You can still add a product with an image URL without Cloudinary credentials.

## Supabase orders

1. Create a Supabase project and run [`supabase/schema.sql`](./supabase/schema.sql) in its SQL Editor.
2. Set `SUPABASE_URL` and the server-only `SUPABASE_SERVICE_ROLE_KEY` in both `manager-shop/.env.local` and `shop/.env.local`.
3. Set `MANAGER_PASSWORD` and a random `MANAGER_SESSION_SECRET` of at least 32 characters in `manager-shop/.env.local`. Do not prefix any of these values with `NEXT_PUBLIC_`.
4. Restart both apps.

The storefront saves a pending order snapshot when PayPal checkout starts, then records the buyer's name, email, delivery address, and capture ID only after PayPal confirms payment. The manager requires the configured password to view customer orders and persist fulfillment-status changes. Never expose the Supabase service-role key in browser code.

## Product designer

Open the **Designer** tab to make square product artwork. Add a product image, edit the headline and supporting text, and customize the background and accent colors. Download the result as a 1200 × 1200 PNG or save it locally; saved artwork appears in the **Images** tab under Saved product designs and is stored in `manager-shop/content/designs` as PNG files with metadata.

## Current scope

The dashboard includes searchable product and order tables, order status updates, and a product form for adding and editing products. Products can also be deleted from the catalog. Product changes are written to `manager-shop/content/products.json` and mirrored to `shop/src/content/products.json`; the storefront reads its product catalog from that JSON file. Restart or rebuild the `shop` app to include product changes in a production build.

Product saves write to the local workspace, so run the manager locally with access to the sibling `shop` folder. Orders and customer details are stored in Supabase.

## Checks

```bash
npm run lint
npm run build
```
