-- Database Reuse First: Creative Studio is a private editable representation
-- of an existing Library item, not a second publication entity.  The project
-- stays on its bedtime_stories row and is never exposed through the public
-- Library column set.
alter table public.bedtime_stories
  add column if not exists creative_studio_document jsonb,
  add column if not exists creative_studio_owner_id uuid references auth.users(id);

alter table public.bedtime_stories
  drop constraint if exists bedtime_stories_creative_studio_document_check;

alter table public.bedtime_stories
  add constraint bedtime_stories_creative_studio_document_check
  check (
    (creative_studio_document is null and creative_studio_owner_id is null)
    or (
      creative_studio_document is not null
      and creative_studio_owner_id is not null
      and jsonb_typeof(creative_studio_document) = 'object'
    )
  );

create index if not exists bedtime_stories_creative_studio_owner_updated_idx
  on public.bedtime_stories (creative_studio_owner_id, updated_at desc)
  where creative_studio_owner_id is not null;

-- RLS permits public reads of published rows.  Table-level SELECT previously
-- made every column addressable through PostgREST, so reserve editable and
-- authoring JSON for the service-role admin API by granting only public data
-- columns to anon/authenticated.  Existing admin code uses service_role after
-- assertAdminUser(), and public Library queries already select this subset.
revoke select on table public.bedtime_stories from anon, authenticated;

grant select (
  id, slug, status, title, description, content_type, media,
  emotional_theme, slides, images, cover_image_url, instagram_caption,
  instagram_hashtags, collection_tags, visual_tags, stamp_assets,
  marker_assets, exported_image_urls, publish_date, is_published,
  created_at, updated_at
) on table public.bedtime_stories to anon, authenticated;
