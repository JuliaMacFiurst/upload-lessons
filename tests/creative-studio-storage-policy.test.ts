import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root=resolve(import.meta.dirname,'..');

test('Creative Studio reuses bedtime_stories and migration keeps its document out of public column grants',()=>{
 const migration=readFileSync(resolve(root,'supabase/migrations/20261124000200_reuse_bedtime_stories_for_creative_studio.sql'),'utf8');
 const deprecated=resolve(root,'supabase/migrations/20261124000100_creative_studio_private_projects.sql');
 assert.match(migration,/add column if not exists creative_studio_document jsonb/);
 assert.match(migration,/add column if not exists creative_studio_owner_id uuid/);
 assert.match(migration,/revoke select on table public\.bedtime_stories from anon, authenticated/);
 assert.doesNotMatch(migration,/grant select \([\s\S]*?creative_studio_document/i);
 assert.throws(()=>readFileSync(deprecated,'utf8'),/ENOENT/);
});
