import sharp from "sharp";

/**
 * Réinjection "chirurgicale" de la retouche dans la photo d'origine.
 *
 * Un modèle d'édition ré-dessine TOUTE l'image : même si seul le poignet devait
 * changer, le visage, le décor et le grain sont légèrement re-générés (plus
 * lisses, plus "IA", et à une résolution plus faible que la photo du téléphone).
 * On compare donc la sortie du modèle à l'original, on isole la zone réellement
 * modifiée, et on ne colle QUE cette zone dans la photo originale, en pleine
 * résolution. Tout le reste reste au pixel près la vraie photo.
 *
 * La zone collée est ensuite harmonisée : colorimétrie alignée sur l'original
 * (le modèle décale souvent légèrement les tons) et grain capteur ré-injecté au
 * niveau mesuré sur la photo d'origine.
 */

const ANALYSIS_LONG_EDGE = 1024;
const DIFF_THRESHOLD = 24; // écart (0-255) au-delà duquel un pixel est considéré comme modifié
const SOFTEN_STEPS = [0.4, 0.6, 0.8, 1.0, 1.2]; // flou appliqué à l'objet si la photo est moins nette que lui
const FULL_EDIT_COVERAGE = 0.6; // au-delà, la demande touchait toute l'image : on garde la sortie du modèle

export interface CompositeResult {
  buffer: Buffer;
  width: number;
  height: number;
  mode: "masked" | "full";
  coverage: number;
  maskPng?: Buffer;
  /** Zone réellement retouchée, en pixels de la photo (mode "masked" uniquement). */
  rect?: Rect | null;
}

export async function compositeEdit(
  original: Buffer,
  generated: Buffer,
  opts: { debug?: boolean; harmonize?: boolean } = {},
): Promise<CompositeResult> {
  const { data: orig, info } = await sharp(original)
    .rotate()
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });
  const W = info.width;
  const H = info.height;

  const gen = await sharp(generated)
    .removeAlpha()
    .toColourspace("srgb")
    .resize(W, H, { fit: "fill", kernel: "lanczos3" })
    .raw()
    .toBuffer();

  const scale = Math.min(1, ANALYSIS_LONG_EDGE / Math.max(W, H));
  const w = Math.max(1, Math.round(W * scale));
  const h = Math.max(1, Math.round(H * scale));
  const downscale = (buf: Buffer) =>
    sharp(buf, { raw: { width: W, height: H, channels: 3 } })
      .resize(w, h, { fit: "fill" })
      .blur(1.2)
      .raw()
      .toBuffer();
  const [so, sg] = await Promise.all([downscale(orig), downscale(gen)]);
  const n = w * h;

  // Passe 1 : masque grossier, en compensant un éventuel décalage global de tons.
  const shift = medianChannelShift(so, sg, n);
  const rough = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const j = i * 3;
    const d = Math.max(
      Math.abs(sg[j] - shift[0] - so[j]),
      Math.abs(sg[j + 1] - shift[1] - so[j + 1]),
      Math.abs(sg[j + 2] - shift[2] - so[j + 2]),
    );
    rough[i] = d > DIFF_THRESHOLD ? 1 : 0;
  }

  // Passe 2 : correction colorimétrique (gain/offset par canal) apprise hors de la zone modifiée.
  const excluded = dilate(rough, w, h, 12);
  const fit = fitColor(so, sg, excluded, n, shift);

  const changed = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const j = i * 3;
    let d = 0;
    for (let c = 0; c < 3; c++) {
      d = Math.max(d, Math.abs(fit.gain[c] * sg[j + c] + fit.offset[c] - so[j + c]));
    }
    changed[i] = d > DIFF_THRESHOLD ? 1 : 0;
  }

  let mask = dilate(changed, w, h, 6);
  mask = keepMainRegions(mask, w, h);
  mask = fillHoles(mask, w, h);
  mask = erode(mask, w, h, 3);

  let area = 0;
  for (let i = 0; i < n; i++) area += mask[i];
  const coverage = area / n;

  const maskPng = opts.debug
    ? await sharp(Buffer.from(mask.map((v) => v * 255)), { raw: { width: w, height: h, channels: 1 } })
        .png()
        .toBuffer()
    : undefined;

  if (coverage < 0.0001 || coverage > FULL_EDIT_COVERAGE) {
    const buffer = await encode(gen, W, H);
    return { buffer, width: W, height: H, mode: "full", coverage, maskPng };
  }

  const soft = await sharp(Buffer.from(mask.map((v) => v * 255)), {
    raw: { width: w, height: h, channels: 1 },
  })
    .blur(2.5)
    .resize(W, H, { fit: "fill", kernel: "mitchell" })
    .extractChannel(0) // sharp repasse sinon en 3 canaux
    .raw()
    .toBuffer();

  // Cœur du masque : là, l'objet remplace toujours la photo. Sur le pourtour, on ne garde du modèle
  // que les pixels réellement différents de l'original, ce qui supprime le "halo" de peau légèrement décalée.
  const core = harmonizeCore(mask, w, h);
  const coreSoft = await sharp(Buffer.from(core.map((v) => v * 255)), { raw: { width: w, height: h, channels: 1 } })
    .blur(3)
    .resize(W, H, { fit: "fill", kernel: "mitchell" })
    .extractChannel(0)
    .raw()
    .toBuffer();

  // Harmonisation de la zone collée : netteté, grain et plage tonale alignés sur la photo d'origine.
  const rect = maskBounds(soft, W, H);
  const ring = expandRect(rect, W, H, 0.5);
  const lumaOrig = lumaPlane(orig, W, H);
  const harmonize = opts.harmonize !== false;
  let genFinal: Buffer = gen;
  if (harmonize && rect && ring) {
    const abs = (r: Rect) => (local: number) => {
      const lx = local % r.w;
      return (Math.floor(local / r.w) + r.y) * W + lx + r.x;
    };
    const ringCrop = await cropRaw(orig, W, H, ring);
    const target = await sharpnessIndex(ringCrop, ring, (local) => soft[abs(ring)(local)] === 0);
    const pad = 16;
    const crop = expandRectBy(rect, W, H, pad);
    const genCrop = await cropRaw(gen, W, H, crop);
    const inMask = (local: number) => soft[abs(crop)(local)] >= 200;
    const current = await sharpnessIndex(genCrop, crop, inMask);
    if (target > 0 && current > target * 1.08) {
      let chosen = SOFTEN_STEPS[SOFTEN_STEPS.length - 1];
      for (const sigma of SOFTEN_STEPS) {
        const blurred = await blurRaw(genCrop, crop, sigma);
        const idx = await sharpnessIndex(blurred, crop, inMask);
        if (idx <= target * 1.08) {
          chosen = sigma;
          break;
        }
      }
      const blurred = await blurRaw(genCrop, crop, chosen);
      genFinal = Buffer.from(gen);
      for (let y = 0; y < crop.h; y++) {
        blurred.copy(genFinal, ((y + crop.y) * W + crop.x) * 3, y * crop.w * 3, (y + 1) * crop.w * 3);
      }
    }
  }

  const noiseRing = estimateNoise(orig, W, H, ring);
  const noiseGen = estimateNoise(genFinal, W, H, rect);
  const grain = harmonize ? Math.min(10, Math.sqrt(Math.max(0, noiseRing ** 2 - noiseGen ** 2))) : 0;
  const { floor, ceil } = harmonize ? toneRange(lumaOrig) : { floor: 0, ceil: 255 };
  const toneScale = (ceil - floor) / 255;

  const tint = harmonize ? ambientTint(orig, soft, W, H, ring) : [1, 1, 1];

  const out = Buffer.from(orig);
  for (let p = 0, total = W * H; p < total; p++) {
    const m = soft[p];
    if (m === 0) continue;
    let a = m / 255;
    if (coreSoft[p] < 255) {
      // Pourtour : poids selon l'écart réel entre la sortie du modèle et la photo.
      const q = p * 3;
      let d = 0;
      for (let k = 0; k < 3; k++) d = Math.max(d, Math.abs(fit.gain[k] * genFinal[q + k] + fit.offset[k] - orig[q + k]));
      const wgt = Math.min(1, Math.max(0, (d - 4) / 12));
      const keep = coreSoft[p] / 255;
      a *= Math.max(keep, wgt * wgt * (3 - 2 * wgt));
    }
    const luma = grain > 0 ? gaussian() * grain * a : 0;
    const j = p * 3;
    for (let c = 0; c < 3; c++) {
      const chroma = grain > 0 ? gaussian() * grain * 0.35 * a : 0;
      const g = floor + (fit.gain[c] * genFinal[j + c] + fit.offset[c]) * toneScale * tint[c];
      out[j + c] = clamp(orig[j + c] * (1 - a) + g * a + luma * 0.9 + chroma);
    }
  }

  const buffer = await encode(out, W, H);
  return { buffer, width: W, height: H, mode: "masked", coverage, maskPng, rect };
}

function encode(raw: Buffer, width: number, height: number) {
  return sharp(raw, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 93, chromaSubsampling: "4:2:0" })
    .toBuffer();
}

function medianChannelShift(a: Buffer, b: Buffer, n: number): [number, number, number] {
  const result: [number, number, number] = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const hist = new Uint32Array(511);
    for (let i = 0; i < n; i++) hist[b[i * 3 + c] - a[i * 3 + c] + 255]++;
    let acc = 0;
    for (let k = 0; k < 511; k++) {
      acc += hist[k];
      if (acc >= n / 2) {
        result[c] = k - 255;
        break;
      }
    }
  }
  return result;
}

function fitColor(
  so: Buffer,
  sg: Buffer,
  excluded: Uint8Array,
  n: number,
  shift: [number, number, number],
) {
  const gain = [1, 1, 1];
  const offset = [-shift[0], -shift[1], -shift[2]];
  let count = 0;
  const sumO = [0, 0, 0], sumG = [0, 0, 0], sumOO = [0, 0, 0], sumGG = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    if (excluded[i]) continue;
    count++;
    for (let c = 0; c < 3; c++) {
      const o = so[i * 3 + c];
      const g = sg[i * 3 + c];
      sumO[c] += o;
      sumG[c] += g;
      sumOO[c] += o * o;
      sumGG[c] += g * g;
    }
  }
  if (count < n * 0.1) return { gain, offset };

  for (let c = 0; c < 3; c++) {
    const mo = sumO[c] / count;
    const mg = sumG[c] / count;
    const sdO = Math.sqrt(Math.max(1e-6, sumOO[c] / count - mo * mo));
    const sdG = Math.sqrt(Math.max(1e-6, sumGG[c] / count - mg * mg));
    gain[c] = Math.min(1.25, Math.max(0.8, sdO / sdG));
    offset[c] = mo - gain[c] * mg;
  }
  return { gain, offset };
}

/** Dilatation binaire (fenêtre carrée de rayon r), séparable via sommes cumulées. */
function dilate(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  return boxFilter(mask, w, h, r, (sum) => sum > 0);
}

function erode(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  return boxFilter(mask, w, h, r, (sum, count) => sum === count);
}

function boxFilter(
  mask: Uint8Array,
  w: number,
  h: number,
  r: number,
  keep: (sum: number, count: number) => boolean,
): Uint8Array {
  const tmp = new Uint8Array(w * h);
  const row = new Int32Array(w + 1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) row[x + 1] = row[x] + mask[y * w + x];
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w - 1, x + r);
      tmp[y * w + x] = keep(row[x1 + 1] - row[x0], x1 - x0 + 1) ? 1 : 0;
    }
  }
  const out = new Uint8Array(w * h);
  const col = new Int32Array(h + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) col[y + 1] = col[y] + tmp[y * w + x];
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r);
      const y1 = Math.min(h - 1, y + r);
      out[y * w + x] = keep(col[y1 + 1] - col[y0], y1 - y0 + 1) ? 1 : 0;
    }
  }
  return out;
}

/**
 * Garde les régions modifiées dominantes et jette les petits îlots épars
 * (micro re-génération du grain ou léger décalage d'un contour ailleurs dans l'image).
 */
function keepMainRegions(mask: Uint8Array, w: number, h: number): Uint8Array {
  const labels = new Int32Array(w * h);
  const areas: number[] = [0];
  const stack: number[] = [];
  for (let start = 0; start < w * h; start++) {
    if (!mask[start] || labels[start]) continue;
    const label = areas.length;
    let area = 0;
    labels[start] = label;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop()!;
      area++;
      const x = p % w;
      const y = (p - x) / w;
      if (x > 0 && mask[p - 1] && !labels[p - 1]) { labels[p - 1] = label; stack.push(p - 1); }
      if (x < w - 1 && mask[p + 1] && !labels[p + 1]) { labels[p + 1] = label; stack.push(p + 1); }
      if (y > 0 && mask[p - w] && !labels[p - w]) { labels[p - w] = label; stack.push(p - w); }
      if (y < h - 1 && mask[p + w] && !labels[p + w]) { labels[p + w] = label; stack.push(p + w); }
    }
    areas.push(area);
  }

  let largest = 0;
  for (const a of areas) if (a > largest) largest = a;
  const minArea = Math.max(largest * 0.2, w * h * 0.0004);
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (labels[i] && areas[labels[i]] >= minArea) out[i] = 1;
  }
  return out;
}

/** Remplit les trous intérieurs (zones de l'objet dont la couleur ressemblait par hasard à l'original). */
function fillHoles(mask: Uint8Array, w: number, h: number): Uint8Array {
  const outside = new Uint8Array(w * h);
  const stack: number[] = [];
  const seed = (p: number) => {
    if (!mask[p] && !outside[p]) {
      outside[p] = 1;
      stack.push(p);
    }
  };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  while (stack.length) {
    const p = stack.pop()!;
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) seed(p - 1);
    if (x < w - 1) seed(p + 1);
    if (y > 0) seed(p - w);
    if (y < h - 1) seed(p + w);
  }
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = outside[i] ? 0 : 1;
  return out;
}

/** Estimation robuste de l'écart-type du bruit capteur (luminance), via la médiane d'un filtre passe-haut. */
function estimateNoise(rgb: Buffer, W: number, H: number, rect?: Rect | null): number {
  const r = rect ?? { x: 0, y: 0, w: W, h: H };
  const step = Math.max(1, Math.floor(Math.sqrt((r.w * r.h) / 400_000)));
  const BINS_PER_LEVEL = 4;
  const hist = new Uint32Array(256 * BINS_PER_LEVEL);
  let count = 0;
  const luma = (x: number, y: number) => {
    const j = (y * W + x) * 3;
    return 0.299 * rgb[j] + 0.587 * rgb[j + 1] + 0.114 * rgb[j + 2];
  };
  for (let y = Math.max(1, r.y); y < Math.min(H - 1, r.y + r.h); y += step) {
    for (let x = Math.max(1, r.x); x < Math.min(W - 1, r.x + r.w); x += step) {
      const hp =
        luma(x, y) - (luma(x - 1, y) + luma(x + 1, y) + luma(x, y - 1) + luma(x, y + 1)) / 4;
      hist[Math.min(hist.length - 1, Math.round(Math.abs(hp) * BINS_PER_LEVEL))]++;
      count++;
    }
  }
  let acc = 0;
  let median = 0;
  for (let k = 0; k < hist.length; k++) {
    acc += hist[k];
    if (acc >= count / 2) {
      median = k / BINS_PER_LEVEL;
      break;
    }
  }
  return count === 0 ? 0 : median / 0.6745 / 1.118;
}

function gaussian(): number {
  const u = 1 - Math.random();
  const v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function clamp(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function maskBounds(soft: Buffer, W: number, H: number): Rect | null {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) {
    const row = y * W;
    for (let x = 0; x < W; x++) {
      if (soft[row + x] > 127) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

function expandRectBy(r: Rect, W: number, H: number, pad: number): Rect {
  const x = Math.max(0, r.x - pad);
  const y = Math.max(0, r.y - pad);
  return { x, y, w: Math.min(W, r.x + r.w + pad) - x, h: Math.min(H, r.y + r.h + pad) - y };
}

/** Rectangle agrandi d'un ratio de sa taille de chaque côté : sert à mesurer l'environnement immédiat de l'objet. */
function expandRect(r: Rect | null, W: number, H: number, ratio: number): Rect | null {
  if (!r) return null;
  return expandRectBy(r, W, H, Math.round(Math.max(r.w, r.h) * ratio));
}

function lumaPlane(rgb: Buffer, W: number, H: number): Uint8Array {
  const out = new Uint8Array(W * H);
  for (let i = 0, j = 0; i < out.length; i++, j += 3) {
    out[i] = (rgb[j] * 77 + rgb[j + 1] * 150 + rgb[j + 2] * 29) >> 8;
  }
  return out;
}

function cropRaw(rgb: Buffer, W: number, H: number, r: Rect): Promise<Buffer> {
  return sharp(rgb, { raw: { width: W, height: H, channels: 3 } })
    .extract({ left: r.x, top: r.y, width: r.w, height: r.h })
    .raw()
    .toBuffer();
}

function blurRaw(rgb: Buffer, r: Rect, sigma: number): Promise<Buffer> {
  return sharp(rgb, { raw: { width: r.w, height: r.h, channels: 3 } }).blur(sigma).raw().toBuffer();
}

/**
 * Indice de netteté d'une zone, indépendant de son contenu : rapport entre l'intensité des
 * contours et ce qu'il en reste après un léger flou. Une image déjà floue ou compressée perd peu
 * (indice proche de 1) ; une image nette perd beaucoup (indice élevé).
 */
async function sharpnessIndex(crop: Buffer, r: Rect, include: (local: number) => boolean): Promise<number> {
  const soft = await blurRaw(crop, r, 1.5);
  const L = lumaPlane(crop, r.w, r.h);
  const Lb = lumaPlane(soft, r.w, r.h);
  const step = Math.max(1, Math.floor(Math.sqrt((r.w * r.h) / 300_000)));
  let sharpSum = 0;
  let softSum = 0;
  let count = 0;
  for (let y = 1; y < r.h - 1; y += step) {
    for (let x = 1; x < r.w - 1; x += step) {
      const p = y * r.w + x;
      if (!include(p)) continue;
      const g = Math.max(Math.abs(L[p + 1] - L[p - 1]), Math.abs(L[p + r.w] - L[p - r.w]));
      if (g < 8) continue;
      sharpSum += g;
      softSum += Math.max(Math.abs(Lb[p + 1] - Lb[p - 1]), Math.abs(Lb[p + r.w] - Lb[p - r.w]));
      count++;
    }
  }
  return count < 150 || softSum === 0 ? 0 : sharpSum / softSum;
}

/** Noirs et blancs réellement présents dans la photo : l'objet ajouté ne doit pas être plus contrasté qu'elle. */
function toneRange(luma: Uint8Array): { floor: number; ceil: number } {
  const hist = new Uint32Array(256);
  const step = Math.max(1, Math.floor(luma.length / 400_000));
  let count = 0;
  for (let i = 0; i < luma.length; i += step) {
    hist[luma[i]]++;
    count++;
  }
  const at = (q: number) => {
    let acc = 0;
    for (let k = 0; k < 256; k++) {
      acc += hist[k];
      if (acc >= count * q) return k;
    }
    return 255;
  };
  return { floor: Math.min(at(0.005), 25), ceil: Math.max(at(0.998), 225) };
}

function harmonizeCore(mask: Uint8Array, w: number, h: number): Uint8Array {
  return erode(mask, w, h, 8);
}

/**
 * Dominante de lumière ambiante autour de l'objet (lampe chaude, ombre froide, soleil...) : l'objet reçoit
 * une partie de cette teinte, comme tout ce qui se trouve dans la même pièce. Effet volontairement modéré.
 */
function ambientTint(orig: Buffer, soft: Buffer, W: number, H: number, ring: Rect | null): [number, number, number] {
  if (!ring) return [1, 1, 1];
  const sum = [0, 0, 0];
  let count = 0;
  const step = Math.max(1, Math.floor(Math.sqrt((ring.w * ring.h) / 60_000)));
  for (let y = ring.y; y < ring.y + ring.h; y += step) {
    for (let x = ring.x; x < ring.x + ring.w; x += step) {
      const p = y * W + x;
      if (soft[p] !== 0) continue;
      const j = p * 3;
      sum[0] += orig[j];
      sum[1] += orig[j + 1];
      sum[2] += orig[j + 2];
      count++;
    }
  }
  if (count < 100) return [1, 1, 1];
  const mean = (sum[0] + sum[1] + sum[2]) / 3 / count;
  if (mean < 8) return [1, 1, 1];
  const raw = sum.map((s) => Math.pow(Math.min(1.6, Math.max(0.6, s / count / mean)), 0.3));
  const norm = (raw[0] + raw[1] + raw[2]) / 3;
  return raw.map((r) => Math.min(1.12, Math.max(0.88, r / norm))) as [number, number, number];
}
