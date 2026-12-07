-- CHG-010: o pescador edita e exclui a própria captura. Aditiva.
-- Excluir já era permitido ("catches: apaga as próprias"); aqui entra a edição.

-- Só os campos do formulário: data, dono, pesqueiro e moderação continuam do servidor.
grant update (species_id, size_cm, weight_kg, photo_url, is_private, bait, place)
  on public.catches to authenticated;
create policy "catches: edita as próprias" on public.catches
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Mesmas regras do registro (anti "mentira de pescador"), sem cota do mês: editar não é
-- registrar. Local privado tira a marcação do pesqueiro, como no registro.
create function public.validate_catch_edit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_species public.fish_species%rowtype;
begin
  select * into v_species from public.fish_species where id = new.species_id;
  if not found then
    raise exception 'species_not_found' using errcode = 'P0001';
  end if;
  if new.size_cm is null or new.size_cm <= 0 then
    raise exception 'invalid_size' using errcode = 'P0001';
  end if;
  if new.size_cm > v_species.max_plausible_size_cm then
    raise exception 'size_exceeds_max' using errcode = 'P0001';
  end if;
  if new.weight_kg is not null then
    if new.weight_kg <= 0 then
      raise exception 'invalid_weight' using errcode = 'P0001';
    end if;
    if v_species.max_plausible_weight_kg is not null and new.weight_kg > v_species.max_plausible_weight_kg then
      raise exception 'weight_exceeds_max' using errcode = 'P0001';
    end if;
  end if;
  if new.is_private then
    new.fishery_id := null;
  end if;
  return new;
end;
$$;

create trigger catches_validate_edit before update on public.catches
  for each row execute function public.validate_catch_edit();

-- Espécie trocada desbloqueia a nova na Coleção; capa que deixou de valer (outra espécie ou
-- sem foto) volta para a foto da espécie.
create function public.sync_dex_after_catch_edit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.species_id is distinct from old.species_id then
    insert into public.dex_unlocks (user_id, species_id, first_catch_id)
    values (new.user_id, new.species_id, new.id)
    on conflict (user_id, species_id) do nothing;
  end if;
  update public.dex_unlocks set cover_catch_id = null
  where cover_catch_id = new.id and (species_id <> new.species_id or new.photo_url is null);
  return new;
end;
$$;

create trigger catches_dex_after_edit after update of species_id, photo_url on public.catches
  for each row execute function public.sync_dex_after_catch_edit();

revoke execute on function public.validate_catch_edit() from public, anon, authenticated;
revoke execute on function public.sync_dex_after_catch_edit() from public, anon, authenticated;
