import { isManagerAuthenticated } from "@/lib/admin-auth";
import {
  OrderDatabaseConfigurationError,
  OrderDatabaseError,
  requestOrders,
} from "@/lib/order-database";

export const dynamic = "force-dynamic";

const orderStatuses = ["Processing", "Shipped", "Delivered"] as const;
type OrderStatus = (typeof orderStatuses)[number];

export async function GET() {
  if (!(await isManagerAuthenticated())) {
    return Response.json({ error: "Sign in to view customer orders." }, { status: 401 });
  }

  try {
    const response = await requestOrders(
      "?select=paypal_order_id,customer_name,customer_email,shipping_address,items,total_cents,currency,payment_status,fulfillment_status,created_at&payment_status=eq.completed&order=created_at.desc&limit=200",
      { method: "GET" },
    );
    const rows: unknown = await response.json();
    if (!Array.isArray(rows)) {
      throw new Error("Supabase returned an invalid order list.");
    }

    return Response.json(
      rows.map((row) => {
        if (!row || typeof row !== "object") {
          throw new Error("Supabase returned an invalid order.");
        }
        const order = row as Record<string, unknown>;
        if (
          typeof order.paypal_order_id !== "string" ||
          typeof order.total_cents !== "number" ||
          typeof order.created_at !== "string" ||
          !Array.isArray(order.items) ||
          !order.items.every(
            (item) =>
              !!item &&
              typeof item === "object" &&
              "name" in item &&
              typeof item.name === "string" &&
              "quantity" in item &&
              typeof item.quantity === "number",
          ) ||
          !orderStatuses.includes(order.fulfillment_status as OrderStatus)
        ) {
          throw new Error("Supabase returned an invalid order.");
        }

        const customer =
          typeof order.customer_name === "string"
            ? order.customer_name
            : "PayPal customer";
        const avatarColors = ["peach", "lavender", "mint", "blue", "yellow"];
        return {
          id: order.paypal_order_id,
          customer,
          initials: customer
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0] ?? "")
            .join("")
            .toUpperCase(),
          color:
            avatarColors[
              order.paypal_order_id.charCodeAt(0) % avatarColors.length
            ],
          email:
            typeof order.customer_email === "string"
              ? order.customer_email
              : "",
          shippingAddress:
            order.shipping_address &&
            typeof order.shipping_address === "object" &&
            !Array.isArray(order.shipping_address)
              ? order.shipping_address
              : null,
          date: order.created_at,
          items: order.items,
          totalCents: order.total_cents,
          status: order.fulfillment_status,
        };
      }),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Could not load customer orders.", error);
    return Response.json(
      {
        error:
          error instanceof OrderDatabaseConfigurationError
            ? error.message
            : error instanceof OrderDatabaseError
              ? "Could not load customer orders. Check your Supabase credentials and table access."
            : "Could not load customer orders. Check the Supabase connection and orders table.",
      },
      { status: 503 },
    );
  }
}

export async function PATCH(request: Request) {
  if (!(await isManagerAuthenticated())) {
    return Response.json({ error: "Sign in to update customer orders." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid order update." }, { status: 400 });
  }

  if (
    !body ||
    typeof body !== "object" ||
    !("id" in body) ||
    typeof body.id !== "string" ||
    !/^[A-Z0-9]+$/.test(body.id) ||
    !("status" in body) ||
    typeof body.status !== "string" ||
    !orderStatuses.includes(body.status as OrderStatus)
  ) {
    return Response.json({ error: "Invalid order ID or status." }, { status: 400 });
  }

  try {
    const response = await requestOrders(
      `?paypal_order_id=eq.${encodeURIComponent(body.id)}&payment_status=eq.completed`,
      {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          fulfillment_status: body.status,
          updated_at: new Date().toISOString(),
        }),
      },
    );
    const updated: unknown = await response.json();
    if (!Array.isArray(updated) || updated.length !== 1) {
      return Response.json({ error: "Order not found." }, { status: 404 });
    }
    return Response.json({ id: body.id, status: body.status });
  } catch (error) {
    console.error("Could not update order fulfillment status.", error);
    return Response.json(
      {
        error:
          error instanceof OrderDatabaseConfigurationError
            ? error.message
            : error instanceof OrderDatabaseError
              ? "Could not update the order. Check your Supabase credentials and table access."
              : "Could not update the order. Check the Supabase connection and try again.",
      },
      { status: 503 },
    );
  }
}
