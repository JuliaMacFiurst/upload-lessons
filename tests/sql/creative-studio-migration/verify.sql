\set ON_ERROR_STOP on
do $$ begin
 if exists(select 1 from baseline_snapshot b full join public.bedtime_stories s using(id) where b.data is distinct from (to_jsonb(s)-'creative_studio_document'-'creative_studio_owner_id')) then raise exception 'Existing data changed'; end if;
 if not exists(select 1 from pg_indexes where indexname='bedtime_stories_creative_studio_owner_updated_idx' and indexdef like '%WHERE (creative_studio_owner_id IS NOT NULL)%') then raise exception 'Partial index missing'; end if;
 begin update public.bedtime_stories set creative_studio_document='{}' where slug='draft'; raise exception 'CHECK accepted missing owner'; exception when check_violation then null; end;
 begin update public.bedtime_stories set creative_studio_document='[]',creative_studio_owner_id='00000000-0000-0000-0000-000000000001' where slug='draft'; raise exception 'CHECK accepted array'; exception when check_violation then null; end;
 begin update public.bedtime_stories set creative_studio_document='{}',creative_studio_owner_id='00000000-0000-0000-0000-000000000099' where slug='draft'; raise exception 'FK accepted unknown owner'; exception when foreign_key_violation then null; end;
end $$;
set role service_role;
insert into public.bedtime_stories(slug,content_type,creative_studio_document,creative_studio_owner_id)
values ('owner-one','image','{"synthetic":1}','00000000-0000-0000-0000-000000000001'),
('owner-two','image','{"synthetic":2}','00000000-0000-0000-0000-000000000002');
do $$ begin
 if (select count(*) from public.bedtime_stories)<>8 then raise exception 'Service role missing rows'; end if;
 if (select count(creative_studio_document) from public.bedtime_stories)<>2 then raise exception 'Documents missing'; end if;
end $$;
reset role;

set role anon;
do $$ begin
 if (select count(id) from public.bedtime_stories)<>4 then raise exception 'RLS visible row count wrong'; end if;
 if exists(select id from public.bedtime_stories where slug in ('draft','future','owner-one','owner-two')) then raise exception 'Private row visible'; end if;
 begin perform creative_studio_document from public.bedtime_stories; raise exception 'Document leaked'; exception when insufficient_privilege then null; end;
 begin perform creative_studio_owner_id from public.bedtime_stories; raise exception 'Owner leaked'; exception when insufficient_privilege then null; end;
 begin perform full_json from public.bedtime_stories; raise exception 'full_json leaked'; exception when insufficient_privilege then null; end;
 begin perform * from public.bedtime_stories; raise exception 'SELECT star unexpectedly permitted'; exception when insufficient_privilege then null; end;
 begin update public.bedtime_stories set title='{}' where slug='published'; if found then raise exception 'Public mutation permitted'; end if; exception when insufficient_privilege then null; end;
end $$;
reset role;

set role authenticated;
do $$ begin
 if (select count(id) from public.bedtime_stories)<>4 then raise exception 'RLS visible row count wrong'; end if;
 if exists(select id from public.bedtime_stories where slug in ('draft','future','owner-one','owner-two')) then raise exception 'Private row visible'; end if;
 begin perform creative_studio_document from public.bedtime_stories; raise exception 'Document leaked'; exception when insufficient_privilege then null; end;
 begin perform creative_studio_owner_id from public.bedtime_stories; raise exception 'Owner leaked'; exception when insufficient_privilege then null; end;
 begin perform full_json from public.bedtime_stories; raise exception 'full_json leaked'; exception when insufficient_privilege then null; end;
 begin perform * from public.bedtime_stories; raise exception 'SELECT star unexpectedly permitted'; exception when insufficient_privilege then null; end;
 begin update public.bedtime_stories set title='{}' where slug='published'; if found then raise exception 'Public mutation permitted'; end if; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ declare stamp timestamptz; affected integer; begin
 select updated_at into stamp from public.bedtime_stories where slug='owner-one';
 update public.bedtime_stories set creative_studio_document='{"new":true}' where slug='owner-one' and updated_at=stamp;
 get diagnostics affected=row_count;
 if affected<>1 then raise exception 'First CAS failed'; end if;
 update public.bedtime_stories set creative_studio_document='{"stale":true}' where slug='owner-one' and updated_at=stamp;
 get diagnostics affected=row_count;
 if affected<>0 then raise exception 'Stale CAS overwrote data'; end if;
end $$;
select 'ALL LOCAL POSTGRES ASSERTIONS PASSED' as result;
