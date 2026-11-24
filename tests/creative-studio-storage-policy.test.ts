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

test('public Library column lists are fully covered while private JSON stays excluded',()=>{
 const migration=readFileSync(resolve(root,'supabase/migrations/20261124000200_reuse_bedtime_stories_for_creative_studio.sql'),'utf8');
 const library=readFileSync(resolve(root,'../capybara_tales/lib/library.ts'),'utf8');
 const legacy=readFileSync(resolve(root,'../capybara_tales/lib/bedtimeStories.ts'),'utf8');
 const grant=migration.match(/grant select \(([\s\S]*?)\) on table public\.bedtime_stories/i)?.[1] || '';
 const granted=new Set(grant.replace(/\s+/g,' ').split(',').map(value=>value.trim()).filter(Boolean));
 for(const source of [library.match(/const EXPANDED_COLUMNS = "([^"]+)"/)?.[1],library.match(/const LEGACY_COLUMNS = "([^"]+)"/)?.[1],legacy.match(/const PUBLIC_STORY_COLUMNS = "([^"]+)"/)?.[1]]){
   for(const column of (source||'').split(',').map(value=>value.trim()).filter(Boolean))assert.ok(granted.has(column),`${column} is required by a public loader`);
 }
 for(const privateColumn of ['full_json','creative_studio_document','creative_studio_owner_id'])assert.ok(!granted.has(privateColumn),`${privateColumn} must not be publicly selectable`);
});

test('Creative Studio save compares the story id, owner and revision atomically',()=>{
 const route=readFileSync(resolve(root,'pages/api/admin/creative-studio/projects/[projectId].ts'),'utf8');
 assert.match(route,/\.eq\('id',storyId\)\.eq\('creative_studio_owner_id',session\.ownerId\)\.eq\('updated_at',story\.updated_at\)/);
 assert.match(route,/Project changed in another session/);
});
