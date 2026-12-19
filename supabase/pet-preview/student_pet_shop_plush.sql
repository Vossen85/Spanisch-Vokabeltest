-- Update the plush toy selection without deleting catalog items, student inventory or purchase history.
begin;
update public.student_pet_shop_catalog set category='Zurückgestellt' where item_id='panda' and category='Kuscheltiere';
insert into public.student_pet_shop_catalog(item_id,category,title,icon,price,consumable,sort_order)
values ('erdferkel','Kuscheltiere','Kuschel-Erdferkel','🌸',6,false,19)
on conflict (item_id) do nothing;
commit;
