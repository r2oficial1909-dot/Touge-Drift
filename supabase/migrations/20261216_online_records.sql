-- Casual, client-reported records. Tokens protect a player's row but cannot
-- verify scores; this is intentionally not an anti-cheat or account system.
create table if not exists public.touge_online_records (
  player_id uuid primary key,
  secret_hash bytea not null,
  pilot_name text not null,
  best_score integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.touge_online_records enable row level security;
revoke all on public.touge_online_records from public, anon, authenticated;

create or replace function public.touge_submit_record(p_player_id uuid, p_secret text, p_name text, p_score integer)
returns void language plpgsql security definer set search_path = pg_catalog, extensions, public as $$
declare cleaned_name text; token_hash bytea;
begin
  cleaned_name := btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]]', '', 'g'));
  if p_player_id is null or p_secret is null or p_secret !~ '^[0-9a-f]{64}$'
     or char_length(cleaned_name) < 2 or char_length(cleaned_name) > 10
     or p_score is null or p_score < 0 or p_score > 100000000 then
    raise exception 'Invalid record' using errcode = '22023';
  end if;
  token_hash := extensions.digest(p_secret, 'sha256');
  insert into public.touge_online_records(player_id, secret_hash, pilot_name, best_score)
    values(p_player_id, token_hash, cleaned_name, p_score)
  on conflict(player_id) do update set
    pilot_name = excluded.pilot_name,
    best_score = greatest(touge_online_records.best_score, excluded.best_score),
    updated_at = now()
  where touge_online_records.secret_hash = excluded.secret_hash;
  if not found then raise exception 'Invalid player identity' using errcode = '42501'; end if;
end $$;
revoke all on function public.touge_submit_record(uuid, text, text, integer) from public;
grant execute on function public.touge_submit_record(uuid, text, text, integer) to anon, authenticated;

create or replace function public.touge_list_records(p_offset integer default 0)
returns table(pilot_name text, best_score integer, updated_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public as $$
  select r.pilot_name, r.best_score, r.updated_at from public.touge_online_records r
  order by r.best_score desc, r.updated_at asc, r.player_id asc
  limit 50 offset least(greatest(coalesce(p_offset, 0), 0), 1000000)
$$;
revoke all on function public.touge_list_records(integer) from public;
grant execute on function public.touge_list_records(integer) to anon, authenticated;
