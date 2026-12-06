// Desenha a arte de divulgação de uma peça (story ou feed) num canvas, com a cara da marca.
import { brl, discountPct, effectivePrice, isPromo, type Product } from "./logic.ts";

export const POST_FORMATS = {
  story: { label: "Story", hint: "9:16", w: 1080, h: 1920, top: 130, bottom: 220 },
  feed: { label: "Feed", hint: "4:5", w: 1080, h: 1350, top: 0, bottom: 48 },
} as const;
export type PostFormat = keyof typeof POST_FORMATS;

/** "foto": a foto ocupa tudo. "branco": fundo branco, foto numa vitrine em arco e texto em verde. */
export const POST_STYLES = { foto: "Fundo da foto", branco: "Fundo branco" } as const;
export type PostStyle = keyof typeof POST_STYLES;

/** Ajuste da foto: zoom 1 preenche o quadro; x e y (de -1 a 1) deslocam dentro da sobra. */
export type PhotoView = { zoom: number; x: number; y: number };
export const CENTERED: PhotoView = { zoom: 1, x: 0, y: 0 };
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 4;

/** Foto já baixada, para arrastar sem baixar de novo. */
const photos = new Map<string, Promise<HTMLImageElement>>();
function fetchPhoto(src: string) {
  let p = photos.get(src);
  if (!p) {
    // fetch + URL local evita canvas "sujo" por CORS, que impediria salvar a imagem
    p = fetch(src, { cache: "reload" }).then(async (res) => {
      if (!res.ok) throw new Error("Não foi possível abrir a foto.");
      return loadImage(await res.blob());
    });
    p.catch(() => photos.delete(src));
    photos.set(src, p);
  }
  return p;
}

const GREEN = "#0b6b3a";
const DEEP = "#083d22";
const MUTED = "#4a6b58";

const cssFont = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "sans-serif";

/** Quebra em no máx. 2 linhas; o que não couber termina com reticências. */
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const lines: string[] = [""];
  for (const word of text.split(/\s+/)) {
    const i = lines.length - 1;
    const next = lines[i] ? `${lines[i]} ${word}` : word;
    if (ctx.measureText(next).width <= max || !lines[i]) lines[i] = next;
    else if (i === 0) lines.push(word);
    else lines[i] = next;
  }
  return lines.map((l) => {
    if (ctx.measureText(l).width <= max) return l;
    while (l && ctx.measureText(`${l}…`).width > max) l = l.slice(0, -1);
    return `${l.trimEnd()}…`;
  });
}

async function loadImage(blob: Blob) {
  const img = new Image();
  img.src = URL.createObjectURL(blob);
  try {
    await img.decode();
  } finally {
    URL.revokeObjectURL(img.src);
  }
  return img;
}

export async function drawPost(
  canvas: HTMLCanvasElement,
  product: Product,
  photo: string,
  format: PostFormat,
  style: PostStyle,
  view: PhotoView = CENTERED,
  isCurrent: () => boolean = () => true,
): Promise<{ slackX: number; slackY: number } | undefined> {
  const { w, h, top, bottom } = POST_FORMATS[format];
  const display = cssFont("--font-display");
  const sans = cssFont("--font-sans");
  const [img] = await Promise.all([
    fetchPhoto(photo),
    document.fonts.load(`400 100px ${display}`),
    document.fonts.load(`600 52px ${sans}`),
    document.fonts.load(`400 38px ${sans}`),
  ]);
  if (!isCurrent()) return; // a pessoa já trocou de foto ou formato

  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const white = style === "branco";
  /** Quanto a foto pode andar (px do canvas), para converter o arrasto. */
  const slack = { slackX: 0, slackY: 0 };
  /** Foto no retângulo, com o zoom e o deslocamento escolhidos. */
  const cover = (x: number, y: number, cw: number, ch: number) => {
    const scale = Math.max(cw / img.width, ch / img.height) * view.zoom;
    const dw = img.width * scale;
    const dh = img.height * scale;
    slack.slackX = Math.abs(dw - cw) / 2;
    slack.slackY = Math.abs(dh - ch) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, cw, ch);
    ctx.clip();
    ctx.drawImage(img, x + (cw - dw) / 2 + view.x * slack.slackX, y + (ch - dh) / 2 + view.y * slack.slackY, dw, dh);
    ctx.restore();
  };
  if (white) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    cover(0, 0, w, h);
  }

  // toldo
  const stripe = 120;
  const band = top + 150;
  ctx.save();
  ctx.shadowColor = "rgba(8,61,34,0.3)";
  ctx.shadowOffsetY = 8;
  for (let i = 0; i * stripe < w; i++) {
    ctx.fillStyle = i % 2 ? "#ffffff" : GREEN;
    ctx.beginPath();
    ctx.rect(i * stripe, band, stripe, 20);
    ctx.arc(i * stripe + stripe / 2, band + 20, stripe / 2, 0, Math.PI);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = GREEN;
  ctx.fillRect(0, 0, w, band);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = `400 84px ${display}`;
  ctx.fillText("Loryju", w / 2, top + 108);

  // cartão com nome e preço
  const pad = 56;
  const x = 48;
  const cardW = w - x * 2;
  ctx.font = `600 52px ${sans}`;
  const lines = wrap(ctx, product.name, cardW - pad * 2);
  const promo = isPromo(product);
  const cardH = pad + lines.length * 64 + (promo ? 62 : 0) + 128 + pad * 0.7;
  const y = h - bottom - cardH;

  // selo de desconto: canto do cartão, ou alto da vitrine no fundo branco
  let badge = { x: x + cardW - 100, y };
  if (white) {
    // vitrine em arco entre o toldo e o texto
    const winY = band + 20 + stripe / 2 + 36;
    const winH = y - winY - 8;
    const winW = Math.min(cardW - 80, winH * 0.95);
    const winX = (w - winW) / 2;
    const arch = new Path2D();
    arch.roundRect(winX, winY, winW, winH, [winW / 2, winW / 2, 32, 32]);
    ctx.save();
    ctx.clip(arch);
    cover(winX, winY, winW, winH);
    ctx.restore();
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 14;
    ctx.stroke(arch);
    badge = { x: Math.min(winX + winW - 20, w - 110), y: winY + 90 };
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 44);
    ctx.fill();
  }

  ctx.textAlign = "left";
  ctx.fillStyle = white ? GREEN : DEEP;
  let cursor = y + pad + 40;
  // no fundo branco tudo é centralizado; no cartão, alinhado à esquerda
  const left = (width: number) => (white ? (w - width) / 2 : x + pad);
  for (const line of lines) {
    ctx.fillText(line, left(ctx.measureText(line).width), cursor);
    cursor += 64;
  }

  if (promo) {
    const was = `De ${brl(product.priceCents)}`;
    ctx.font = `400 42px ${sans}`;
    ctx.fillStyle = MUTED;
    const wasW = ctx.measureText(was).width;
    const wasX = left(wasW);
    ctx.fillText(was, wasX, cursor + 6);
    const skip = ctx.measureText("De ").width;
    ctx.fillRect(wasX + skip, cursor - 8, wasW - skip, 4);
    cursor += 62;
  }

  const price = brl(effectivePrice(product));
  ctx.font = `400 42px ${sans}`;
  const porW = promo ? ctx.measureText("por ").width + 8 : 0;
  ctx.font = `400 112px ${display}`;
  const priceW = Math.min(ctx.measureText(price).width, cardW - pad * 2 - porW);
  const priceLeft = left(porW + priceW);
  if (promo) {
    ctx.font = `400 42px ${sans}`;
    ctx.fillStyle = DEEP;
    ctx.fillText("por", priceLeft, cursor + 74);
  }
  ctx.font = `400 112px ${display}`;
  ctx.fillStyle = GREEN;
  ctx.fillText(price, priceLeft + porW, cursor + 74, priceW);

  if (promo) {
    ctx.fillStyle = white ? GREEN : DEEP;
    ctx.beginPath();
    ctx.arc(badge.x, badge.y, 88, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = `400 52px ${display}`;
    ctx.fillText(`-${discountPct(product)}%`, badge.x, badge.y + 18);
  }
  return slack;
}
