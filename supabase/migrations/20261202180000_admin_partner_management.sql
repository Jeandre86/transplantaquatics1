create table if not exists public.site_partners (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null check (category in ('Partners', 'High Performance Partners', 'Event Partners', 'Collaborations')),
  tagline text not null default '',
  description text[] not null default '{}',
  website text not null default '',
  website_label text not null default 'Visit website',
  logo_url text not null default '',
  logo_alt text not null default '',
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint site_partners_slug_format check (slug ~ '^[a-z0-9-]+$')
);

alter table public.site_partners enable row level security;

drop policy if exists "Published partners are public" on public.site_partners;
create policy "Published partners are public" on public.site_partners
  for select to anon, authenticated using (is_published);

drop policy if exists "Partner managers can read all partners" on public.site_partners;
create policy "Partner managers can read all partners" on public.site_partners
  for select to authenticated using (public.has_admin_permission('manage_articles'));

drop policy if exists "Partner managers can insert partners" on public.site_partners;
create policy "Partner managers can insert partners" on public.site_partners
  for insert to authenticated with check (public.has_admin_permission('manage_articles'));

drop policy if exists "Partner managers can update partners" on public.site_partners;
create policy "Partner managers can update partners" on public.site_partners
  for update to authenticated using (public.has_admin_permission('manage_articles'))
  with check (public.has_admin_permission('manage_articles'));

drop policy if exists "Partner managers can delete partners" on public.site_partners;
create policy "Partner managers can delete partners" on public.site_partners
  for delete to authenticated using (public.has_admin_permission('manage_articles'));

grant select on public.site_partners to anon, authenticated;
grant insert, update, delete on public.site_partners to authenticated;

insert into public.site_partners (slug, name, category, tagline, description, website, website_label, logo_url, logo_alt, sort_order)
values (
  'world-transplant-games-federation',
  'World Transplant Games Federation',
  'Partners',
  'The Federation is at the heart of the international Games that bring transplant athletes together.',
  array[
    'The World Transplant Games Federation (WTGF) is an international organisation that celebrates successful transplantation through the World Transplant Games and promotes awareness of organ donation and the benefits of sport after transplant. The Federation says the first competitive event for transplant recipients was held in Portsmouth in 1978.',
    'Swimming has been part of the World Transplant Games since their beginning. Its programme includes individual races and relays across the recognised strokes, with event details set out in the rules for each Games.'
  ],
  'https://wtgf.org/about-us/', 'About the WTGF', '/assets/world-transplant-games-federation-logo.png', 'World Transplant Games Federation', 0
)
on conflict (slug) do nothing;
