/**
 * Session d'administration : mot de passe unique (ADMIN_PASSWORD) puis cookie httpOnly
 * signé (HMAC-SHA256), valable 8 h, limité au chemin /admin. Changer le mot de passe
 * invalide toutes les sessions.
 */
import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { isDemoMode } from "@/lib/env";

const COOKIE = "podium_admin";
const MAX_AGE_S = 8 * 60 * 60;
export const DEMO_PASSWORD = "nuit-info-demo";

export function adminPassword(): string | null {
  return process.env.ADMIN_PASSWORD || (isDemoMode ? DEMO_PASSWORD : null);
}

const sha = (s: string) => createHash("sha256").update(s).digest();

function sign(payload: string, password: string): string {
  return createHmac("sha256", sha(`podium-admin:${password}`)).update(payload).digest("base64url");
}

export function checkPassword(input: string): boolean {
  const expected = adminPassword();
  if (!expected) return false;
  return timingSafeEqual(sha(input), sha(expected));
}

export interface AdminSession {
  name: string;
}

export async function createSession(name: string): Promise<void> {
  const password = adminPassword();
  if (!password) throw new Error("ADMIN_PASSWORD absent");
  const payload = Buffer.from(JSON.stringify({ n: name, exp: Date.now() + MAX_AGE_S * 1000 })).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(payload, password)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    maxAge: MAX_AGE_S,
  });
}

export async function getSession(): Promise<AdminSession | null> {
  const password = adminPassword();
  if (!password) return null;
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [payload, signature] = raw.split(".");
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload, password));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { n?: unknown; exp?: unknown };
    if (typeof data.n !== "string" || typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return { name: data.n };
  } catch {
    return null;
  }
}

export async function destroySession(): Promise<void> {
  (await cookies()).set(COOKIE, "", { path: "/admin", maxAge: 0 });
}

/** Freinage des essais de mot de passe : 5 échecs par adresse et par tranche de 10 minutes. */
const failures = new Map<string, { count: number; since: number }>();
const WINDOW_MS = 10 * 60 * 1000;

export function isLockedOut(ip: string): boolean {
  const f = failures.get(ip);
  if (!f || Date.now() - f.since > WINDOW_MS) return false;
  return f.count >= 5;
}

export function recordFailure(ip: string): void {
  const f = failures.get(ip);
  if (!f || Date.now() - f.since > WINDOW_MS) failures.set(ip, { count: 1, since: Date.now() });
  else f.count++;
}
