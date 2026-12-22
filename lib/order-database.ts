type OrderDatabaseConfig = {
  url: string;
  serviceRoleKey: string;
};

export class OrderDatabaseConfigurationError extends Error {}
export class OrderDatabaseError extends Error {}

function getOrderDatabaseConfig(): OrderDatabaseConfig {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new OrderDatabaseConfigurationError(
      "Order storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }

  return { url: url.replace(/\/$/, ""), serviceRoleKey };
}

export async function requestOrders(
  path: string,
  init: RequestInit,
): Promise<Response> {
  const config = getOrderDatabaseConfig();
  let response: Response;
  try {
    response = await fetch(`${config.url}/rest/v1/orders${path}`, {
      ...init,
      headers: {
        apikey: config.serviceRoleKey,
        Authorization: `Bearer ${config.serviceRoleKey}`,
        "Content-Type": "application/json",
        ...init.headers,
      },
      cache: "no-store",
    });
  } catch (error) {
    console.error("Could not reach Supabase order storage.", error);
    throw new OrderDatabaseError("Order storage is unavailable.");
  }

  if (!response.ok) {
    console.error(
      `Supabase order request failed (${response.status}): ${(await response.text()).slice(0, 500)}`,
    );
    throw new OrderDatabaseError(
      `Order storage request failed (${response.status}).`,
    );
  }
  return response;
}
