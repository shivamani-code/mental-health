# Database

Apply the SQL in `supabase/migrations` in filename order to a fresh Supabase project. Review against a backup before adapting these migrations to an existing schema. No operation against the original owner's project was authorized or performed.

| Table            | Access                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------ |
| preferences      | Owner only. Consent version, saved chat choice, conversation style, language and reminder time.              |
| conversations    | Owner only. Account consent required for writes. Bounded message snapshot and title per conversation.        |
| checkins         | Owner only. Separate consent required for writes. One row per account and date.                              |
| contact_messages | Owner and admin can read. Authenticated submission procedure applies quota. Admin procedure records changes. |
| articles         | Published rows are publicly readable. Drafts and changes require the admin role.                             |
| user_roles       | Created directly by an authorized database owner. Application users cannot grant roles.                      |
| audit_events     | Admin-readable. Mutation procedures record action and record ID.                                             |
| private.usage    | Protected quota timestamps, scoped by account and feature.                                                   |

Most records are removed by foreign key cascade when the Auth user is deleted. Admin audit actor links become null. The database owner can run `private.purge_expired(contact_before, audit_before)` under the deployment’s approved retention policy. This also removes expired usage timestamps. Never schedule contact or audit purges before retention policy and backup requirements have been accepted.

For a local Supabase stack, start with `supabase start`, then apply changes with `supabase db reset` on that local database only. For a named staging project use `supabase link --project-ref <staging-project-ref>` followed by `supabase db push`. Synthetic database users in `tests/database.test.mjs` are isolated in memory. No users or passwords are seeded into Supabase.

To regenerate official client types against the authorized project, use `supabase gen types typescript --local` on the installed local stack. The delivered types are maintained with the delivered schema and have been exercised by the type checker and DB tests.
