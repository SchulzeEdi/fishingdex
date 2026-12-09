// BUG-002: tira das fotos públicas (catch-photos, fishery-photos) os metadados que podem levar o
// GPS (EXIF, XMP, IPTC...) sem recodificar a imagem. TypeScript puro (sem Deno/Node): usado pela
// Edge Function strip-exif, pelo script scripts/storage/strip-exif-existing.mjs e testado no vitest.
//
// Por formato (o formato vem dos bytes, não da extensão nem do Content-Type):
// - JPEG: remove APP1 (Exif/XMP), APP2 que não é perfil de cor (MPF/FlashPix), APP3–APP13 e APP15
//   (IPTC, JUMBF/C2PA...), comentários e tudo o que vem depois do fim da imagem (EOI: imagens
//   secundárias, vídeo de "foto com movimento"). Mantém JFIF (APP0), perfil ICC (APP2) e Adobe
//   (APP14), que mudam a cor; os dados da imagem são copiados byte a byte.
// - PNG: remove eXIf e os textos (tEXt/zTXt/iTXt — XMP e "Raw profile type exif" moram neles) e o
//   que vier depois do IEND. Os demais chunks são copiados como estão (CRC original).
// - WebP: remove os chunks EXIF e "XMP ", acerta as flags do VP8X e o tamanho do RIFF.
// - HEIC/HEIF: zera no lugar os bytes dos itens Exif e XMP (mesmo tamanho, nenhum offset muda).
//
// A orientação da câmera (tag Orientation do EXIF) é preservada num EXIF mínimo, só com ela, quando
// não é a normal: sem isso a foto antiga tirada "em pé" apareceria deitada. No HEIC a rotação fica
// nas propriedades da imagem (irot/imir), não no EXIF, então nada se perde.
//
// Nunca lança: arquivo que não dá para entender com segurança volta como `unsupported` e fica
// como está (quem chamou registra para revisão).

export type ImageFormat = 'jpeg' | 'png' | 'webp' | 'heic';

export type StripResult =
  /** Nada a remover: o arquivo já está limpo (e não precisa ser regravado). */
  | { status: 'clean'; format: ImageFormat }
  /** Metadados removidos: `bytes` é o arquivo novo; `removed` diz o que saiu (para o log). */
  | { status: 'stripped'; format: ImageFormat; bytes: Uint8Array; removed: string[] }
  /** Formato desconhecido ou arquivo corrompido: fica como está. */
  | { status: 'unsupported'; format: ImageFormat | null; reason: string };

/** Buckets públicos de foto que passam pela limpeza. */
export const EXIF_BUCKETS = ['catch-photos', 'fishery-photos'] as const;
export type ExifBucket = (typeof EXIF_BUCKETS)[number];

export interface StripTarget {
  bucket: ExifBucket;
  name: string;
}

const MIME: Record<ImageFormat, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
};

/** Content-Type do formato (quando o objeto não informa o seu). */
export function contentTypeFor(format: ImageFormat): string {
  return MIME[format];
}

/**
 * Corpo do aviso de objeto novo: o do gatilho do banco (`{ bucket, name }`) ou o de um Database
 * Webhook do painel do Supabase (`{ type: 'INSERT', record: { bucket_id, name } }`). null = inválido.
 */
export function parseStripRequest(body: unknown): StripTarget | null {
  if (!body || typeof body !== 'object') return null;
  const o = body as Record<string, unknown>;
  const record =
    o.record && typeof o.record === 'object' ? (o.record as Record<string, unknown>) : null;
  if (record && o.type !== undefined && o.type !== 'INSERT') return null;
  const bucket = record ? record.bucket_id : o.bucket;
  const name = record ? record.name : o.name;
  if (typeof bucket !== 'string' || !(EXIF_BUCKETS as readonly string[]).includes(bucket)) {
    return null;
  }
  if (typeof name !== 'string' || !isSafeObjectName(name)) return null;
  return { bucket: bucket as ExifBucket, name };
}

function isSafeObjectName(name: string): boolean {
  return (
    name.length > 0 &&
    name.length <= 1024 &&
    !name.split('/').some((part) => part === '' || part === '.' || part === '..')
  );
}

/** Formato pela assinatura dos bytes (null = não é imagem que a limpeza conhece). */
export function detectImageFormat(bytes: Uint8Array): ImageFormat | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (hasAscii(bytes, 0, '\x89PNG\r\n\x1a\n')) return 'png';
  if (hasAscii(bytes, 0, 'RIFF') && hasAscii(bytes, 8, 'WEBP')) return 'webp';
  if (hasAscii(bytes, 4, 'ftyp') && isHeifBrand(bytes)) return 'heic';
  return null;
}

/** Remove os metadados com localização. Nunca lança. */
export function stripImageMetadata(input: Uint8Array): StripResult {
  const format = detectImageFormat(input);
  if (!format) return { status: 'unsupported', format: null, reason: 'unknown_format' };
  try {
    const { bytes, removed } = STRIPPERS[format](input);
    if (sameBytes(bytes, input)) return { status: 'clean', format };
    return { status: 'stripped', format, bytes, removed };
  } catch (e) {
    return {
      status: 'unsupported',
      format,
      reason: e instanceof CorruptImage ? e.message : 'parse_error',
    };
  }
}

// ---------------------------------------------------------------------------------------------
// Orientação (EXIF/TIFF)
// ---------------------------------------------------------------------------------------------

const EXIF_HEADER = 'Exif\0\0';
const TAG_ORIENTATION = 0x0112;
const TYPE_SHORT = 3;

/**
 * Lê a tag Orientation (1–8) de um bloco EXIF: TIFF cru ou com o prefixo "Exif\0\0".
 * null = sem a tag ou bloco ilegível.
 */
export function readOrientation(exif: Uint8Array): number | null {
  try {
    const tiff = hasAscii(exif, 0, EXIF_HEADER) ? exif.subarray(EXIF_HEADER.length) : exif;
    const le = hasAscii(tiff, 0, 'II');
    if (!le && !hasAscii(tiff, 0, 'MM')) return null;
    const r16 = (i: number) => (le ? u16le(tiff, i) : u16be(tiff, i));
    const r32 = (i: number) => (le ? u32le(tiff, i) : u32be(tiff, i));
    if (r16(2) !== 42) return null;
    const ifd = r32(4);
    const count = r16(ifd);
    for (let k = 0; k < count; k++) {
      const entry = ifd + 2 + k * 12;
      if (r16(entry) !== TAG_ORIENTATION) continue;
      if (r16(entry + 2) !== TYPE_SHORT) return null;
      const value = r16(entry + 8);
      return value >= 1 && value <= 8 ? value : null;
    }
    return null;
  } catch {
    return null;
  }
}

/** TIFF mínimo (big-endian) só com a tag Orientation. */
export function orientationTiff(orientation: number): Uint8Array {
  // prettier-ignore
  return Uint8Array.of(
    0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, // "MM", 42, IFD0 no byte 8
    0x00, 0x01, // 1 entrada
    0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, orientation & 0xff, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, // sem próximo IFD
  );
}

/** Orientação que precisa ser guardada (2–8); a normal (1) ou ausente não precisa de EXIF. */
function orientationToKeep(exif: Uint8Array): number | null {
  const o = readOrientation(exif);
  return o !== null && o !== 1 ? o : null;
}

// ---------------------------------------------------------------------------------------------
// JPEG
// ---------------------------------------------------------------------------------------------

interface Stripped {
  bytes: Uint8Array;
  removed: string[];
}

const XMP_IDS = ['http://ns.adobe.com/xap/1.0/\0', 'http://ns.adobe.com/xmp/extension/\0'];

type JpegAction = 'keep' | 'drop' | 'exif';

function jpegAction(marker: number, payload: Uint8Array): JpegAction {
  if (marker === 0xe1) return hasAscii(payload, 0, EXIF_HEADER) ? 'exif' : 'drop';
  if (marker === 0xe2) return hasAscii(payload, 0, 'ICC_PROFILE\0') ? 'keep' : 'drop';
  if (marker === 0xe0 || marker === 0xee) return 'keep';
  if ((marker >= 0xe3 && marker <= 0xef) || marker === 0xfe) return 'drop';
  return 'keep';
}

function jpegLabel(marker: number, payload: Uint8Array): string {
  if (marker === 0xfe) return 'COM';
  const app = `APP${marker - 0xe0}`;
  if (hasAscii(payload, 0, EXIF_HEADER)) return `${app}:Exif`;
  if (XMP_IDS.some((id) => hasAscii(payload, 0, id))) return `${app}:XMP`;
  if (hasAscii(payload, 0, 'MPF\0')) return `${app}:MPF`;
  if (hasAscii(payload, 0, 'Photoshop 3.0\0')) return `${app}:IPTC`;
  return app;
}

function jpegExifSegment(orientation: number): Uint8Array {
  const tiff = orientationTiff(orientation);
  const len = 2 + EXIF_HEADER.length + tiff.length;
  return concat([Uint8Array.of(0xff, 0xe1, len >> 8, len & 0xff), ascii(EXIF_HEADER), tiff]);
}

const isStandalone = (m: number) => m === 0x01 || (m >= 0xd0 && m <= 0xd7);

type Decision = { keep: true } | { keep: false; replacement: Uint8Array | null };
const KEEP: Decision = { keep: true };

function stripJpeg(b: Uint8Array): Stripped {
  const out: Uint8Array[] = [b.subarray(0, 2)];
  const removed: string[] = [];
  let keptOrientation = false;

  /**
   * Decide um segmento com tamanho (APPn/COM/...) de `start` a `end`: fica como está, ou sai
   * (trocado pelo EXIF mínimo com a orientação, quando precisa).
   */
  const decide = (marker: number, start: number, payloadStart: number, end: number): Decision => {
    const payload = b.subarray(payloadStart, end);
    const action = jpegAction(marker, payload);
    if (action === 'keep') return KEEP;
    let replacement: Uint8Array | null = null;
    if (action === 'exif' && !keptOrientation) {
      keptOrientation = true;
      const orientation = orientationToKeep(payload);
      if (orientation !== null) {
        replacement = jpegExifSegment(orientation);
        if (sameBytes(replacement, b.subarray(start, end))) return KEEP;
      }
    }
    removed.push(jpegLabel(marker, payload));
    return { keep: false, replacement };
  };

  // 1) Cabeçalho: segmentos até o primeiro SOS (início dos dados da imagem).
  let p = 2;
  for (;;) {
    if (u8(b, p) !== 0xff) fail('jpeg_marker');
    let q = p;
    while (u8(b, q + 1) === 0xff) q++; // bytes de preenchimento
    const marker = u8(b, q + 1);
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x00) fail('jpeg_structure');
    if (isStandalone(marker)) {
      out.push(b.subarray(p, q + 2));
      p = q + 2;
      continue;
    }
    const end = q + 2 + u16be(b, q + 2);
    if (end < q + 4) fail('jpeg_length');
    if (end > b.length) fail('truncated');
    if (marker === 0xda) {
      out.push(b.subarray(p, end));
      p = end;
      break;
    }
    const decision = decide(marker, p, q + 4, end);
    if (decision.keep) out.push(b.subarray(p, end));
    else if (decision.replacement) out.push(decision.replacement);
    p = end;
  }

  // 2) Dados da imagem: copiados como estão até o EOI. Entre varreduras (JPEG progressivo) pode
  //    haver outros segmentos; metadados ali também saem.
  let copyFrom = p;
  let i = p;
  let eoi = -1;
  while (i < b.length) {
    const ff = b.indexOf(0xff, i);
    if (ff < 0 || ff + 1 >= b.length) break;
    const next = u8(b, ff + 1);
    if (next === 0x00 || next === 0xff || isStandalone(next)) {
      i = next === 0xff ? ff + 1 : ff + 2;
      continue;
    }
    if (next === 0xd9) {
      eoi = ff + 2;
      break;
    }
    if (ff + 4 > b.length) break;
    const end = ff + 2 + u16be(b, ff + 2);
    if (end < ff + 4 || end > b.length) break; // final truncado: fica como está
    const decision = next === 0xda ? KEEP : decide(next, ff, ff + 4, end);
    if (!decision.keep) {
      out.push(b.subarray(copyFrom, ff));
      if (decision.replacement) out.push(decision.replacement);
      copyFrom = end;
    }
    i = end;
  }
  if (eoi < 0) {
    out.push(b.subarray(copyFrom));
  } else {
    out.push(b.subarray(copyFrom, eoi));
    if (eoi < b.length) removed.push('trailer');
  }
  return { bytes: concat(out), removed };
}

// ---------------------------------------------------------------------------------------------
// PNG
// ---------------------------------------------------------------------------------------------

const PNG_TEXT = new Set(['tEXt', 'zTXt', 'iTXt']);

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = ascii(type);
  const crc = crc32(concat([typeBytes, data]));
  return concat([be32(data.length), typeBytes, data, be32(crc)]);
}

function stripPng(b: Uint8Array): Stripped {
  const out: Uint8Array[] = [b.subarray(0, 8)];
  const removed: string[] = [];
  let keptOrientation = false;
  let p = 8;
  let ended = false;
  while (p < b.length) {
    const len = u32be(b, p);
    const type = readFourCC(b, p + 4);
    const end = p + 12 + len;
    if (end > b.length) fail('truncated');
    const raw = b.subarray(p, end);
    const data = b.subarray(p + 8, p + 8 + len);
    if (type === 'eXIf') {
      const orientation = keptOrientation ? null : orientationToKeep(data);
      keptOrientation = true;
      const minimal = orientation === null ? null : pngChunk('eXIf', orientationTiff(orientation));
      if (minimal && sameBytes(minimal, raw)) {
        out.push(raw);
      } else {
        if (minimal) out.push(minimal);
        removed.push('eXIf');
      }
    } else if (PNG_TEXT.has(type)) {
      removed.push(type);
    } else {
      out.push(raw);
    }
    p = end;
    if (type === 'IEND') {
      ended = true;
      break;
    }
  }
  if (!ended) fail('png_without_iend');
  if (p < b.length) removed.push('trailer');
  return { bytes: concat(out), removed };
}

// ---------------------------------------------------------------------------------------------
// WebP (RIFF)
// ---------------------------------------------------------------------------------------------

const VP8X_EXIF = 0x08;
const VP8X_XMP = 0x04;

function webpChunk(type: string, data: Uint8Array): Uint8Array {
  const pad = data.length & 1 ? Uint8Array.of(0) : new Uint8Array(0);
  return concat([ascii(type), le32(data.length), data, pad]);
}

function stripWebp(b: Uint8Array): Stripped {
  const riffEnd = 8 + u32le(b, 4);
  if (riffEnd < 12 || riffEnd > b.length) fail('truncated');
  const chunks: Uint8Array[] = [];
  const removed: string[] = [];
  let vp8x = -1;
  let hasExif = false;
  let p = 12;
  while (p < riffEnd) {
    if (p + 8 > riffEnd) fail('truncated');
    const type = readFourCC(b, p);
    const size = u32le(b, p + 4);
    if (p + 8 + size > riffEnd) fail('truncated');
    const end = Math.min(p + 8 + size + (size & 1), riffEnd);
    const raw = b.subarray(p, end);
    const data = b.subarray(p + 8, p + 8 + size);
    if (type === 'EXIF') {
      const orientation = hasExif ? null : orientationToKeep(data);
      const minimal = orientation === null ? null : webpChunk('EXIF', orientationTiff(orientation));
      if (minimal && sameBytes(minimal, raw)) {
        chunks.push(raw);
        hasExif = true;
      } else {
        if (minimal) {
          chunks.push(minimal);
          hasExif = true;
        }
        removed.push('EXIF');
      }
    } else if (type === 'XMP ') {
      removed.push('XMP');
    } else {
      if (type === 'VP8X' && vp8x < 0) {
        if (size < 1) fail('webp_vp8x');
        vp8x = chunks.length;
        chunks.push(raw.slice()); // cópia: as flags podem mudar
      } else {
        chunks.push(raw);
      }
    }
    p = end;
  }
  const header = chunks[vp8x];
  if (header) {
    const flags = u8(header, 8);
    header[8] = (flags & ~(VP8X_EXIF | VP8X_XMP)) | (hasExif ? VP8X_EXIF : 0);
  }
  if (riffEnd < b.length) removed.push('trailer');
  const body = concat(chunks);
  return { bytes: concat([ascii('RIFF'), le32(body.length + 4), ascii('WEBP'), body]), removed };
}

// ---------------------------------------------------------------------------------------------
// HEIC / HEIF (ISO BMFF)
// ---------------------------------------------------------------------------------------------

const HEIF_BRANDS = new Set([
  'heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'hevm', 'hevs', 'mif1', 'mif2', 'msf1', 'avif',
  'avis',
]);

/** Marca principal ou compatível da família HEIF no ftyp (quem chama já viu "ftyp" no byte 4). */
function isHeifBrand(b: Uint8Array): boolean {
  const size = u32be(b, 0);
  if (size < 16 || size > b.length) return false;
  if (HEIF_BRANDS.has(readFourCC(b, 8))) return true;
  for (let p = 16; p + 4 <= size; p += 4) if (HEIF_BRANDS.has(readFourCC(b, p))) return true;
  return false;
}

interface Box {
  type: string;
  dataStart: number;
  end: number;
}

function readBoxes(b: Uint8Array, from: number, to: number): Box[] {
  const boxes: Box[] = [];
  let p = from;
  while (p + 8 <= to) {
    let size = u32be(b, p);
    const type = readFourCC(b, p + 4);
    let header = 8;
    if (size === 1) {
      size = u64be(b, p + 8);
      header = 16;
    } else if (size === 0) {
      size = to - p;
    }
    if (size < header || p + size > to) fail('heic_box');
    boxes.push({ type, dataStart: p + header, end: p + size });
    p += size;
  }
  return boxes;
}

const findBox = (boxes: Box[], type: string) => boxes.find((x) => x.type === type);

/** Lê uma string terminada em \0 (ou no fim da caixa). */
function cString(b: Uint8Array, from: number, end: number): { text: string; next: number } {
  let p = from;
  let text = '';
  while (p < end && u8(b, p) !== 0) text += String.fromCharCode(u8(b, p++));
  return { text, next: p + 1 };
}

const XMP_MIME = 'application/rdf+xml';

/** Itens com metadados (Exif e XMP) listados no iinf: id → rótulo. */
function heifMetadataItems(b: Uint8Array, iinf: Box): Map<number, string> {
  const version = u8(b, iinf.dataStart);
  const entriesStart = iinf.dataStart + 4 + (version === 0 ? 2 : 4);
  const items = new Map<number, string>();
  for (const infe of readBoxes(b, entriesStart, iinf.end)) {
    if (infe.type !== 'infe') continue;
    const v = u8(b, infe.dataStart);
    let x = infe.dataStart + 4;
    if (v >= 2) {
      const id = v === 2 ? u16be(b, x) : u32be(b, x);
      x += (v === 2 ? 2 : 4) + 2; // item_ID + item_protection_index
      const type = readFourCC(b, x);
      const name = cString(b, x + 4, infe.end);
      if (type === 'Exif') items.set(id, 'heic:Exif');
      else if (type === 'mime' && cString(b, name.next, infe.end).text === XMP_MIME) {
        items.set(id, 'heic:XMP');
      }
    } else {
      const id = u16be(b, x);
      const name = cString(b, x + 4, infe.end);
      if (cString(b, name.next, infe.end).text === XMP_MIME) items.set(id, 'heic:XMP');
    }
  }
  return items;
}

interface Extent {
  start: number;
  length: number;
}

/** Arquivo legítimo tem 1 ou 2 trechos de metadados; acima disto é arquivo hostil. */
const MAX_METADATA_EXTENTS = 64;
const ILOC_FIELD_SIZES = new Set([0, 4, 8]);

/**
 * Onde estão os bytes de cada item pedido (iloc). Lança se não der para saber com segurança.
 * Custo linear no tamanho do iloc: item que não é metadado é pulado sem ler os trechos, e os
 * trechos dos metadados são limitados em quantidade e em bytes (somados, no máximo o arquivo).
 */
function heifExtents(
  b: Uint8Array,
  iloc: Box,
  idat: Box | undefined,
  wanted: Map<number, string>,
): Map<number, Extent[]> {
  const version = u8(b, iloc.dataStart);
  if (version > 2) fail('heic_iloc_version');
  let x = iloc.dataStart + 4;
  const sizes = u8(b, x);
  const more = u8(b, x + 1);
  x += 2;
  const offsetSize = sizes >> 4;
  const lengthSize = sizes & 0x0f;
  const baseOffsetSize = more >> 4;
  const indexSize = version === 0 ? 0 : more & 0x0f;
  if (![offsetSize, lengthSize, baseOffsetSize, indexSize].every((n) => ILOC_FIELD_SIZES.has(n))) {
    fail('heic_iloc_size');
  }
  const extentSize = indexSize + offsetSize + lengthSize;
  const readN = (n: number): number => {
    const at = x;
    x += n;
    if (n === 0) return 0;
    return n === 4 ? u32be(b, at) : u64be(b, at);
  };
  const wide = version === 2;
  const idSize = wide ? 4 : 2;
  const methodSize = version >= 1 ? 2 : 0;
  // item_ID, construction_method, data_reference_index, base_offset, extent_count
  const headSize = idSize + methodSize + 2 + baseOffsetSize + 2;
  const count = wide ? u32be(b, x) : u16be(b, x);
  x += idSize;
  // O iloc está dentro do arquivo (readBoxes); com o cabeçalho do item inteiro antes do fim do
  // iloc, as leituras abaixo não precisam de checagem byte a byte.
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const result = new Map<number, Extent[]>();
  let totalExtents = 0;
  let totalBytes = 0;
  for (let k = 0; k < count; k++) {
    // cada item ocupa pelo menos 6 bytes: o laço não passa do fim do iloc
    if (x + headSize > iloc.end) fail('truncated');
    const id = wide ? view.getUint32(x) : view.getUint16(x);
    x += idSize;
    const method = methodSize ? view.getUint16(x) & 0x0f : 0;
    x += methodSize;
    const dataRef = view.getUint16(x);
    x += 2;
    const base = readN(baseOffsetSize);
    const extentCount = view.getUint16(x);
    x += 2;
    if (!wanted.has(id)) {
      x += extentCount * extentSize; // não é metadado: pula os trechos sem ler
      continue;
    }
    totalExtents += extentCount;
    if (totalExtents > MAX_METADATA_EXTENTS) fail('heic_too_many_extents');
    if (dataRef !== 0) fail('heic_external_data');
    if (method === 2) fail('heic_item_reference');
    if (method === 1 && !idat) fail('heic_missing_idat');
    const origin = method === 1 && idat ? idat.dataStart : 0;
    const limit = method === 1 && idat ? idat.end : b.length;
    const extents = result.get(id) ?? [];
    for (let e = 0; e < extentCount; e++) {
      x += indexSize;
      const offset = readN(offsetSize);
      const length = readN(lengthSize);
      if (length === 0) fail('heic_open_extent');
      const start = origin + base + offset;
      if (start + length > limit) fail('truncated');
      totalBytes += length;
      if (totalBytes > b.length) fail('heic_extents_too_large');
      extents.push({ start, length });
    }
    result.set(id, extents);
  }
  if (x > iloc.end) fail('truncated');
  return result;
}

function stripHeif(b: Uint8Array): Stripped {
  const top = readBoxes(b, 0, b.length);
  const meta = findBox(top, 'meta');
  if (!meta) return { bytes: b, removed: [] };
  const inner = readBoxes(b, meta.dataStart + 4, meta.end);
  const iinf = findBox(inner, 'iinf');
  if (!iinf) return { bytes: b, removed: [] };
  const items = heifMetadataItems(b, iinf);
  if (items.size === 0) return { bytes: b, removed: [] };
  const iloc = findBox(inner, 'iloc');
  if (!iloc) fail('heic_missing_iloc');
  const extents = heifExtents(b, iloc, findBox(inner, 'idat'), items);
  const out = b.slice();
  const removed: string[] = [];
  // Uma passada por byte dos trechos (no total, no máximo o tamanho do arquivo).
  for (const [id, list] of extents) {
    let changed = false;
    for (const { start, length } of list) {
      for (let k = start; k < start + length; k++) {
        if (out[k] !== 0) {
          out[k] = 0;
          changed = true;
        }
      }
    }
    const label = items.get(id);
    if (changed && label) removed.push(label);
  }
  return { bytes: out, removed };
}

const STRIPPERS: Record<ImageFormat, (b: Uint8Array) => Stripped> = {
  jpeg: stripJpeg,
  png: stripPng,
  webp: stripWebp,
  heic: stripHeif,
};

// ---------------------------------------------------------------------------------------------
// Bytes
// ---------------------------------------------------------------------------------------------

class CorruptImage extends Error {}

function fail(reason: string): never {
  throw new CorruptImage(reason);
}

function u8(b: Uint8Array, i: number): number {
  const v = b[i];
  if (v === undefined || i < 0) fail('truncated');
  return v;
}
const u16be = (b: Uint8Array, i: number) => (u8(b, i) << 8) | u8(b, i + 1);
const u16le = (b: Uint8Array, i: number) => u8(b, i) | (u8(b, i + 1) << 8);
const u32be = (b: Uint8Array, i: number) => u8(b, i) * 0x1000000 + (u16be(b, i + 1) << 8) + u8(b, i + 3);
const u32le = (b: Uint8Array, i: number) => u8(b, i + 3) * 0x1000000 + (u8(b, i + 2) << 16) + u16le(b, i);

function u64be(b: Uint8Array, i: number): number {
  const high = u32be(b, i);
  if (high > 0x1fffff) fail('too_large');
  return high * 0x100000000 + u32be(b, i + 4);
}

const be32 = (v: number) => Uint8Array.of(v >>> 24, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
const le32 = (v: number) => Uint8Array.of(v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, v >>> 24);

function ascii(text: string): Uint8Array {
  return Uint8Array.from(text, (c) => c.charCodeAt(0));
}

function hasAscii(b: Uint8Array, at: number, text: string): boolean {
  if (at < 0 || at + text.length > b.length) return false;
  for (let k = 0; k < text.length; k++) if (b[at + k] !== text.charCodeAt(k)) return false;
  return true;
}

function readFourCC(b: Uint8Array, at: number): string {
  return String.fromCharCode(u8(b, at), u8(b, at + 1), u8(b, at + 2), u8(b, at + 3));
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return false;
  return true;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

let crcTable: Uint32Array | null = null;

/** CRC-32 do PNG (polinômio 0xEDB88320). */
export function crc32(data: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (const byte of data) crc = (crcTable[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
