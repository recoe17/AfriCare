# AfriCare Communicable Disease Surveillance

**Status:** Phase 5 implemented. See `docs/PHASE5_CHOLERA_TYPHOID_SURVEILLANCE.md`.

---

## Scope

Initial surveillance and early-warning support for:

- **Cholera**
- **Typhoid**

The system will **not** independently diagnose cholera or typhoid.  
It analyses **reported cases** and produces **indicators, risk levels, and alerts** for human review.

---

## Design placement

For Capstone v1, the surveillance engine lives **inside the Next.js application** (services + repositories), not as a separate microservice.

```
Case report (UI / API)
        │
        ▼
Next.js surveillance services
        │
        ├─► PostgreSQL (cases, thresholds, alerts)
        │
        └─► Rule evaluation → Alert records → Dashboard
```

---

## Analytical focus

- Reported cases and case status as recorded by authorised users
- Temporal patterns (daily / weekly windows)
- Geographical distribution (facility → district → province — exact hierarchy TBD with schema)
- Case counts and simple rates where denominators are available
- Configurable thresholds
- Risk / alert levels (e.g. Normal, Elevated, High, Critical — final taxonomy TBD)
- Outbreak **indicators** derived from transparent rules (threshold exceeded, rising trend, geographic clustering heuristics)

---

## Language requirements

Preferred:

- “Elevated case trend”
- “Threshold exceeded”
- “Outbreak indicator”
- “Requires epidemiological / clinical assessment”

Forbidden:

- “The system confirms cholera”
- “The patient definitely has typhoid”
- Autonomous diagnostic claims

---

## Future API surface (illustrative)

- `POST /api/v1/surveillance/cases`
- `GET /api/v1/surveillance/trends`
- `GET /api/v1/surveillance/alerts`
- Admin configuration for thresholds

---

## Phase 0

Documentation only. No surveillance entities, endpoints, or UI.
