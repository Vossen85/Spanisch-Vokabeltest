-- Permanently remove the two unwanted, unused catalog items.
-- Keep existing user purchases and history safe if this is replayed in another environment.
delete from public.student_pet_shop_catalog c
where c.item_id in ('kroenchchen','tasche')
  and not exists (select 1 from public.student_pet_shop_inventory i where i.item_id=c.item_id)
  and not exists (select 1 from public.student_pet_shop_log l where l.item_id=c.item_id);
