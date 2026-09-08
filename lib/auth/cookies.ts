import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { getSessionMaxAgeSeconds } from "@/lib/auth/session";

export { SESSION_COOKIE_NAME };

export function getSessionCookieOptions(maxAgeSeconds?: number) {
  const maxAge = maxAgeSeconds ?? getSessionMaxAgeSeconds();
  const isProd = process.env.NODE_ENV === "production";

  return {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export function getClearedSessionCookieOptions() {
  return {
    ...getSessionCookieOptions(0),
    maxAge: 0,
  };
}
