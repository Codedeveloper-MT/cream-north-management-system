alter table public.menu_items
  add column if not exists note text;

grant insert (note), update (note)
  on public.menu_items to authenticated;
