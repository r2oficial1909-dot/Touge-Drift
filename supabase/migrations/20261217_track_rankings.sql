-- Separate track scores: a server-timed run and a conservative physical score
-- ceiling block trivial impossible submissions. Client-reported scores are NOT
-- authoritative; a modified client can still cheat within that bound.
create table if not exists public.touge_track_runs (
  run_id uuid primary key default gen_random_uuid(),
  player_id uuid not null,
  secret_hash bytea not null,
  track text not null check (track in ('akina','city')),
  started_at timestamptz not null default clock_timestamp()
);
create index if not exists touge_track_runs_started_idx on public.touge_track_runs(started_at);
create index if not exists touge_track_runs_player_idx on public.touge_track_runs(player_id);
create table if not exists public.touge_track_records (
  player_id uuid not null,
  track text not null check (track in ('akina','city')),
  secret_hash bytea not null,
  pilot_name text not null,
  best_score integer not null,
  updated_at timestamptz not null default now(),
  primary key(player_id,track)
);
alter table public.touge_track_runs enable row level security;
alter table public.touge_track_records enable row level security;
revoke all on public.touge_track_runs, public.touge_track_records from public, anon, authenticated;

create or replace function public.touge_start_track_run(p_player_id uuid, p_secret text, p_track text)
returns uuid language plpgsql security definer set search_path = pg_catalog, extensions, public as $$
declare id uuid; token_hash bytea;
begin
  if p_player_id is null or p_secret is null or p_secret !~ '^[0-9a-f]{64}$' or p_track not in ('akina','city') or p_track is null then
    raise exception 'Invalid run' using errcode = '22023';
  end if;
  token_hash := extensions.digest(p_secret,'sha256');
  if exists(select 1 from public.touge_track_records where player_id=p_player_id and secret_hash<>token_hash) then
    raise exception 'Invalid player identity' using errcode = '42501';
  end if;
  delete from public.touge_track_runs where started_at < clock_timestamp() - interval '6 hours';
  delete from public.touge_track_runs where player_id=p_player_id and secret_hash=token_hash;
  insert into public.touge_track_runs(player_id,secret_hash,track) values(p_player_id,token_hash,p_track) returning run_id into id;
  return id;
end $$;

create or replace function public.touge_finish_track_run(p_run_id uuid,p_player_id uuid,p_secret text,p_name text,p_score integer)
returns void language plpgsql security definer set search_path = pg_catalog, extensions, public as $$
declare run public.touge_track_runs%rowtype; cleaned_name text; elapsed numeric; token_hash bytea;
begin
  cleaned_name := btrim(regexp_replace(coalesce(p_name,''),'[[:cntrl:]]','','g'));
  if p_run_id is null or p_player_id is null or p_secret is null or p_secret !~ '^[0-9a-f]{64}$'
     or char_length(cleaned_name) not between 2 and 10 or p_score is null or p_score < 0 then
    raise exception 'Invalid record' using errcode = '22023';
  end if;
  token_hash := extensions.digest(p_secret,'sha256');
  select * into run from public.touge_track_runs where run_id=p_run_id and player_id=p_player_id and secret_hash=token_hash for update;
  if not found then raise exception 'Invalid or completed run' using errcode = '42501'; end if;
  elapsed := extract(epoch from clock_timestamp()-run.started_at);
  -- fD caps base points at 1035/s and clean bonus at 20%. A generous
  -- allowance handles clock and banking differences without rejecting play.
  if elapsed < 0 or elapsed > 21600 or p_score > (elapsed+10)*1300 then
    raise exception 'Score outside run limits' using errcode = '22023';
  end if;
  insert into public.touge_track_records(player_id,track,secret_hash,pilot_name,best_score)
  values(p_player_id,run.track,token_hash,cleaned_name,p_score)
  on conflict(player_id,track) do update set pilot_name=excluded.pilot_name,
    best_score=greatest(touge_track_records.best_score,excluded.best_score),updated_at=now()
  where touge_track_records.secret_hash=excluded.secret_hash;
  if not found then raise exception 'Invalid player identity' using errcode = '42501'; end if;
  delete from public.touge_track_runs where run_id=p_run_id;
end $$;

create or replace function public.touge_list_track_records(p_track text,p_offset integer default 0)
returns table(pilot_name text,best_score integer,updated_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public as $$
  select r.pilot_name,r.best_score,r.updated_at from public.touge_track_records r
  where r.track=p_track and p_track in ('akina','city')
  order by r.best_score desc,r.updated_at asc,r.player_id asc
  limit 50 offset least(greatest(coalesce(p_offset,0),0),1000000)
$$;
revoke all on function public.touge_start_track_run(uuid,text,text), public.touge_finish_track_run(uuid,uuid,text,text,integer), public.touge_list_track_records(text,integer) from public;
grant execute on function public.touge_start_track_run(uuid,text,text), public.touge_finish_track_run(uuid,uuid,text,text,integer), public.touge_list_track_records(text,integer) to anon, authenticated;
