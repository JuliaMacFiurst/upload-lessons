\set ON_ERROR_STOP on
update public.bedtime_stories set is_published=true,publish_date=now()-interval '1 day',status='exported' where slug='owner-two';
set role anon;
do $$ begin
 if (select count(id) from public.bedtime_stories where slug='owner-two')<>1 then raise exception 'Published Creative project hidden'; end if;
 begin perform creative_studio_document from public.bedtime_stories where slug='owner-two'; raise exception 'Published document leaked'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role authenticated;
do $$ begin
 if (select count(id) from public.bedtime_stories where slug='owner-two')<>1 then raise exception 'Published Creative project hidden'; end if;
 begin perform full_json from public.bedtime_stories where slug='owner-two'; raise exception 'Published private JSON leaked'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'PUBLISHED PRIVATE DOCUMENT PROTECTED' as result;
