export const TOKEN_KEY = "carepulse.accessToken";
export const REFRESH_KEY = "carepulse.refreshToken";
export const USER_KEY = "carepulse.user";
export const TOKEN_COOKIE = "carepulse.accessToken";
export const SESSION_COOKIE = "carepulse.session";

/** How long the browser keeps a session while refresh tokens can renew the access token. */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14;

export interface AuthUser {
  email: string;
  role: string;
  fullName: string;
  clinicId?: string;
  clinicName?: string;
  clinicTimeZone?: string;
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

export function hasDashboardSession(
  accessToken: string | undefined,
  sessionCookie: string | undefined,
): boolean {
  if (sessionCookie === "1") return true;
  if (!accessToken) return false;
  return !isTokenExpired(accessToken);
}

export function readTokenFromStorage(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function readRefreshFromStorage(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REFRESH_KEY);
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

export function persistSession(token: string, user: AuthUser, refreshToken?: string) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  if (refreshToken) {
    localStorage.setItem(REFRESH_KEY, refreshToken);
  }
  // The access token expires quickly. The session cookie lets middleware keep the
  // dashboard open so the client can exchange the refresh token.
  document.cookie = `${TOKEN_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}; SameSite=Lax`;
  document.cookie = `${SESSION_COOKIE}=1; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}; SameSite=Lax`;
}

export function clearSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
  document.cookie = `${TOKEN_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  document.cookie = `${SESSION_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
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

export function clinicTimeZoneFromJwt(payload: JwtPayload): string | undefined {
  const value = payload.clinic_tz;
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
