-- Avanza Haustiershop: update the accessories selection without deleting existing items or purchases.
begin;
update public.student_pet_shop_catalog
set title='Herzbrille', icon='👓'
where item_id='sonnenbrille';
update public.student_pet_shop_catalog
set title='Rückenschleife'
where item_id='schleife';
-- Keep prior purchases and refunds valid; these two items are not offered in the visible categories for now.
update public.student_pet_shop_catalog
set category='Zurückgestellt'
where item_id in ('kroenchchen','tasche') and category='Accessoires';
insert into public.student_pet_shop_catalog(item_id,category,title,icon,price,consumable,sort_order)
values ('kristallarmband','Accessoires','Kristallarmband','💎',4,false,18)
on conflict (item_id) do nothing;
commit;
