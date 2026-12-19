// Vector art for The Great Samosa Run. Every sprite is drawn with curves at 1 unit = 1 world
// unit, lit from the top left, given a thin outline and a soft shadow, then cached as a bitmap.

export interface Sprite { c: HTMLCanvasElement; w: number; h: number }

type Ctx = CanvasRenderingContext2D;
type Fill = string | CanvasGradient;
type Draw = (p: Pen, ctx: Ctx) => void;

const UP = 4; // bitmap pixels per world unit
const PAD = 5;
const INK = "#14283c";
const GLASS = "#1d3a52";
const TYRE = "#1b2430";
const SKIN = "#c98a5a";
const cache = new Map<string, Sprite>();

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
const context = (c: HTMLCanvasElement): Ctx => c.getContext("2d")!;

// Drawing helpers bound to one canvas
class Pen {
  constructor(private ctx: Ctx) {}
  rect(fill: Fill, x: number, y: number, w: number, h: number, r: number | number[] = 0) {
    const { ctx } = this;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }
  oval(fill: Fill, cx: number, cy: number, rx: number, ry = rx, turn = 0) {
    const { ctx } = this;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, turn, 0, Math.PI * 2);
    ctx.fill();
  }
  shape(fill: Fill, d: string) {
    this.ctx.fillStyle = fill;
    this.ctx.fill(new Path2D(d));
  }
  line(color: Fill, width: number, d: string) {
    const { ctx } = this;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.stroke(new Path2D(d));
  }
  // Left-to-right shading: lit side, body, shaded side
  across(x0: number, x1: number, light: string, mid: string, dark: string) {
    const g = this.ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, light);
    g.addColorStop(0.35, mid);
    g.addColorStop(0.7, mid);
    g.addColorStop(1, dark);
    return g;
  }
  down(y0: number, y1: number, a: string, b: string) {
    const g = this.ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  }
}

function silhouette(src: HTMLCanvasElement, color: string) {
  const c = makeCanvas(src.width, src.height);
  const x = context(c);
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = "source-in";
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  return c;
}

function build(w: number, h: number, draw: Draw, { outline = 0.9, shadow = true } = {}): Sprite {
  const W = w + PAD * 2, H = h + PAD * 2;
  const art = makeCanvas(W * UP, H * UP);
  const actx = context(art);
  actx.scale(UP, UP);
  actx.translate(PAD, PAD);
  draw(new Pen(actx), actx);

  const out = makeCanvas(art.width, art.height);
  const o = context(out);
  if (shadow) {
    o.save();
    o.shadowColor = "rgba(12,22,38,.42)";
    o.shadowBlur = 2.5 * UP;
    o.shadowOffsetX = 2 * UP;
    o.shadowOffsetY = 2.5 * UP;
    o.drawImage(art, 0, 0);
    o.restore();
  }
  if (outline) {
    const ink = silhouette(art, INK);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      o.drawImage(ink, Math.cos(a) * outline * UP, Math.sin(a) * outline * UP);
    }
  }
  o.drawImage(art, 0, 0);
  return { c: out, w: W, h: H };
}

// --- RIDER & RIDES ---------------------------------------------------------
type Paint = [body: string, dark: string, light: string];
const SCOOTER_PAINT: Record<string, Paint> = {
  chetak: ["#f0532d", "#b8351a", "#ff8d63"],
  rocket: ["#6b4fe0", "#44309c", "#a08bff"],
  auto: ["#1f9d5b", "#13703f", "#f6c21c"]
};

// The delivery rider from above; y is where the shoulders start
function rider(p: Pen, y: number) {
  p.line("#1c7a68", 5.4, `M9 ${y + 11} Q4.5 ${y + 6} 6.5 ${y}`);
  p.line("#155f52", 5.4, `M25 ${y + 11} Q29.5 ${y + 6} 27.5 ${y}`);
  p.oval(SKIN, 6.8, y - 1.2, 2.5);
  p.oval(SKIN, 27.2, y - 1.2, 2.5);
  p.oval(p.across(6, 28, "#35b39a", "#1f8a76", "#155f52"), 17, y + 11, 11, 7);
  p.line("#155f52", 1, `M17 ${y + 12} V${y + 17}`);
  p.oval(p.across(8, 26, "#fffdf4", "#ffe9b5", "#e3b969"), 17, y + 4, 8, 8.6);
  p.shape("#e0304a", `M14.6 ${y - 4.2} Q17 ${y - 5} 19.4 ${y - 4.2} L19.8 ${y + 12.2} Q17 ${y + 13} 14.2 ${y + 12.2} Z`);
  p.shape(GLASS, `M10.4 ${y - 0.2} Q17 ${y - 7.6} 23.6 ${y - 0.2} Q17 ${y - 3.6} 10.4 ${y - 0.2} Z`);
  p.line("#ffffffcc", 1.2, `M11.6 ${y + 3} Q11.4 ${y + 6} 12.8 ${y + 8.4}`);
}

function scooter([body, dark, light]: Paint, braking: boolean) {
  return build(34, 60, (p) => {
    p.rect(TYRE, 14.3, 0, 5.4, 12, 2.6);
    p.rect(TYRE, 14, 48, 6, 12, 2.6);
    p.shape(p.across(8, 26, light, body, dark), "M17 2.4 C22 2.4 25.4 8 26 15 L8 15 C8.6 8 12 2.4 17 2.4Z");
    p.oval("#e8eef2", 17, 5.4, 3.7, 2.9);
    p.oval("#fff6c7", 17, 5, 2.7, 2);
    p.line("#3c5064", 2.6, "M3.6 15.5 Q17 10.5 30.4 15.5");
    p.line("#8fa3b3", 1, "M7 13.5 L4.6 9.6 M27 13.5 L29.4 9.6");
    p.oval("#dbe7ee", 4, 8.6, 2.8, 2.2, -0.4);
    p.oval("#b5c6d1", 30, 8.6, 2.8, 2.2, 0.4);
    p.rect(dark, 10.5, 15, 13, 30, 5);
    p.shape(p.across(4, 30, light, body, dark), "M9 33 C4 37 4.4 50 10 55.5 L24 55.5 C29.6 50 30 37 25 33Z");
    rider(p, 18);
    p.rect(p.across(5, 29, "#ffe07a", "#ffc629", "#e29a10"), 5.5, 34.5, 23, 17, 3);
    p.line("#c47f0a", 0.9, "M6.4 38.2 H27.6");
    p.shape("#c8321f", "M17 39.6 Q17.8 39.6 18.4 40.6 L22 46.6 Q22.6 48.4 20.8 48.5 H13.2 Q11.4 48.4 12 46.6 L15.6 40.6 Q16.2 39.6 17 39.6Z");
    p.shape("#ffe9b5", "M17 42.2 L19.6 46.6 H14.4Z");
    p.rect(braking ? "#ff3b45" : "#a91f2c", 12.5, 53, 9, braking ? 3.6 : 2.6, 1.3);
    if (braking) p.rect("#ffc9c4", 14.5, 54, 5, 1.4, 0.7);
  });
}

function bike() {
  return build(34, 62, (p) => {
    p.rect(TYRE, 13.8, 0, 6.4, 14, 3);
    p.rect(TYRE, 13.3, 48, 7.4, 14, 3);
    p.shape(p.across(8, 26, "#ff7a6b", "#e0263a", "#9c1426"), "M17 3 C21 5 25.5 10 25 18 L23.5 38 L10.5 38 L9 18 C8.5 10 13 5 17 3Z");
    p.shape("#fff6c7", "M12.4 9.4 L16 7.4 V10 L12.6 11.8Z M21.6 9.4 L18 7.4 V10 L21.4 11.8Z");
    p.line("#3c5064", 2.4, "M4 17 Q17 11.5 30 17");
    rider(p, 20);
    p.shape(p.across(10, 24, "#ff7a6b", "#e0263a", "#9c1426"), "M10 36 Q17 32.5 24 36 L21 52 Q17 55 13 52Z");
    p.shape("#ffffff", "M15.8 35 H18.2 L17.8 53 H16.2Z");
    p.rect("#ff3b45", 13.5, 50.4, 7, 2.4, 1.2);
    p.rect("#9fb1be", 23, 43, 3.6, 12, 1.8);
    p.oval(TYRE, 24.8, 54, 1.2, 1);
  });
}

function car() {
  return build(42, 64, (p) => {
    for (const [x, y] of [[0.5, 9], [37, 9], [0.5, 43], [37, 43]]) p.rect(TYRE, x, y, 4.5, 12, 2);
    p.shape(p.across(2, 40, "#63c3ff", "#1f8be0", "#1162a8"), "M9 1.5 Q21 -1 33 1.5 Q39 3 39.4 11 L39.6 52 Q39.4 61 33 62.6 Q21 64.6 9 62.6 Q2.6 61 2.4 52 L2.6 11 Q3 3 9 1.5Z");
    p.oval("#2b97ea", 0.8, 22, 2.4, 1.8, 0.3);
    p.oval("#1162a8", 41.2, 22, 2.4, 1.8, -0.3);
    p.shape("#fff6c7", "M5 6 Q6.5 2.8 12 2.4 L11 5 Q7 5.6 5 8Z M37 6 Q35.5 2.8 30 2.4 L31 5 Q35 5.6 37 8Z");
    p.shape(GLASS, "M7.4 19 Q21 13 34.6 19 L32 27 Q21 24 10 27Z");
    p.shape("#7fd0f5", "M9.4 19.6 Q14 17.4 19 16.8 L16.6 24.4 Q13 24.7 11 25.2Z");
    p.rect("#37a0f0", 9.5, 26.5, 23, 18.5, 4);
    p.shape(GLASS, "M10 47 Q21 49.6 32 47 L33.6 53.4 Q21 57 8.4 53.4Z");
    p.shape(GLASS, "M6.2 22 L8.6 28 V44 L6.2 49Z M35.8 22 L33.4 28 V44 L35.8 49Z");
    p.rect("#ffffff", 17, 1, 2.8, 15, 0.5); p.rect("#ffffff", 22.2, 1, 2.8, 15, 0.5);
    p.rect("#ffffff", 17, 26.5, 2.8, 18.5); p.rect("#ffffff", 22.2, 26.5, 2.8, 18.5);
    p.rect("#ff3b45", 5, 59, 8, 2.6, 1.3); p.rect("#ff3b45", 29, 59, 8, 2.6, 1.3);
  });
}

// --- TRAFFIC -----------------------------------------------------------------
const TRAFFIC: Record<string, () => Sprite> = {
  auto: () => build(44, 54, (p) => {
    p.rect(TYRE, 19, 0, 6, 10, 2.8);
    p.rect(TYRE, 1.4, 36, 5.4, 13, 2.4); p.rect(TYRE, 37.2, 36, 5.4, 13, 2.4);
    p.shape(p.across(4, 40, "#3fc47e", "#1f9d5b", "#13703f"), "M15 4.5 Q22 1.5 29 4.5 Q38 10 39.4 24 L40 44 Q40 51 33 51.6 H11 Q4 51 4 44 L4.6 24 Q6 10 15 4.5Z");
    p.oval("#fff6c7", 12.6, 7.8, 2.3, 1.8, -0.5); p.oval("#fff6c7", 31.4, 7.8, 2.3, 1.8, 0.5);
    p.shape(GLASS, "M9.4 13 Q22 5.6 34.6 13 L33.4 17 H10.6Z");
    p.rect(p.across(5, 39, "#ffe27c", "#fcc521", "#d8950f"), 5.4, 13, 33.2, 24.5, 6);
    p.line("#d8950f", 1, "M15 14.4 V36 M29 14.4 V36");
    p.line("#fff3bf", 1.6, "M8.6 18 V31");
    p.shape("#0f5732", "M9 39.4 H35 L34 44 H10Z");
    p.shape("#7fd0b0", "M11 40.4 H19 L18 43 H12Z");
    p.rect("#ffe27c", 16.4, 46, 11.2, 4, 1);
    p.line("#14283c", 0.8, "M18.4 48 H25.6");
    p.rect("#ff3b45", 6.4, 45.6, 6, 3.4, 1.5); p.rect("#ff3b45", 31.6, 45.6, 6, 3.4, 1.5);
  }),
  bus: () => build(54, 94, (p) => {
    for (const [x, y] of [[0.6, 13], [49, 13], [0.6, 63], [49, 63]]) p.rect(TYRE, x, y, 4.4, 15, 2);
    p.rect(p.across(3, 51, "#ff6d58", "#dc2f35", "#9c1a26"), 3, 1, 48, 92, [9, 9, 6, 6]);
    p.shape(GLASS, "M8 5.6 Q27 1.4 46 5.6 L44 10 Q27 7.4 10 10Z");
    p.rect("#ee4a48", 7.5, 12, 39, 62, 5);
    p.line("#ffffff30", 1.4, "M10.4 17 V69");
    p.rect("#fff4e0", 13.5, 17, 27, 15, 3);
    p.line("#cdbfa8", 1.3, "M17.5 21 H36.5 M17.5 24.5 H36.5 M17.5 28 H36.5");
    p.rect("#fff4e0", 18, 45, 18, 14, 3);
    p.rect("#d9cbb2", 20.5, 47.5, 13, 9, 2);
    p.line("#b8232c", 1, "M9 38 H45 M9 65 H45");
    p.rect(INK, 14.5, 67, 25, 6.4, 1.6);
    p.rect("#ffc629", 17, 69, 20, 2.4, 1.2);
    p.shape(GLASS, "M8 77 H46 L47 85.6 H7Z");
    p.shape("#7fc0dc", "M10 78.2 H23 L20 84.4 H9Z");
    p.rect("#ff8a7c", 5.6, 87.6, 8, 3.4, 1.6); p.rect("#ff8a7c", 40.4, 87.6, 8, 3.4, 1.6);
    p.rect("#ffe27c", 20.5, 87.4, 13, 3.8, 1);
  }),
  rickshaw: () => build(38, 54, (p) => {
    p.rect(TYRE, 17.2, 0, 3.6, 13, 1.8);
    p.line("#8fa3b3", 1.8, "M8.6 10.6 Q19 7.4 29.4 10.6");
    p.line("#8fa3b3", 1.6, "M19 12 V27");
    p.rect(TYRE, 1.4, 29, 3.8, 20, 1.9); p.rect(TYRE, 32.8, 29, 3.8, 20, 1.9);
    p.line("#e9dcc2", 4, "M13 18 L10.4 11.6"); p.line("#c9b894", 4, "M25 18 L27.6 11.6");
    p.oval(p.across(10, 28, "#ffffff", "#efe2c8", "#c9b894"), 19, 19, 8.4, 5.6);
    p.oval("#2d211d", 19, 15, 4.6, 5);
    p.shape("#e0304a", "M14.6 14 Q19 10 23.4 14 Q22 18.6 19 18.6 Q16 18.6 14.6 14Z");
    p.shape(p.across(5, 33, "#ff77ad", "#e23f85", "#9c1f59"), "M6 29 Q19 21.4 32 29 L33 47 Q19 51.4 5 47Z");
    p.line("#9c1f59", 1, "M12 26.8 L10.6 48 M19 25.4 V49 M26 26.8 L27.4 48");
    p.shape("#ffc629", "M5 45.6 Q19 50 33 45.6 L33 48 Q31 51.4 28.4 49.4 Q26 52.6 23.4 50.6 Q21 53.4 19 51 Q17 53.4 14.6 50.6 Q12 52.6 9.6 49.4 Q7 51.4 5 48Z");
  }),
  cow: () => build(48, 36, (p) => {
    p.line("#e6d6bd", 4.4, "M17 23 V32 M36 23 V32");
    p.line("#fff8ea", 4.6, "M13 22 V31.6 M32 22 V31.6");
    p.line("#4a362f", 4.4, "M13 32.6 V33 M17 32.8 V33 M32 32.6 V33 M36 32.8 V33");
    p.line("#e6d6bd", 2, "M41 11 Q46 14 44.4 22"); p.oval("#5f4436", 44.2, 23.6, 1.9, 3);
    p.shape(p.down(5, 27, "#fffdf6", "#ecdcc2"), "M11 9 Q18 8 22 5.6 Q27 3.4 30 7 Q40 7 42 12 Q43.4 21 38 25 Q24 28 13 24.6 Q8 18 11 9Z");
    p.shape("#9a6548", "M24 8.6 Q31 7.8 32.6 12 Q31 17.6 26 16.6 Q21.6 13 24 8.6Z M37 14 Q42 13.6 41.6 19 Q38 23 35 19.6 Q34.6 15.6 37 14Z");
    p.line("#d9a441", 2, "M6 5.4 Q3.4 3 4.8 0.8 M12 5.4 Q14.8 3 13.2 0.8");
    p.shape("#fffaf0", "M4.6 5.6 Q9 3.6 13.4 5.6 Q15 11 12 16 Q10.6 20 7 20 Q3.2 20 2.6 16 Q2.4 9 4.6 5.6Z");
    p.oval("#ecdcc2", 15.6, 8, 3, 1.7, 0.35); p.oval("#ecdcc2", 2.2, 8, 2.4, 1.5, -0.35);
    p.oval("#f0a79c", 6.8, 17, 4.2, 3);
    p.oval("#7c4a42", 5.2, 17, 0.8, 1); p.oval("#7c4a42", 8.4, 17, 0.8, 1);
    p.oval(INK, 5.4, 10.6, 1.05, 1.35); p.oval(INK, 10.6, 10.6, 1.05, 1.35);
    p.oval("#e0304a", 8, 7.6, 1.1);
    for (let i = 0; i < 6; i++) p.oval(i % 2 ? "#ffc629" : "#ff7a1f", 12.6 + i * 1.15, 22.6 - i * 2.6, 1.9);
  }),
  barricade: () => build(50, 28, (p, ctx) => {
    p.line("#5c7084", 3, "M8 4 V26 M42 4 V26 M4 26.4 H12 M38 26.4 H46");
    for (const [y, h] of [[4, 9], [16, 6.5]]) {
      ctx.save();
      ctx.beginPath(); ctx.roundRect(0.5, y, 49, h, 2); ctx.clip();
      p.rect("#ffc629", 0, y, 50, h);
      for (let x = -6; x < 54; x += 13) p.shape("#e0304a", `M${x} ${y + h} l6 ${-h} h6.5 l-6 ${h}Z`);
      p.rect("#ffffff55", 0, y, 50, 1.4);
      ctx.restore();
    }
    p.oval("#ff7a1f", 8, 2.6, 3); p.oval("#ff7a1f", 42, 2.6, 3);
    p.oval("#ffe0b0", 7.2, 1.8, 1); p.oval("#ffe0b0", 41.2, 1.8, 1);
  }),
  pothole: () => build(46, 28, (p) => {
    p.shape("#a3a5ac", "M3 14 Q2 6 11 4 Q17 -1 26 2 Q37 0 42 7 Q47 14 41 21 Q35 28 25 26 Q14 29 8 23 Q2 20 3 14Z");
    p.shape("#3a4150", "M6 14 Q5 8 13 6 Q19 2.4 26 4.4 Q36 3 39.6 9 Q43 14 38 19.6 Q33 25 25 23.6 Q15 26 10 21 Q5.4 18.6 6 14Z");
    p.shape(p.down(6, 24, "#12161f", "#2c3341"), "M10 14.4 Q10 10 16 9 Q21 6 27 8 Q35 7 37 12 Q38.4 16 34 19 Q29 22.6 24 21 Q16 22.6 13 19 Q10 17.4 10 14.4Z");
    p.line("#555c6b", 1, "M3 20 L-1 23 M41 6 L45 2 M33 24.6 L37 28");
  }, { outline: 0, shadow: false }),
  puddle: () => build(56, 32, (p) => {
    p.shape("#3f4856", "M2 15 Q4 7 15 8 Q24 2 35 5 Q50 4 54 13 Q56 22 44 25 Q33 31 21 27 Q7 28 2 15Z");
    p.shape(p.down(5, 28, "#2f6f9c", "#5fb3dc"), "M5 15 Q7 10 16 10.4 Q25 5 35 7.6 Q48 7 51 14 Q52 20.6 42 22.6 Q32 28 22 24.6 Q9 25 5 15Z");
    p.line("#d9f3ff", 1.1, "M18 17 A9 3.6 0 0 1 36 17 A9 3.6 0 0 1 18 17 M23 17 A4 1.6 0 0 1 31 17 A4 1.6 0 0 1 23 17");
    p.line("#bfe6f8", 1.3, "M10 15 Q12 12.6 17 12.6 M40 20 Q45 19 47 16");
  }, { outline: 0, shadow: false }),
  baraat: () => build(60, 54, (p) => {
    figure(p, 2, 4, "#e23f85", "#ffc629", "#fff4e0");
    figure(p, 42, 2, "#6b4fe0", "#ff7a1f", "#fff4e0");
    figure(p, 22, 0, "#fff8ea", "#e0304a", "#ffc629");
    figure(p, 9, 26, "#ff7a1f", "#e23f85", "#fff4e0");
    figure(p, 35, 26, "#1f9d5b", "#ffc629", "#fff4e0");
    p.rect("#b3502a", 9.4, 39.4, 16, 9.6, 4);
    p.rect("#fff4e0", 8.4, 39, 4, 10.4, 2); p.rect("#fff4e0", 22.4, 39, 4, 10.4, 2);
    p.line("#ffc629", 0.8, "M12.6 40.6 L17.4 48 L22.2 40.6");
    p.line("#f3b316", 2.2, "M40 42 H50"); p.shape("#ffd75e", "M49 40.6 Q54 40 56 36.4 V47.6 Q54 44 49 43.4Z");
  }),
  wrongway: () => build(42, 54, (p) => {
    p.rect(TYRE, 1.4, 5, 5, 13, 2.2); p.rect(TYRE, 35.6, 5, 5, 13, 2.2); p.rect(TYRE, 18, 43, 6, 11, 2.8);
    p.shape(p.across(4, 38, "#62b7ff", "#1c7fd6", "#0e4f93"), "M10 2 H32 Q38 2.4 38 9 V36 Q37 47 28 50.4 Q21 52.6 14 50.4 Q5 47 4 36 V9 Q4 2.4 10 2Z");
    p.rect("#4aa5f5", 7, 5, 28, 25, 5);
    p.line("#0e4f93", 1, "M8 12 H34 M8 18 H34 M8 24 H34");
    p.line("#d6eeff", 1.6, "M10 8 H25");
    p.shape(GLASS, "M7.6 33 H34.4 Q34 39 31.4 41.4 H10.6 Q8 39 7.6 33Z");
    p.shape("#a8dcff", "M10 34.2 H20 L17 40 H11.8 Q10.4 37.6 10 34.2Z");
    p.oval("#fff9d8", 11.6, 45, 3.6, 2.9, 0.4); p.oval("#fff9d8", 30.4, 45, 3.6, 2.9, -0.4);
    p.rect("#e0304a", 16.6, 43.6, 8.8, 3.6, 1.2);
  }),
  vip0: () => vip(0),
  vip1: () => vip(1)
};

// One dancer in a baraat, hands in the air
function figure(p: Pen, x: number, y: number, shirt: string, turban: string, pants: string) {
  p.line(pants, 3.4, `M${x + 6} ${y + 18} V${y + 23.6} M${x + 10} ${y + 18} V${y + 23.6}`);
  p.line(shirt, 3, `M${x + 4.4} ${y + 11} L${x + 1.6} ${y + 5.6} M${x + 11.6} ${y + 11} L${x + 14.4} ${y + 5.6}`);
  p.oval(SKIN, x + 1.4, y + 3.4, 1.7); p.oval(SKIN, x + 14.6, y + 3.4, 1.7);
  p.shape(shirt, `M${x + 4} ${y + 9.4} Q${x + 8} ${y + 8} ${x + 12} ${y + 9.4} L${x + 13.4} ${y + 20} H${x + 2.6}Z`);
  p.line("#ffffff66", 0.9, `M${x + 8} ${y + 10} V${y + 18.6}`);
  p.oval(SKIN, x + 8, y + 5.6, 3.6, 4);
  p.shape(turban, `M${x + 3.6} ${y + 4} Q${x + 3.4} ${y - 0.8} ${x + 8} ${y - 1} Q${x + 12.6} ${y - 0.8} ${x + 12.4} ${y + 4} Q${x + 8} ${y + 1.8} ${x + 3.6} ${y + 4}Z`);
  p.oval(INK, x + 6.6, y + 5.8, 0.6); p.oval(INK, x + 9.4, y + 5.8, 0.6);
  p.line("#7c3f2c", 0.7, `M${x + 6.7} ${y + 7.6} Q${x + 8} ${y + 8.8} ${x + 9.3} ${y + 7.6}`);
}

function vip(frame: number) {
  return build(46, 66, (p) => {
    for (const [x, y] of [[0.6, 9], [40.8, 9], [0.6, 45], [40.8, 45]]) p.rect(TYRE, x, y, 4.6, 13, 2);
    p.rect(p.across(3, 43, "#ffffff", "#f4f5f3", "#bcc5cc"), 3, 1.6, 40, 62.8, [7, 7, 10, 10]);
    p.shape(GLASS, "M9 9 H37 L36 15.4 H10Z");
    p.rect("#ffffff", 8.5, 17, 29, 22, 4);
    p.shape(GLASS, "M9.6 40.6 H36.4 L38.4 49 Q23 53 7.6 49Z");
    p.shape("#8fbedb", "M11.4 41.8 H22 L19 49 Q14 49 10 48.2Z");
    p.line("#c7d0d6", 1, "M13 54 L14.6 61 M33 54 L31.4 61");
    p.oval("#fff9d8", 9, 59.6, 3.8, 2.8, 0.4); p.oval("#fff9d8", 37, 59.6, 3.8, 2.8, -0.4);
    p.rect("#52667a", 17, 60, 12, 3, 1.2);
    p.shape("#ff8a1f", "M4.4 50 h5 v1.7 h-5Z"); p.shape("#1f9d5b", "M4.4 53.4 h5 v1.7 h-5Z"); p.shape("#ffffff", "M4.4 51.7 h5 v1.7 h-5Z");
    p.rect(INK, 12.5, 25, 21, 6.6, 3);
    p.rect(frame ? "#ff3b45" : "#6b1622", 14, 26.2, 8.6, 4.2, 2);
    p.rect(frame ? "#1a3470" : "#4d9bff", 23.4, 26.2, 8.6, 4.2, 2);
  });
}

// --- PICKUPS & UI --------------------------------------------------------------
const ITEMS: Record<string, () => Sprite> = {
  samosa: () => build(24, 20, (p) => {
    p.shape(p.down(0, 19, "#f9bd55", "#dd8426"), "M11.4 0.8 Q12.6 0 13.6 1.4 L23 15.4 Q24.4 18.6 20.6 19 Q12 20.2 3 19 Q-0.4 18.4 1 15.4Z");
    p.shape("#b8611a", "M13 0.8 L23 15.4 Q24.4 18.6 20.6 19 L16.6 19.3 Q17.6 9 13 0.8Z");
    p.line("#ffe2a0", 1.4, "M10.8 4 L4.6 13.8");
    p.line("#a85415", 1, "M3 16.6 Q9.6 18 15.6 17");
    p.oval("#b8611a", 9.4, 11, 0.9); p.oval("#b8611a", 12.4, 14.2, 0.8); p.oval("#b8611a", 7.2, 14.4, 0.7);
  }),
  chai: () => build(22, 22, (p) => {
    p.line("#d5e6ec", 2.2, "M15.6 8 Q21.4 7.4 20.8 12 Q20.2 16 15 15.6");
    p.shape("#e6f3f6", "M2.4 2 H17.2 L15.6 19.4 Q15.4 21 13.8 21 H5.8 Q4.2 21 4 19.4Z");
    p.shape(p.across(3, 16, "#e59a55", "#cb7434", "#9c5220"), "M3.6 6.4 H16 L14.8 18.4 Q14.7 19.4 13.6 19.4 H6 Q4.9 19.4 4.8 18.4Z");
    p.oval("#f3bf86", 9.8, 6.4, 6.2, 1.6);
    p.line("#9c5220", 0.8, "M8 10 L8.4 18 M11.6 10 L11.2 18");
    p.line("#ffffffdd", 1.4, "M5.4 8.6 L6.2 16.4");
  }),
  lassi: () => build(20, 24, (p) => {
    p.shape(p.across(2, 18, "#eb9a66", "#c9683a", "#8f4120"), "M2.4 7.6 H17.6 Q18.4 14 15.4 18 Q14.4 20 15 22.4 H5 Q5.6 20 4.6 18 Q1.6 14 2.4 7.6Z");
    p.line("#fff4e0", 1, "M3.6 12.4 Q6 14.4 8 12.4 T12.2 12.4 T16.4 12.4");
    p.oval("#fffdf2", 10, 7, 8.6, 4.2);
    p.oval("#ffe9b0", 10, 6.4, 5.4, 2.3);
    p.oval("#58b368", 12, 4.6, 2.8, 1.3, -0.5); p.oval("#e23f85", 7.4, 5.8, 1.3, 0.9); p.oval("#ff8a1f", 10, 7.6, 1.2, 0.7);
  }),
  mirchi: () => build(22, 22, (p) => {
    p.line("#2f8f4f", 2, "M15.4 5 Q15.6 2 18.6 0.8");
    p.shape("#f0303c", "M11.6 5.6 Q16 3.4 20 6.4 Q21 13 15 17.4 Q9 21.4 0.8 20.4 Q8.4 17.4 10 12.4 Q10.4 8.6 11.6 5.6Z");
    p.shape("#b01226", "M20 6.4 Q21 13 15 17.4 Q9 21.4 0.8 20.4 Q11 19.4 15.4 13.4 Q18 10 20 6.4Z");
    p.line("#ffb3a8", 1.5, "M13.4 8 Q13 11.6 11 14.2");
    p.shape("#3fae63", "M10.8 6.6 Q12 3.4 16 3.8 Q20 4.2 20.6 7.4 Q18.4 6.2 16.8 7.8 Q15 5.8 13.4 7.4 Q12.4 6 10.8 6.6Z");
  })
};

// --- STREET SCENERY --------------------------------------------------------------
const PEOPLE = [
  ["#ff7a1f", "#2d211d", "#31506e"], ["#2fb3a0", "#14202c", "#44586b"],
  ["#ffc629", "#14202c", "#7a4d3a"], ["#e23f85", "#2d211d", "#b82567"],
  ["#4aa5f5", "#8b97a3", "#f2e6cd"], ["#fff4e0", "#14202c", "#5d7245"]
];

function person(i: number, wave: boolean) {
  const [shirt, hair, pants] = PEOPLE[i % PEOPLE.length];
  return build(16, 26, (p) => {
    p.line(pants, 3.2, "M6.2 18 V24 M9.8 18 V24");
    p.line(shirt, 2.8, "M4 11.4 L2.4 16.4"); p.oval(SKIN, 2.2, 17.8, 1.5);
    if (wave) { p.line(shirt, 2.8, "M12 11.4 L14 6.2"); p.oval(SKIN, 14.2, 4.2, 1.7); }
    else { p.line(shirt, 2.8, "M12 11.4 L13.6 16.4"); p.oval(SKIN, 13.8, 17.8, 1.5); }
    p.shape(shirt, "M4 10 Q8 8.4 12 10 L12.8 19 H3.2Z");
    p.oval(SKIN, 8, 5.4, 3.5, 4);
    p.shape(hair, "M4.2 6 Q3.4 0.6 8 0.4 Q12.6 0.6 11.8 6 Q11.4 3.4 8.6 3.2 Q5 3 4.2 6Z");
    p.oval(INK, 6.7, 5.8, 0.6); p.oval(INK, 9.5, 5.8, 0.6);
  }, { outline: 0.6 });
}

const crown = (p: Pen, x: number, y: number, r: number) => {
  for (const [dx, dy, s] of [[-0.5, 0.1, 0.6], [0.45, 0.2, 0.62], [0, -0.45, 0.6], [0.1, 0.5, 0.56], [0, 0, 0.7]]) p.oval("#23764b", x + dx * r, y + dy * r, r * s);
  for (const [dx, dy, s] of [[-0.5, -0.02, 0.48], [0.3, 0.02, 0.5], [-0.06, -0.48, 0.5]]) p.oval("#37a05f", x + dx * r, y + dy * r, r * s);
  for (const [dx, dy, s] of [[-0.46, -0.2, 0.26], [-0.1, -0.58, 0.26], [0.24, -0.14, 0.2]]) p.oval("#74c96f", x + dx * r, y + dy * r, r * s);
};

const PROPS: Record<string, () => Sprite> = {
  tree: () => build(44, 44, (p) => crown(p, 22, 22, 20), { outline: 0 }),
  stall: () => build(30, 44, (p, ctx) => {
    p.rect("#8a5a3a", 2, 32, 26, 12, 2);
    p.rect("#e8b98a", 4, 35, 22, 7, 1);
    for (const x of [8, 14.6]) p.shape("#e8962f", `M${x} 35.6 l3 5 h-6Z`);
    p.oval("#cb7434", 21.6, 38.6, 2.6);
    ctx.save();
    ctx.beginPath(); ctx.roundRect(0, 0, 30, 34, [4, 4, 8, 8]); ctx.clip();
    for (let x = 0; x < 30; x += 6) p.rect((x / 6) % 2 ? "#fff8ea" : "#f0532d", x, 0, 6, 34);
    p.rect(p.down(0, 34, "#ffffff22", "#14283c38"), 0, 0, 30, 34);
    ctx.restore();
  }, { outline: 0.6 }),
  lamp: () => build(26, 8, (p) => {
    p.line("#4d6173", 2.2, "M2 4 H19");
    p.oval("#34485a", 3, 4, 3, 3.4);
    p.rect("#4d6173", 16, 0.6, 10, 6.8, 3.4);
    p.rect("#fff3b5", 17.6, 2, 6.8, 4, 2);
  }, { outline: 0 }),
  crate: () => build(20, 16, (p) => {
    p.rect("#a8703f", 0, 0, 20, 16, 2);
    p.rect("#7c4d2a", 1.6, 1.6, 16.8, 5.6, 1); p.rect("#7c4d2a", 1.6, 8.8, 16.8, 5.6, 1);
    ["#f0303c", "#ff8a1f", "#58b368"].forEach((c, i) => {
      for (const y of [4.4, 11.6]) {
        const k = y > 5 ? (i + 1) % 3 : i;
        p.oval(c, 4.4 + k * 5.6, y, 2.5); p.oval("#ffffff77", 3.6 + k * 5.6, y - 0.9, 0.7);
      }
    });
  }, { outline: 0.5 })
};

// Rooftop blocks: 150 x 150 world units, seen from above, shopfront edge on the left.
const ROOFS: (Paint | null)[] = [
  ["#e0a882", "#b97a58", "#f2c7a6"], ["#d9775a", "#ab4f37", "#f09a7c"],
  ["#e6c07a", "#bd9048", "#f7dca4"], ["#d98aa0", "#ab5d74", "#f0b0c1"],
  ["#f4ead6", "#c9b999", "#ffffff"], null
];
// The second house in each block gets its own paint, so a street is never one colour
const NEIGHBOURS: Paint[] = [["#9cc4bd", "#6d9992", "#c2e0da"], ["#eccb85", "#c19a50", "#fbe6b6"], ["#b4c3d6", "#8396ad", "#d8e2ee"]];
const AWNINGS: ([string, string] | null)[] = [
  ["#1c7fd6", "#fff8ea"], ["#1f9d5b", "#fff8ea"], ["#e23f85", "#ffc629"],
  ["#e0304a", "#ffc629"], null, null
];

function roof(loc: number, v: number) {
  return build(150, 150, (p, ctx) => {
    const pal = ROOFS[loc];
    if (!pal) { // India Gate lawns
      p.rect("#7cc46a", 0, 0, 150, 150);
      for (let i = 0; i < 150; i += 25) p.rect("#86cf74", 0, i, 150, 12.5);
      p.rect("#f0d9ab", 0, 60, 150, 18); p.rect("#dbbf88", 0, 76.4, 150, 1.6);
      [[42, 28], [102, 32], [34, 116], [82, 112], [126, 110]].forEach(([x, y], i) => {
        if ((i + v) % 3 === 2) return;
        p.oval("#2d6b3f55", x + 5, y + 6, 18, 16);
        crown(p, x, y, 17);
      });
      return;
    }
    const [, dark, light] = pal;
    const split = [70, 88, 58][v];
    // two houses, each with a parapet that catches the light
    for (const [y, h] of [[1, split - 2], [split + 2, 147 - split]]) {
      const [base, dark, light] = y === 1 || loc === 4 ? pal : NEIGHBOURS[(v + loc) % 3];
      p.rect("#14283c30", 18, y + 3, 132, h, 3);
      p.rect(dark, 14, y, 134, h, 3);
      p.rect(light, 14, y, 132, h - 2, 3);
      p.rect(base, 18, y + 4, 126, h - 8, 1.5);
      p.shape(`${dark}66`, `M18 ${y + 4} H144 V${y + 8} H22 V${y + h - 4} H18Z`);
    }
    if (loc === 4) { // Connaught Place colonnade
      p.rect("#ddceb0", 0, 0, 22, 150);
      p.rect("#14283c22", 18, 0, 4, 150);
      for (let y = 10; y < 150; y += 18.7) { p.oval("#bba985", 10.8, y + 1.2, 7.4); p.oval("#fffdf6", 9.8, y, 7); p.oval("#efe4cd", 9.8, y, 4.6); }
    } else {
      const [a, b] = AWNINGS[loc]!;
      for (const [y0, y1] of [[2, split - 2], [split + 3, 148]]) {
        ctx.save();
        ctx.beginPath(); ctx.roundRect(0, y0, 18, y1 - y0, [5, 0, 0, 5]); ctx.clip();
        for (let y = y0, i = 0; y < y1; y += 8, i++) p.rect(i % 2 ? b : a, 0, y, 18, 8);
        const g = ctx.createLinearGradient(0, 0, 18, 0);
        g.addColorStop(0, "#14283c33"); g.addColorStop(0.4, "#14283c00"); g.addColorStop(1, "#14283c40");
        p.rect(g, 0, y0, 18, y1 - y0);
        ctx.restore();
      }
    }
    // water tanks, AC units, laundry, skylights
    const tank = (x: number, y: number) => {
      p.oval("#14283c40", x + 4, y + 5, 10, 9.4);
      p.oval("#1c2836", x, y, 10); p.oval("#33475a", x - 0.8, y - 0.8, 8.2); p.oval("#1c2836", x, y, 3.2);
      p.line("#7d95a8", 1.2, `M${x - 6} ${y - 2} A6.4 6.4 0 0 1 ${x - 1} ${y - 6.4}`);
    };
    const ac = (x: number, y: number) => {
      p.rect("#14283c40", x + 2, y + 3, 16, 12, 2);
      p.rect("#f1f4f5", x, y, 16, 12, 2); p.oval("#9fb1be", x + 6.4, y + 6, 4.6); p.oval("#5c7084", x + 6.4, y + 6, 1.4);
      p.line("#b5c3cc", 0.9, `M${x + 13} ${y + 3} V${y + 9}`);
    };
    const wash = (x: number, y: number) => {
      p.line("#fff8ea", 0.8, `M${x} ${y} Q${x + 28} ${y + 4} ${x + 56} ${y}`);
      ["#e23f85", "#4aa5f5", "#ffc629", "#ffffff", "#2fb3a0"].forEach((c, i) => {
        const cx = x + 3 + i * 10.6, cy = y + 1.4 + (i === 2 ? 1 : 0.4), h = 11 + (i % 2) * 4;
        p.rect("#14283c33", cx + 2, cy + 2.4, 8, h, 1); p.rect(c, cx, cy, 8, h, 1);
      });
    };
    const room = (x: number, y: number, w: number, h: number, top = light) => {
      p.rect("#14283c40", x + 4, y + 5, w, h, 2); p.rect(dark, x, y, w, h, 2); p.rect(top, x, y, w - 2, h - 3, 2);
    };
    const pots = (x: number, y: number) => { for (let i = 0; i < 4; i++) { p.oval("#b3502a", x + i * 8, y, 3.2); p.oval("#37a05f", x - 0.4 + i * 8, y - 0.6, 2.6); } };
    if (v === 0) { tank(44, 26); tank(68, 26); ac(116, 22); room(30, 106, 28, 26); wash(76, 100); pots(84, 134); }
    if (v === 1) { ac(32, 20); ac(32, 40); wash(74, 30); tank(122, 120); room(36, 106, 38, 28); p.rect("#7fd0f5", 41, 110, 25, 17, 1.5); p.shape("#d9f3ff", "M46 127 L56 110 H61 L51 127Z"); pots(84, 70); }
    if (v === 2) { tank(124, 28); room(34, 14, 38, 26); wash(38, 84); ac(118, 104); ac(96, 104); p.oval("#14283c33", 55, 127, 10, 8); p.oval("#ffffff", 52, 124, 10, 9); p.oval("#d5dde2", 53, 125, 6, 5.4); p.line("#5c7084", 1.2, "M53 125 L57 119"); }
    if (loc === 1) { p.oval("#14283c33", 104, 136, 12, 10); crown(p, 100, 130, 12); }
  }, { outline: 0, shadow: false });
}

// A 244 x 320 strip of tarmac that repeats along the road. Fixed seed, so it never changes.
function road(color: string, light: string, dark: string) {
  return build(244, 320, (p, ctx) => {
    let s = 7;
    const r = (n: number) => { s = (s * 16807) % 2147483647; return s % n; };
    p.rect(color, 0, 0, 244, 320);
    for (let i = 0; i < 420; i++) p.oval(i % 2 ? light : dark, r(242), r(318), 0.4 + r(3) * 0.22);
    ctx.globalAlpha = 0.5;
    p.rect(dark, 24, 60, 36, 46, 5);
    p.rect(dark, 172, 214, 42, 30, 5);
    // tyre-polished tracks down each lane
    ctx.globalAlpha = 0.22;
    for (const x of [44, 122, 200]) for (const d of [-13, 13]) p.rect(dark, x + d - 5, 0, 10, 320);
    ctx.globalAlpha = 1;
    p.oval(dark, 122, 150, 11); p.oval(light, 121.6, 149.6, 9.6); p.oval(color, 122, 150, 8);
    p.line(dark, 1.1, "M116 147 H128 M115.4 150.4 H128.6 M116 153.8 H128");
    p.line(dark, 0.9, "M96 20 Q100 28 97 35 T104 48 M98 33 L91 38 M206 120 Q202 130 207 138 T204 150");
  }, { outline: 0, shadow: false });
}

const ROADS: Paint[] = [
  ["#69717d", "#7b838f", "#58606c"], ["#6c7480", "#7e8692", "#5b636f"],
  ["#616b7a", "#727c8b", "#515b69"], ["#666c7a", "#787e8c", "#555b69"],
  ["#757b86", "#878d98", "#646a75"], ["#7b7f86", "#8e9299", "#696d74"]
];

function glow(color: string): Sprite {
  const c = makeCanvas(128, 128);
  const x = context(c);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, color);
  g.addColorStop(1, color.replace(/[\d.]+\)$/, "0)"));
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return { c, w: 128, h: 128 };
}

function make(name: string): Sprite {
  const [kind, a, b] = name.split(":");
  switch (kind) {
    case "scooter": return scooter(SCOOTER_PAINT[a] || SCOOTER_PAINT.chetak, b === "brake");
    case "bike": return bike();
    case "car": return car();
    case "person": return person(Number(a), b === "1");
    case "roof": return roof(Number(a), Number(b));
    case "road": { const [c, l, d] = ROADS[Number(a)]; return road(c, l, d); }
    case "glow": return glow(a);
    case "vip": return TRAFFIC.vip1();
    default: return (TRAFFIC[kind] || ITEMS[kind] || PROPS[kind])();
  }
}

export function get(name: string): Sprite {
  let s = cache.get(name);
  if (!s) { s = make(name); cache.set(name, s); }
  return s;
}

export function draw(ctx: Ctx, name: string, x: number, y: number, scale = 1) {
  const s = get(name);
  ctx.drawImage(s.c, x - (s.w * scale) / 2, y - (s.h * scale) / 2, s.w * scale, s.h * scale);
}

const urls = new Map<string, string>();
export function url(name: string): string {
  let u = urls.get(name);
  if (!u) { u = get(name).c.toDataURL(); urls.set(name, u); }
  return u;
}

// <img data-sprite="cow"> anywhere in the page gets its picture from here
export function hydrate(root: ParentNode = document) {
  root.querySelectorAll<HTMLImageElement>("img[data-sprite]").forEach((img) => { img.src = url(img.dataset.sprite!); });
}

export const roadColor = (loc: number) => ROADS[loc][0];
