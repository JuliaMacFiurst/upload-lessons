\set ON_ERROR_STOP on
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
insert into public.bedtime_stories(slug,status,content_type,slides,is_published,publish_date,full_json)
values ('published','exported','image','[]',true,now()-interval '1 day','{"private":"synthetic"}'),
('draft','draft','image','[]',false,null,'{}'),
('future','scheduled','image','[]',true,now()+interval '1 day','{}'),
('slideshow','exported','slideshow','[{"page":1},{"page":2}]',true,now()-interval '1 day','{}'),
('image','exported','image','[]',true,now()-interval '1 day','{}'),
('video','exported','video','[]',true,now()-interval '1 day','{}');
create table baseline_snapshot as select id,to_jsonb(s) as data from public.bedtime_stories s;
