-- Community: public profiles, published themes, and premium (docs/data-security-plan.md, section D).
-- Anyone can look; only the owner of an account can change what's theirs; premium is set by the server alone.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);

create table public.themes (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  about text not null default '' check (char_length(about) <= 300),
  file text not null check (file ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.crackedui$'),
  picture text check (picture ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'),
  bytes integer not null check (bytes between 1 and 33554432),
  published_at timestamptz not null default now()
);
create index themes_newest on public.themes (published_at desc);
create index themes_by_owner on public.themes (owner, published_at desc);

-- who has premium, and until when; no grant lets an account write here
create table public.premium (
  id uuid primary key references auth.users (id) on delete cascade,
  until timestamptz not null
);

-- policies alone don't take back Supabase's default grants, so start from none
revoke all on public.profiles, public.themes, public.premium from anon, authenticated;
grant select on public.profiles, public.themes to anon, authenticated;
grant insert (id, name), update (name) on public.profiles to authenticated;
grant insert (owner, name, about, file, picture, bytes), delete on public.themes to authenticated;
grant select on public.premium to authenticated;

alter table public.profiles enable row level security;
alter table public.themes enable row level security;
alter table public.premium enable row level security;

create policy "anyone can look at profiles" on public.profiles for select using (true);
create policy "an account makes its own profile" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "an account renames only itself" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "anyone can look at published themes" on public.themes for select using (true);
create policy "publish as yourself, into your own folder" on public.themes for insert to authenticated
  with check (owner = (select auth.uid()) and split_part(file, '/', 1) = owner::text and (picture is null or split_part(picture, '/', 1) = owner::text));
create policy "take down only your own themes" on public.themes for delete to authenticated using (owner = (select auth.uid()));

create policy "see only your own premium" on public.premium for select to authenticated using (id = (select auth.uid()));

-- at most 10 themes an hour per account, so one account can't flood the Marketplace
create function public.publish_limit() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.themes where owner = new.owner and published_at > now() - interval '1 hour') >= 10 then
    raise exception 'publish limit: 10 themes an hour' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger publish_limit before insert on public.themes for each row execute function public.publish_limit();

-- the files themselves: anyone can download, an account uploads only into its own folder
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('themes', 'themes', true, 33554432, array['application/octet-stream', 'image/jpeg']);

-- at most 40 files in a folder (20 themes with their covers), so an account can't use the bucket as free file hosting;
-- taking a theme down removes its files, which makes room again
create function public.my_file_count() returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects where bucket_id = 'themes' and (storage.foldername(name))[1] = (select auth.uid())::text
$$; -- outside the rules on purpose: a rule can't count its own table; it counts only the caller's folder
revoke execute on function public.my_file_count() from public, anon;
grant execute on function public.my_file_count() to authenticated;
create policy "upload into your own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'themes' and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 1 -- no folders inside: deleting the account lists one level and must find every file
    and public.my_file_count() < 40);
-- removing a file reads it first, so an account needs to see its own files (downloads go through the public bucket, not this)
create policy "see your own files" on storage.objects for select to authenticated
  using (bucket_id = 'themes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "remove from your own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'themes' and (storage.foldername(name))[1] = (select auth.uid())::text);
