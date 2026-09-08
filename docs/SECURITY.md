# AfriCare Security

**Status:** Phase 0 foundation + Phase 2 authentication/RBAC implemented. Later clinical/ML controls remain planned.

---

## Principles

- Secure by default
- Least privilege
- Defence in depth
- Never trust client-side validation alone
- No secrets in source code
- Decision-support outputs must not be presented as diagnoses

---

## Implemented in Phase 0

| Control | Implementation |
|---------|----------------|
| Secrets via environment | `.env.example` placeholders; `.env` gitignored |
| No hardcoded credentials | Compose uses local-dev defaults documented as non-production |
| Dependency hygiene | Explicit `package.json` / `requirements.txt` |
| Type safety | TypeScript `strict` mode |
| Input validation foundation | Zod schemas for shared contracts |
| ML boundary | Separate FastAPI service; not publicly embedding models in the browser |

---

## Implemented in Phase 2

### Authentication

- Email + password login (`POST /api/v1/auth/login`)
- Logout clears HttpOnly session cookie (`POST /api/v1/auth/logout`)
- Current user (`GET /api/v1/auth/me`)
- Argon2id password hashing (`User.passwordHash`)
- Signed JWT session cookies via `jose` (`africare_session`)
- Inactive / suspended / soft-deleted users cannot authenticate
- Generic `Invalid credentials.` errors (anti-enumeration)
- Basic in-memory login rate limiting

### Authorization / RBAC

- Existing Prisma RBAC models (UserRole, RolePermission, UserFacility)
- Centralized server checks: permission, role, facility, permission-in-facility
- Middleware protects authenticated pages/APIs; services remain authoritative
- Primary facility is contextual only — not universal access

### Audit logging

Append-only `AuditLog` events for:

- successful login
- failed login
- logout
- authorization denials

Passwords, hashes, and tokens are never logged.

### Session security

- HttpOnly cookies
- `Secure` in production
- `SameSite=Lax`
- No auth tokens in `localStorage`
- Server reloads roles/permissions/facilities from the database

See also: `docs/AUTHENTICATION.md`, `docs/RBAC.md`.

---

## Planned for later phases

- Stronger distributed rate limiting / lockouts
- Refresh-token rotation / session revocation list
- Full clinical API authorization on every EMR write
- ML service mTLS / hardened service tokens in production
- Broader audit coverage for clinical mutations
- Production TLS termination hardening beyond Capstone demo defaults

---

## Data protection

- TLS in deployed environments
- Prisma parameterised queries (SQL injection mitigation)
- Validate all external input with Zod on the server
- Redact PHI from application logs
- Distinguish development demo data policy from production data handling

---

## ML and clinical safety

- Service-to-service authentication token for Next.js → ML API (planned)
- Persist model version with each stored prediction (planned)
- Mandatory disclaimer language on prediction and surveillance surfaces
- Graceful degradation if ML API is unavailable (EMR/surveillance remain usable)

---

## Operational security

- Never commit `.env`, private keys, or real credentials
- Rotate secrets if exposed
- Development seed passwords are for local Capstone demos only
- Keep Docker Compose credentials for **local development only**

---

## Known Phase 2 limitations

- Rate limiting is process-local (not shared across instances)
- Logout clears the cookie; JWTs remain cryptographically valid until expiry if stolen (no server-side denylist yet)
- CSRF: SameSite=Lax cookies + same-origin fetch for auth mutations; deepen CSRF tokens if browser threat model expands
