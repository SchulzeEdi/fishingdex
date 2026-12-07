-- CHG-009: capa da espécie na Coleção. Sem escolha (null) vale a foto de referência da espécie;
-- o pescador pode trocar por uma captura sua (com foto) daquela espécie. Aditiva.

alter table public.dex_unlocks
  add column cover_catch_id uuid references public.catches (id) on delete set null;

-- Única forma de mudar a capa (o app não tem UPDATE em dex_unlocks): só capturas próprias, da
-- mesma espécie e com foto; espécie precisa estar desbloqueada.
create function public.set_dex_cover(p_species_id text, p_catch_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  if p_catch_id is not null and not exists (
    select 1 from public.catches c
    where c.id = p_catch_id and c.user_id = auth.uid() and c.species_id = p_species_id
      and c.photo_url is not null
  ) then
    raise exception 'invalid_cover' using errcode = 'P0001';
  end if;
  update public.dex_unlocks set cover_catch_id = p_catch_id
  where user_id = auth.uid() and species_id = p_species_id;
  if not found then
    raise exception 'species_locked' using errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function public.set_dex_cover(text, uuid) from public, anon;
grant execute on function public.set_dex_cover(text, uuid) to authenticated;
