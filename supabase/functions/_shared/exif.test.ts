import { crc32 as zlibCrc32, deflateSync } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import {
  contentTypeFor,
  crc32,
  detectImageFormat,
  orientationTiff,
  parseStripRequest,
  readOrientation,
  stripImageMetadata,
  type StripResult,
} from './exif';

// BUG-002: a foto pública não pode levar o GPS do EXIF (o expo-image-picker no Android copia o EXIF
// do original para a foto comprimida; fotos antigas do site subiam o arquivo da câmera).

// ------------------------------------------------------------------------------------------------
// Bytes
// ------------------------------------------------------------------------------------------------

type Part = Uint8Array | number[];
const concat = (...parts: Part[]): Uint8Array =>
  Uint8Array.from(Buffer.concat(parts.map((part) => Uint8Array.from(part))));
const ascii = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));
const b64 = (text: string) => new Uint8Array(Buffer.from(text, 'base64'));
const hex = (b: Uint8Array) => Buffer.from(b).toString('hex');
const u16 = (v: number) => [(v >> 8) & 0xff, v & 0xff];
const u32 = (v: number) => [(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff];
const le32 = (v: number) => [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff];
const contains = (hay: Uint8Array, needle: Uint8Array) =>
  Buffer.from(hay).indexOf(Buffer.from(needle)) >= 0;

function stripped(result: StripResult): Uint8Array {
  if (result.status !== 'stripped') throw new Error(`esperava stripped, veio ${result.status}`);
  return result.bytes;
}

// ------------------------------------------------------------------------------------------------
// EXIF (TIFF) com GPS, como o da câmera: Make, Orientation e o IFD do GPS (lat/long).
// ------------------------------------------------------------------------------------------------

interface Tag {
  tag: number;
  type: number;
  count: number;
  data: Uint8Array;
}

function encoder(le: boolean) {
  const view = (n: number, write: (dv: DataView) => void) => {
    const b = new Uint8Array(n);
    write(new DataView(b.buffer));
    return b;
  };
  return {
    short: (v: number) => view(4, (dv) => dv.setUint16(0, v, le)),
    long: (v: number) => view(4, (dv) => dv.setUint32(0, v, le)),
    rationals: (pairs: [number, number][]) =>
      view(pairs.length * 8, (dv) =>
        pairs.forEach(([n, d], k) => {
          dv.setUint32(k * 8, n, le);
          dv.setUint32(k * 8 + 4, d, le);
        }),
      ),
  };
}

/** TIFF: cabeçalho | IFD0 | dados do IFD0 | IFD do GPS | dados do GPS. */
function buildTiff(le: boolean, ifd0: Tag[], gps?: Tag[]): Uint8Array {
  const ifdSize = (n: number) => 2 + n * 12 + 4;
  const extra = (tags: Tag[]) => tags.reduce((n, t) => n + (t.data.length > 4 ? t.data.length : 0), 0);
  const enc = encoder(le);
  const tags0 = gps ? [...ifd0, { tag: 0x8825, type: 4, count: 1, data: enc.long(0) }] : ifd0;
  const gpsAt = 8 + ifdSize(tags0.length) + extra(tags0);
  if (gps) tags0[tags0.length - 1] = { tag: 0x8825, type: 4, count: 1, data: enc.long(gpsAt) };
  const total = gps ? gpsAt + ifdSize(gps.length) + extra(gps) : gpsAt;
  const buf = new Uint8Array(total);
  const dv = new DataView(buf.buffer);
  buf.set(ascii(le ? 'II' : 'MM'), 0);
  dv.setUint16(2, 42, le);
  dv.setUint32(4, 8, le);
  const writeIfd = (at: number, tags: Tag[]) => {
    dv.setUint16(at, tags.length, le);
    let dataAt = at + ifdSize(tags.length);
    tags.forEach((t, k) => {
      const e = at + 2 + k * 12;
      dv.setUint16(e, t.tag, le);
      dv.setUint16(e + 2, t.type, le);
      dv.setUint32(e + 4, t.count, le);
      if (t.data.length > 4) {
        dv.setUint32(e + 8, dataAt, le);
        buf.set(t.data, dataAt);
        dataAt += t.data.length;
      } else {
        buf.set(t.data, e + 8);
      }
    });
  };
  writeIfd(8, tags0);
  if (gps) writeIfd(gpsAt, gps);
  return buf;
}

const LATITUDE: [number, number][] = [
  [27, 1],
  [35, 1],
  [1234, 100],
];
const LONGITUDE: [number, number][] = [
  [48, 1],
  [32, 1],
  [5678, 100],
];

/** EXIF de foto de celular com GPS (27°35'12.34"S 48°32'56.78"W). */
function gpsExif({ le = true, orientation = 1 } = {}): Uint8Array {
  const enc = encoder(le);
  return buildTiff(
    le,
    [
      { tag: 0x010f, type: 2, count: 8, data: ascii('Pixel 9\0') },
      { tag: 0x0112, type: 3, count: 1, data: enc.short(orientation) },
    ],
    [
      { tag: 0x0001, type: 2, count: 2, data: ascii('S\0\0\0') },
      { tag: 0x0002, type: 5, count: 3, data: enc.rationals(LATITUDE) },
      { tag: 0x0003, type: 2, count: 2, data: ascii('W\0\0\0') },
      { tag: 0x0004, type: 5, count: 3, data: enc.rationals(LONGITUDE) },
    ],
  );
}

const latitudeBytes = (le = true) => encoder(le).rationals(LATITUDE);

// ------------------------------------------------------------------------------------------------
// JPEG
// ------------------------------------------------------------------------------------------------

// JPEG 1x1 válido (o mesmo do smoke do Supabase): SOI, APP0 JFIF, DQT, SOF0, DHT x2, SOS, dados, EOI.
const BASE_JPEG = b64(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==',
);
const AFTER_JFIF = 20; // SOI (2) + APP0 (2 + 16)
const SOS_AT = Buffer.from(BASE_JPEG).indexOf(Buffer.from([0xff, 0xda]));
const SOS_HEADER = BASE_JPEG.subarray(SOS_AT, SOS_AT + 10);
const DHT = BASE_JPEG.subarray(SOS_AT - 22, SOS_AT);

const segment = (marker: number, payload: Uint8Array) =>
  concat([0xff, marker], u16(payload.length + 2), payload);
const exifApp1 = (tiff: Uint8Array) => segment(0xe1, concat(ascii('Exif\0\0'), tiff));
const jpegWith = (extra: Uint8Array[], trailer: Part = []) =>
  concat(BASE_JPEG.subarray(0, AFTER_JFIF), ...extra, BASE_JPEG.subarray(AFTER_JFIF), trailer);

const XMP_GPS = ascii(
  '<x:xmpmeta xmlns:x="adobe:ns:meta/"><exif:GPSLatitude>27,35.2S</exif:GPSLatitude></x:xmpmeta>',
);
const xmpApp1 = segment(0xe1, concat(ascii('http://ns.adobe.com/xap/1.0/\0'), XMP_GPS));

/** Marcadores do cabeçalho (até o SOS). */
function jpegMarkers(b: Uint8Array): number[] {
  const markers: number[] = [];
  let p = 2;
  while (p + 3 < b.length) {
    const marker = b[p + 1] ?? 0;
    markers.push(marker);
    if (marker === 0xda) break;
    p += 2 + (((b[p + 2] ?? 0) << 8) | (b[p + 3] ?? 0));
  }
  return markers;
}

describe('stripImageMetadata: JPEG', () => {
  it('foto com GPS no EXIF (Android): sai o APP1 e a imagem fica byte a byte igual', () => {
    const input = jpegWith([exifApp1(gpsExif())]);
    expect(contains(input, latitudeBytes())).toBe(true);

    const result = stripImageMetadata(input);

    expect(result).toMatchObject({ status: 'stripped', format: 'jpeg', removed: ['APP1:Exif'] });
    const out = stripped(result);
    expect(jpegMarkers(out)).not.toContain(0xe1);
    expect(contains(out, latitudeBytes())).toBe(false);
    expect(contains(out, ascii('Exif'))).toBe(false);
    expect(hex(out)).toBe(hex(BASE_JPEG));
  });

  it('EXIF big-endian (MM) também sai', () => {
    const out = stripped(stripImageMetadata(jpegWith([exifApp1(gpsExif({ le: false }))])));
    expect(contains(out, latitudeBytes(false))).toBe(false);
    expect(hex(out)).toBe(hex(BASE_JPEG));
  });

  it('XMP com GPS, MPF, IPTC, comentário e o que vem depois do fim da imagem saem', () => {
    const mpf = segment(0xe2, concat(ascii('MPF\0'), [0x4d, 0x4d, 0, 0x2a]));
    const iptc = segment(0xed, concat(ascii('Photoshop 3.0\0'), ascii('8BIM')));
    const comment = segment(0xfe, ascii('Lagoa do Peri'));
    // imagem secundária (MPO) colada depois do EOI, com o próprio EXIF
    const secondary = concat([0xff, 0xd8], exifApp1(gpsExif()), [0xff, 0xd9]);

    const result = stripImageMetadata(jpegWith([xmpApp1, mpf, iptc, comment], secondary));

    expect(result).toMatchObject({
      status: 'stripped',
      removed: ['APP1:XMP', 'APP2:MPF', 'APP13:IPTC', 'COM', 'trailer'],
    });
    const out = stripped(result);
    expect(contains(out, XMP_GPS)).toBe(false);
    expect(contains(out, latitudeBytes())).toBe(false);
    expect(hex(out)).toBe(hex(BASE_JPEG));
  });

  it('perfil de cor (ICC) e Adobe (APP14) ficam', () => {
    const icc = segment(0xe2, concat(ascii('ICC_PROFILE\0'), [1, 1, 0, 0, 2, 0x0c]));
    const adobe = segment(0xee, concat(ascii('Adobe'), [0, 100, 0, 0, 0, 0, 1]));

    const out = stripped(stripImageMetadata(jpegWith([icc, exifApp1(gpsExif()), adobe])));

    expect(hex(out)).toBe(hex(jpegWith([icc, adobe])));
  });

  it('a orientação da câmera fica num EXIF mínimo, sem GPS (a foto não aparece deitada)', () => {
    const out = stripped(stripImageMetadata(jpegWith([exifApp1(gpsExif({ orientation: 6 }))])));

    const minimal = exifApp1(orientationTiff(6));
    expect(hex(out)).toBe(hex(jpegWith([minimal])));
    expect(readOrientation(minimal.subarray(4))).toBe(6);
    expect(contains(out, latitudeBytes())).toBe(false);
    expect(contains(out, Uint8Array.of(0x88, 0x25))).toBe(false); // ponteiro do IFD do GPS
  });

  it('bytes de preenchimento (0xFF) vão junto com o segmento; marcador avulso fica', () => {
    const tem = Uint8Array.of(0xff, 0x01);
    const input = jpegWith([tem, concat([0xff], exifApp1(gpsExif()))]);
    expect(hex(stripped(stripImageMetadata(input)))).toBe(hex(jpegWith([tem])));
  });

  it('só um EXIF mínimo, mesmo se o arquivo tiver dois blocos Exif', () => {
    const exif = exifApp1(gpsExif({ orientation: 3 }));
    const out = stripped(stripImageMetadata(jpegWith([exif, exif])));
    expect(hex(out)).toBe(hex(jpegWith([exifApp1(orientationTiff(3))])));
  });

  it('a segunda passada não acha nada (a regravação não precisa de outra limpeza)', () => {
    for (const orientation of [1, 6]) {
      const once = stripped(stripImageMetadata(jpegWith([exifApp1(gpsExif({ orientation }))])));
      expect(stripImageMetadata(once)).toEqual({ status: 'clean', format: 'jpeg' });
    }
  });

  it('foto sem metadados passa igual', () => {
    expect(stripImageMetadata(BASE_JPEG)).toEqual({ status: 'clean', format: 'jpeg' });
  });

  it('metadado entre varreduras (JPEG progressivo) sai; dados, RST e bytes 0xFF00 ficam', () => {
    const header = BASE_JPEG.subarray(0, SOS_AT + 10);
    const scan1 = [0x2a, 0xff, 0x00, 0x9f, 0xff, 0xd0, 0x11];
    const comment = segment(0xfe, ascii('x'));
    const input = concat(header, scan1, comment, xmpApp1, DHT, SOS_HEADER, [0x22], [0xff, 0xd9]);

    const out = stripped(stripImageMetadata(input));

    expect(hex(out)).toBe(hex(concat(header, scan1, DHT, SOS_HEADER, [0x22], [0xff, 0xd9])));
  });

  it('JPEG cortado nos dados da imagem (sem EOI) mantém os dados que tem', () => {
    const cut = BASE_JPEG.subarray(0, BASE_JPEG.length - 2);
    const input = concat(BASE_JPEG.subarray(0, AFTER_JFIF), exifApp1(gpsExif()), cut.subarray(AFTER_JFIF));
    expect(hex(stripped(stripImageMetadata(input)))).toBe(hex(cut));
  });

  it('arquivo corrompido não quebra: volta unsupported e fica como está', () => {
    const withGps = jpegWith([exifApp1(gpsExif())]);
    expect(stripImageMetadata(withGps.subarray(0, 40))).toEqual({
      status: 'unsupported',
      format: 'jpeg',
      reason: 'truncated',
    });
    expect(stripImageMetadata(Uint8Array.of(0xff, 0xd8, 0xff, 0xe1, 0x00, 0x01, 0x00))).toMatchObject(
      { status: 'unsupported', reason: 'jpeg_length' },
    );
    expect(stripImageMetadata(concat(BASE_JPEG.subarray(0, 4), [0x00, 0x10, 0x12]))).toMatchObject({
      status: 'unsupported',
    });
    expect(stripImageMetadata(concat(BASE_JPEG.subarray(0, 2), [0xff, 0xd9]))).toMatchObject({
      status: 'unsupported',
      reason: 'jpeg_structure',
    });
    expect(stripImageMetadata(concat(BASE_JPEG.subarray(0, AFTER_JFIF), [0x12, 0x34]))).toMatchObject(
      { status: 'unsupported', reason: 'jpeg_marker' },
    );
  });
});

// ------------------------------------------------------------------------------------------------
// PNG
// ------------------------------------------------------------------------------------------------

function pngChunk(type: string, data: Part): Uint8Array {
  const body = concat(ascii(type), data);
  return concat(u32(body.length - 4), body, u32(zlibCrc32(body)));
}
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const IHDR = pngChunk('IHDR', [0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0]);
const IDAT = pngChunk('IDAT', deflateSync(Uint8Array.of(0, 0x1e, 0x88, 0xe5)));
const IEND = pngChunk('IEND', []);
const png = (...middle: Uint8Array[]) => concat(PNG_SIGNATURE, IHDR, ...middle, IDAT, IEND);

describe('stripImageMetadata: PNG', () => {
  const xmp = pngChunk('iTXt', concat(ascii('XML:com.adobe.xmp\0\0\0\0\0'), XMP_GPS));
  const text = pngChunk('tEXt', ascii('Comment\0Lagoa do Peri'));
  const raw = pngChunk('zTXt', concat(ascii('Raw profile type exif\0\0'), deflateSync(gpsExif())));

  it('eXIf com GPS, XMP (iTXt) e textos saem; IHDR/IDAT/IEND ficam iguais', () => {
    const result = stripImageMetadata(png(pngChunk('eXIf', gpsExif()), xmp, text, raw));

    expect(result).toMatchObject({
      status: 'stripped',
      format: 'png',
      removed: ['eXIf', 'iTXt', 'tEXt', 'zTXt'],
    });
    expect(hex(stripped(result))).toBe(hex(png()));
  });

  it('a orientação vira um eXIf mínimo com CRC válido; segunda passada não muda nada', () => {
    const out = stripped(stripImageMetadata(png(pngChunk('eXIf', gpsExif({ orientation: 8 })))));

    expect(hex(out)).toBe(hex(png(pngChunk('eXIf', orientationTiff(8)))));
    expect(stripImageMetadata(out)).toEqual({ status: 'clean', format: 'png' });
  });

  it('o que vem depois do IEND sai', () => {
    const result = stripImageMetadata(concat(png(), ascii('lixo depois do fim')));
    expect(result).toMatchObject({ status: 'stripped', removed: ['trailer'] });
    expect(hex(stripped(result))).toBe(hex(png()));
  });

  it('PNG sem metadados passa igual', () => {
    expect(stripImageMetadata(png())).toEqual({ status: 'clean', format: 'png' });
  });

  it('PNG cortado não quebra', () => {
    const full = png(pngChunk('eXIf', gpsExif()));
    expect(stripImageMetadata(full.subarray(0, full.length - 5))).toMatchObject({
      status: 'unsupported',
      format: 'png',
    });
    expect(stripImageMetadata(concat(PNG_SIGNATURE, IHDR))).toEqual({
      status: 'unsupported',
      format: 'png',
      reason: 'png_without_iend',
    });
  });
});

// ------------------------------------------------------------------------------------------------
// WebP
// ------------------------------------------------------------------------------------------------

// WebP 1x1 sem perdas (formato simples: só o chunk VP8L).
const BASE_WEBP = b64('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==');
const VP8L = BASE_WEBP.subarray(12);
const webpChunk = (type: string, data: Uint8Array) =>
  concat(ascii(type), le32(data.length), data, data.length & 1 ? [0] : []);
const vp8x = (flags: number) => webpChunk('VP8X', Uint8Array.of(flags, 0, 0, 0, 0, 0, 0, 0, 0, 0));
const riff = (...chunks: Uint8Array[]) => {
  const body = concat(...chunks);
  return concat(ascii('RIFF'), le32(body.length + 4), ascii('WEBP'), body);
};

describe('stripImageMetadata: WebP', () => {
  const ALPHA = 0x10;
  const EXIF = 0x08;
  const XMP = 0x04;

  it('EXIF e XMP saem; flags do VP8X e tamanho do RIFF acertados; VP8L igual', () => {
    const exif = concat(gpsExif(), [0x00]); // tamanho ímpar: chunk com byte de preenchimento
    const input = riff(vp8x(ALPHA | EXIF | XMP), VP8L, webpChunk('EXIF', exif), webpChunk('XMP ', XMP_GPS));

    const result = stripImageMetadata(input);

    expect(result).toMatchObject({ status: 'stripped', format: 'webp', removed: ['EXIF', 'XMP'] });
    const out = stripped(result);
    expect(hex(out)).toBe(hex(riff(vp8x(ALPHA), VP8L)));
    expect(new DataView(out.buffer).getUint32(4, true)).toBe(out.length - 8);
  });

  it('a orientação fica num EXIF mínimo (flag EXIF ligada); segunda passada não muda nada', () => {
    const input = riff(vp8x(EXIF), VP8L, webpChunk('EXIF', gpsExif({ orientation: 6 })));

    const out = stripped(stripImageMetadata(input));

    expect(hex(out)).toBe(hex(riff(vp8x(EXIF), VP8L, webpChunk('EXIF', orientationTiff(6)))));
    expect(stripImageMetadata(out)).toEqual({ status: 'clean', format: 'webp' });
  });

  it('EXIF gravado com o prefixo "Exif\\0\\0" também é lido', () => {
    const exif = concat(ascii('Exif\0\0'), gpsExif({ orientation: 3 }));
    const out = stripped(stripImageMetadata(riff(vp8x(EXIF), VP8L, webpChunk('EXIF', exif))));
    expect(hex(out)).toBe(hex(riff(vp8x(EXIF), VP8L, webpChunk('EXIF', orientationTiff(3)))));
  });

  it('o que vem depois do RIFF sai', () => {
    const result = stripImageMetadata(concat(BASE_WEBP, ascii('xx')));
    expect(result).toMatchObject({ status: 'stripped', removed: ['trailer'] });
    expect(hex(stripped(result))).toBe(hex(BASE_WEBP));
  });

  it('WebP simples sem metadados passa igual', () => {
    expect(stripImageMetadata(BASE_WEBP)).toEqual({ status: 'clean', format: 'webp' });
  });

  it('RIFF maior que o arquivo ou chunk cortado não quebra', () => {
    expect(stripImageMetadata(BASE_WEBP.subarray(0, 30))).toEqual({
      status: 'unsupported',
      format: 'webp',
      reason: 'truncated',
    });
    const badChunk = concat(ascii('RIFF'), le32(16), ascii('WEBP'), ascii('VP8L'), le32(99), [0, 0]);
    expect(stripImageMetadata(badChunk)).toMatchObject({ status: 'unsupported', reason: 'truncated' });
  });
});

// ------------------------------------------------------------------------------------------------
// HEIC (ISO BMFF)
// ------------------------------------------------------------------------------------------------

const box = (type: string, ...parts: Part[]) => {
  const body = concat(...parts);
  return concat(u32(body.length + 8), ascii(type), body);
};
const fullBox = (type: string, version: number, ...parts: Part[]) =>
  box(type, [version, 0, 0, 0], ...parts);

interface HeicOptions {
  ilocVersion?: 0 | 1;
  exif?: boolean;
  exifMethod?: 0 | 2;
  xmp?: boolean;
  /** Versão do infe do XMP: 2 (item_type "mime") ou 1 (antigo, só content_type). */
  xmpInfeVersion?: 1 | 2;
  /** Cabeçalho do mdat: normal, tamanho de 64 bits (size = 1) ou "até o fim do arquivo" (size = 0). */
  mdat?: 'normal' | 'large' | 'toEnd';
}

const XMP_MIME = ascii('application/rdf+xml\0');

/** HEIC mínimo: item 1 = imagem (hvc1), 2 = Exif (no mdat), 3 = XMP (no idat). */
function heic({
  ilocVersion = 1,
  exif = true,
  exifMethod = 0,
  xmp = false,
  xmpInfeVersion = 2,
  mdat = 'normal',
}: HeicOptions = {}) {
  const image = Uint8Array.from({ length: 40 }, (_, k) => (k * 7 + 3) & 0xff);
  const exifPayload = concat([0, 0, 0, 0], gpsExif());
  const location = (id: number, method: number, offset: number, length: number) =>
    concat(u16(id), ilocVersion >= 1 ? u16(method) : [], u16(0), u16(1), u32(offset), u32(length));
  const meta = (imageAt: number, exifAt: number) => {
    const infes = [fullBox('infe', 2, u16(1), u16(0), ascii('hvc1'), [0])];
    const locs = [location(1, 0, imageAt, image.length)];
    if (exif) {
      infes.push(fullBox('infe', 2, u16(2), u16(0), ascii('Exif'), [0]));
      locs.push(location(2, exifMethod, exifAt, exifPayload.length));
    }
    if (xmp) {
      infes.push(
        xmpInfeVersion === 2
          ? fullBox('infe', 2, u16(3), u16(0), ascii('mime'), [0], XMP_MIME)
          : fullBox('infe', 1, u16(3), u16(0), [0], XMP_MIME, [0]),
      );
      locs.push(location(3, 1, 0, XMP_GPS.length));
    }
    return fullBox(
      'meta',
      0,
      fullBox('hdlr', 0, u32(0), ascii('pict'), new Uint8Array(12), [0]),
      fullBox('pitm', 0, u16(1)),
      fullBox('iinf', 0, u16(infes.length), ...infes),
      fullBox('iloc', ilocVersion, [0x44, 0x00], u16(locs.length), ...locs),
      xmp ? box('idat', XMP_GPS) : [],
    );
  };
  const ftyp = box('ftyp', ascii('heic'), u32(0), ascii('mif1'), ascii('heic'));
  const mdatBody = concat(image, exif ? exifPayload : []);
  const mdatBox =
    mdat === 'large'
      ? concat(u32(1), ascii('mdat'), u32(0), u32(mdatBody.length + 16), mdatBody)
      : mdat === 'toEnd'
        ? concat(u32(0), ascii('mdat'), mdatBody)
        : box('mdat', mdatBody);
  const imageAt = ftyp.length + meta(0, 0).length + (mdat === 'large' ? 16 : 8);
  const exifAt = imageAt + image.length;
  const file = concat(ftyp, meta(imageAt, exifAt), mdatBox);
  const xmpAt = Buffer.from(file).indexOf(Buffer.from(XMP_GPS));
  return { file, image: [imageAt, image.length], exif: [exifAt, exifPayload.length], xmpAt };
}

describe('stripImageMetadata: HEIC', () => {
  it('zera no lugar os bytes do Exif e do XMP; a imagem e o resto ficam iguais', () => {
    const { file, image, exif, xmpAt } = heic({ xmp: true });
    expect(contains(file, latitudeBytes())).toBe(true);

    const result = stripImageMetadata(file);

    expect(result).toMatchObject({ status: 'stripped', format: 'heic', removed: ['heic:Exif', 'heic:XMP'] });
    const out = stripped(result);
    const expected = file.slice();
    expected.fill(0, exif[0], (exif[0] ?? 0) + (exif[1] ?? 0));
    expected.fill(0, xmpAt, xmpAt + XMP_GPS.length);
    expect(hex(out)).toBe(hex(expected));
    expect(hex(out.subarray(image[0], (image[0] ?? 0) + (image[1] ?? 0)))).toBe(
      hex(file.subarray(image[0], (image[0] ?? 0) + (image[1] ?? 0))),
    );
    expect(contains(out, latitudeBytes())).toBe(false);
    expect(stripImageMetadata(out)).toEqual({ status: 'clean', format: 'heic' });
  });

  it('iloc versão 0 (sem construction_method) também', () => {
    const { file, exif } = heic({ ilocVersion: 0 });
    const expected = file.slice();
    expected.fill(0, exif[0], (exif[0] ?? 0) + (exif[1] ?? 0));
    expect(hex(stripped(stripImageMetadata(file)))).toBe(hex(expected));
  });

  it.each(['large', 'toEnd'] as const)('mdat com cabeçalho %s também', (mdat) => {
    const { file, exif } = heic({ mdat });
    const expected = file.slice();
    expected.fill(0, exif[0], (exif[0] ?? 0) + (exif[1] ?? 0));
    expect(hex(stripped(stripImageMetadata(file)))).toBe(hex(expected));
  });

  it('XMP declarado com infe antigo (versão 1) também sai', () => {
    const { file, xmpAt } = heic({ exif: false, xmp: true, xmpInfeVersion: 1 });
    const result = stripImageMetadata(file);
    expect(result).toMatchObject({ status: 'stripped', removed: ['heic:XMP'] });
    const expected = file.slice();
    expected.fill(0, xmpAt, xmpAt + XMP_GPS.length);
    expect(hex(stripped(result))).toBe(hex(expected));
  });

  it('caixa com tamanho de 64 bits absurdo não quebra: unsupported', () => {
    const file = concat(heic().file, u32(1), ascii('free'), u32(0x400000), u32(0));
    expect(stripImageMetadata(file)).toEqual({
      status: 'unsupported',
      format: 'heic',
      reason: 'too_large',
    });
  });

  it('HEIC sem item Exif/XMP passa igual', () => {
    expect(stripImageMetadata(heic({ exif: false }).file)).toEqual({ status: 'clean', format: 'heic' });
  });

  it('Exif que aponta para outro item (construction_method 2) não é mexido: unsupported', () => {
    expect(stripImageMetadata(heic({ exifMethod: 2 }).file)).toEqual({
      status: 'unsupported',
      format: 'heic',
      reason: 'heic_item_reference',
    });
  });
});

// ------------------------------------------------------------------------------------------------
// HEIC hostil: a limpeza tem custo linear e termina rápido (a função roda a cada foto enviada)
// ------------------------------------------------------------------------------------------------

const HEIC_FTYP = box('ftyp', ascii('heic'), u32(0), ascii('mif1'), ascii('heic'));
const exifInfe = (id: number) => fullBox('infe', 2, u16(id), u16(0), ascii('Exif'), [0]);
const MB4 = 4 * 1024 * 1024;

/** Mede o tempo só da limpeza (a montagem do arquivo fica de fora). */
function timed(file: Uint8Array): { result: StripResult; ms: number } {
  const t0 = performance.now();
  const result = stripImageMetadata(file);
  return { result, ms: performance.now() - t0 };
}

describe('stripImageMetadata: HEIC hostil termina rápido', () => {
  it('iloc com tamanhos 0 e 300 mil itens de 65535 trechos vazios (3 MB) não prende a CPU', () => {
    const n = 300_000;
    const items = new Uint8Array(n * 10); // iloc v2: item_ID(4) método(2) data_ref(2) trechos(2)
    const dv = new DataView(items.buffer);
    for (let k = 0; k < n; k++) {
      dv.setUint32(k * 10, 1000 + k);
      dv.setUint16(k * 10 + 8, 0xffff);
    }
    const iloc = fullBox('iloc', 2, [0x00, 0x00], u32(n), items);
    const file = concat(HEIC_FTYP, fullBox('meta', 0, fullBox('iinf', 0, u16(1), exifInfe(2)), iloc));
    expect(file.length).toBeGreaterThan(3_000_000);

    const { result, ms } = timed(file);

    // o Exif declarado não tem bytes no iloc: nada a zerar
    expect(result).toEqual({ status: 'clean', format: 'heic' });
    expect(ms).toBeLessThan(1000);
  });

  it('tamanho de campo do iloc fora de 0/4/8 é recusado', () => {
    const iloc = fullBox('iloc', 1, [0x22, 0x00], u16(1), u16(2), u16(0), u16(0), u16(0));
    const file = concat(HEIC_FTYP, fullBox('meta', 0, fullBox('iinf', 0, u16(1), exifInfe(2)), iloc));
    expect(stripImageMetadata(file)).toMatchObject({ status: 'unsupported', reason: 'heic_iloc_size' });
  });

  /** N itens Exif, cada um com 1 trecho cobrindo os 4 MB do mdat. */
  function manyExifItems(count: number, extentsPerItem = 1, length = MB4): Uint8Array {
    const payload = new Uint8Array(MB4).fill(0xab);
    const infes = Array.from({ length: count }, (_, k) => exifInfe(k + 2));
    const meta = (offset: number) => {
      const extent = concat(u32(offset), u32(length));
      const locs = Array.from({ length: count }, (_, k) =>
        concat(u16(k + 2), u16(0), u16(0), u16(extentsPerItem), ...Array.from({ length: extentsPerItem }, () => extent)),
      );
      return fullBox(
        'meta',
        0,
        fullBox('iinf', 0, u16(count), ...infes),
        fullBox('iloc', 1, [0x44, 0x00], u16(count), ...locs),
      );
    };
    const at = HEIC_FTYP.length + meta(0).length + 8;
    return concat(HEIC_FTYP, meta(at), box('mdat', payload));
  }

  it('2000 itens Exif apontando para os mesmos 4 MB: recusa sem reler o arquivo', () => {
    const { result, ms } = timed(manyExifItems(2000));
    expect(result).toMatchObject({ status: 'unsupported', reason: 'heic_extents_too_large' });
    expect(ms).toBeLessThan(1000);
  });

  it('2000 itens Exif com trechos pequenos: recusa no 65º trecho', () => {
    const { result, ms } = timed(manyExifItems(2000, 1, 16));
    expect(result).toMatchObject({ status: 'unsupported', reason: 'heic_too_many_extents' });
    expect(ms).toBeLessThan(1000);
  });

  it('um item Exif com mais de 64 trechos é recusado', () => {
    const { result, ms } = timed(manyExifItems(1, 65, 16));
    expect(result).toMatchObject({ status: 'unsupported', reason: 'heic_too_many_extents' });
    expect(ms).toBeLessThan(1000);
  });

  it('trechos que somados passam do tamanho do arquivo são recusados', () => {
    const { result, ms } = timed(manyExifItems(2));
    expect(result).toMatchObject({ status: 'unsupported', reason: 'heic_extents_too_large' });
    expect(ms).toBeLessThan(1000);
  });

  it('Exif legítimo de 4 MB é zerado numa passada', () => {
    const file = manyExifItems(1);
    const { result, ms } = timed(file);
    const out = stripped(result);
    expect(out.length).toBe(file.length);
    expect(out.subarray(file.length - MB4).every((v) => v === 0)).toBe(true);
    expect(ms).toBeLessThan(1000);
  });
});

// ------------------------------------------------------------------------------------------------
// Robustez: nenhum arquivo cortado ou com byte trocado faz a limpeza lançar
// ------------------------------------------------------------------------------------------------

describe('stripImageMetadata: arquivos corrompidos', () => {
  const fixtures: [string, Uint8Array][] = [
    ['jpeg', jpegWith([exifApp1(gpsExif({ orientation: 6 })), xmpApp1])],
    ['png', png(pngChunk('eXIf', gpsExif({ orientation: 6 })))],
    ['webp', riff(vp8x(0x0c), VP8L, webpChunk('EXIF', gpsExif()), webpChunk('XMP ', XMP_GPS))],
    ['heic', heic({ xmp: true }).file],
  ];

  it.each(fixtures)('%s cortado em qualquer ponto ou com qualquer byte trocado', (_name, file) => {
    for (let n = 0; n <= file.length; n++) {
      expect(() => stripImageMetadata(file.subarray(0, n))).not.toThrow();
    }
    for (let k = 0; k < file.length; k++) {
      const flipped = file.slice();
      flipped[k] = (flipped[k] ?? 0) ^ 0xff;
      expect(() => stripImageMetadata(flipped)).not.toThrow();
    }
  });

  it('o que não é imagem conhecida volta unsupported', () => {
    expect(stripImageMetadata(new Uint8Array(0))).toEqual({
      status: 'unsupported',
      format: null,
      reason: 'unknown_format',
    });
    expect(stripImageMetadata(ascii('GIF89a......'))).toMatchObject({ status: 'unsupported' });
    expect(stripImageMetadata(concat(u32(12), ascii('ftypqt  '), u32(0)))).toMatchObject({
      status: 'unsupported',
      format: null,
    });
  });
});

// ------------------------------------------------------------------------------------------------
// Auxiliares
// ------------------------------------------------------------------------------------------------

describe('readOrientation', () => {
  it('lê a orientação em little e big-endian, com ou sem o prefixo Exif', () => {
    expect(readOrientation(gpsExif({ orientation: 6 }))).toBe(6);
    expect(readOrientation(gpsExif({ le: false, orientation: 8 }))).toBe(8);
    expect(readOrientation(concat(ascii('Exif\0\0'), gpsExif({ orientation: 3 })))).toBe(3);
    expect(readOrientation(orientationTiff(5))).toBe(5);
  });

  it('sem a tag, com tipo errado, valor fora de 1–8 ou bloco ilegível: null', () => {
    const enc = encoder(true);
    const make = { tag: 0x010f, type: 2, count: 4, data: ascii('abc\0') };
    expect(readOrientation(buildTiff(true, [make]))).toBeNull();
    expect(
      readOrientation(buildTiff(true, [{ tag: 0x0112, type: 4, count: 1, data: enc.long(6) }])),
    ).toBeNull();
    expect(readOrientation(buildTiff(true, [{ tag: 0x0112, type: 3, count: 1, data: enc.short(9) }]))).toBeNull();
    expect(readOrientation(ascii('XX*\0'))).toBeNull();
    expect(readOrientation(concat(ascii('II'), [43, 0], le32(8)))).toBeNull();
    expect(readOrientation(concat(ascii('II'), [42, 0], le32(900)))).toBeNull();
  });
});

describe('parseStripRequest', () => {
  const NAME = '0b6f2c3e-1d2a-4b5c-8d9e-0f1a2b3c4d5e/p-abc.jpg';

  it('aceita o aviso do gatilho e o Database Webhook do painel (INSERT)', () => {
    expect(parseStripRequest({ bucket: 'catch-photos', name: NAME })).toEqual({
      bucket: 'catch-photos',
      name: NAME,
    });
    expect(
      parseStripRequest({
        type: 'INSERT',
        schema: 'storage',
        table: 'objects',
        record: { bucket_id: 'fishery-photos', name: NAME },
      }),
    ).toEqual({ bucket: 'fishery-photos', name: NAME });
  });

  it('recusa outro bucket, caminho perigoso, evento que não é INSERT e corpo inválido', () => {
    expect(parseStripRequest({ bucket: 'avatars', name: NAME })).toBeNull();
    expect(parseStripRequest({ bucket: 'catch-photos', name: '../x.jpg' })).toBeNull();
    expect(parseStripRequest({ bucket: 'catch-photos', name: '/abs.jpg' })).toBeNull();
    expect(parseStripRequest({ bucket: 'catch-photos', name: 'a//b.jpg' })).toBeNull();
    expect(parseStripRequest({ bucket: 'catch-photos', name: '' })).toBeNull();
    expect(parseStripRequest({ bucket: 'catch-photos', name: 'x'.repeat(1025) })).toBeNull();
    expect(parseStripRequest({ bucket: 'catch-photos', name: 42 })).toBeNull();
    expect(
      parseStripRequest({ type: 'UPDATE', record: { bucket_id: 'catch-photos', name: NAME } }),
    ).toBeNull();
    expect(parseStripRequest(null)).toBeNull();
    expect(parseStripRequest('catch-photos')).toBeNull();
  });
});

describe('formato e tipo', () => {
  it('detecta pelo conteúdo e dá o Content-Type', () => {
    expect(detectImageFormat(BASE_JPEG)).toBe('jpeg');
    expect(detectImageFormat(png())).toBe('png');
    expect(detectImageFormat(BASE_WEBP)).toBe('webp');
    expect(detectImageFormat(heic().file)).toBe('heic');
    expect(detectImageFormat(concat(u32(20), ascii('ftypisom'), u32(0), ascii('mif1')))).toBe('heic');
    expect(detectImageFormat(concat(u32(20), ascii('ftypqt  '), u32(0), ascii('qt  ')))).toBeNull();
    expect(contentTypeFor('jpeg')).toBe('image/jpeg');
    expect(contentTypeFor('heic')).toBe('image/heic');
  });

  it('crc32 bate com o do zlib', () => {
    const data = Uint8Array.from({ length: 300 }, (_, k) => (k * 31) & 0xff);
    expect(crc32(data)).toBe(zlibCrc32(data));
  });
});
