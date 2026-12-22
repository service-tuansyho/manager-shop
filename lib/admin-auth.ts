import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const managerSessionCookie = "shopkeeper_session";
const sessionLifetimeSeconds = 12 * 60 * 60;

function getSessionSecret(): string | null {
  const secret = process.env.MANAGER_SESSION_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

export function isManagerLoginConfigured(): boolean {
  const password = process.env.MANAGER_PASSWORD;
  return Boolean(password && password.length >= 12 && getSessionSecret());
}

function sign(expiresAt: string, secret: string): string {
  return createHmac("sha256", secret).update(expiresAt).digest("hex");
}

export function verifyManagerPassword(candidate: unknown): boolean {
  const expected = process.env.MANAGER_PASSWORD;
  if (typeof candidate !== "string" || !expected || expected.length < 12) {
    return false;
  }
  const candidateBytes = Buffer.from(candidate);
  const expectedBytes = Buffer.from(expected);
  return (
    candidateBytes.length === expectedBytes.length &&
    timingSafeEqual(candidateBytes, expectedBytes)
  );
}

export function createManagerSession(): {
  value: string;
  maxAge: number;
} {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error(
      "Set MANAGER_SESSION_SECRET to a random value of at least 32 characters.",
    );
  }
  const expiresAt = String(Date.now() + sessionLifetimeSeconds * 1000);
  return { value: `${expiresAt}.${sign(expiresAt, secret)}`, maxAge: sessionLifetimeSeconds };
}

export function isValidManagerSession(value: string | undefined): boolean {
  const secret = getSessionSecret();
  if (!secret || !value) return false;

  const [expiresAt, signature, extra] = value.split(".");
  if (
    !expiresAt ||
    !signature ||
    extra !== undefined ||
    !/^\d+$/.test(expiresAt) ||
    Number(expiresAt) <= Date.now()
  ) {
    return false;
  }

  const expected = Buffer.from(sign(expiresAt, secret), "hex");
  const received = Buffer.from(signature, "hex");
  return (
    expected.length === received.length &&
    timingSafeEqual(expected, received)
  );
}

export async function isManagerAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  return isValidManagerSession(
    cookieStore.get(managerSessionCookie)?.value,
  );
}
