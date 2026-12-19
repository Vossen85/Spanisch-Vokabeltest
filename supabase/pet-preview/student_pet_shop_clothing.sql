-- Avanza Haustiershop: clothing refresh (catalog data only).
-- Preserve existing inventory and purchase history: the bow remains the same item.
begin;
update public.student_pet_shop_catalog
set category='Accessoires'
where item_id='schleife' and category='Kleidung';
update public.student_pet_shop_catalog
set title='Regenbogenschal'
where item_id='schal';
update public.student_pet_shop_catalog
set title='Pudelmütze', icon='🧶'
where item_id='muetze';
insert into public.student_pet_shop_catalog(item_id,category,title,icon,price,consumable,sort_order)
values ('glitzerhausschuhe','Kleidung','Glitzerhausschuhe','🥿',3,false,17)
on conflict (item_id) do nothing;
commit;
