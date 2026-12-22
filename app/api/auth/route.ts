import { cookies } from "next/headers";
import {
  createManagerSession,
  isManagerAuthenticated,
  isManagerLoginConfigured,
  managerSessionCookie,
  verifyManagerPassword,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({
    authenticated: await isManagerAuthenticated(),
    configured: isManagerLoginConfigured(),
  });
}

export async function POST(request: Request) {
  if (!isManagerLoginConfigured()) {
    return Response.json(
      {
        error:
          "Manager sign-in is not configured. Set a MANAGER_PASSWORD of at least 12 characters and a 32-character MANAGER_SESSION_SECRET.",
      },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid sign-in request." }, { status: 400 });
  }

  const password =
    body && typeof body === "object" && "password" in body
      ? body.password
      : undefined;
  if (!verifyManagerPassword(password)) {
    return Response.json({ error: "Incorrect password." }, { status: 401 });
  }

  const session = createManagerSession();
  const cookieStore = await cookies();
  cookieStore.set(managerSessionCookie, session.value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: session.maxAge,
  });
  return Response.json({ authenticated: true });
}

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete(managerSessionCookie);
  return Response.json({ authenticated: false });
}
