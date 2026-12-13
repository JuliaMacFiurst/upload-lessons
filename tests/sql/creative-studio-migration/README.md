# Creative Studio migration validation

These SQL scripts are for an EMPTY DISPOSABLE PostgreSQL 17 database only.
They create roles, schemas, synthetic rows and test tables. Never run the
baseline, seed or verification scripts against production.

Validated migration SHA-256:
`f6cc5ae07b494c812bbabd16c0c765905d5b7ba71f263cc81a4fadcc47baa176`

Run with psql ON_ERROR_STOP=1, in this order:
1. baseline.sql
2. seed.sql
3. supabase/migrations/20261124000200_reuse_bedtime_stories_for_creative_studio.sql
4. The same migration again (idempotency check).
5. verify.sql
6. published.sql

The baseline was extracted read-only from project wazoncnmsxbjzvbjenpw.
preflight-snapshot.json records schema, ACL, RLS and row count before
production application. It contains no row data or credentials.

Production application is NOT authorized by running these tests.
Do not use a general db push: local and remote histories differ.
CLI 2.51.0 supports migration repair for an exact version, but repair alone
does not apply SQL. Any future production run must confirm backup recovery,
apply only the verified file transactionally, and register version
20261124000200 only after successful execution.

Production execution completed on 2026-11-25 for project wazoncnmsxbjzvbjenpw.
The verified file was applied transactionally through Supabase apply_migration.
Its automatically generated history version 20261125215716 was then changed,
with an exact row/name guard, to the approved version 20261124000200.
No other migration history rows were repaired. A protected local backup is at
/Users/julia_mac/AI-Workspace/backups/creative-studio-20261125 (outside Git).
Restore was tested in PostgreSQL 17.9. All 15 original rows had the same
UTC JSONB aggregate digest before restore, after restore, and after migration:
53766104a5ffddac38e8d7a64436da49.
PostgREST anon public SELECT succeeded; private columns returned 42501.
Effective authenticated privileges exclude the same private columns.
