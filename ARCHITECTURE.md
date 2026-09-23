# PoolControl.ai — Architecture

This is a plain-language map of how the app is put together. It's written for
learning the codebase, not as a formal spec — read it alongside the comments
now scattered through `src/` and `supabase/migrations/`.

## System overview

PoolControl is a single Next.js app (App Router, TypeScript, deployed on
Vercel) that talks to a handful of outside services. There's no separate
backend server — the "backend" is Next.js API routes and Server Actions
running alongside the frontend in the same codebase.

```mermaid
flowchart TB
    Browser["Browser / device<br/>(phone, tablet, laptop)"]

    subgraph Vercel["Next.js app (Vercel)"]
        Pages["Pages & components<br/>(React, App Router)"]
        API["API routes & Server Actions<br/>(the 'backend' code)"]
        Middleware["Middleware<br/>(session + trial-expiry checks)"]
    end

    Supabase[("Supabase<br/>Postgres + Auth + RLS")]
    Redis[("Upstash Redis<br/>rate limiting")]
    Anthropic["Anthropic API<br/>(Coach PC + training plans)"]
    Resend["Resend<br/>(cert-expiry emails)"]
    Sentry["Sentry<br/>(error tracking)"]
    Slack["Slack / Teams<br/>(optional webhooks)"]

    Browser --> Middleware --> Pages
    Pages --> API
    API --> Supabase
    API --> Redis
    API --> Anthropic
    API --> Resend
    API --> Slack
    Pages -. errors .-> Sentry
    API -. errors .-> Sentry
```

- **Pages & components** — everything under `src/app/`, one folder per route.
  `(app)` is the logged-in product, `(admin)` is PoolControl's own internal
  panel, the root is the public marketing site.
- **API routes & Server Actions** — `src/app/api/**/route.ts` files and the
  `actions.ts` files scattered next to pages. This is where database writes,
  AI calls, and anything sensitive actually happens — never trust logic that
  only lives in the browser.
- **Supabase** is doing three jobs at once: it's the Postgres database, the
  login/session system (Auth), and the per-row security layer (Row Level
  Security, "RLS") that keeps one facility's data invisible to another
  facility's staff.
- **Upstash Redis** just counts requests, for the rate limiter in
  `src/lib/rate-limit.ts`.
- **Anthropic** powers the two AI features: Coach PC (live audit guidance)
  and AI-generated training lesson plans.

## Auth & role-based access

Everyone who can log in has exactly one role:
`lifeguard`, `supervisor`, `manager`, `director`, `corporate`, or
`super_admin`. What a person can see is enforced in *two* places that have to
agree with each other: the app checks the role before showing a page or
button, and Postgres independently checks it again on every single query via
RLS. The app-level check is for a good user experience; the RLS check is the
actual security boundary — even a bug in the app code can't leak another
facility's data, because Postgres itself refuses the row.

```mermaid
sequenceDiagram
    participant U as Person
    participant M as Middleware
    participant A as App page / API route
    participant S as Supabase (RLS)

    U->>M: Request a page
    M->>M: Is there a valid session?<br/>Has the trial expired?
    M-->>U: Redirect to /login or /billing (if not)
    M->>A: Otherwise, let the request through
    A->>S: Query data as this specific person
    S->>S: RLS policy checks their role + facility_id<br/>via is_facility_staff() / is_facility_admin() / is_platform_reader()
    S-->>A: Only the rows they're allowed to see
    A-->>U: Render the page
```

Those three helper functions (`is_facility_staff`, `is_facility_admin`,
`is_platform_reader`, defined in
`supabase/migrations/012_rls_role_parity.sql`) are the single place role
logic lives on the database side. Before that migration, every one of the
~15 RLS policies repeated its own `role in (...)` check inline, and twice a
new role got added to the app without every policy being updated to match —
which silently returned zero rows instead of erroring. That's the story
behind `012`; see the comments in that file for the full account.

## Offline audit draft flow

A supervisor taking an audit is often standing on a pool deck with spotty
wifi. Losing that connection mid-audit shouldn't lose their work.

```mermaid
flowchart LR
    A["Supervisor answers<br/>a criterion"] --> B["Saved to IndexedDB<br/>on their own device<br/>(800ms after typing stops)"]
    B --> C{"Still online?"}
    C -->|Yes| D["Audit record already<br/>created on the server"]
    C -->|No| E["OFFLINE badge shown.<br/>Submit button disabled."]
    E --> F["Connection comes back"]
    F --> G["Automatically retries<br/>creating the audit record —<br/>no action needed"]
    G --> D
    D --> H["Supervisor finishes<br/>and submits"]
    H --> I["Local draft is cleared"]
```

The device-local save (`src/lib/audit-draft-store.ts`, using the browser's
built-in IndexedDB) and the actual server save are two separate, independent
steps. IndexedDB works in any browser on any device — phone, tablet, or
laptop — it's not phone-specific. If the page is closed and reopened before
submitting, the in-progress draft is offered back for resume.

## Adaptive audit scheduling

The dashboard's "who's due for what" grid isn't a stored schedule — it's
computed fresh, every time, from real audit history.

```mermaid
flowchart TB
    A["Facility-wide default cadence<br/>(e.g. Scanning every 7 days)"] --> D{"Effective cadence<br/>for this lifeguard + type"}
    B["Per-lifeguard override,<br/>if a manager set one"] --> D
    D --> E{"Was their most recent<br/>audit of this type a FAIL?"}
    E -->|No| F["Use the cadence as-is"]
    E -->|Yes| G["Halve the interval<br/>(rounded up)"]
    F --> H["Compare days since last audit<br/>to the interval →<br/>OK / due today / overdue"]
    G --> H
```

So a guard with a demonstrated weakness on one specific audit type
automatically gets checked on it twice as often — no manager has to remember
to schedule extra scrutiny. The moment they pass again, the interval goes
back to normal. This logic lives in `getEffectiveCadence()` in
`src/lib/schedule.ts`.
