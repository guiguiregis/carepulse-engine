export const TOKEN_KEY = "carepulse.accessToken";
export const USER_KEY = "carepulse.user";
export const TOKEN_COOKIE = "carepulse.accessToken";

export interface AuthUser {
  email: string;
  role: string;
  fullName: string;
  clinicId?: string;
  clinicName?: string;
}

export interface JwtPayload {
  exp?: number;
  sub?: string;
  email?: string;
  role?: string;
  [key: string]: unknown;
}

/** Decode a JWT payload without verifying the signature (client/middleware session check). */
export function decodeJwt(token: string): JwtPayload | null {
  try {
    const segment = token.split(".")[1];
    if (!segment) return null;

    const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(
      normalized.length + ((4 - (normalized.length % 4)) % 4),
      "=",
    );

    // `atob` is available in browsers and the Next.js Edge runtime.
    const json = atob(padded);
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string, skewSeconds = 30): boolean {
  const payload = decodeJwt(token);
  if (!payload?.exp) return true;
  const now = Math.floor(Date.now() / 1000);
  return payload.exp <= now + skewSeconds;
}

export function readTokenFromStorage(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function readUserFromStorage(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function persistSession(token: string, user: AuthUser) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  // Cookie enables Next.js middleware route protection (readable on Edge).
  const maxAge = 60 * 60 * 12;
  document.cookie = `${TOKEN_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
}

export function clearSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  document.cookie = `${TOKEN_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export function roleFromJwt(payload: JwtPayload): string | undefined {
  const roleClaim =
    payload.role ??
    payload["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"];
  return typeof roleClaim === "string" ? roleClaim : undefined;
}

export function emailFromJwt(payload: JwtPayload): string | undefined {
  const emailClaim =
    payload.email ??
    payload["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress"];
  return typeof emailClaim === "string" ? emailClaim : undefined;
}

export function clinicNameFromJwt(payload: JwtPayload): string | undefined {
  const value = payload.clinic_name;
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export function clinicIdFromJwt(payload: JwtPayload): string | undefined {
  const value = payload.clinic_id;
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export function userIdFromJwt(payload: JwtPayload): string | undefined {
  const idClaim =
    payload.sub ??
    payload[
      "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier"
    ];
  return typeof idClaim === "string" && idClaim.length > 0 ? idClaim : undefined;
}
