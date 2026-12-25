-- Cairn for Hevy.
--
-- Two roles do all the work, and neither owns anything:
--   cairn_web     acts for one signed-in person (app.person). Row rules decide what it sees.
--   cairn_worker  talks to Hevy: tokens, sessions, marks. It can never read a letter.
-- The site logs in as cairn_app, which has no rights until it steps into one of the two.

create role cairn_web nologin;
create role cairn_worker nologin;

create table people (
  id          uuid primary key default gen_random_uuid(),
  hevy_id     text not null unique check (length(hevy_id) between 1 and 100),
  username    text,
  unit        text not null default 'kg' check (unit in ('kg', 'lbs')),
  dumbbells   text not null default 'each' check (dumbbells in ('each', 'both')),
  created_at  timestamptz not null default now(),
  -- Hevy ended the connection. Training data is gone; what they wrote waits 30 days.
  ended_at    timestamptz
);

create table sessions (
  token_hash  bytea primary key,
  person_id   uuid not null references people on delete cascade,
  expires_at  timestamptz not null
);
create index on sessions (person_id);
create index on sessions (expires_at);

-- One Hevy connection per person. Tokens are encrypted before they get here.
create table connections (
  person_id       uuid primary key references people on delete cascade,
  access_sealed   bytea not null,
  refresh_sealed  bytea not null,
  expires_at      timestamptz not null,
  connected_at    timestamptz not null default now(),
  -- Set when Hevy refuses us for a reason we do not know. After a week we treat it as ended.
  refused_since   timestamptz
);

-- How far we have read someone's history, so a stop never means starting over.
create table syncs (
  person_id    uuid primary key references people on delete cascade,
  phase        text not null default 'import' check (phase in ('import', 'current')),
  next_page    int  not null default 1,
  page_count   int,
  started_at   timestamptz not null default now(),
  since        timestamptz,
  restarts     int  not null default 0,
  finished_at  timestamptz,
  lease_until  timestamptz
);

-- All we keep of a workout: the highest place it proves for each lift.
create table marks (
  person_id   uuid not null references people on delete cascade,
  workout_id  text not null,
  lift        text not null,
  place_kg    smallint not null,
  load_kg     double precision not null,
  done_at     timestamptz,
  primary key (person_id, workout_id, lift)
);
create index marks_reach on marks (person_id, lift, place_kg desc);

create table blocks (
  person_id   uuid not null references people on delete cascade,
  blocked_id  uuid not null references people on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (person_id, blocked_id),
  check (person_id <> blocked_id)
);
create index on blocks (blocked_id);

-- Books.
create table notes (
  id          uuid primary key default gen_random_uuid(),
  author_id   uuid references people on delete set null,
  lift        text not null,
  place_kg    smallint not null,
  signed_as   text not null check (length(signed_as) between 1 and 40),
  body        text not null check (length(body) between 1 and 280),
  status      text not null check (status in ('shown', 'waiting', 'refused')),
  -- The log that proved this place was later changed or deleted.
  lapsed      boolean not null default false,
  created_at  timestamptz not null default now()
);
create unique index one_note_each on notes (author_id, lift, place_kg);
create index notes_book on notes (lift, place_kg, created_at desc, id) where status = 'shown' and not lapsed;
create index notes_waiting on notes (created_at) where status = 'waiting';

-- Letters. The text lives in its own table so nothing that lists letters can touch it.
create table letters (
  id            uuid primary key default gen_random_uuid(),
  sender_id     uuid references people on delete set null,
  recipient_id  uuid references people on delete set null,
  to_self       boolean not null,
  lift          text not null,
  place_kg      smallint not null,
  from_name     text not null check (length(from_name) between 1 and 40),
  to_name       text not null check (length(to_name) between 1 and 40),
  link_hash     bytea unique,
  created_at    timestamptz not null default now(),
  claimed_at    timestamptz,
  opened_at     timestamptz,
  told_at       timestamptz,
  check (told_at is null or opened_at is not null),
  check (to_self = (link_hash is null))
);
create index on letters (sender_id, created_at desc);
create index on letters (recipient_id, created_at desc);

create table letter_contents (
  letter_id  uuid primary key references letters on delete cascade,
  sealed     bytea not null check (length(sealed) between 29 and 65536)
);

create table reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid references people on delete set null,
  note_id      uuid references notes on delete cascade,
  letter_id    uuid references letters on delete cascade,
  reason       text not null check (length(reason) between 1 and 500),
  evidence     bytea,
  created_at   timestamptz not null default now(),
  closed_at    timestamptz,
  check (num_nonnulls(note_id, letter_id) = 1),
  unique (reporter_id, note_id),
  unique (reporter_id, letter_id)
);
create index on reports (created_at) where closed_at is null;

-- Hevy allows 1,000 requests per 5 minutes for our whole server. One row, shared by everyone.
create table hevy_budget (
  only_row      boolean primary key default true check (only_row),
  window_start  timestamptz not null default now(),
  used          int not null default 0,
  paused_until  timestamptz
);
insert into hevy_budget default values;

-- ---------------------------------------------------------------- who is asking

create function me() returns uuid language sql stable
  as $$ select nullif(current_setting('app.person', true), '')::uuid $$;

create function reached(p uuid, l text, kg smallint) returns boolean
  language sql stable security definer set search_path = public, pg_temp
  as $$ select p is not null and exists (
          select from marks where person_id = p and lift = l and place_kg >= kg) $$;

-- Row rules may only ask about the person who is signed in.
create function i_reached(l text, kg smallint) returns boolean
  language sql stable security definer set search_path = public, pg_temp
  as $$ select reached(me(), l, kg) $$;

create function i_reported(n uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp
  as $$ select exists (select from reports where reporter_id = me() and note_id = n) $$;

create function apart_from(other uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp
  as $$ select exists (select from blocks
          where (person_id = me() and blocked_id = other) or (person_id = other and blocked_id = me())) $$;

-- ---------------------------------------------------------------- row rules

alter table people          enable row level security;
alter table sessions        enable row level security;
alter table connections     enable row level security;
alter table syncs           enable row level security;
alter table marks           enable row level security;
alter table blocks          enable row level security;
alter table notes           enable row level security;
alter table letters         enable row level security;
alter table letter_contents enable row level security;
alter table reports         enable row level security;
alter table hevy_budget     enable row level security;

create policy own on people  for select to cairn_web using (id = me());
create policy own on syncs   for select to cairn_web using (person_id = me());
create policy own on marks   for select to cairn_web using (person_id = me());
create policy own on blocks  for all    to cairn_web using (person_id = me()) with check (person_id = me());

create policy read_book on notes for select to cairn_web using (
  author_id = me()
  or (status = 'shown' and not lapsed and i_reached(lift, place_kg) and not apart_from(author_id) and not i_reported(id)));
create policy sign_book on notes for insert to cairn_web with check (
  author_id = me() and i_reached(lift, place_kg) and status in ('shown', 'waiting') and not lapsed);
create policy take_down on notes for delete to cairn_web using (author_id = me());

-- The person a letter is for sees that it exists. The sender uses sent_letters() instead,
-- which says nothing about the other person's training.
create policy addressed on letters for select to cairn_web using (recipient_id = me() and not apart_from(sender_id));
create policy mark_opened on letters for update to cairn_web
  using (recipient_id = me())
  with check (recipient_id = me() and (opened_at is null or i_reached(lift, place_kg)));

-- The rule the whole app rests on.
create policy only_from_the_place on letter_contents for select to cairn_web using (
  exists (select from letters l where l.id = letter_id and l.recipient_id = me()
          and (l.opened_at is not null or i_reached(l.lift, l.place_kg))));

create policy own on reports for insert to cairn_web with check (reporter_id = me());

create policy worker on people      for all to cairn_worker using (true) with check (true);
create policy worker on sessions    for all to cairn_worker using (true) with check (true);
create policy worker on connections for all to cairn_worker using (true) with check (true);
create policy worker on syncs       for all to cairn_worker using (true) with check (true);
create policy worker on marks       for all to cairn_worker using (true) with check (true);
create policy worker on notes       for all to cairn_worker using (true) with check (true);
create policy worker on reports     for all to cairn_worker using (true) with check (true);

grant select on people, syncs, marks, letters, letter_contents to cairn_web;
grant select, insert, delete on notes, blocks to cairn_web;
grant update (opened_at, told_at) on letters to cairn_web;
grant insert on reports to cairn_web;

grant select, insert, update, delete on people, sessions, connections, syncs, marks to cairn_worker;
grant select, update, delete on notes to cairn_worker;
grant select, update on reports to cairn_worker;

-- ---------------------------------------------------------------- letters

create function seal_letter(
  l_id uuid, l_lift text, l_kg smallint, l_from text, l_to text, l_self boolean, l_link bytea, l_sealed bytea
) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if me() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('letters:' || me(), 0));
  if (select count(*) from letters where sender_id = me() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many letters today' using errcode = 'CA001';
  end if;
  if l_self and reached(me(), l_lift, l_kg) then
    raise exception 'already been there' using errcode = 'CA002';
  end if;
  insert into letters (id, sender_id, recipient_id, to_self, lift, place_kg, from_name, to_name, link_hash, claimed_at)
    values (l_id, me(), case when l_self then me() end, l_self, l_lift, l_kg, l_from, l_to, l_link,
            case when l_self then now() end);
  insert into letter_contents values (l_id, l_sealed);
end $$;

-- What anyone holding the link may know. Nothing about whether it was opened.
create function letter_at_link(h bytea)
  returns table (id uuid, lift text, place_kg smallint, from_name text, to_name text, taken boolean, mine boolean, by_me boolean)
  language sql stable security definer set search_path = public, pg_temp as $$
  select l.id, l.lift, l.place_kg, l.from_name, l.to_name, l.recipient_id is not null,
         coalesce(l.recipient_id = me(), false), coalesce(l.sender_id = me(), false)
  from letters l where l.link_hash = h $$;

create function pick_up_letter(h bytea) returns uuid
  language plpgsql security definer set search_path = public, pg_temp as $$
declare got uuid;
begin
  if me() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  update letters set recipient_id = me(), claimed_at = now()
    where link_hash = h and recipient_id is null and sender_id is distinct from me() and not apart_from(sender_id)
    returning id into got;
  if got is null then
    select id into got from letters where link_hash = h and recipient_id = me();
  end if;
  return got;
end $$;

create function sent_letters()
  returns table (id uuid, lift text, place_kg smallint, to_name text, to_self boolean, created_at timestamptz,
                 picked_up boolean, told_at timestamptz)
  language sql stable security definer set search_path = public, pg_temp as $$
  select id, lift, place_kg, to_name, to_self, created_at, recipient_id is not null and not to_self, told_at
  from letters where sender_id = me() order by created_at desc limit 200 $$;

-- A sender may take a letter back. One that was opened belongs to the person who opened it.
create function burn_letter(l_id uuid) returns boolean
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from letters where id = l_id and sender_id = me() and opened_at is null;
  return found;
end $$;

create function block_sender(l_id uuid) returns boolean
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into blocks (person_id, blocked_id)
    select me(), sender_id from letters where id = l_id and recipient_id = me() and sender_id <> me()
    on conflict do nothing;
  return found;
end $$;

create function block_author(n_id uuid) returns boolean
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into blocks (person_id, blocked_id)
    select me(), author_id from notes where id = n_id and author_id <> me() and i_reached(lift, place_kg)
    on conflict do nothing;
  return found;
end $$;

-- A report hides the note from the reporter at once, and from everyone after a second report, until a person has looked.
create function report_note(n_id uuid, why text) returns boolean
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if me() is null or not exists (select from notes where id = n_id and author_id is distinct from me() and i_reached(lift, place_kg)) then
    return false;
  end if;
  insert into reports (reporter_id, note_id, reason) values (me(), n_id, why) on conflict do nothing;
  if (select count(*) from reports where note_id = n_id and closed_at is null) >= 2 then
    update notes set status = 'waiting' where id = n_id and status = 'shown';
  end if;
  return true;
end $$;

-- ---------------------------------------------------------------- work for the worker

-- When a log changes, notes at places it no longer proves step out of sight, and come back if it does.
create function check_notes(p uuid) returns void
  language sql security definer set search_path = public, pg_temp as $$
  update notes set lapsed = not reached(p, lift, place_kg)
  where author_id = p and lapsed = reached(p, lift, place_kg) $$;

-- Reserve up to n requests to Hevy. Returns how many are allowed now.
create function take_hevy_calls(n int, per_window int, window_seconds int) returns int
  language plpgsql security definer set search_path = public, pg_temp as $$
declare b hevy_budget; allowed int;
begin
  select * into b from hevy_budget for update;
  if b.paused_until > clock_timestamp() then return 0; end if;
  if b.window_start + make_interval(secs => window_seconds) <= clock_timestamp() then
    b.used := 0; b.window_start := clock_timestamp();
  end if;
  allowed := greatest(0, least(n, per_window - b.used));
  update hevy_budget set used = b.used + allowed, window_start = b.window_start, paused_until = null;
  return allowed;
end $$;

create function pause_hevy(seconds int) returns void
  language sql security definer set search_path = public, pg_temp as $$
  update hevy_budget set paused_until = clock_timestamp() + make_interval(secs => seconds) $$;

-- Hevy says the connection is over: training data goes at once, notes it proved go out of sight.
create function end_connection(p uuid) returns void
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from marks where person_id = p;
  delete from syncs where person_id = p;
  delete from connections where person_id = p;
  update people set ended_at = now(), username = null where id = p;
  update notes set lapsed = true where author_id = p;
end $$;

-- Everything that came from Hevy goes. What a person wrote stays only if they said so.
create function leave_cairn(p uuid, keep_notes boolean, keep_letters boolean) returns void
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from notes where author_id = p and (not keep_notes or lapsed or status <> 'shown');
  delete from letters where sender_id = p and (to_self or (opened_at is null and not keep_letters));
  -- Letters they were given go back to being unopened at their link, so nothing about them remains.
  update letters set recipient_id = null, claimed_at = null, opened_at = null, told_at = null where recipient_id = p;
  delete from people where id = p;
end $$;

revoke execute on all functions in schema public from public;
grant execute on function me(), i_reached(text, smallint), apart_from(uuid), i_reported(uuid) to cairn_web, cairn_worker;
grant execute on function seal_letter(uuid, text, smallint, text, text, boolean, bytea, bytea),
  letter_at_link(bytea), pick_up_letter(bytea), sent_letters(), burn_letter(uuid),
  block_sender(uuid), block_author(uuid), report_note(uuid, text) to cairn_web;
grant execute on function check_notes(uuid), take_hevy_calls(int, int, int), pause_hevy(int),
  end_connection(uuid), leave_cairn(uuid, boolean, boolean) to cairn_worker;
grant usage on schema public to cairn_web, cairn_worker;
