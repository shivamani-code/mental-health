# Architecture

```mermaid
flowchart LR
  Browser --> Start["TanStack Start and React"]
  Browser --> Supabase["Supabase Auth and PostgREST"]
  Start --> API["Request validation, consent and quotas"]
  API --> Supabase
  API --> Safety["Configured gateway safety classification"]
  API --> Replies["Configured gateway response stream"]
  Supabase --> RLS["Postgres constraints and row policies"]
  Browser --> Device["Local camera preview and browser speech APIs"]
```

The Node HTTP listener adapts streams to Fetch APIs and serves immutable build assets. TanStack Start renders HTML and hydrates routes. The AI route validates JSON before checking a verified Auth identity, reads an atomic consent and quota decision in Postgres, and streams newline-delimited events. It uses separate upstream calls for safety and generation.

Private screens are gated in the browser for usability. Every private data request is separately authorized in Postgres. The server uses the user's bearer token for quota checks. Only the account deletion handler uses the service credential, after fresh password confirmation.

Wellness insights are derived on demand from check-ins. Camera frames remain on device. The application requests dictation and camera separately. Presence of the face estimation route does not authorize model assets.
