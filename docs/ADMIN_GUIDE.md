# Administrator guide

Create a verified Auth account in your authorized Supabase project. Have a database owner insert the operator's UUID into `public.user_roles` with `role = 'admin'`. Grant the minimum number of accounts. Require MFA at the deployment identity boundary and rotate operator access as staff change.

Open `/admin` while signed in. The inbox supports search by subject, ordering, pagination, read status and confirmed deletion. Article management accepts original educational content, an HTTPS source and a unique slug. Save a draft first, review it separately, and publish only after editorial review. Unpublish by saving a draft. The activity feed records inbox changes and article writes without recording their contents.

Operators have no application path to private chat transcripts or check-ins. Accounts may be administered in the Supabase operator console under separate authorization. The product has no moderation console while its public community is closed.
