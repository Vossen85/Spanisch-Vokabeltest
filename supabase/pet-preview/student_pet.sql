-- Avanza Haustier pilot: enabled only for one explicitly authorised student per course.
-- No existing learning records are changed.
create table public.student_pet_settings (
  course_id uuid primary key references public.teacher_courses(id) on delete cascade,
  enabled boolean not null default false,
  pilot_student_id uuid references auth.users(id) on delete set null,
  paused_at timestamptz,
  paused_seconds bigint not null default 0 check(paused_seconds >= 0)
);
create table public.student_pet_accounts (
  student_user_id uuid primary key references auth.users(id) on delete cascade,
  course_id uuid not null references public.teacher_courses(id) on delete cascade,
  pet_name text not null check(char_length(btrim(pet_name)) between 1 and 24),
  created_at timestamptz not null default clock_timestamp(),
  balance integer not null default 0 check(balance >= 0),
  water smallint not null default 0 check(water between 0 and 6),
  food smallint not null default 0 check(food between 0 and 6),
  elephant_owned boolean not null default false,
  elephant_clean boolean not null default false check(not elephant_clean or elephant_owned),
  stage_started_at timestamptz not null,
  last_session uuid,
  last_credit_at timestamptz,
  remainder_seconds integer not null default 0 check(remainder_seconds between 0 and 299)
);
create table public.student_pet_coin_log (
  id bigint generated always as identity primary key,
  student_user_id uuid not null references public.student_pet_accounts(student_user_id) on delete cascade,
  coins integer not null check(coins > 0),
  session_id uuid not null,
  created_at timestamptz not null
);
create index student_pet_coin_log_student_date on public.student_pet_coin_log(student_user_id, created_at);
alter table public.student_pet_settings enable row level security;
alter table public.student_pet_accounts enable row level security;
alter table public.student_pet_coin_log enable row level security;
revoke all on public.student_pet_settings, public.student_pet_accounts, public.student_pet_coin_log from public, anon, authenticated;
grant select,insert,update,delete on public.student_pet_settings, public.student_pet_accounts, public.student_pet_coin_log to service_role;
grant usage,select on sequence public.student_pet_coin_log_id_seq to service_role;

create function public.pet_level(w integer, f integer, clean boolean) returns integer
language sql immutable set search_path='' as $$
 select case when w=0 or f=0 then 0 when w=6 and f=6 then case when clean then 4 else 3 end when w+f>=7 then 2 when w+f>=3 then 1 else 0 end
$$;
create function public.pet_stage_hours(s integer) returns integer
language sql immutable set search_path='' as $$
 select case when s>=3 then 33 else 34 end
$$;
create function public.pet_clock(p_course uuid, t timestamptz) returns timestamptz
language sql stable set search_path='' as $$
 select t-make_interval(secs=>coalesce(s.paused_seconds,0)::double precision+greatest(0,coalesce(extract(epoch from (t-s.paused_at)),0))) from public.student_pet_settings s where s.course_id=p_course
$$;
-- Exact inactivity boundaries: 33h, 66h, 100h, 134h. Partial care does not
-- reset the clock; crossing upward into a new level starts its new timer.
create function public.pet_decay(p public.student_pet_accounts, t timestamptz)
returns public.student_pet_accounts language plpgsql immutable set search_path='' as $$
declare s integer; step interval;
begin
 loop
  s:=public.pet_level(p.water,p.food,p.elephant_clean);
  exit when s=0;
  step:=make_interval(hours=>public.pet_stage_hours(s));
  exit when t<p.stage_started_at+step;
  p.stage_started_at:=p.stage_started_at+step;
  if s=4 then p.elephant_clean:=false;
  elsif s=3 then p.water:=3;p.food:=4;
  elsif s=2 then p.water:=least(p.water,2);p.food:=least(p.food,2);
  else p.water:=0;p.food:=0;p.elephant_clean:=false;
  end if;
 end loop;
 return p;
end $$;

-- Runs only when the existing server-side activity tracker records time.
-- Never use the rounded weekly minutes, never trust a new client-side timer.
-- A new session, hidden app, or heartbeat gap above 45s breaks the coin run.
create function public.pet_credit_activity() returns trigger
language plpgsql set search_path='' as $$
declare p public.student_pet_accounts; dt integer; delta integer; n integer;
begin
 if new.last_ping_at<=old.last_ping_at or old.ended_at is not null then return new; end if;
 if not exists(select 1 from public.student_pet_settings s where s.course_id=new.course_id and s.enabled and s.pilot_student_id=new.student_user_id and s.paused_at is null) then return new; end if;
 select * into p from public.student_pet_accounts where student_user_id=new.student_user_id and course_id=new.course_id for update;
 if not found or new.started_at<p.created_at then return new; end if;
 -- Ignore stale/overlapping pings and clamp to elapsed server time.
 if p.last_credit_at is not null and new.last_ping_at<=p.last_credit_at then return new; end if;
 dt:=floor(extract(epoch from new.last_ping_at-old.last_ping_at));
 delta:=greatest(0,new.active_seconds-old.active_seconds);
 if p.last_session is distinct from new.id or dt>45 or (p.last_credit_at is not null and p.last_credit_at>old.last_ping_at) then p.remainder_seconds:=0; end if;
 if dt>45 or delta=0 then
   p.remainder_seconds:=0;
 else
   delta:=least(delta,dt,45);
   if p.last_credit_at is not null then delta:=least(delta,greatest(0,floor(extract(epoch from new.last_ping_at-p.last_credit_at))::integer)); end if;
   p.remainder_seconds:=p.remainder_seconds+delta;
 end if;
 n:=p.remainder_seconds/300;
 p.remainder_seconds:=p.remainder_seconds%300;
 if new.ended_at is not null then p.remainder_seconds:=0; end if;
 update public.student_pet_accounts set balance=balance+n,remainder_seconds=p.remainder_seconds,last_session=new.id,last_credit_at=new.last_ping_at where student_user_id=p.student_user_id;
 if n>0 then insert into public.student_pet_coin_log(student_user_id,coins,session_id,created_at) values(p.student_user_id,n,new.id,new.last_ping_at); end if;
 return new;
exception when others then
 -- A pet feature error must never interrupt the established learning-time tracker.
 raise warning 'Avanza Haustier coin credit failed (SQLSTATE %)', SQLSTATE;
 return new;
end $$;
create trigger avanza_pet_coin_credit after update of active_seconds,last_ping_at,ended_at on public.student_activity_sessions for each row execute function public.pet_credit_activity();

create function public.student_pet_action(p_user uuid,p_action text,p_name text default null)
returns jsonb language plpgsql set search_path='' as $$
declare
 c uuid; cfg public.student_pet_settings; p public.student_pet_accounts; t timestamptz; at_time timestamptz:=clock_timestamp(); s integer; before_s integer; due integer; week_start timestamptz; earned integer; err text; target integer; missing integer; need integer; candidate integer; a integer; b integer;
begin
 select course_id into c from public.course_students where user_id=p_user and active;
 if not found then return jsonb_build_object('enabled',false); end if;
 select * into cfg from public.student_pet_settings where course_id=c;
 if not found or not cfg.enabled or cfg.pilot_student_id is distinct from p_user then return jsonb_build_object('enabled',false); end if;
 t:=public.pet_clock(c,at_time);
 if p_action='create' then
  if p_name is null or char_length(btrim(p_name)) not between 1 and 24 then return jsonb_build_object('enabled',true,'error','Bitte gib deinem Drachen einen Namen.'); end if;
  insert into public.student_pet_accounts(student_user_id,course_id,pet_name,stage_started_at) values(p_user,c,btrim(p_name),t) on conflict(student_user_id) do nothing;
 end if;
 select * into p from public.student_pet_accounts where student_user_id=p_user and course_id=c for update;
 if not found then return jsonb_build_object('enabled',true,'pet',null,'paused',cfg.paused_at is not null); end if;
 p:=public.pet_decay(p,t); before_s:=public.pet_level(p.water,p.food,p.elephant_clean);
 if p_action in ('water','food','elephant') and cfg.paused_at is not null then err:='Die Haustierpflege pausiert.';
 elsif p_action='water' then
   if p.water=6 then err:='Dein Drache hat genug Wasser.'; elsif p.balance<1 then err:='Du brauchst noch eine Münze.'; else p.water:=p.water+1;p.balance:=p.balance-1; end if;
 elsif p_action='food' then
   if p.food=6 then err:='Dein Drache ist satt.'; elsif p.balance<1 then err:='Du brauchst noch eine Münze.'; else p.food:=p.food+1;p.balance:=p.balance-1; end if;
 elsif p_action='elephant' then
   if p.water<>6 or p.food<>6 then err:='Versorge erst Wasser und Futter.'; elsif p.elephant_clean then err:='Dein Elefant ist schon sauber.'; elsif p.balance<6 then err:='Du brauchst sechs Münzen.'; else p.balance:=p.balance-6;p.elephant_owned:=true;p.elephant_clean:=true; end if;
 elsif p_action='rename' then
   if p_name is null or char_length(btrim(p_name)) not between 1 and 24 then err:='Bitte gib einen Namen mit 1–24 Zeichen ein.'; else p.pet_name:=btrim(p_name); end if;
 elsif p_action not in ('get','create') then err:='Unbekannte Aktion.';
 end if;
 s:=public.pet_level(p.water,p.food,p.elephant_clean);
 if s>before_s then p.stage_started_at:=t; end if;
 update public.student_pet_accounts set pet_name=p.pet_name,balance=p.balance,water=p.water,food=p.food,elephant_owned=p.elephant_owned,elephant_clean=p.elephant_clean,stage_started_at=p.stage_started_at where student_user_id=p_user;
 due:=case when s=0 then null else greatest(0,ceil(extract(epoch from p.stage_started_at+make_interval(hours=>public.pet_stage_hours(s))-t)))::integer end;
 if s<4 then
  if s=3 then need:=6;target:=4;
  else
   need:=13;target:=s+1;
   -- Find the least additional care that actually reaches a higher level.
   for a in p.water..6 loop for b in p.food..6 loop
     candidate:=a-p.water+b-p.food;
     if public.pet_level(a,b,false)>s and candidate<need then
      need:=candidate; target:=public.pet_level(a,b,false);
     end if;
   end loop; end loop;
  end if;
  missing:=greatest(0,need-p.balance);
 end if;
 week_start:=date_trunc('week',at_time at time zone 'Europe/Berlin') at time zone 'Europe/Berlin';
 select coalesce(sum(coins),0) into earned from public.student_pet_coin_log where student_user_id=p_user and created_at>=week_start;
 return jsonb_build_object('enabled',true,'paused',cfg.paused_at is not null,'error',err,
  'pet',jsonb_build_object('name',p.pet_name,'balance',p.balance,'water',p.water,'food',p.food,'elephantOwned',p.elephant_owned,'elephantClean',p.elephant_clean,'stage',s,
  'secondsUntilLower',due,'stageDurationSeconds',public.pet_stage_hours(s)*3600,'nextStage',target,'careCoins',need,'missingCoins',missing,'practiceMinutes',missing*5,'weeklyCoins',earned));
end $$;
revoke all on function public.pet_level(integer,integer,boolean),public.pet_stage_hours(integer),public.pet_clock(uuid,timestamptz),public.pet_decay(public.student_pet_accounts,timestamptz),public.pet_credit_activity(),public.student_pet_action(uuid,text,text) from public,anon,authenticated;
grant execute on function public.pet_level(integer,integer,boolean),public.pet_stage_hours(integer),public.pet_clock(uuid,timestamptz),public.pet_decay(public.student_pet_accounts,timestamptz),public.pet_credit_activity(),public.student_pet_action(uuid,text,text) to service_role;
