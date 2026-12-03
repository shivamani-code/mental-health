# API

| Request                  | Behavior                                                                                                                                             |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET /healthz             | 200 when the server can answer requests.                                                                                                             |
| GET /readyz              | 200 when required service settings and public HTTPS origin are configured. 503 when configuration is missing. This check does not contact providers. |
| GET /robots.txt          | Disallows indexing in private staging and lists private paths on a configured public deployment.                                                     |
| GET /sitemap.xml         | Lists configured public and published routes when a valid HTTPS origin is set.                                                                       |
| GET /api/articles        | Published database articles. The built-in library remains available on DB failure.                                                                   |
| POST /api/chat           | Verified bearer session and versioned consent. JSON request and newline-delimited JSON response.                                                     |
| POST /api/account/delete | Verified bearer session and JSON with current password. Confirms password before deleting that Auth user.                                            |

Chat expects `messages` with `role` in `user` or `assistant`, a valid `persona` and a configured language choice. The last message must be from the user. A request accepts at most 21 recent messages, 12,000 characters total and a bounded request body. The application requests at most 512 output tokens and limits received output to 4,000 characters. A successful stream ends with a `done` event. A `support` event triggers local emergency guidance. An `error` event means the response is incomplete and can be retried.

Expected JSON failure codes include 400 invalid input, 401 no verified session, 403 forbidden, 405 wrong method, 415 unsupported body type, 429 unavailable consent or quota, and 503 unavailable service. API errors avoid exposing provider payloads or configuration secrets.

Supabase RPCs for contact, articles and administration act on the authenticated identity. See [database access](DATABASE.md).
