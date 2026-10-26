-- The account can claim a current profile while historical Games swims remain attached to an
-- unclaimed archive profile. Resolve those archive rows to the claimed profile by exact identity.

alter table public.swimmer_results
  add column if not exists result_date date;
alter table public.imported_official_performances
  add column if not exists result_date date;

-- Keep existing Dresden 2025 swims on their official competition dates as well.
update public.swimmer_results r
set result_date = case
  when r.source_result_key in ('result-081f1c093a77050791ca4abb', 'result-7a3a2482576a293f2622e274') then date '2025-08-20'
  when r.source_result_key in ('result-3b644f566fb40504afe2268a', 'result-62e73b699d2e603ac78d4f8e', 'result-08d6a39c4918861263f381a4') then date '2025-08-21'
end
from public.submitted_meets sm
join public.meet_catalog mc on mc.id = sm.catalog_meet_id
where r.meet_id = sm.id
  and mc.catalog_key = 'world-transplant-games-summer:25:2025'
  and r.source_result_key in (
    'result-3b644f566fb40504afe2268a', 'result-62e73b699d2e603ac78d4f8e',
    'result-081f1c093a77050791ca4abb', 'result-08d6a39c4918861263f381a4',
    'result-7a3a2482576a293f2622e274'
  );

update public.imported_official_performances p
set result_date = case
  when p.event ilike '%50%backstroke%' and p.time_original = '32.54' then date '2025-08-20'
  when p.event ilike '%50%butterfly%' and p.time_original = '28.60' then date '2025-08-20'
  when p.event ilike '%100%backstroke%' and p.time_original = '1:12.93' then date '2025-08-21'
  when p.event ilike '%400%freestyle%' and p.time_original = '4:56.77' then date '2025-08-21'
  when p.event ilike '%50%breaststroke%' and p.time_original = '34.98' then date '2025-08-21'
end
from public.meet_catalog mc
where p.meet_catalog_id = mc.id
  and mc.catalog_key = 'world-transplant-games-summer:25:2025'
  and lower(trim(p.swimmer_name)) = 'jeandre geldenhuys'
  and p.country ilike '%south africa%'
  and p.gender ilike 'men'
  and (
    (p.event ilike '%50%backstroke%' and p.time_original = '32.54')
    or (p.event ilike '%50%butterfly%' and p.time_original = '28.60')
    or (p.event ilike '%100%backstroke%' and p.time_original = '1:12.93')
    or (p.event ilike '%400%freestyle%' and p.time_original = '4:56.77')
    or (p.event ilike '%50%breaststroke%' and p.time_original = '34.98')
  );

create or replace function public.get_public_swimmer_profile_results(p_swimmer_id uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with target as (
    select profile_row.*,
      owner_profile.account_id as target_account_id
    from public.get_public_swimmer_directory() profile_row
    left join public.swimmer_profiles owner_profile on owner_profile.id = profile_row.id
    where profile_row.id = p_swimmer_id
  ), rows as (
    select r.id::text as row_id, coalesce(r.result_date::timestamptz, r.created_at) as created_at, coalesce(r.result_date, m.meet_date) as meet_date,
      (to_jsonb(r) - 'submitted_by' - 'updated_at')
      || jsonb_build_object(
        'athlete_id', p_swimmer_id, 'swimmer_id', p_swimmer_id, 'is_relay', false,
        'submitted_meets', case when m.id is null then null else jsonb_build_object(
          'name', m.name, 'meet_date', coalesce(r.result_date, m.meet_date), 'end_date', m.end_date,
          'meet_year', coalesce(m.meet_year, mc.year), 'location', m.location, 'course', m.course,
          'is_world_transplant_games', (coalesce(m.is_world_transplant_games, false)
            or coalesce(mc.category = 'World Transplant Games', false) or coalesce(m.name ilike '%World Transplant Games%', false))
        ) end
      ) as result
    from public.swimmer_results r
    left join public.swimmer_profiles result_profile on result_profile.id = coalesce(r.athlete_id, r.swimmer_id)
    left join public.submitted_meets m on m.id = r.meet_id
    left join public.meet_catalog mc on mc.id = m.catalog_meet_id
    cross join target t
    where r.status <> 'rejected'
      and (
        coalesce(r.athlete_id, r.swimmer_id) = p_swimmer_id
        or (result_profile.archive_imported
          and ((result_profile.account_id is null and not result_profile.is_claimed)
            or result_profile.account_id = t.target_account_id)
          and lower(trim(result_profile.first_name || ' ' || result_profile.last_name)) = lower(trim(t.first_name || ' ' || t.last_name))
          and lower(trim(coalesce(result_profile.country, ''))) = lower(trim(coalesce(t.country, '')))
          and lower(trim(coalesce(result_profile.gender, ''))) = lower(trim(coalesce(t.gender, ''))))
        or (r.athlete_id is null and r.swimmer_id is null
          and lower(trim(r.swimmer_name)) = lower(trim(t.first_name || ' ' || t.last_name))
          and lower(trim(coalesce(r.country, ''))) = lower(trim(coalesce(t.country, '')))
          and lower(trim(coalesce(r.gender, ''))) = lower(trim(coalesce(t.gender, ''))))
      )
    union all
    select p.id::text, coalesce(p.result_date::timestamptz, mc.meet_date::timestamptz, p.published_at), coalesce(p.result_date, mc.meet_date),
      jsonb_build_object(
        'id', p.id::text, 'swimmer_id', p_swimmer_id, 'athlete_id', p_swimmer_id,
        'event', p.event, 'time', coalesce(p.time_original, p.race_status), 'age_group', coalesce(p.age_group, '—'),
        'points', null, 'placing', p.placing, 'record_candidate', false,
        'record_candidate_status', 'not_candidate', 'status', 'verified',
        'created_at', coalesce(p.result_date::timestamptz, mc.meet_date::timestamptz, p.published_at),
        'meet_id', null, 'swimmer_name', coalesce(nullif(trim(p.swimmer_name), ''), trim(sp.first_name || ' ' || sp.last_name)),
        'country', coalesce(sp.country, p.country, ''), 'country_code', sp.country_code,
        'gender', coalesce(sp.gender, p.gender, ''), 'transplant_type', sp.transplant_type,
        'course', p.course, 'round_name', p.round_name,
        'represented_club_id', sp.club_id, 'represented_club_name', coalesce(c.name, sp.club_name),
        'is_relay', false,
        'submitted_meets', jsonb_build_object(
          'name', mc.name, 'meet_date', coalesce(p.result_date, mc.meet_date), 'end_date', mc.end_date,
          'meet_year', mc.year, 'location', concat_ws(', ', mc.host_city, mc.host_country),
          'course', p.course, 'is_world_transplant_games', mc.category = 'World Transplant Games'
        )
      )
    from public.imported_official_performances p
    join public.admin_import_batches b on b.id = p.batch_id and b.status = 'published'
    join public.meet_catalog mc on mc.id = p.meet_catalog_id
    cross join target t
    left join lateral (
      select candidate.id from (
        select d.id, count(*) over () as candidate_count
        from public.get_public_swimmer_directory() d
        where lower(trim(d.first_name || ' ' || d.last_name)) = lower(trim(p.swimmer_name))
          and (nullif(trim(p.country), '') is null or lower(trim(coalesce(d.country, ''))) = lower(trim(p.country)))
          and (nullif(trim(p.gender), '') is null or lower(trim(coalesce(d.gender, ''))) = lower(trim(p.gender)))
      ) candidate where candidate.candidate_count = 1 limit 1
    ) resolved on true
    left join public.swimmer_profiles official_profile on official_profile.id = p.swimmer_id
    left join public.swimmer_profiles sp on sp.id = coalesce(p.swimmer_id, resolved.id,
      case when lower(trim(p.swimmer_name)) = lower(trim(t.first_name || ' ' || t.last_name))
        and lower(trim(coalesce(p.country, ''))) = lower(trim(coalesce(t.country, '')))
        and lower(trim(coalesce(p.gender, ''))) = lower(trim(coalesce(t.gender, '')))
        then p_swimmer_id end)
    left join public.clubs c on c.id = sp.club_id
    where (p.swimmer_id = p_swimmer_id or resolved.id = p_swimmer_id
        or (official_profile.archive_imported
          and ((official_profile.account_id is null and not official_profile.is_claimed)
            or official_profile.account_id = t.target_account_id)
          and lower(trim(official_profile.first_name || ' ' || official_profile.last_name)) = lower(trim(t.first_name || ' ' || t.last_name))
          and lower(trim(coalesce(official_profile.country, ''))) = lower(trim(coalesce(t.country, '')))
          and lower(trim(coalesce(official_profile.gender, ''))) = lower(trim(coalesce(t.gender, ''))))
        or (p.swimmer_id is null
          and lower(trim(p.swimmer_name)) = lower(trim(t.first_name || ' ' || t.last_name))
          and lower(trim(coalesce(p.country, ''))) = lower(trim(coalesce(t.country, '')))
          and lower(trim(coalesce(p.gender, ''))) = lower(trim(coalesce(t.gender, ''))))) and not p.is_relay
      and not exists (
        select 1 from public.swimmer_results existing
        left join public.submitted_meets submitted on submitted.id = existing.meet_id
        where coalesce(existing.athlete_id, existing.swimmer_id) = coalesce(p.swimmer_id, resolved.id)
          and existing.event = p.event and existing.time = p.time_original
          and coalesce(existing.age_group, '') = coalesce(p.age_group, '')
          and coalesce(existing.course, submitted.course, '') = coalesce(p.course, '')
          and coalesce(existing.round_name, '') = coalesce(p.round_name, '')
          and submitted.catalog_meet_id = p.meet_catalog_id
      )
  )
  select coalesce(jsonb_agg(result order by meet_date desc nulls last, created_at desc, row_id), '[]'::jsonb)
  from rows;
$$;
revoke all on function public.get_public_swimmer_profile_results(uuid) from public;
grant execute on function public.get_public_swimmer_profile_results(uuid) to anon, authenticated;


create or replace function public.get_my_swimmer_event_rankings(p_swimmer_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.swimmer_profiles sp
    where sp.id = p_swimmer_id and sp.account_id = auth.uid()
  ) then
    raise exception 'You can only view rankings for a swimmer profile linked to your account.'
      using errcode = '42501';
  end if;

  return (
    with target_profile as (
      select sp.* from public.swimmer_profiles sp where sp.id = p_swimmer_id and sp.account_id = auth.uid()
    ), source_rows as (
      select r.id::text as id, coalesce(r.result_date::timestamptz, r.created_at) as created_at, r.time, r.event, r.age_group, r.status,
        case when result_link.matches_target then p_swimmer_id else coalesce(r.athlete_id, r.swimmer_id) end as public_athlete_id,
        case when result_link.matches_target then trim(t.first_name || ' ' || t.last_name) else coalesce(nullif(trim(a.first_name || ' ' || a.last_name), ''), r.swimmer_name, 'Unknown swimmer') end as public_name,
        case when result_link.matches_target then coalesce(t.country, r.country, '') else coalesce(a.country, r.country, '') end as public_country,
        case lower(coalesce(case when result_link.matches_target then t.gender else a.gender end, r.gender, ''))
          when 'men' then 'Men' when 'male' then 'Men' when 'boys' then 'Men' when 'm' then 'Men'
          when 'women' then 'Women' when 'female' then 'Women' when 'girls' then 'Women' when 'f' then 'Women' else null end as public_gender,
        coalesce(nullif(trim(r.course), ''), m.course) as public_course,
        coalesce(m.name, mc.name) as public_meet,
        coalesce(r.result_date, m.meet_date, mc.meet_date) as public_date,
        coalesce(m.meet_year, mc.year, extract(year from m.meet_date)::integer,
          extract(year from mc.meet_date)::integer, extract(year from r.created_at)::integer) as season,
        case when result_link.matches_target then t.club_id else a.club_id end as club_id,
        case when result_link.matches_target then coalesce(target_club.name, t.club_name, '') else coalesce(c.name, a.club_name, '') end as public_club,
        (coalesce(m.is_world_transplant_games, false) or coalesce(mc.category = 'World Transplant Games', false) or coalesce(m.name ilike '%World Transplant Games%', false)) as is_wtg,
        case when (coalesce(m.is_world_transplant_games, false) or coalesce(mc.category = 'World Transplant Games', false) or coalesce(m.name ilike '%World Transplant Games%', false))
          then coalesce(m.catalog_meet_id, m.id)::text end as games_meet_key,
        case when r.time ~ '^([0-9]+:)?[0-9]+([.][0-9]{1,3})?$' then
          case when position(':' in r.time) > 0
            then split_part(r.time, ':', 1)::numeric * 60 + split_part(r.time, ':', 2)::numeric
            else r.time::numeric end
          else null end as seconds,
        regexp_match(lower(trim(r.event)), '^([0-9]+)[[:space:]]*m?[[:space:]]*(.*)$') as event_parts
      from public.swimmer_results r
      cross join target_profile t
      left join public.swimmer_profiles result_profile on result_profile.id = coalesce(r.athlete_id, r.swimmer_id)
      left join lateral (
        select (coalesce(r.athlete_id, r.swimmer_id) = p_swimmer_id or
          (result_profile.archive_imported and (result_profile.account_id is null and not result_profile.is_claimed or result_profile.account_id = auth.uid())
            and lower(trim(result_profile.first_name || ' ' || result_profile.last_name)) = lower(trim(t.first_name || ' ' || t.last_name))
            and lower(trim(coalesce(result_profile.country, ''))) = lower(trim(coalesce(t.country, '')))
            and lower(trim(coalesce(result_profile.gender, ''))) = lower(trim(coalesce(t.gender, ''))))
          or (coalesce(r.athlete_id, r.swimmer_id) is null
            and lower(trim(r.swimmer_name)) = lower(trim(t.first_name || ' ' || t.last_name))
            and lower(trim(coalesce(r.country, ''))) = lower(trim(coalesce(t.country, '')))
            and lower(trim(coalesce(r.gender, ''))) = lower(trim(coalesce(t.gender, ''))))) as matches_target
      ) result_link on true
      left join public.athletes a on a.id = coalesce(r.athlete_id, r.swimmer_id)
      left join public.clubs c on c.id = a.club_id
      left join public.clubs target_club on target_club.id = t.club_id
      left join public.submitted_meets m on m.id = r.meet_id
      left join public.meet_catalog mc on mc.id = m.catalog_meet_id
      where r.status <> 'rejected'
      union all
      select p.id::text, coalesce(p.result_date::timestamptz, mc.meet_date::timestamptz, p.published_at), p.time_original,
        p.event, coalesce(p.age_group, ''), 'verified', case when official_link.matches_target then p_swimmer_id else coalesce(p.swimmer_id, resolved.id) end,
        case when official_link.matches_target then trim(t.first_name || ' ' || t.last_name) else coalesce(nullif(trim(a.first_name || ' ' || a.last_name), ''), p.swimmer_name, 'Unknown swimmer') end,
        case when official_link.matches_target then coalesce(t.country, p.country, '') else coalesce(a.country, p.country, '') end,
        case lower(coalesce(case when official_link.matches_target then t.gender else a.gender end, p.gender, ''))
          when 'men' then 'Men' when 'male' then 'Men' when 'boys' then 'Men' when 'm' then 'Men'
          when 'women' then 'Women' when 'female' then 'Women' when 'girls' then 'Women' when 'f' then 'Women' else null end,
        p.course, mc.name, coalesce(p.result_date, mc.meet_date),
        coalesce(mc.year, extract(year from mc.meet_date)::integer, extract(year from p.published_at)::integer),
        case when official_link.matches_target then t.club_id else a.club_id end,
        case when official_link.matches_target then coalesce(target_club.name, t.club_name, '') else coalesce(c.name, a.club_name, '') end,
        mc.category = 'World Transplant Games',
        case when mc.category = 'World Transplant Games' then mc.id::text end,
        case when p.time_original ~ '^([0-9]+:)?[0-9]+([.][0-9]{1,3})?$' then
          case when position(':' in p.time_original) > 0
            then split_part(p.time_original, ':', 1)::numeric * 60 + split_part(p.time_original, ':', 2)::numeric
            else p.time_original::numeric end
          else null end,
        regexp_match(lower(trim(p.event)), '^([0-9]+)[[:space:]]*m?[[:space:]]*(.*)$')
      from public.imported_official_performances p
      cross join target_profile t
      left join public.swimmer_profiles official_profile on official_profile.id = p.swimmer_id
      join public.admin_import_batches b on b.id = p.batch_id and b.status = 'published'
      join public.meet_catalog mc on mc.id = p.meet_catalog_id
      left join lateral (
        select candidate.id from (
          select d.id, count(*) over () as candidate_count
          from public.get_public_swimmer_directory() d
          where lower(trim(d.first_name || ' ' || d.last_name)) = lower(trim(p.swimmer_name))
            and (nullif(trim(p.country), '') is null or lower(trim(coalesce(d.country, ''))) = lower(trim(p.country)))
            and (nullif(trim(p.gender), '') is null or lower(trim(coalesce(d.gender, ''))) = lower(trim(p.gender)))
        ) candidate where candidate.candidate_count = 1 limit 1
      ) resolved on true
      left join lateral (
        select (p.swimmer_id = p_swimmer_id or resolved.id = p_swimmer_id
          or (official_profile.archive_imported and (official_profile.account_id is null and not official_profile.is_claimed or official_profile.account_id = auth.uid())
            and lower(trim(official_profile.first_name || ' ' || official_profile.last_name)) = lower(trim(t.first_name || ' ' || t.last_name))
            and lower(trim(coalesce(official_profile.country, ''))) = lower(trim(coalesce(t.country, '')))
            and lower(trim(coalesce(official_profile.gender, ''))) = lower(trim(coalesce(t.gender, ''))))
          or (p.swimmer_id is null and lower(trim(p.swimmer_name)) = lower(trim(t.first_name || ' ' || t.last_name))
            and lower(trim(coalesce(p.country, ''))) = lower(trim(coalesce(t.country, '')))
            and lower(trim(coalesce(p.gender, ''))) = lower(trim(coalesce(t.gender, ''))))) as matches_target
      ) official_link on true
      left join public.athletes a on a.id = coalesce(resolved.id, p.swimmer_id)
      left join public.clubs c on c.id = a.club_id
      left join public.clubs target_club on target_club.id = t.club_id
      where not p.is_relay and p.race_status = 'OK' and p.time_original is not null
    ), canonical as (
      select s.*,
        case when s.event_parts is null then trim(s.event)
          else (s.event_parts[1] || 'm ') || case
            when s.event_parts[2] like '%free%' then 'Freestyle'
            when s.event_parts[2] like '%back%' then 'Backstroke'
            when s.event_parts[2] like '%breast%' then 'Breaststroke'
            when s.event_parts[2] like '%butterfly%' or s.event_parts[2] like '%fly%' then 'Butterfly'
            when s.event_parts[2] like '%individual medley%' or s.event_parts[2] like '% medley%' or s.event_parts[2] = 'im' then 'Individual Medley'
            else trim(s.event_parts[2]) end end as public_event,
        case when lower(coalesce(s.public_course, '')) in ('lcm', 'long course') then 'LCM'
          when lower(coalesce(s.public_course, '')) in ('scm', 'short course') then 'SCM' else null end as canonical_course,
        case when lower(coalesce(s.age_group, '')) like '%open relay%' then 'Open Relay'
          else replace(replace(trim(s.age_group), '–', '-'), ' years', '') end as canonical_age
      from source_rows s where s.seconds is not null
    ), with_strokes as (
      select c.*,
        case when c.public_event ilike '% freestyle' then 'Freestyle'
          when c.public_event ilike '% backstroke' then 'Backstroke'
          when c.public_event ilike '% breaststroke' then 'Breaststroke'
          when c.public_event ilike '% butterfly' then 'Butterfly'
          when c.public_event ilike '% individual medley' then 'Individual Medley' else null end as stroke
      from canonical c
      where c.public_gender is not null and c.canonical_course is not null and c.canonical_age <> ''
    ), best_rows as (
      select s.*,
        row_number() over (
          partition by coalesce(s.public_athlete_id::text, lower(s.public_name || '|' || s.public_country)),
            lower(s.public_event), s.public_gender, s.canonical_course, lower(s.canonical_age), s.season
          order by s.seconds, (s.status = 'verified') desc, s.created_at
        ) as season_best_number,
        case when s.is_wtg then row_number() over (
          partition by coalesce(s.public_athlete_id::text, lower(s.public_name || '|' || s.public_country)),
            lower(s.public_event), s.public_gender, s.canonical_course, lower(s.canonical_age), s.games_meet_key
          order by s.seconds, (s.status = 'verified') desc, s.created_at
        ) end as games_best_number
      from with_strokes s where s.stroke is not null
    ), ranking_rows as (
      select b.*, 'season'::text as ranking_scope, null::text as competition_name, null::text as ranking_meet_key
      from best_rows b where b.season_best_number = 1
      union all
      select b.*, 'wtg'::text, b.public_meet, b.games_meet_key
      from best_rows b where b.is_wtg and b.games_best_number = 1
    ), ranked as (
      select b.*,
        row_number() over (partition by lower(b.public_event), b.public_gender, b.canonical_course,
          lower(b.canonical_age), b.season, b.ranking_scope, coalesce(b.ranking_meet_key, '')
          order by b.seconds, lower(b.public_name)) as world_rank,
        case when b.club_id is not null then row_number() over (partition by lower(b.public_event),
          b.public_gender, b.canonical_course, lower(b.canonical_age), b.season, b.ranking_scope,
          coalesce(b.ranking_meet_key, ''), b.club_id order by b.seconds, lower(b.public_name)) end as club_rank,
        count(*) over (partition by lower(b.public_event), b.public_gender, b.canonical_course,
          lower(b.canonical_age), b.season, b.ranking_scope, coalesce(b.ranking_meet_key, '')) as world_swimmer_count,
        case when b.club_id is not null then count(*) over (partition by lower(b.public_event), b.public_gender,
          b.canonical_course, lower(b.canonical_age), b.season, b.ranking_scope,
          coalesce(b.ranking_meet_key, ''), b.club_id) end as club_swimmer_count
      from ranking_rows b
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'event', public_event, 'stroke', stroke, 'ageGroup', canonical_age, 'gender', public_gender,
      'course', canonical_course, 'season', season, 'time', time, 'worldRank', world_rank,
      'worldSwimmerCount', world_swimmer_count, 'clubRank', club_rank,
      'clubSwimmerCount', club_swimmer_count, 'clubName', nullif(public_club, ''),
      'date', coalesce(public_date::text, created_at::text), 'meetName', public_meet,
      'rankingScope', ranking_scope, 'competitionName', competition_name
    ) order by case lower(stroke) when 'freestyle' then 1 when 'backstroke' then 2
      when 'breaststroke' then 3 when 'butterfly' then 4 when 'individual medley' then 5 else 6 end,
      lower(public_event), canonical_course, canonical_age, season desc,
      case ranking_scope when 'wtg' then 0 else 1 end, lower(coalesce(competition_name, ''))), '[]'::jsonb)
    from ranked where public_athlete_id = p_swimmer_id
  );
end;
$$;

revoke all on function public.get_my_swimmer_event_rankings(uuid) from public, anon;
grant execute on function public.get_my_swimmer_event_rankings(uuid) to authenticated;
notify pgrst, 'reload schema';
