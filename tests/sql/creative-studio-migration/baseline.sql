create role anon; create role authenticated; create role service_role bypassrls;
create schema auth;
create table auth.users(id uuid primary key);
create type public.bedtime_story_status as enum ('draft','ready','exported','scheduled','published','archived');
create table public.bedtime_stories (
"id" uuid default gen_random_uuid() not null,
"slug" text not null,
"status" bedtime_story_status default 'draft'::bedtime_story_status not null,
"title" jsonb default '{}'::jsonb not null,
"emotional_theme" jsonb default '{}'::jsonb not null,
"full_json" jsonb default '{}'::jsonb not null,
"slides" jsonb default '[]'::jsonb not null,
"images" jsonb default '{}'::jsonb not null,
"cover_image_url" text,
"instagram_caption" jsonb default '{}'::jsonb not null,
"instagram_hashtags" text[] default '{}'::text[] not null,
"collection_tags" text[] default '{}'::text[] not null,
"visual_tags" text[] default '{}'::text[] not null,
"stamp_assets" jsonb default '[]'::jsonb not null,
"marker_assets" jsonb default '[]'::jsonb not null,
"exported_image_urls" jsonb default '{}'::jsonb not null,
"publish_date" timestamp with time zone,
"is_published" boolean default false not null,
"created_at" timestamp with time zone default now() not null,
"updated_at" timestamp with time zone default now() not null,
"content_type" text default 'slideshow'::text not null,
"description" jsonb default '{}'::jsonb not null,
"media" jsonb default '{}'::jsonb not null,
constraint "bedtime_stories_content_type_check" CHECK ((content_type = ANY (ARRAY['slideshow'::text, 'video'::text, 'image'::text]))),
constraint "bedtime_stories_description_object_check" CHECK ((jsonb_typeof(description) = 'object'::text)),
constraint "bedtime_stories_emotional_theme_check" CHECK ((jsonb_typeof(emotional_theme) = 'object'::text)),
constraint "bedtime_stories_exported_image_urls_check" CHECK ((jsonb_typeof(exported_image_urls) = 'object'::text)),
constraint "bedtime_stories_full_json_check" CHECK ((jsonb_typeof(full_json) = 'object'::text)),
constraint "bedtime_stories_images_check" CHECK ((jsonb_typeof(images) = 'object'::text)),
constraint "bedtime_stories_instagram_caption_check" CHECK ((jsonb_typeof(instagram_caption) = 'object'::text)),
constraint "bedtime_stories_marker_assets_check" CHECK ((jsonb_typeof(marker_assets) = 'array'::text)),
constraint "bedtime_stories_media_object_check" CHECK ((jsonb_typeof(media) = 'object'::text)),
constraint "bedtime_stories_pkey" PRIMARY KEY (id),
constraint "bedtime_stories_slides_check" CHECK ((jsonb_typeof(slides) = 'array'::text)),
constraint "bedtime_stories_slides_count_check" CHECK ((((content_type = 'slideshow'::text) AND ((jsonb_array_length(slides) >= 1) AND (jsonb_array_length(slides) <= 10))) OR ((content_type = ANY (ARRAY['video'::text, 'image'::text])) AND ((jsonb_array_length(slides) >= 0) AND (jsonb_array_length(slides) <= 10))))),
constraint "bedtime_stories_slug_key" UNIQUE (slug),
constraint "bedtime_stories_stamp_assets_check" CHECK ((jsonb_typeof(stamp_assets) = 'array'::text)),
constraint "bedtime_stories_title_check" CHECK ((jsonb_typeof(title) = 'object'::text)));
CREATE INDEX bedtime_stories_publish_date_idx ON public.bedtime_stories USING btree (is_published, publish_date DESC);
CREATE INDEX bedtime_stories_slug_idx ON public.bedtime_stories USING btree (slug);
CREATE INDEX bedtime_stories_status_idx ON public.bedtime_stories USING btree (status, created_at DESC);
CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$
;
CREATE TRIGGER update_bedtime_stories_updated_at BEFORE UPDATE ON public.bedtime_stories FOR EACH ROW EXECUTE FUNCTION set_updated_at();
alter table public.bedtime_stories enable row level security;
create policy "Public can read published bedtime stories" on public.bedtime_stories for select to anon, authenticated using (((is_published = true) AND (publish_date IS NOT NULL) AND (publish_date <= now())));
grant usage on schema public to anon,authenticated,service_role;
grant all on public.bedtime_stories to anon,authenticated,service_role;
