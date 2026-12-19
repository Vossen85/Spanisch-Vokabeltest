-- Update the plush toy selection. No existing student inventory or purchase history is deleted.
begin;
delete from public.student_pet_shop_catalog c
where c.item_id='panda'
  and not exists (select 1 from public.student_pet_shop_inventory i where i.item_id=c.item_id)
  and not exists (select 1 from public.student_pet_shop_log l where l.item_id=c.item_id);
update public.student_pet_shop_catalog set category='Zurückgestellt' where item_id='panda';
insert into public.student_pet_shop_catalog(item_id,category,title,icon,price,consumable,sort_order)
values ('erdferkel','Kuscheltiere','Kuschel-Erdferkel','🌸',6,false,19)
on conflict (item_id) do nothing;
commit;
