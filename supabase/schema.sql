begin;
create table if not exists public.profiles(
 id uuid primary key references auth.users on delete cascade,name text not null check(length(name) between 1 and 18),
 coins integer not null default 100 check(coins>=0),inventory text[] not null default '{}',gear jsonb not null default '{}',
 kills integer not null default 0,deaths integer not null default 0,
 practice timestamptz,targets integer not null default 0);
create table if not exists public.leaderboard(
 id uuid primary key references public.profiles on delete cascade,name text not null,kills integer not null default 0,deaths integer not null default 0,wins integer not null default 0);
create table if not exists public.lobbies(
 code text primary key default upper(substr(replace(gen_random_uuid()::text,'-',''),1,6)),
 host uuid not null references public.profiles on delete cascade, arena int not null check(arena between 0 and 2),
 mode text not null check(mode in ('1v1','DM')),winner uuid,expires timestamptz not null default now()+interval '90 seconds');
create table if not exists public.members(
 room text references public.lobbies(code) on delete cascade,player uuid primary key references public.profiles on delete cascade,
 seat int not null,unique(room,seat),name text not null,hp int not null default 100,kills int not null default 0,deaths int not null default 0,
 ready timestamptz not null default now(),last_hit timestamptz,seen timestamptz not null default now());
create table if not exists public.hit_requests(
 token uuid primary key default gen_random_uuid(), room text not null references public.lobbies on delete cascade,
 shooter uuid not null references public.members(player) on delete cascade,
 victim uuid not null references public.members(player) on delete cascade,
 weapon int not null check(weapon between 0 and 4),life int not null,
 path real[] not null check(cardinality(path)=6),sent timestamptz not null default clock_timestamp());
create index if not exists hit_window on public.hit_requests(shooter,sent);
alter table public.hit_requests enable row level security;
revoke all on public.hit_requests from public,anon,authenticated;
grant select on public.hit_requests to authenticated;
drop policy if exists incoming on public.hit_requests;
create policy incoming on public.hit_requests for select to authenticated using(victim=auth.uid());
alter table public.profiles enable row level security;
alter table public.leaderboard enable row level security;
alter table public.lobbies enable row level security;
alter table public.members enable row level security;
revoke all on public.profiles,public.leaderboard,public.lobbies,public.members from public,anon,authenticated;
grant select on public.profiles,public.leaderboard,public.lobbies,public.members to authenticated;
drop policy if exists own on public.profiles;
create policy own on public.profiles for select to authenticated using(id=auth.uid());
drop policy if exists scores on public.leaderboard;
create policy scores on public.leaderboard for select to authenticated using(true);
drop policy if exists rooms on public.lobbies;
create policy rooms on public.lobbies for select to authenticated using(true);
create or replace function public.my_room() returns text language sql stable security definer set search_path='' as $$
 select room from public.members where player=auth.uid()
$$;
drop policy if exists peers on public.members;
create policy peers on public.members for select to authenticated using(room=public.my_room());
drop policy if exists saha_receive on realtime.messages;
drop policy if exists saha_send on realtime.messages;
create policy saha_receive on realtime.messages for select to authenticated using(realtime.topic()='saha:'||public.my_room());
create policy saha_send on realtime.messages for insert to authenticated with check(realtime.topic()='saha:'||public.my_room());
do $$ declare t text; begin
 foreach t in array array['members','lobbies','hit_requests'] loop
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
 execute format('alter publication supabase_realtime add table public.%I',t);
 end if;end loop;
end $$;

create or replace function public.enter_game(nickname text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); n text:=left(trim(nickname),18);
begin
 insert into profiles(id,name) values(u,coalesce(nullif(n,''),'Operatör'))
 on conflict(id) do update set name=coalesce(nullif(n,''),profiles.name);
 insert into leaderboard(id,name) select id,name from profiles where id=u
 on conflict(id) do update set name=excluded.name;
end $$;
create or replace function public.purchase_item(item text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); p profiles; v int; cost int:=0;
begin
 if item is null or item !~ '^([0-4]-0-[0-4]|[0-4]-[12]-[0-2]|[0-4]-3-[0-3]|5-[4-7]-[0-2])$' then raise exception 'Geçersiz ürün';end if;
 select * into strict p from profiles where id=u for update;
 v:=right(item,1)::int;
 if v>0 and not(item=any(p.inventory)) then cost:=25;p.inventory:=array_append(p.inventory,item);end if;
 if p.coins<cost then raise exception 'Yetersiz bakiye';end if;
 update profiles set coins=coins-cost,inventory=p.inventory,gear=jsonb_set(gear,array[left(item,3)],to_jsonb(v)) where id=u;
end $$;
-- One award per plate per one-minute practice window. No client-selected amounts.
create or replace function public.award_coins(target integer) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare p profiles; mask int;
begin
 if target is null or target not between 0 and 17 or exists(select from lobbies where code=my_room() and expires>now()) then raise exception 'Geçersiz hedef';end if;
 select * into strict p from profiles where id=auth.uid() for update;
 if p.practice is null or p.practice<now()-interval '1 minute' then p.practice:=now();p.targets:=0;end if;
 mask:=1<<target;
 if (p.targets & mask)=0 then update profiles set practice=p.practice,targets=p.targets|mask,coins=coins+2 where id=p.id;end if;
end $$;
create or replace function public.exit_game() returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 delete from lobbies where host=auth.uid();
 delete from members where player=auth.uid();
end $$;
create or replace function public.enter_room(invite text,stage int,kind text) returns public.lobbies language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid();l lobbies;s int;
begin
 perform pg_advisory_xact_lock(hashtext(u::text));
 delete from lobbies where expires<now();
 perform exit_game();
 if invite='' then
 insert into lobbies(host,arena,mode) values(u,stage,kind) returning * into l;
 else
 select * into strict l from lobbies where code=upper(invite) and winner is null and expires>now() for update;
 end if;
 delete from members where room=l.code and seen<now()-interval '90 seconds';
 select min(i) into s from generate_series(0,case when l.mode='DM' then 7 else 1 end) i where not exists(select from members where room=l.code and seat=i);
 if s is null then raise exception 'Oda dolu';end if;
 insert into members(room,player,seat,name) values(l.code,u,s,(select name from profiles where id=u));
 return l;
end $$;
create or replace function public.pulse() returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 update lobbies set expires=now()+interval '90 seconds' where host=auth.uid() and expires>now() and winner is null;
 update members set seen=now() where player=auth.uid();
end $$;
create or replace function public.respawn() returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin update members set hp=100,ready=now()+interval '1 second' where player=auth.uid() and hp=0 and ready<=now();end $$;
create or replace function public.report_hit(victim_id uuid,gun int,incarnation int,trajectory real[]) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare a members; b members; u uuid:=auth.uid();
begin
 if victim_id=u or gun is null or gun not between 0 and 4 or cardinality(trajectory)<>6 then return;end if;
 select * into strict a from members where player=u for update;
 select * into strict b from members where player=victim_id and room=a.room;
 if b.deaths is distinct from incarnation or a.hp=0 or b.hp=0 or b.ready>now() or b.seen<now()-interval '90 seconds' or
 a.last_hit>now()-interval '1 millisecond'*(array[70,110,48,990,170])[gun+1] then return;end if;
 if not exists(select from lobbies where code=a.room and winner is null and expires>now()) then return;end if;
 update members set last_hit=now() where player=u;
 delete from hit_requests where shooter=u and sent<now()-interval '5 seconds';
 insert into hit_requests(room,shooter,victim,weapon,life,path) values(a.room,u,victim_id,gun,incarnation,trajectory);
end $$;
create or replace function public.confirm_hit(ticket uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid; victim uuid:=auth.uid(); weapon int; l lobbies;a members;b members;damage int;won boolean;h hit_requests;
begin
 select * into strict l from lobbies where code=my_room() and winner is null and expires>now() for update;
 delete from hit_requests r where r.token=ticket and r.victim=auth.uid() and r.room=l.code returning * into h;
 if not found or h.sent<now()-interval '5 seconds' then return;end if;
 u:=h.shooter;weapon:=h.weapon;
 select * into strict a from members where player=u and room=l.code for update;
 select * into strict b from members where player=victim and room=l.code for update;
 if b.deaths<>h.life or b.hp=0 or a.hp=0 then return;end if;
 damage:=(array[34,48,25,100,38])[weapon+1];
 if b.hp>damage then update members set hp=hp-damage where player=victim;return;end if;
 update members set hp=0,deaths=deaths+1,ready=now()+interval '3 seconds' where player=victim;
 update members set kills=kills+1 where player=u;
 won:=a.kills+1>=case when l.mode='DM' then 15 else 5 end;
 if won then update lobbies set winner=u where code=l.code;end if;
 update profiles set deaths=deaths+1 where id=victim;
 update profiles set kills=kills+1,coins=coins+10+(case when won then 50 else 0 end) where id=u;
 update leaderboard set deaths=deaths+1 where id=victim;
 update leaderboard set kills=kills+1,wins=wins+won::int where id=u;
end $$;
do $$ declare fn regprocedure;begin
 for fn in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in ('enter_game','my_room','purchase_item','award_coins','exit_game','enter_room','pulse','respawn','report_hit','confirm_hit') loop
 execute format('revoke all on function %s from public,anon',fn);
 execute format('grant execute on function %s to authenticated',fn);
 end loop;
end $$;
commit;
