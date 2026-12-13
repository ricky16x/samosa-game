// Pixel art for The Great Samosa Run. Every sprite is drawn once at 1 art-pixel = 1 world
// unit, gets an automatic outline + shadow, then is cached upscaled so it stays crisp.
(() => {
  "use strict";

  const UP = 4;
  const PAD = 4;
  const INK = "#1a1430";
  const cache = new Map();

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  // Drawing helpers bound to one low-res canvas
  function pen(ctx) {
    const R = (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
    const E = (color, cx, cy, rx, ry) => {
      ctx.fillStyle = color;
      for (let y = Math.ceil(cy - ry); y < cy + ry; y++) {
        const t = (y + 0.5 - cy) / ry;
        if (Math.abs(t) >= 1) continue;
        const half = Math.round(rx * Math.sqrt(1 - t * t));
        if (half > 0) ctx.fillRect(Math.round(cx) - half, y, half * 2, 1);
      }
    };
    const T = (color, cx, top, half, h) => {
      ctx.fillStyle = color;
      for (let y = 0; y < h; y++) {
        const w = Math.max(1, Math.round(half * ((y + 1) / h)));
        ctx.fillRect(cx - w, top + y, w * 2, 1);
      }
    };
    return { R, E, T };
  }

  function silhouette(src, color) {
    const c = makeCanvas(src.width, src.height);
    const x = c.getContext("2d");
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = "source-in";
    x.fillStyle = color;
    x.fillRect(0, 0, c.width, c.height);
    return c;
  }

  function build(w, h, draw, { outline = true, shadow = true } = {}) {
    const art = makeCanvas(w + PAD * 2, h + PAD * 2);
    const actx = art.getContext("2d");
    actx.translate(PAD, PAD);
    draw(pen(actx), actx);

    const low = makeCanvas(art.width, art.height);
    const l = low.getContext("2d");
    if (shadow) {
      l.globalAlpha = 0.3;
      l.drawImage(silhouette(art, "#0a0618"), 3, 3);
      l.globalAlpha = 1;
    }
    if (outline) {
      const ink = silhouette(art, INK);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) l.drawImage(ink, dx, dy);
    }
    l.drawImage(art, 0, 0);

    const out = makeCanvas(low.width * UP, low.height * UP);
    const o = out.getContext("2d");
    o.imageSmoothingEnabled = false;
    o.drawImage(low, 0, 0, out.width, out.height);
    return { c: out, w: low.width, h: low.height };
  }

  // --- RIDER & RIDES -------------------------------------------------------
  const SCOOTER_PAINT = {
    chetak: ["#f4632a", "#b93d1a", "#ff9a5c"],
    rocket: ["#7a4be0", "#4c2a9c", "#ad88ff"],
    auto: ["#2f9460", "#1d6543", "#63c98f"]
  };

  function rider({ R, E }, y) {
    E("#2f7a5a", 17, y + 11, 11, 7);
    R("#24604a", 8, y + 14, 18, 3);
    R("#3d9870", 5, y + 2, 5, 9);
    R("#3d9870", 24, y + 2, 5, 9);
    R("#d99a66", 5, y - 1, 4, 4);
    R("#d99a66", 25, y - 1, 4, 4);
    E("#86dcb4", 17, y + 3, 8, 8);
    R("#ffb02e", 15, y - 5, 4, 15);
    R("#b9f2d6", 11, y - 1, 3, 3);
    R("#22303f", 11, y - 4, 12, 2);
  }

  function scooter(paint, braking) {
    return build(34, 60, ({ R, E, T }) => {
      const [body, dark, light] = paint;
      R("#2b2540", 15, 0, 4, 9);
      R(body, 12, 4, 10, 10);
      R(light, 13, 5, 3, 6);
      R("#fff3b0", 14, 3, 6, 3);
      R("#cfd6e4", 3, 8, 4, 4);
      R("#cfd6e4", 27, 8, 4, 4);
      R("#4a4266", 4, 13, 26, 3);
      R(body, 9, 14, 16, 6);
      rider({ R, E, T }, 17);
      R(dark, 8, 46, 18, 8);
      R(body, 9, 46, 16, 5);
      R("#f7b92f", 6, 33, 22, 16);
      R("#ffdc72", 6, 33, 22, 3);
      R("#c98613", 6, 46, 22, 3);
      T("#8f4d12", 17, 37, 6, 8);
      T("#ffe9a8", 17, 39, 3, 4);
      R(braking ? "#ff2e3f" : "#b8242f", 11, 51, 12, braking ? 4 : 3);
      R("#2b2540", 14, 54, 6, 6);
      R("#8d90a5", 25, 48, 3, 8);
    });
  }

  function bike() {
    return build(34, 62, ({ R, E, T }) => {
      R("#2b2540", 14, 0, 6, 12);
      R("#d8242f", 11, 5, 12, 12);
      R("#ff6a5e", 12, 6, 4, 8);
      R("#fff3b0", 13, 4, 8, 3);
      R("#4a4266", 3, 13, 28, 3);
      R("#d8242f", 8, 16, 18, 22);
      rider({ R, E, T }, 20);
      R("#a5141f", 10, 38, 14, 12);
      R("#ffffff", 16, 38, 2, 12);
      R("#ff2e3f", 12, 49, 10, 3);
      R("#2b2540", 13, 50, 8, 12);
      R("#a9adbf", 23, 44, 4, 12);
    });
  }

  function car() {
    return build(42, 64, ({ R }) => {
      R("#2b2540", 0, 10, 42, 11);
      R("#2b2540", 0, 43, 42, 11);
      R("#1f78d1", 3, 2, 36, 60);
      R("#1f78d1", 6, 0, 30, 64);
      R("#55a8f5", 5, 4, 32, 12);
      R("#fff3b0", 5, 1, 8, 3);
      R("#fff3b0", 29, 1, 8, 3);
      R("#1c2c47", 7, 17, 28, 10);
      R("#7fc6f5", 9, 18, 10, 4);
      R("#3d93e6", 7, 27, 28, 19);
      R("#ffffff", 17, 4, 3, 56);
      R("#ffffff", 22, 4, 3, 56);
      R("#1c2c47", 8, 46, 26, 7);
      R("#ff2e3f", 5, 59, 9, 3);
      R("#ff2e3f", 28, 59, 9, 3);
      R("#f2f2f2", 16, 59, 10, 4);
      R("#1660ab", 0, 22, 3, 4);
      R("#1660ab", 39, 22, 3, 4);
    });
  }

  // --- TRAFFIC ---------------------------------------------------------------
  const TRAFFIC = {
    auto: () => build(44, 54, ({ R }) => {
      R("#2b2540", 19, 0, 6, 7);
      R("#2b2540", 1, 37, 6, 12);
      R("#2b2540", 37, 37, 6, 12);
      R("#2f9460", 5, 6, 34, 44);
      R("#f9c22f", 8, 3, 28, 8);
      R("#f9c22f", 4, 9, 36, 25);
      R("#ffe071", 7, 10, 30, 4);
      R("#d99a14", 4, 31, 36, 3);
      R("#d99a14", 13, 14, 2, 16);
      R("#d99a14", 29, 14, 2, 16);
      R("#1c3a35", 10, 35, 24, 6);
      R("#69b79b", 12, 36, 8, 3);
      R("#1f6d46", 5, 43, 34, 8);
      R("#ff3b45", 6, 44, 6, 4);
      R("#ff3b45", 32, 44, 6, 4);
      R("#ffe071", 16, 45, 12, 4);
    }),
    bus: () => build(54, 94, ({ R }) => {
      R("#2b2540", 0, 14, 54, 14);
      R("#2b2540", 0, 64, 54, 14);
      R("#d5352d", 3, 1, 48, 91);
      R("#a3211f", 3, 80, 48, 12);
      R("#e95a4b", 6, 4, 42, 72);
      R("#d5352d", 9, 7, 36, 66);
      R("#f3e6cf", 14, 14, 26, 15);
      R("#cbb99a", 14, 26, 26, 3);
      R("#cbb99a", 17, 18, 20, 2);
      R("#cbb99a", 17, 22, 20, 2);
      R("#f3e6cf", 18, 46, 18, 13);
      R("#cbb99a", 18, 56, 18, 3);
      R("#1c2c47", 8, 76, 38, 9);
      R("#6ea4c9", 10, 77, 14, 3);
      R("#ffb02e", 15, 70, 24, 4);
      R("#ff5a5a", 5, 87, 8, 4);
      R("#ff5a5a", 41, 87, 8, 4);
      R("#ffe071", 21, 87, 12, 4);
    }),
    rickshaw: () => build(38, 54, ({ R, E }) => {
      R("#2b2540", 17, 0, 4, 11);
      R("#8d90a5", 8, 9, 22, 2);
      E("#e8d7b8", 19, 17, 7, 6);
      E("#3b2a22", 19, 13, 4, 5);
      R("#2b2540", 1, 30, 4, 18);
      R("#2b2540", 33, 30, 4, 18);
      R("#b81f5b", 5, 24, 28, 24);
      R("#e8457f", 7, 25, 24, 5);
      R("#8c1344", 5, 33, 28, 2);
      R("#8c1344", 5, 39, 28, 2);
      R("#ffb02e", 5, 46, 28, 4);
      R("#fff1cf", 9, 47, 3, 2);
      R("#fff1cf", 17, 47, 3, 2);
      R("#fff1cf", 25, 47, 3, 2);
    }),
    cow: () => build(48, 36, ({ R, E }) => {
      R("#d9ccb2", 12, 22, 5, 13);
      R("#d9ccb2", 33, 22, 5, 13);
      R("#f7efdd", 17, 23, 5, 12);
      R("#f7efdd", 28, 23, 5, 12);
      R("#4a362f", 12, 33, 5, 2); R("#4a362f", 17, 33, 5, 2);
      R("#4a362f", 28, 33, 5, 2); R("#4a362f", 33, 33, 5, 2);
      R("#f7efdd", 11, 8, 30, 17);
      E("#f7efdd", 27, 8, 5, 4);
      R("#d9ccb2", 11, 22, 30, 3);
      R("#7a5142", 20, 10, 9, 8);
      R("#7a5142", 33, 14, 7, 7);
      R("#f7efdd", 41, 9, 2, 12);
      R("#4a362f", 41, 20, 3, 5);
      R("#f7efdd", 3, 5, 11, 13);
      R("#e9a79b", 1, 13, 8, 6);
      R("#4a362f", 2, 15, 2, 2);
      R("#1a1430", 5, 8, 2, 3);
      R("#c9a15a", 4, 0, 2, 5);
      R("#c9a15a", 11, 0, 2, 5);
      R("#f7efdd", 13, 6, 5, 3);
      R("#ff8a1e", 12, 14, 4, 9);
      R("#ffce3d", 12, 16, 4, 2);
      R("#ffce3d", 12, 20, 4, 2);
      R("#d8242f", 7, 5, 3, 2);
    }),
    barricade: () => build(50, 28, ({ R }) => {
      R("#6f7390", 5, 3, 4, 25);
      R("#6f7390", 41, 3, 4, 25);
      R("#ffcb2e", 0, 3, 50, 9);
      R("#ffcb2e", 0, 16, 50, 7);
      for (let x = 0; x < 50; x += 12) {
        R("#d8242f", x, 3, 6, 9);
        R("#d8242f", x + 6 > 49 ? 44 : x + 6, 16, 6, 7);
      }
      R("#ff5a3c", 3, 0, 8, 4);
      R("#ff5a3c", 39, 0, 8, 4);
    }),
    pothole: () => build(46, 28, ({ E, R }) => {
      E("#3a3350", 23, 14, 22, 13);
      E("#8a829f", 23, 13, 21, 12);
      E("#241d3a", 23, 14, 18, 10);
      E("#110c20", 24, 16, 14, 7);
      R("#8a829f", 10, 22, 4, 2);
      R("#8a829f", 33, 4, 5, 2);
    }, { outline: false, shadow: false }),
    puddle: () => build(56, 32, ({ E, R }) => {
      E("#2c5f86", 28, 16, 27, 15);
      E("#3f86b5", 28, 15, 25, 13);
      E("#63aed6", 23, 13, 16, 7);
      R("#d4f2ff", 14, 10, 12, 2);
      R("#d4f2ff", 30, 18, 8, 2);
      R("#d4f2ff", 11, 14, 3, 1);
    }, { outline: false, shadow: false }),
    baraat: () => build(60, 54, (p) => {
      const { R, E } = p;
      figure(p, 2, 4, "#e8457f", "#ffce3d", "#f3e6cf");
      figure(p, 42, 2, "#7a4be0", "#ff8a1e", "#f3e6cf");
      figure(p, 22, 0, "#fff1cf", "#d8242f", "#ffce3d");
      figure(p, 10, 26, "#ff8a1e", "#e8457f", "#f3e6cf");
      figure(p, 34, 26, "#2f9460", "#ffce3d", "#f3e6cf");
      E("#b5541d", 18, 44, 8, 5);
      R("#fff1cf", 9, 41, 3, 7);
      R("#fff1cf", 24, 41, 3, 7);
      R("#ffce3d", 38, 40, 12, 3);
      E("#ffce3d", 52, 41, 4, 5);
    }),
    wrongway: () => build(42, 54, ({ R }) => {
      R("#2b2540", 1, 6, 5, 11);
      R("#2b2540", 36, 6, 5, 11);
      R("#2b2540", 18, 46, 6, 8);
      R("#1668c7", 4, 2, 34, 44);
      R("#3f97f2", 6, 4, 30, 24);
      R("#9fd0ff", 8, 5, 26, 3);
      R("#0e4a91", 6, 13, 30, 2);
      R("#0e4a91", 6, 20, 30, 2);
      R("#1c2c47", 8, 30, 26, 8);
      R("#9fd0ff", 10, 31, 9, 4);
      R("#0e4a91", 6, 40, 30, 8);
      R("#fffbe0", 7, 42, 8, 6);
      R("#fffbe0", 27, 42, 8, 6);
      R("#d8242f", 17, 42, 8, 4);
    }),
    vip0: () => vip(0),
    vip1: () => vip(1)
  };

  function figure({ R }, x, y, shirt, turban, pants) {
    R(pants, x + 4, y + 18, 3, 7);
    R(pants, x + 9, y + 18, 3, 7);
    R(shirt, x + 3, y + 9, 10, 10);
    R(shirt, x, y + 5, 3, 8);
    R(shirt, x + 13, y + 5, 3, 8);
    R("#c98a5a", x, y + 2, 3, 3);
    R("#c98a5a", x + 13, y + 2, 3, 3);
    R("#c98a5a", x + 5, y + 3, 6, 6);
    R(turban, x + 4, y, 8, 4);
    R("#1a1430", x + 6, y + 5, 1, 1);
    R("#1a1430", x + 9, y + 5, 1, 1);
  }

  function vip(f) {
    return build(46, 66, ({ R }) => {
      R("#2b2540", 0, 9, 46, 12);
      R("#2b2540", 0, 45, 46, 12);
      R("#f5f5f0", 3, 2, 40, 62);
      R("#d3d3d8", 3, 2, 40, 5);
      R("#1c2c47", 8, 9, 30, 8);
      R("#ffffff", 8, 17, 30, 23);
      R("#1c2c47", 8, 40, 30, 9);
      R("#7fa3c7", 10, 41, 11, 4);
      R("#d3d3d8", 14, 51, 18, 8);
      R("#fffbe0", 5, 58, 9, 5);
      R("#fffbe0", 32, 58, 9, 5);
      R("#8d90a5", 17, 60, 12, 4);
      R("#d8242f", 4, 52, 3, 6);
      R("#2b2540", 13, 26, 20, 6);
      R(f ? "#ff2e3f" : "#5c1220", 14, 27, 9, 4);
      R(f ? "#12255c" : "#3f86ff", 23, 27, 9, 4);
    });
  }

  // --- PICKUPS & UI -----------------------------------------------------------
  const ITEMS = {
    samosa: () => build(24, 20, ({ R, T }) => {
      T("#b0661a", 12, 0, 12, 19);
      T("#e89a35", 11, 1, 10, 17);
      T("#ffc566", 9, 5, 5, 10);
      R("#8f4d12", 3, 17, 19, 2);
      R("#b0661a", 14, 9, 2, 2);
      R("#b0661a", 10, 13, 2, 2);
    }),
    chai: () => build(22, 22, ({ R }) => {
      R("#dfeef2", 3, 2, 14, 19);
      R("#c9763a", 4, 7, 12, 13);
      R("#e9a366", 4, 6, 12, 3);
      R("#a65a26", 7, 10, 1, 9);
      R("#a65a26", 12, 10, 1, 9);
      R("#ffffff", 5, 4, 2, 13);
      R("#dfeef2", 17, 7, 4, 2);
      R("#dfeef2", 19, 8, 2, 7);
      R("#dfeef2", 17, 14, 4, 2);
    }),
    lassi: () => build(20, 24, ({ R, E }) => {
      R("#bb5a2c", 3, 8, 14, 10);
      R("#bb5a2c", 5, 18, 10, 5);
      R("#df8450", 4, 9, 4, 11);
      E("#fffdf2", 10, 7, 9, 5);
      E("#ffe9a8", 10, 6, 5, 2);
      R("#2f9460", 10, 2, 5, 3);
      R("#e8457f", 5, 4, 3, 2);
    }),
    mirchi: () => build(22, 22, ({ R }) => {
      R("#2f9460", 15, 0, 3, 5);
      R("#2f9460", 12, 4, 8, 3);
      R("#e01f2b", 12, 6, 8, 6);
      R("#e01f2b", 10, 10, 9, 5);
      R("#e01f2b", 6, 13, 10, 5);
      R("#b01020", 1, 17, 10, 3);
      R("#ff7a6b", 14, 7, 2, 5);
      R("#ff7a6b", 10, 13, 3, 2);
    })
  };

  // --- STREET SCENERY ---------------------------------------------------------
  const PEOPLE = [
    ["#ff8a1e", "#3b2a22", "#3f4d7a"], ["#7fd6ae", "#1a1430", "#4a4266"],
    ["#ffce3d", "#1a1430", "#7a5142"], ["#e8457f", "#3b2a22", "#e8457f"],
    ["#63aed6", "#8d90a5", "#f3e6cf"], ["#f3e6cf", "#1a1430", "#5a6b3f"]
  ];

  function person(i, wave) {
    const [shirt, hair, pants] = PEOPLE[i % PEOPLE.length];
    return build(16, 26, ({ R }) => {
      R(pants, 4, 17, 3, 8);
      R(pants, 9, 17, 3, 8);
      R(shirt, 3, 9, 10, 9);
      R(shirt, 1, 10, 2, 7);
      R("#c98a5a", 1, 16, 2, 2);
      if (wave) { R(shirt, 13, 5, 2, 6); R("#c98a5a", 13, 2, 2, 3); }
      else { R(shirt, 13, 10, 2, 7); R("#c98a5a", 13, 16, 2, 2); }
      R("#c98a5a", 5, 2, 6, 7);
      R(hair, 4, 0, 8, 3);
      R(hair, 4, 2, 1, 4);
      R("#1a1430", 6, 5, 1, 1);
      R("#1a1430", 9, 5, 1, 1);
    });
  }

  const PROPS = {
    tree: () => build(44, 44, ({ E, R }) => {
      E("#1f5a3c", 22, 24, 21, 19);
      E("#2f7d4d", 20, 20, 18, 16);
      E("#4ea261", 16, 15, 11, 9);
      R("#7cc474", 11, 10, 5, 2); R("#7cc474", 18, 14, 4, 2); R("#1f5a3c", 26, 26, 5, 2); R("#1f5a3c", 17, 30, 4, 2);
      R("#4ea261", 30, 19, 5, 2);
    }),
    stall: () => build(30, 44, ({ R }) => {
      for (let y = 0; y < 34; y += 8) { R("#f4632a", 0, y, 30, 4); R("#fff1cf", 0, y + 4, 30, 4); }
      R("#b93d1a", 0, 34, 30, 2);
      R("#7a5142", 2, 36, 26, 8);
      R("#e89a35", 5, 37, 5, 3); R("#e89a35", 12, 37, 5, 3); R("#c9763a", 20, 37, 5, 4);
    }),
    lamp: () => build(26, 8, ({ R }) => {
      R("#5d5a78", 0, 2, 20, 3);
      R("#5d5a78", 0, 0, 5, 8);
      R("#fff0a8", 17, 1, 9, 6);
    }),
    crate: () => build(20, 16, ({ R }) => {
      R("#9a6a3c", 0, 0, 20, 16); R("#7a5142", 0, 7, 20, 2);
      R("#e01f2b", 2, 2, 4, 4); R("#ff8a1e", 8, 2, 4, 4); R("#4ea261", 14, 2, 4, 4);
      R("#ff8a1e", 2, 10, 4, 4); R("#4ea261", 8, 10, 4, 4); R("#ffce3d", 14, 10, 4, 4);
    })
  };

  // Rooftop blocks: 150 x 150 world units, seen from above, shopfront edge on the left.
  const ROOFS = [
    ["#8f8799", "#a89fae", "#6d6580"], ["#b5674a", "#cf8463", "#8a4933"],
    ["#b08a63", "#cda87d", "#876746"], ["#9a5670", "#b9728a", "#733d54"],
    ["#e2d5bd", "#f5ecd9", "#b5a587"], null
  ];
  const AWNINGS = [
    ["#2f7de1", "#f3e6cf"], ["#2f9460", "#f3e6cf"], ["#e8457f", "#ffce3d"],
    ["#d8242f", "#ffce3d"], ["#f3e6cf", "#cbb99a"], null
  ];

  function roof(loc, v) {
    return build(150, 150, (p, ctx) => {
      const { R, E } = p;
      const pal = ROOFS[loc];
      if (!pal) { // India Gate lawns
        R("#4f9455", 0, 0, 150, 150);
        for (let i = 0; i < 150; i += 20) R("#59a05e", 0, i, 150, 10);
        R("#d8b787", 0, 62, 150, 16);
        R("#c2a071", 0, 76, 150, 2);
        const t = [[42, 26], [100, 32], [36, 116], [84, 112], [126, 108]];
        t.forEach(([x, y], i) => {
          if ((i + v) % 3 === 2) return;
          E("#1f5a3c", x + 2, y + 3, 17, 15); E("#2f7d4d", x, y, 15, 13); E("#4ea261", x - 4, y - 4, 8, 6);
        });
        return;
      }
      const [base, light, dark] = pal;
      R(base, 14, 0, 136, 150);
      R(light, 14, 0, 136, 5); R(light, 14, 0, 5, 150);
      R(dark, 14, 144, 136, 6); R(dark, 145, 0, 5, 150);
      const split = [70, 88, 58][v];
      R(dark, 14, split, 136, 5); R(light, 14, split + 5, 136, 4);
      if (loc === 4) { // Connaught Place colonnade
        R("#cbb99a", 0, 0, 22, 150);
        for (let y = 4; y < 150; y += 18) { E("#fffaf0", 11, y + 6, 8, 7); R("#b5a587", 5, y + 12, 12, 2); }
      } else {
        const [a, b] = AWNINGS[loc];
        for (let y = 0; y < 150; y += 10) R((y / 10) % 2 ? a : b, 0, y, 18, 10);
        R("#00000033", 14, 0, 4, 150);
        R(dark, 0, split, 18, 5);
      }
      // water tanks, AC units, laundry, skylight
      const tank = (x, y) => { E("#15111f", x, y, 10, 9); E("#3a3450", x - 1, y - 1, 8, 7); E("#575070", x - 3, y - 3, 3, 2); };
      const ac = (x, y) => { R("#d7dbe3", x, y, 16, 12); R("#8d90a5", x + 3, y + 3, 10, 6); R("#d7dbe3", x + 7, y + 3, 2, 6); };
      const wash = (x, y) => {
        R("#f3e6cf", x, y, 56, 1);
        ["#e8457f", "#63aed6", "#ffce3d", "#f3e6cf", "#7fd6ae"].forEach((c, i) => R(c, x + 3 + i * 11, y + 1, 8, 11 + (i % 2) * 3));
      };
      if (v === 0) { tank(44, 26); tank(66, 26); wash(62, 98); ac(116, 24); R(dark, 30, 108, 22, 22); R(light, 33, 111, 16, 16); }
      if (v === 1) { ac(34, 20); ac(34, 38); wash(72, 34); tank(120, 118); R(dark, 40, 108, 34, 24); R("#7fc6f5", 43, 111, 28, 18); R("#d4f2ff", 46, 113, 8, 14); }
      if (v === 2) { tank(124, 28); R(dark, 36, 16, 34, 24); R(light, 39, 19, 28, 18); wash(36, 86); ac(118, 104); ac(96, 104); E("#f5f5f0", 52, 124, 10, 8); E("#b9b9c5", 54, 125, 6, 5); }
      if (loc === 1) { E("#1f5a3c", 100, 128, 14, 12); E("#4ea261", 97, 125, 9, 8); }
      ctx.globalAlpha = 1;
    }, { outline: false, shadow: false });
  }

  function road(color, light, dark) {
    return build(244, 320, ({ R, E }) => {
      R(color, 0, 0, 244, 320);
      // deterministic speckle so the tile never changes between reloads
      let s = 7;
      const r = (n) => { s = (s * 16807) % 2147483647; return s % n; };
      for (let i = 0; i < 260; i++) R(i % 2 ? light : dark, r(242), r(318), 1 + r(3), 1 + r(2));
      R(dark, 26, 60, 34, 44); R(light, 26, 60, 34, 1);
      R(dark, 172, 214, 40, 30); R(light, 172, 214, 40, 1);
      E(dark, 122, 150, 11, 10); E(light, 122, 150, 9, 8); E(dark, 122, 150, 7, 6); R(light, 117, 149, 10, 2);
      [[96, 20], [99, 26], [97, 32], [101, 38], [105, 43], [206, 120], [203, 126], [207, 132], [204, 138]].forEach(([x, y]) => R(dark, x, y, 2, 7));
    }, { outline: false, shadow: false });
  }

  const ROADS = [
    ["#6a6380", "#777090", "#5a5370"], ["#6d6884", "#7b7694", "#5c5873"],
    ["#645d7c", "#716a8b", "#544e6b"], ["#5f5876", "#6d6685", "#504965"],
    ["#756d86", "#847c96", "#645c75"], ["#7a6f7f", "#8a7e8f", "#685e6d"]
  ];

  function glow(color) {
    const c = makeCanvas(128, 128);
    const x = c.getContext("2d");
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    return { c, w: 128, h: 128 };
  }

  function make(name) {
    const [kind, a, b] = name.split(":");
    if (kind === "scooter") return scooter(SCOOTER_PAINT[a] || SCOOTER_PAINT.chetak, b === "brake");
    if (kind === "bike") return bike();
    if (kind === "car") return car();
    if (kind === "person") return person(Number(a), b === "1");
    if (kind === "roof") return roof(Number(a), Number(b));
    if (kind === "road") return road(...ROADS[Number(a)]);
    if (kind === "glow") return glow(a);
    if (kind === "vip") return TRAFFIC.vip1();
    return (TRAFFIC[kind] || ITEMS[kind] || PROPS[kind])();
  }

  function get(name) {
    let s = cache.get(name);
    if (!s) { s = make(name); cache.set(name, s); }
    return s;
  }

  function draw(ctx, name, x, y, scale = 1) {
    const s = get(name);
    ctx.drawImage(s.c, x - (s.w * scale) / 2, y - (s.h * scale) / 2, s.w * scale, s.h * scale);
  }

  const urls = new Map();
  function url(name) {
    if (!urls.has(name)) urls.set(name, get(name).c.toDataURL());
    return urls.get(name);
  }

  // <img data-sprite="cow"> anywhere in the page gets its picture from here
  function hydrate(root = document) {
    root.querySelectorAll("img[data-sprite]").forEach((img) => { img.src = url(img.dataset.sprite); });
  }

  window.SamosaSprites = { get, draw, url, hydrate, PAD };
})();
