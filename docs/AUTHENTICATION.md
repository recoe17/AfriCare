# AfriCare Authentication (Phase 2)

## Architecture

Authentication lives entirely inside the **Next.js** application (no NestJS, no separate Node API, FastAPI is ML-only).

```
Browser
  → /login (UI)
  → POST /api/v1/auth/login
  → auth.service (Argon2id verify + AuditLog)
  → signed JWT session cookie (HttpOnly)
  → middleware + server services enforce authz
```

Layering:

`app/` → `server/services` → `server/repositories` → `lib/db/prisma`

## Login flow

1. User submits email + password on `/login`.
2. Server validates input with Zod.
3. User is loaded by email (case-insensitive); soft-deleted users are ignored.
4. Password is verified with **Argon2id**.
5. Account must be `UserStatus.ACTIVE`.
6. On success: AuditLog `auth.login` SUCCESS; HttpOnly session cookie set; redirect to `/dashboard`.
7. On failure: generic `Invalid credentials.` (no user enumeration); AuditLog FAILURE.

## Session strategy

- Library: `jose` (HS256 JWT)
- Cookie name: `africare_session`
- Flags: `HttpOnly`, `SameSite=Lax`, `Secure` in production
- Default lifetime: 8 hours (`AUTH_SESSION_MAX_AGE_SECONDS`)
- Secret: `AUTH_SECRET` (min 32 characters)
- Session payload contains `sub` (user id) + `email` only — no roles/permissions in the token
- Roles/permissions/facilities are always reloaded from PostgreSQL on privileged operations

Logout clears the cookie and writes AuditLog `auth.logout`.

## Password hashing

- Algorithm: **Argon2id** via the `argon2` package
- Stored in `User.passwordHash`
- Never returned by APIs
- Never logged

## Protected routes

Middleware (`middleware.ts`) redirects unauthenticated users away from protected pages (e.g. `/dashboard`) to `/login`.

API routes under `/api/v1/*` (except health/login/logout) require a valid session cookie.

**Authoritative checks** remain in server services (`requireAuthenticatedUser`, `requirePermission`, `requireFacilityAccess`, …). UI hiding is not security.

## Security considerations

- Generic login errors
- In-memory login rate limiting (Capstone-level; not distributed)
- Append-only auth audit events
- No tokens in `localStorage`
- Client-supplied role/facility/permission claims are ignored

## Development seed

See `.env.example` and `npm run db:seed`. Credentials are **development-only**.
