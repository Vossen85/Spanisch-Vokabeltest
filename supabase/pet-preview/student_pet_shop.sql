-- Avanza Haustier-Shop. Pilot is still gated by student_pet_action.
alter table public.student_pet_accounts add column bonus_balance integer not null default 0 check(bonus_balance>=0 and bonus_balance<=balance);
create table public.student_pet_shop_catalog(
 item_id text primary key, category text not null, title text not null, icon text not null, price integer not null check(price>0), consumable boolean not null default false, sort_order integer not null unique
);
insert into public.student_pet_shop_catalog(item_id,category,title,icon,price,consumable,sort_order) values
('erdbeeren','Leckereien','Erdbeeren','🍓',1,true,1),
('bonbons','Leckereien','Bunte Bonbons','🍬',1,true,2),
('lolly','Leckereien','Lolly','🍭',2,true,3),
('cupcake','Leckereien','Cupcake','🧁',2,true,4),
('ball','Spielzeug','Ball','⚽',3,false,5),
('seifenblasen','Spielzeug','Seifenblasen','🫧',3,false,6),
('baukloetze','Spielzeug','Bauklötze','🧩',4,false,7),
('schleife','Kleidung','Schleife','🎀',3,false,8),
('schal','Kleidung','Schal','🧣',4,false,9),
('muetze','Kleidung','Mützchen','🧢',4,false,10),
('sonnenbrille','Accessoires','Sonnenbrille','🕶️',4,false,11),
('kroenchchen','Accessoires','Krönchen','👑',4,false,12),
('tasche','Accessoires','Kleine Tasche','👜',5,false,13),
('hase','Kuscheltiere','Kuschelhase','🐰',6,false,14),
('panda','Kuscheltiere','Kuschelpanda','🐼',6,false,15),
('axolotl','Kuscheltiere','Kuschel-Axolotl','🦎',7,false,16);
create table public.student_pet_shop_inventory(
 student_user_id uuid not null references public.student_pet_accounts(student_user_id) on delete cascade,
 item_id text not null references public.student_pet_shop_catalog(item_id), price_paid integer not null check(price_paid>0), purchased_at timestamptz not null default clock_timestamp(), primary key(student_user_id,item_id)
);
create table public.student_pet_shop_log(
 id bigint generated always as identity primary key,
 student_user_id uuid not null references public.student_pet_accounts(student_user_id) on delete cascade,
 item_id text not null references public.student_pet_shop_catalog(item_id),
 action text not null check(action in ('buy','consume','auto_sell')),coins integer not null check(coins>=0),created_at timestamptz not null default clock_timestamp()
);
create index student_pet_shop_log_user_date on public.student_pet_shop_log(student_user_id,created_at desc);
alter table public.student_pet_shop_catalog enable row level security;
alter table public.student_pet_shop_inventory enable row level security;
alter table public.student_pet_shop_log enable row level security;
revoke all on public.student_pet_shop_catalog,public.student_pet_shop_inventory,public.student_pet_shop_log from public,anon,authenticated;
grant select on public.student_pet_shop_catalog to service_role;
grant select,insert,update,delete on public.student_pet_shop_inventory,public.student_pet_shop_log to service_role;
grant usage,select on sequence public.student_pet_shop_log_id_seq to service_role;
-- Extra coins are a subset of the existing balance; ordinary care spends non-bonus coins first.
create function public.pet_bonus_limit() returns trigger language plpgsql set search_path='' as $$
begin new.bonus_balance:=least(new.bonus_balance,new.balance);return new;end $$;
create trigger avanza_pet_bonus_limit before update of balance,bonus_balance on public.student_pet_accounts for each row execute function public.pet_bonus_limit();
-- Record only coins earned after the first 18 in the actual Europe/Berlin week.
create function public.pet_bonus_credit() returns trigger language plpgsql set search_path='' as $$
declare wk timestamptz; total integer; extra integer;
begin
 wk:=date_trunc('week',new.created_at at time zone 'Europe/Berlin') at time zone 'Europe/Berlin';
 select coalesce(sum(coins),0) into total from public.student_pet_coin_log where student_user_id=new.student_user_id and created_at>=wk and created_at<((wk at time zone 'Europe/Berlin')+interval '7 days') at time zone 'Europe/Berlin';
 extra:=greatest(0,total-18)-greatest(0,total-new.coins-18);
 if extra>0 then update public.student_pet_accounts set bonus_balance=bonus_balance+extra where student_user_id=new.student_user_id;end if;
 return new;
end $$;
create trigger avanza_pet_bonus_credit after insert on public.student_pet_coin_log for each row execute function public.pet_bonus_credit();
-- Existing pilot balance was zero at migration, so no historical bonuses are manufactured.
create function public.student_pet_shop_action(p_user uuid,p_action text,p_name text default null,p_item text default null)
returns jsonb language plpgsql set search_path='' as $$
declare res jsonb; p public.student_pet_accounts; item public.student_pet_shop_catalog; inv public.student_pet_shop_inventory; catalog jsonb; owned jsonb; last_sales jsonb; err text; unlocked boolean; shortage integer; earned integer;
begin
 res:=public.student_pet_action(p_user,'get');
 if not coalesce((res->>'enabled')::boolean,false) then return res;end if;
 select * into p from public.student_pet_accounts where student_user_id=p_user for update;
 if found and not coalesce((res->>'paused')::boolean,false) then
  -- Automatically convert only unused extra items to ordinary care coins, at their purchase value.
  -- No automatic feeding; the student still carries out the care action.
  shortage:=12-p.water-p.food;
  while p.balance<shortage loop
   select * into inv from public.student_pet_shop_inventory where student_user_id=p_user order by purchased_at,item_id limit 1 for update;
   exit when not found;
   delete from public.student_pet_shop_inventory where student_user_id=p_user and item_id=inv.item_id;
   update public.student_pet_accounts set balance=balance+inv.price_paid where student_user_id=p_user returning * into p;
   insert into public.student_pet_shop_log(student_user_id,item_id,action,coins) values(p_user,inv.item_id,'auto_sell',inv.price_paid);
  end loop;
 end if;
 if p_action in ('buy','consume') then
  if p.student_user_id is null then err:='Nimm zuerst deinen Drachen auf.';
  elsif coalesce((res->>'paused')::boolean,false) then err:='Der Shop pausiert.';
  elsif public.pet_level(p.water,p.food,p.elephant_clean)<>4 then err:='Versorge erst Wasser, Futter und den Kuschelelefanten.';
  else
   select * into item from public.student_pet_shop_catalog where item_id=p_item;
   if not found then err:='Diesen Artikel gibt es nicht.';
   elsif p_action='buy' then
    earned:=coalesce((res->'pet'->>'weeklyCoins')::integer,0);
    if earned<=18 then err:='Erspiele erst mehr als 18 Münzen in dieser Woche.';
    elsif exists(select 1 from public.student_pet_shop_inventory where student_user_id=p_user and item_id=p_item) then err:='Diesen Artikel hast du bereits.';
    elsif p.bonus_balance<item.price then err:='Du brauchst mehr Extramünzen.';
    else
     insert into public.student_pet_shop_inventory(student_user_id,item_id,price_paid) values(p_user,p_item,item.price);
     update public.student_pet_accounts set balance=balance-item.price,bonus_balance=bonus_balance-item.price where student_user_id=p_user;
     insert into public.student_pet_shop_log(student_user_id,item_id,action,coins) values(p_user,p_item,'buy',item.price);
    end if;
   elsif not item.consumable then err:='Dieses Spielzeug oder Accessoire bleibt bei dir.';
   else
    delete from public.student_pet_shop_inventory where student_user_id=p_user and item_id=p_item;
    if not found then err:='Du hast diese Leckerei nicht.';
    else insert into public.student_pet_shop_log(student_user_id,item_id,action,coins) values(p_user,p_item,'consume',0);end if;
   end if;
  end if;
  res:=public.student_pet_action(p_user,'get');
  if err is not null then res:=res||jsonb_build_object('error',err);end if;
 else
  res:=public.student_pet_action(p_user,p_action,p_name);
 end if;
 select * into p from public.student_pet_accounts where student_user_id=p_user;
 select coalesce(jsonb_agg(jsonb_build_object('id',c.item_id,'category',c.category,'title',c.title,'icon',c.icon,'price',c.price,'consumable',c.consumable) order by c.sort_order),'[]'::jsonb) into catalog from public.student_pet_shop_catalog c;
 select coalesce(jsonb_agg(jsonb_build_object('id',i.item_id,'pricePaid',i.price_paid) order by i.purchased_at),'[]'::jsonb) into owned from public.student_pet_shop_inventory i where i.student_user_id=p_user;
 select coalesce(jsonb_agg(x.entry order by x.at_time desc),'[]'::jsonb) into last_sales from (select jsonb_build_object('title',c.title,'coins',l.coins,'at',l.created_at) entry,l.created_at at_time from public.student_pet_shop_log l join public.student_pet_shop_catalog c on c.item_id=l.item_id where l.student_user_id=p_user and l.action='auto_sell' order by l.created_at desc limit 3) x;
 unlocked:=p.student_user_id is not null and not coalesce((res->>'paused')::boolean,false) and public.pet_level(p.water,p.food,p.elephant_clean)=4 and coalesce((res->'pet'->>'weeklyCoins')::integer,0)>18;
 return res||jsonb_build_object('shop',jsonb_build_object('catalog',catalog,'owned',owned,'bonusCoins',coalesce(p.bonus_balance,0),'unlocked',coalesce(unlocked,false),'lastSales',last_sales));
end $$;
revoke all on function public.pet_bonus_limit(),public.pet_bonus_credit(),public.student_pet_shop_action(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.pet_bonus_limit(),public.pet_bonus_credit(),public.student_pet_shop_action(uuid,text,text,text) to service_role;
