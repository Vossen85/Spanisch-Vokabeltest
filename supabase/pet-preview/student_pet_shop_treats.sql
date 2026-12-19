-- Portion-based treat illustrations: keep original IDs, prices and consumable behavior.
begin;
update public.student_pet_shop_catalog set title='Lollis' where item_id='lolly';
update public.student_pet_shop_catalog set title='Cupcakes' where item_id='cupcake';
commit;
