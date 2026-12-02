// Smoke test dos pesqueiros (CHG-006) contra o Supabase real, com a chave pública do app.
// Cria 2 contas descartáveis (dono e pescador), exercita privilégios/RLS/funções e apaga tudo.
// Uso: node --env-file=.env scripts/e2e/fisheries-smoke.mjs
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;
if (!url || !key) throw new Error('Defina EXPO_PUBLIC_SUPABASE_URL/KEY (.env)');

const stamp = Date.now().toString(36);
const password = `Teste-${stamp}-ok`;
const client = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? '✓' : '✗'} ${label}`);
  if (!ok) failures++;
};
const msg = (e) => (e ? e.message : 'ok');

async function signUp(name) {
  const sb = client();
  const email = `fd-smoke-${name.toLowerCase()}-${stamp}@fishingdex.dev`;
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name, country: 'BR' } } });
  if (error) throw error;
  return { sb, uid: data.user.id };
}

const owner = await signUp('Dono');
const angler = await signUp('Pescador');
const anon = client();

try {
  // Cadastro: entra em análise, invisível na busca
  const ins = await owner.sb
    .from('fisheries')
    .insert({
      owner_id: owner.uid,
      name: `Smoke ${stamp}`,
      lat: -27.2142,
      lng: -49.6431,
      kind: 'harvest',
      city: 'Rio do Sul',
      state: 'SC',
      whatsapp: '5547999990000',
      camping: true,
      entry_price: 30,
      species: ['tilapia', 'dourado'],
      amenities: ['parking'],
    })
    .select('id, status, listing_active, partner_until')
    .single();
  check(!ins.error && ins.data?.status === 'pending' && ins.data.listing_active === false, `cadastro em análise (${msg(ins.error)})`);
  const id = ins.data?.id;

  // Dono não se aprova, não vira Parceiro, não ativa a listagem antiga
  for (const patch of [{ status: 'approved' }, { partner_until: '2030-01-01' }, { listing_active: true }]) {
    const r = await owner.sb.from('fisheries').update(patch).eq('id', id);
    check(!!r.error, `dono bloqueado em ${Object.keys(patch)[0]} (${msg(r.error)})`);
  }
  const blockedInsert = await owner.sb
    .from('fisheries')
    .insert({ owner_id: owner.uid, name: 'Aprovado na marra', lat: -27, lng: -49, status: 'approved' });
  check(!!blockedInsert.error, `insert com status bloqueado (${msg(blockedInsert.error)})`);

  // Edição permitida
  const upd = await owner.sb.from('fisheries').update({ price_per_kg: 25.9, opening_hours: 'Sáb e dom' }).eq('id', id).select('id');
  check(!upd.error && upd.data?.length === 1, `dono edita os campos do cadastro (${msg(upd.error)})`);

  // Foto: pasta do dono no bucket ok; foto de fora recusada
  const png = Uint8Array.from(
    atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII='),
    (c) => c.charCodeAt(0),
  );
  const path = `${owner.uid}/smoke-${stamp}.png`;
  const up = await owner.sb.storage.from('fishery-photos').upload(path, png, { contentType: 'image/png' });
  check(!up.error, `upload da foto no fishery-photos (${msg(up.error)})`);
  const photoUrl = owner.sb.storage.from('fishery-photos').getPublicUrl(path).data.publicUrl;
  const withPhoto = await owner.sb.from('fisheries').update({ photos: [photoUrl] }).eq('id', id).select('id');
  check(!withPhoto.error && withPhoto.data?.length === 1, `foto do próprio bucket aceita (${msg(withPhoto.error)})`);
  const evil = await owner.sb.from('fisheries').update({ photos: ['https://evil.example/x.jpg'] }).eq('id', id);
  check(evil.error?.message === 'invalid_photo', `foto de fora recusada (${msg(evil.error)})`);
  const otherFolder = await angler.sb.storage.from('fishery-photos').upload(`${owner.uid}/intruso-${stamp}.png`, png, {
    contentType: 'image/png',
  });
  check(!!otherFolder.error, `pescador não grava na pasta do dono (${msg(otherFolder.error)})`);

  // Leitura: ninguém além do dono vê o pendente
  const own = await owner.sb.rpc('get_fishery', { p_id: id });
  check(own.data?.[0]?.status === 'pending' && own.data[0].is_mine === true, `dono vê a ficha em análise (${msg(own.error)})`);
  const anonDetail = await anon.rpc('get_fishery', { p_id: id });
  check(!anonDetail.error && anonDetail.data?.length === 0, `anon não vê o pendente (${msg(anonDetail.error)})`);
  const search = await anon.rpc('search_fisheries', { p_query: `Smoke ${stamp}` });
  check(!search.error && search.data?.length === 0, `busca pública não mostra o pendente (${msg(search.error)})`);
  const anonTable = await anon.from('fisheries').select('id').limit(1);
  check(!!anonTable.error || anonTable.data?.length === 0, `anon não lê a tabela (${msg(anonTable.error)})`);
  const otherTable = await angler.sb.from('fisheries').select('id').eq('id', id);
  check(!otherTable.error && otherTable.data?.length === 0, 'outro usuário não lê o pesqueiro pela tabela');
  const otherUpdate = await angler.sb.from('fisheries').update({ name: 'Hackeado' }).eq('id', id).select('id');
  check(!otherUpdate.error && otherUpdate.data?.length === 0, 'outro usuário não edita');

  // Admin e números
  const isAdmin = await owner.sb.rpc('is_admin');
  check(isAdmin.data === false, `conta comum não é admin (${msg(isAdmin.error)})`);
  const approve = await owner.sb.rpc('admin_set_fishery_status', { p_id: id, p_status: 'approved' });
  check(approve.error?.message === 'admin_required', `aprovação exige admin (${msg(approve.error)})`);
  const anonAdmin = await anon.rpc('admin_list_fisheries', { p_status: 'pending' });
  check(!!anonAdmin.error, `anon não lista a moderação (${msg(anonAdmin.error)})`);
  const stats = await owner.sb.rpc('my_fishery_stats', { p_id: id });
  check(!stats.error && Number(stats.data?.[0]?.views) === 0, `números do dono (${msg(stats.error)})`);
  const otherStats = await angler.sb.rpc('my_fishery_stats', { p_id: id });
  check(otherStats.error?.message === 'not_owner', `números só para o dono (${msg(otherStats.error)})`);
  const track = await angler.sb.rpc('track_fishery_event', { p_id: id, p_kind: 'view' });
  check(!track.error, `evento de visita aceito (pendente não conta) (${msg(track.error)})`);

  // CHG-007: captura no pesqueiro, ranking e denúncia
  const catchAtPending = await angler.sb.from('catches').insert({ species_id: 'tilapia', size_cm: 30, fishery_id: id });
  check(catchAtPending.error?.message === 'fishery_not_found', `captura em pesqueiro pendente recusada (${msg(catchAtPending.error)})`);
  const ranking = await angler.sb.rpc('get_fishery_ranking', { p_id: id });
  check(!ranking.error && ranking.data?.length === 0, `ranking de pesqueiro não aprovado vem vazio (${msg(ranking.error)})`);
  const anonRanking = await anon.rpc('get_fishery_ranking', { p_id: id });
  check(!!anonRanking.error, `anon não vê ranking de pesqueiro (${msg(anonRanking.error)})`);
  const report = await angler.sb.from('fishery_reports').insert({ fishery_id: id, reason: 'smoke' });
  check(!report.error, `denúncia de pesqueiro aceita (${msg(report.error)})`);
  const readReports = await angler.sb.from('fishery_reports').select('id');
  check(!!readReports.error || readReports.data?.length === 0, 'pescador não lê denúncias');
  const stats2 = await owner.sb.rpc('my_fishery_stats', { p_id: id });
  check(!stats2.error && Number(stats2.data?.[0]?.catches) === 0, `números com capturas marcadas (${msg(stats2.error)})`);

  // Limpeza da foto
  await owner.sb.storage.from('fishery-photos').remove([path]);
} finally {
  // Excluir as contas apaga os pesqueiros em cascata
  for (const u of [owner, angler]) {
    const del = await u.sb.rpc('delete_my_account');
    check(!del.error, `conta de teste excluída (${msg(del.error)})`);
  }
}

console.log(failures === 0 ? '\nOK: pesqueiros no Supabase real' : `\n${failures} falha(s)`);
process.exit(failures === 0 ? 0 : 1);
