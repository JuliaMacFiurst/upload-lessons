-- Editable compositions must not live in bedtime_stories.full_json: published
-- bedtime_stories rows are selectable by anon under the existing RLS policy.
-- Publication stays in bedtime_stories; this table contains private drafts only.
create table if not exists public.creative_studio_projects (
  story_id uuid primary key references public.bedtime_stories(id) on delete cascade,
  project_id uuid not null unique,
  owner_id uuid not null references auth.users(id),
  document jsonb not null check (jsonb_typeof(document) = 'object'),
  updated_at timestamptz not null default now()
);

create index if not exists creative_studio_projects_owner_updated_idx
  on public.creative_studio_projects (owner_id, updated_at desc);

create or replace function public.touch_creative_studio_project()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists touch_creative_studio_project on public.creative_studio_projects;
create trigger touch_creative_studio_project
before update on public.creative_studio_projects
for each row execute function public.touch_creative_studio_project();

alter table public.creative_studio_projects enable row level security;
revoke all on public.creative_studio_projects from anon, authenticated;
grant select, insert, update, delete on public.creative_studio_projects to service_role;
-- Admin API uses the existing service-role client after verifying admin auth
-- and comparing owner_id. No client-side table access is granted.
