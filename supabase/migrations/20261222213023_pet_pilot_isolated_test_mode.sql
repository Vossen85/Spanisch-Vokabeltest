alter table public.student_pet_settings add column if not exists test_student_id uuid;
comment on column public.student_pet_settings.test_student_id is 'Explicit pilot-only testing identity; allows shop access using manually granted pet coins without recording learning minutes.';
CREATE OR REPLACE FUNCTION public.student_pet_shop_action(p_user uuid, p_action text, p_name text DEFAULT NULL::text, p_item text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare res jsonb; p public.student_pet_accounts; item public.student_pet_shop_catalog; inv public.student_pet_shop_inventory; catalog jsonb; owned jsonb; last_sales jsonb; err text; unlocked boolean; shortage integer; earned integer; test_mode boolean:=false;
begin
 res:=public.student_pet_action(p_user,'get');
 if not coalesce((res->>'enabled')::boolean,false) then return res;end if;
 -- A test grant is recognized only for the explicitly designated, still-active pilot student.
 select exists(select 1 from public.student_pet_settings cfg join public.course_students cs on cs.course_id=cfg.course_id and cs.user_id=cfg.pilot_student_id and cs.active where cfg.enabled and cfg.pilot_student_id=p_user and cfg.test_student_id=p_user) into test_mode;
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
    if earned<=18 and not test_mode then err:='Erspiele erst mehr als 18 Münzen in dieser Woche.';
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
 unlocked:=p.student_user_id is not null and not coalesce((res->>'paused')::boolean,false) and public.pet_level(p.water,p.food,p.elephant_clean)=4 and (test_mode or coalesce((res->'pet'->>'weeklyCoins')::integer,0)>18);
 return res||jsonb_build_object('testMode',test_mode,'shop',jsonb_build_object('catalog',catalog,'owned',owned,'bonusCoins',coalesce(p.bonus_balance,0),'unlocked',coalesce(unlocked,false),'lastSales',last_sales));
end $function$
;