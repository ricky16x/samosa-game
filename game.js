// The Great Samosa Run: game rules, drawing and screens.
// World units: x = 0 is the middle of the road, y grows down the screen, 1 unit = 1 art pixel.
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const canvas = $("game");
  const ctx = canvas.getContext("2d");
  const snd = window.SamosaAudio;
  const art = window.SamosaSprites;
  const body = document.body;

  const LANES = [-78, 0, 78];
  const ROAD = 122; // half the road width
  const KERB = 8;
  const PATH = 28;
  const ROOF = 150;
  const SPAWN_Y = -90;
  const OVERTIME_AT = 4000;
  const NIGHT_EVERY = 1500;

  const LOCATIONS = [
    { min: 0, name: "Uttam Nagar", short: "Uttam Nagar", hindi: "उत्तम नगर", path: "#a79b9d", ground: "#3d3552" },
    { min: 500, name: "Janakpuri", short: "Janakpuri", hindi: "जनकपुरी", path: "#b3a08c", ground: "#43404f" },
    { min: 1000, name: "Rajouri Garden", short: "Rajouri", hindi: "राजौरी गार्डन", path: "#a6927f", ground: "#423a4c" },
    { min: 1600, name: "Karol Bagh", short: "Karol Bagh", hindi: "करोल बाग", path: "#a58a8f", ground: "#3e3049" },
    { min: 2300, name: "Connaught Place", short: "CP", hindi: "कनॉट प्लेस", path: "#c9bba4", ground: "#5b5362" },
    { min: 3200, name: "India Gate", short: "India Gate", hindi: "इंडिया गेट", path: "#cdb48d", ground: "#4f9455" }
  ];

  const RIDES = [
    { id: "chetak", name: "Chetak Classic", desc: "The trusty all-rounder", cost: 0 },
    { id: "rocket", name: "Delivery Rocket", desc: "Boost refills 35% faster", cost: 25 },
    { id: "auto", name: "Delhi Auto", desc: "Starts every run with a lassi shield", cost: 50 }
  ];

  const MISSIONS = [
    { id: "closeCalls", label: "Get 3 close calls", target: 3 },
    { id: "curbside", label: "Make 2 drops from the right lane", target: 2 },
    { id: "rajouri", label: "Reach Rajouri Garden", target: 1 },
    { id: "honk", label: "Honk 3 cows or rickshaws away", target: 3 },
    { id: "drops", label: "Make 4 drops in one run", target: 4 },
    { id: "smash", label: "Smash 3 things with mirchi or a car", target: 3 }
  ];

  // w/h are hit sizes. sf is how fast it comes at you compared with the road itself.
  const TRAFFIC = {
    bus: { w: 48, h: 86, sf: 0.68, name: "A DTC bus", tip: "Buses are long. Change lanes early." },
    auto: { w: 38, h: 48, sf: 0.78, name: "An auto", tip: "Look two vehicles ahead, not one." },
    rickshaw: { w: 34, h: 46, sf: 0.84, name: "A cycle rickshaw", tip: "Honk and rickshaws pull over." },
    cow: { w: 42, h: 32, sf: 0.96, name: "A cow", tip: "Honk and cows walk off the road." },
    pothole: { w: 38, h: 22, sf: 1, name: "A pothole", tip: "Potholes never move. You have to." },
    barricade: { w: 44, h: 24, sf: 1, name: "A police barricade", tip: "A lassi shield would have taken that hit." },
    puddle: { w: 46, h: 26, sf: 1, name: "A puddle", tip: "Puddles soak the box. Steer around them." },
    baraat: { w: 50, h: 46, sf: 0.9, name: "A baraat", tip: "A baraat always leaves one lane open." },
    vip: { w: 40, h: 58, sf: 1.38, name: "A VIP car", tip: "When a lane flashes red, get out of it." },
    wrongway: { w: 36, h: 46, sf: 1.45, name: "A wrong-side e-rickshaw", tip: "When a lane flashes red, get out of it." }
  };
  const COMMON = ["auto", "auto", "cow", "pothole", "bus", "rickshaw", "barricade", "puddle"];
  const POWER_SPRITE = { shield: "lassi", mirchi: "mirchi", bike: "bike", car: "car" };

  const C = { ink: "#1a1430", gold: "#ffb02e", orange: "#f4632a", mint: "#7fd6ae", red: "#ff5a5a", blue: "#4a9bff", cream: "#fff1cf", lilac: "#c3b0ff" };

  const rand = (a, b) => Math.random() * (b - a) + a;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const shuffled = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const fmt = (n) => Math.floor(n).toLocaleString("en-IN");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  // ===== Saved data. Storage can be blocked, full or corrupt, so nothing here may throw. =====
  function cookie(name) {
    try {
      const m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
      return m ? decodeURIComponent(m[1]) : null;
    } catch (e) { return null; }
  }
  function load(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function save(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* play on without saving */ } }
  function loadJSON(key) { try { return JSON.parse(load(key)); } catch (e) { return null; } }
  const whole = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };
  // Best and bank are mirrored in a cookie because some phone browsers clear localStorage
  const loadNumber = (key) => Math.max(whole(load(key)), whole(cookie(key)));
  function saveNumber(key, value) {
    save(key, value);
    document.cookie = `${key}=${value}; max-age=31536000; path=/; SameSite=Lax`;
  }

  let best = loadNumber("samosaBest");
  let bank = loadNumber("samosaBank");
  const savedRides = loadJSON("samosaUnlocked");
  const owned = new Set(["chetak", ...(Array.isArray(savedRides) ? savedRides : [])].filter((id) => RIDES.some((r) => r.id === id)));
  let ride = owned.has(load("samosaRide")) ? load("samosaRide") : "chetak";
  let musicOn = load("samosaMusic") !== "off";
  let sfxOn = load("samosaSfx") !== "off";

  function cleanEntries(list) {
    if (!Array.isArray(list)) return [];
    return list.filter((e) => e && typeof e === "object").map((e) => ({
      tag: String(e.tag || "DEL").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3) || "DEL",
      score: whole(e.score),
      deliveries: whole(e.deliveries)
    })).sort((a, b) => b.score - a.score).slice(0, 10);
  }
  let localRanks = cleanEntries(loadJSON("samosaRanks"));

  // ===== Run state =====
  let state = "menu";
  let W = 360, H = 640, scale = 1, dpr = 1, hudUnits = 0;
  let needsPaint = true;

  let score, peak, deliveries, samosas, bestCombo, combo, comboTimer, heat, boost, hornWait, elapsed, nextDrop;
  let dist, speed, spawnTimer, itemTimer, eventTimer, pendingEvent, pendingFor, night, dark, rain, fog, overtime;
  let loc, gate, player, things, items, warnings, drop, parcels, wrecks, bits, popups;
  let shake, freeze, honkRing, lastHit, saved, beatBest, queued, boostLock, flash;
  let mission, missionCount = 0, missionDone = false;
  let coach = null, coachTimer = 0, toastTimer = 0, overAt = 0;

  function reset() {
    score = peak = deliveries = samosas = elapsed = 0;
    bestCombo = combo = 1;
    comboTimer = hornWait = shake = freeze = honkRing = dark = rain = fog = flash = 0;
    heat = boost = 100;
    nextDrop = 12;
    dist = 0;
    speed = 240;
    spawnTimer = 0.6; itemTimer = 1.6; eventTimer = 12;
    pendingEvent = null; pendingFor = 0;
    night = overtime = saved = beatBest = boostLock = false;
    loc = 0;
    gate = drop = lastHit = null;
    queued = 0;
    things = []; items = []; warnings = []; parcels = []; wrecks = []; bits = []; popups = [];
    missionCount = 0;
    player = { lane: 1, x: 0, vx: 0, y: 0, tilt: 0, squash: 0, invuln: 0, mirchi: 0, shield: ride === "auto", vehicle: "scooter", metres: 0, slip: 0 };
    player.y = home();
  }

  // ===== Screen size =====
  const padUnits = () => (parseFloat(getComputedStyle(body).getPropertyValue("--pad-h")) || 0) / scale;
  let pad = 0;
  const home = () => H - pad - 112; // where the rider sits on screen

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const vw = window.innerWidth, vh = window.innerHeight;
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    scale = Math.min(vw / 360, vh / 640);
    W = vw / scale;
    H = vh / scale;
    pad = padUnits();
    // The phone HUD covers the top of the road, so warnings are drawn below it
    const sidePanels = window.matchMedia("(min-width:960px) and (min-height:560px), (min-width:640px) and (max-height:559px)").matches;
    hudUnits = sidePanels ? 14 : 140 / scale;
    if (player) player.y = home();
    needsPaint = true;
  }
  window.addEventListener("resize", resize);

  function setTouch(on) {
    if (body.classList.contains("touch") === on) return;
    body.classList.toggle("touch", on);
    resize();
    if (coach) showCoachStep();
  }
  if (window.matchMedia("(pointer: coarse)").matches) body.classList.add("touch");
  const root = document.documentElement;
  if (!root.requestFullscreen && !root.webkitRequestFullscreen) body.classList.add("no-full");
  resize();

  // ===== Messages =====
  const isTouch = () => body.classList.contains("touch");
  function haptic(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* not supported */ } }
  function toast(text, seconds = 1.5) {
    $("toast").textContent = text;
    $("toast").classList.add("show");
    toastTimer = seconds;
  }
  function hideToast() { toastTimer = 0; $("toast").classList.remove("show"); }
  function bubble(text, seconds) {
    $("coach").textContent = text;
    $("coach").hidden = false;
    coachTimer = seconds;
  }
  function hideBubble() {
    $("coach").hidden = true;
    coachTimer = 0;
    document.querySelectorAll(".pad .hint").forEach((b) => b.classList.remove("hint"));
  }
  function popup(x, y, text, color = C.gold) {
    // stack instead of printing on top of a message that just appeared
    while (popups.some((p) => p.life > 0.6 && Math.abs(p.y - y) < 20 && Math.abs(p.x - x) < 90)) y -= 20;
    popups.push({ x, y, text, color, life: 1 });
  }
  function burst(x, y, colors, n, power = 110) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(0.3, 1) * power;
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, size: rand(2.5, 5), life: rand(0.3, 0.6), color: pick(colors) });
    }
    if (bits.length > 120) bits.splice(0, bits.length - 120);
  }

  // ===== Missions stay the same until you finish them =====
  function setMission(m) {
    mission = m;
    missionDone = false;
    missionCount = 0;
    save("samosaMission", m.id);
    $("menuMission").textContent = m.label;
  }
  function freshMission() {
    if (missionDone) setMission(pick(MISSIONS.filter((m) => m.id !== mission.id)));
  }
  setMission(MISSIONS.find((m) => m.id === load("samosaMission")) || MISSIONS[0]);

  const missionText = () => missionDone ? "Done! +25 samosas" : mission.target > 1 ? `${mission.label} (${missionCount}/${mission.target})` : mission.label;

  function advance(id) {
    if (missionDone || mission.id !== id) return;
    missionCount++;
    if (missionCount < mission.target) return;
    missionDone = true;
    addBank(25);
    addScore(100);
    toast("Mission done! +25 samosas", 2.2);
    burst(player.x, player.y, [C.gold, C.mint, C.cream], 22, 190);
    snd.playDeliver();
  }

  function addScore(n) { score += n; if (score > peak) peak = score; }
  function addBank(n) { bank += n; samosas += n; saveNumber("samosaBank", bank); syncBank(); }
  function syncBank() {
    document.querySelectorAll(".bank").forEach((el) => { el.textContent = fmt(bank); });
    $("best").textContent = fmt(best);
  }

  // ===== HUD. Only touches the page when a value really changed. =====
  $("routeStops").append(...LOCATIONS.map((l) => {
    const li = document.createElement("li"), s = document.createElement("span");
    s.textContent = l.short;
    li.append(s);
    return li;
  }));
  const shown = {};
  function put(key, value, apply) { if (shown[key] !== value) { shown[key] = value; apply(value); } }
  const text = (id, v) => put(id, v, () => { $(id).textContent = v; });
  const fill = (id, axis, v) => put(id, v.toFixed(2), (s) => { $(id).style.transform = `scale${axis}(${s})`; });

  function updateHud() {
    text("score", fmt(score));
    put("combo", combo, (c) => { $("combo").hidden = c < 2; $("combo").textContent = `${c}x`; });

    const level = heat > 55 ? "hot" : heat > 25 ? "warm" : "cold";
    put("heatLevel", level, (l) => {
      $("heat").dataset.level = l;
      $("heatLabel").textContent = { hot: "Piping hot", warm: "Cooling", cold: "Grab chai!" }[l];
    });
    fill("heatFill", "X", clamp(heat / 100, 0, 1));

    // Stops are evenly spaced on the line, so fill each leg by its own progress
    const here = LOCATIONS[loc], next = LOCATIONS[loc + 1];
    const leg = next ? clamp((score - here.min) / (next.min - here.min), 0, 1) : 0;
    put("route", ((loc + leg) / (LOCATIONS.length - 1)).toFixed(3), (v) => $("routeStops").style.setProperty("--p", v));
    put("stop", loc, (n) => [...$("routeStops").children].forEach((li, i) => {
      li.classList.toggle("done", i < n);
      li.classList.toggle("here", i === n);
    }));
    text("routeName", overtime ? "Overtime" : here.short);
    text("hudMission", missionText());

    const live = !!drop && !drop.done;
    const wait = Math.max(0, nextDrop - elapsed);
    put("dropNow", live, (v) => $("dropChip").classList.toggle("now", v));
    text("dropText", live ? "Right lane!" : drop ? "Delivered" : wait > 0 ? `${Math.ceil(wait)}s` : "Coming up");
    fill("dropFill", "X", live ? 1 : drop ? 0 : clamp(1 - wait / 14, 0, 1));

    fill("boostFill", "Y", clamp(boost / 100, 0, 1));
    put("boostBtn", `${boostLock || boost < 4}|${input.boost && !boostLock}`, () => {
      $("boostBtn").classList.toggle("spent", boostLock || boost < 4);
      $("boostBtn").classList.toggle("active", input.boost && !boostLock);
    });
    put("keyBoost", Math.round(boost), (v) => $("hud").style.setProperty("--boost", v / 100));
    fill("hornFill", "Y", clamp(1 - hornWait / 2.2, 0, 1));

    const on = [];
    if (night) on.push(["night", "Night pays double"]);
    if (player.shield) on.push(["shield", "Shield"]);
    if (player.mirchi > 0) on.push(["mirchi", `Smash ${Math.ceil(player.mirchi)}s`]);
    if (player.vehicle !== "scooter") on.push([player.vehicle, `${Math.ceil(player.metres)} m`]);
    put("powers", on.join(), () => $("powers").replaceChildren(...on.map(([k, label]) => {
      const chip = document.createElement("span"), img = new Image();
      chip.className = `power ${k}`;
      if (!POWER_SPRITE[k]) { chip.append(label); return chip; }
      img.src = art.url(POWER_SPRITE[k]);
      img.alt = "";
      chip.append(img, label);
      return chip;
    })));
  }

  // ===== Screens =====
  function setState(next) {
    state = next;
    body.dataset.state = next;
    $("menuScreen").hidden = next !== "menu";
    $("pauseScreen").hidden = next !== "paused";
    $("overScreen").hidden = next !== "over";
    needsPaint = true;
    snd.setState(next === "playing" || next === "paused", next === "paused");
  }
  const focus = (id) => $(id).focus({ preventScroll: true, focusVisible: false });

  function start() {
    recordBest();
    freshMission();
    snd.init();
    clearInput();
    reset();
    hideToast();
    hideBubble();
    if (document.activeElement) document.activeElement.blur();
    setState("playing");
    last = performance.now();
    coach = null;
    if (load("samosaCoach") !== "done") startCoach();
    else bubble(`Mission: ${mission.label}`, 3);
    updateHud();
    snd.playRandomDelhiHorn(0.65);
  }

  function recordBest() {
    if (saved || Math.floor(score) <= best) return;
    best = Math.floor(score);
    beatBest = true;
    saveNumber("samosaBest", best);
    syncBank();
  }

  function finish() {
    if (state !== "playing") return;
    recordBest();
    const record = beatBest;
    saved = true;
    clearInput();
    hideToast();
    hideBubble();
    coach = null;
    haptic([120, 40, 120]);
    overAt = performance.now();

    const by = lastHit && elapsed - lastHit.at < 0.2 ? TRAFFIC[lastHit.type] : null;
    $("overTitle").textContent = record ? "New best!" : by ? "Samosas down!" : "Gone cold!";
    $("overText").textContent = by
      ? `${by.name} ended your run in ${LOCATIONS[loc].name}. ${by.tip}`
      : `Your samosas went cold in ${LOCATIONS[loc].name}. Chai and deliveries warm them up.`;
    $("finalScore").textContent = fmt(score);
    $("finalBest").textContent = record ? "Your highest score so far" : `${fmt(best - Math.floor(score))} short of your best, ${fmt(best)}`;
    if (!record && Math.floor(score) >= best) $("finalBest").textContent = "Level with your best";
    $("statDel").textContent = deliveries;
    $("statSam").textContent = samosas;
    $("statCombo").textContent = `${bestCombo}x`;
    $("overArt").hidden = !record;
    $("overMission").textContent = missionDone ? "Mission done! 25 samosas added to your garage." : `Mission: ${missionText()}`;
    $("tagInput").value = load("samosaTag") || "";
    $("tagInput").disabled = $("saveScoreBtn").disabled = false;
    $("saveScoreBtn").textContent = "Save score";
    setState("over");
    snd.playFinish(record);
    setTimeout(() => { if (state === "over" && !document.querySelector("dialog[open]") && document.activeElement !== $("tagInput")) focus("againBtn"); }, 700);
  }

  function pause() {
    if (state !== "playing") return;
    clearInput();
    hideToast();
    $("pauseText").textContent = `${fmt(score)} points in ${LOCATIONS[loc].name}`;
    $("pauseMission").textContent = missionText();
    setState("paused");
    focus("resumeBtn");
  }
  function resume() {
    if (state !== "paused") return;
    clearInput();
    snd.init();
    document.activeElement.blur();
    setState("playing");
    last = performance.now();
  }
  function quit() {
    recordBest();
    saved = true;
    coach = null;
    hideToast();
    hideBubble();
    freshMission();
    setState("menu");
    focus("startBtn");
  }

  // ===== First ride: learn by doing, one thing at a time =====
  const COACH = [
    { touch: "Swipe or tap to change lanes", keys: "Press ← and → to change lanes", hints: ["leftBtn", "rightBtn"] },
    { touch: "Cow ahead! Tap Honk and it moves", keys: "Cow ahead! Press H to honk", hints: ["hornBtn"] },
    { touch: "Hold Boost to go faster", keys: "Hold Space to boost", hints: ["boostBtn"] },
    { touch: "Grab chai to keep samosas hot", keys: "Grab chai to keep the samosas hot", hints: [] }
  ];
  function startCoach() { coach = { step: 0, n: 0, t: 0 }; showCoachStep(); }
  function showCoachStep() {
    hideBubble();
    const s = COACH[coach.step];
    bubble(isTouch() ? s.touch : s.keys, Infinity);
    s.hints.forEach((id) => $(id).classList.add("hint"));
  }
  function nextCoachStep() {
    coach.step++;
    coach.n = coach.t = 0;
    snd.playPickup("samosa");
    if (coach.step < COACH.length) return showCoachStep();
    coach = null;
    save("samosaCoach", "done");
    hideBubble();
    bubble("Right lane pays extra at a drop. Go!", 4.5);
    spawnTimer = 0.8;
    itemTimer = 2;
    eventTimer = 14;
  }
  function coachDid(step, amount = 1, need = 1) {
    if (!coach || coach.step !== step) return;
    coach.n += amount;
    if (coach.n >= need) nextCoachStep();
  }
  function updateCoach(dt) {
    coach.t += dt;
    if (coach.step === 1 && !things.some((o) => o.type === "cow" && !o.run && o.y < player.y)) addThing("cow", player.lane);
    if (coach.step === 3 && !items.some((i) => i.type === "chai" && i.y < player.y)) addItem("chai", (player.lane + 1) % 3);
    if (coach.t > 20) nextCoachStep(); // never trap anybody in the lesson
  }

  // ===== Steering, horn =====
  function move(dir) {
    if (state !== "playing") return;
    const to = clamp(player.lane + dir, 0, 2);
    const left = LANES[player.lane] - player.x;
    // Reversing is instant; a second step in the same direction waits until this one is half done
    if (Math.abs(left) > 36 && Math.sign(left) === dir) { queued = dir; return; }
    queued = 0;
    if (to === player.lane) return;
    player.lane = to;
    player.squash = 0.28;
    haptic(12);
    burst(player.x, player.y + 22, ["#c9bda8"], 4, 50);
    snd.playLaneSnap(dir);
    coachDid(0, 1, 2);
  }

  function honk() {
    if (state !== "playing" || hornWait > 0) return;
    hornWait = 2.2;
    honkRing = 0.5;
    haptic([20, 30, 20]);
    snd.playHonk();
    let n = 0;
    for (const o of things) {
      if ((o.type !== "cow" && o.type !== "rickshaw") || o.run || o.lane !== player.lane || o.y > player.y || o.y < player.y - 480) continue;
      sendOff(o);
      advance("honk");
      n++;
    }
    if (!n) return;
    addScore(15 * n);
    popup(player.x, player.y - 54, `Side de bhai! +${15 * n}`, C.mint);
    coachDid(1);
  }

  // Walks off the road, towards the side with fewer things in the way
  function sendOff(o) {
    const busy = (lane) => things.some((t) => t !== o && !t.run && t.lane === lane && Math.abs(t.y - o.y) < 80);
    o.run = o.lane === 0 ? -1 : o.lane === 2 ? 1 : busy(0) ? 1 : busy(2) ? -1 : Math.random() < 0.5 ? -1 : 1;
  }

  // ===== Traffic: there is always a way through =====
  const baseSpeed = () => 240 + Math.min(310, peak * 0.085);

  // `n` can join the road if it never overlaps anything in its own lane and never helps block all
  // three lanes at once. Everything moves in proportion to the road, so distance / sf says how much
  // road is left before it meets the rider, whatever the speed does later.
  function fits(n, others) {
    const room = Math.max(baseSpeed(), speed) * 0.5 + 50;
    const reach = (o) => [(player.y - o.y - o.h / 2 - 15) / o.sf, (player.y - o.y + o.h / 2 + 15) / o.sf];
    const [from, to] = reach(n);
    const blocked = new Set();
    for (const o of others) {
      if (o.run || o === n) continue;
      if (o.lane === n.lane) {
        const [back, front] = n.y <= o.y ? [n, o] : [o, n];
        const space = (n.h + o.h) / 2 + 16;
        const end = H + 60;
        if (front.y - back.y < space) return false;
        if (front.y + front.sf * ((end - back.y) / back.sf) - end < space) return false;
      } else if (n.solid && o.solid) {
        const [a, b] = reach(o);
        if (a < to + room && b > from - room) blocked.add(o.lane);
      }
    }
    return blocked.size < 2 && (!n.solid || passable([...others, n], reach));
  }

  // Looks for an actual route from the rider's lane past everything that is on the road, one lane
  // change at a time. This catches chains of vehicles that are each fine but together leave no way out.
  function passable(list, reach) {
    const CELL = 12;
    const change = Math.ceil((Math.max(baseSpeed(), speed) * 0.32) / CELL);
    const spans = list.filter((o) => o.solid && !o.run && !o.hit).map((o) => [o.lane, ...reach(o)]).filter((s) => s[2] > 0);
    const end = Math.ceil(Math.max(0, ...spans.map((s) => s[2])) / CELL) + 1;
    const shut = LANES.map(() => new Uint8Array(end + change + 2));
    for (const [lane, from, to] of spans) shut[lane].fill(1, Math.max(0, Math.floor((from - 14) / CELL)), Math.ceil((to + 14) / CELL));
    const open = LANES.map(() => new Uint8Array(end + change + 2));
    // Already stuck behind something (slow reaction, not our fault): judge the road from any free lane
    const here = shut[player.lane][0] ? [0, 1, 2] : [player.lane];
    for (const lane of here) open[lane][0] = 1;
    const settling = Math.ceil((Math.abs(LANES[player.lane] - player.x) / 78) * change) + 1;
    for (let d = 0; d < end; d++) {
      for (let lane = 0; lane < 3; lane++) {
        if (!open[lane][d] || shut[lane][d]) continue;
        open[lane][d + 1] = 1;
        for (const to of [lane - 1, lane + 1]) {
          if (to < 0 || to > 2 || d < settling) continue;
          let clear = true;
          for (let q = d; clear && q <= d + change; q++) clear = !shut[lane][q] && !shut[to][q];
          if (clear) open[to][d + change] = 1;
        }
      }
    }
    return [0, 1, 2].some((lane) => open[lane].subarray(end).some((v, i) => v && !shut[lane][end + i]));
  }
  const everything = () => [...things, ...items, ...warnings, ...(drop ? [drop] : [])];

  // Things fixed to the road would stay hidden below the overhead sign all the way down
  const underSign = (o) => o.sf === 1 && gate && Math.abs(o.y - gate.y) < 75;

  function makeThing(type, lane, y = SPAWN_Y) {
    const t = TRAFFIC[type];
    return { type, lane, x: LANES[lane], y, w: t.w, h: t.h, sf: t.sf, solid: true, phase: rand(0, 6), hit: false, near: false, passed: false, run: 0 };
  }
  function addThing(type, lane) {
    const o = makeThing(type, lane);
    if (underSign(o) || !fits(o, everything())) return false;
    things.push(o);
    return true;
  }
  function addItem(type, lane) {
    const it = { type, lane, x: LANES[lane], y: -40, h: 34, sf: 1, solid: false, phase: rand(0, 6) };
    if (underSign(it) || !fits(it, everything())) return false;
    items.push(it);
    return true;
  }

  function spawnTraffic() {
    const type = pick(COMMON);
    // Keep the right lane free for a drop that is about to appear
    const lanes = !drop && nextDrop - elapsed < 1.5 ? [0, 1] : [0, 1, 2];
    return shuffled(lanes).some((lane) => addThing(type, lane));
  }

  function spawnPickup() {
    const r = Math.random();
    let type = "samosa";
    if (heat < 35 && !items.some((i) => i.type === "chai")) type = "chai"; // a fighting chance
    else if (r < 0.13) type = player.vehicle === "scooter" ? pick(["bike", "car"]) : "samosa";
    else if (r < 0.24) type = "lassi";
    else if (r < 0.33) type = "mirchi";
    else if (r < 0.58) type = "chai";
    return shuffled([0, 1, 2]).some((lane) => addItem(type, lane));
  }

  // Events wait for a gap, and normal traffic holds back until they fit
  function tryEvent(type) {
    if (type === "baraat") {
      for (const open of shuffled([0, 1, 2])) {
        const [a, b] = [0, 1, 2].filter((l) => l !== open).map((l) => makeThing("baraat", l));
        const all = everything();
        if (!fits(a, all) || !fits(b, [...all, a])) continue;
        things.push(a, b);
        toast("Baraat ahead! Take the open lane");
        snd.playRandomDelhiHorn(0.9);
        return true;
      }
      return false;
    }
    if (type === "puddle") {
      const n = shuffled([0, 1, 2]).filter((l) => addThing("puddle", l)).length;
      if (n) toast("Waterlogged road ahead");
      return n > 0;
    }
    for (const lane of shuffled([0, 1, 2])) {
      const w = Object.assign(makeThing(type, lane), { t: 1.3 });
      w.y = SPAWN_Y - w.t * speed * w.sf;
      if (!fits(w, everything())) continue;
      warnings.push(w);
      toast(type === "vip" ? "VIP convoy! Clear the lane" : "Wrong-side e-rickshaw!");
      if (type === "vip") snd.playSiren(); else snd.playRandomDelhiHorn(0.95);
      return true;
    }
    return false;
  }

  function updateSpawns(dt, boosting) {
    for (const w of warnings) {
      w.t -= dt;
      w.y = SPAWN_Y - Math.max(0, w.t) * speed * w.sf;
      if (w.t <= 0) things.push(Object.assign(w, { y: SPAWN_Y }));
    }
    warnings = warnings.filter((w) => w.t > 0);

    eventTimer -= dt;
    if (eventTimer <= 0 && !pendingEvent && (drop || nextDrop - elapsed > 1.5)) {
      const r = Math.random();
      pendingEvent = r < 0.35 ? "baraat" : r < 0.6 ? "vip" : r < 0.82 ? "wrongway" : "puddle";
      pendingFor = 0;
      eventTimer = rand(10, 15);
    }
    if (pendingEvent) {
      pendingFor += dt;
      if (tryEvent(pendingEvent) || pendingFor > 5) pendingEvent = null;
    } else {
      spawnTimer -= dt * (boosting ? 1.25 : 1);
      if (spawnTimer <= 0) {
        const ok = spawnTraffic();
        if (ok && peak > 650 && Math.random() < 0.28) spawnTraffic();
        spawnTimer = ok ? Math.max(0.32, rand(0.92, 1.32) - peak * 0.00022) : 0.12;
      }
    }

    itemTimer -= dt;
    if (itemTimer <= 0) itemTimer = spawnPickup() ? rand(1.5, 2.5) : 0.2;
  }

  // ===== Hits and pickups =====
  function wreck(o, power) {
    o.hit = true;
    if (o.type === "pothole" || o.type === "puddle") return;
    if (o.type === "cow" || o.type === "baraat") { if (!o.run) o.run = o.x < player.x || (o.x === player.x && Math.random() < 0.5) ? -1 : 1; return; }
    const side = Math.sign(o.x - player.x) || pick([-1, 1]);
    wrecks.push({ type: o.type, x: o.x, y: o.y, vx: side * rand(120, 220) * power, vy: -rand(120, 240) * power, spin: side * rand(3, 8) * power, a: 0, life: 0.8 });
    o.gone = true;
  }

  function collide(o) {
    if (o.hit) return;
    const strong = player.mirchi > 0 || player.vehicle === "car";
    if (o.type === "puddle") {
      o.hit = true;
      burst(player.x, player.y + 12, [C.blue, "#a9d4ff"], 14, 110);
      if (strong || player.invuln > 0) return;
      player.slip = 0.65;
      heat = Math.max(0, heat - 12);
      score = Math.max(0, score - 35);
      lastHit = { type: o.type, at: elapsed };
      shake = 0.18;
      haptic(60);
      popup(player.x, player.y - 46, "Soggy box! -12 heat", "#a9d4ff");
      snd.playCrash();
      return;
    }
    if (strong) {
      addScore(45);
      shake = 0.14;
      freeze = 0.03;
      haptic(25);
      popup(o.x, o.y - 20, "Smash! +45", C.mint);
      burst(o.x, o.y, [C.gold, C.orange, C.cream], 14, 180);
      wreck(o, 1.6);
      advance("smash");
      snd.playNearMiss(combo);
      return;
    }
    if (player.invuln > 0) { o.hit = true; return; } // ride through, nothing used up
    if (player.shield) {
      player.shield = false;
      player.invuln = 1.2;
      shake = 0.2;
      freeze = 0.05;
      haptic([30, 30]);
      popup(player.x, player.y - 46, "Lassi shield saved you", C.cream);
      burst(player.x, player.y, [C.cream, "#ffffff"], 16, 170);
      wreck(o, 1);
      snd.playShield();
      return;
    }
    player.invuln = 1.4;
    heat = Math.max(0, heat - 26);
    lastHit = { type: o.type, at: elapsed };
    combo = 1;
    comboTimer = 0;
    shake = 0.34;
    freeze = 0.08;
    flash = 1;
    haptic([90, 40, 90]);
    popup(player.x, player.y - 46, "-26 heat", C.red);
    for (let i = 0; i < 3; i++) wrecks.push({ type: "samosa", x: player.x, y: player.y, vx: rand(-160, 160), vy: rand(-220, -60), spin: rand(-9, 9), a: 0, life: 0.8 });
    burst(player.x, player.y, [C.gold, C.orange], 12, 150);
    wreck(o, 0.8);
    snd.playCrash();
  }

  function collect(it) {
    it.gone = true;
    const mult = night ? 2 : 1;
    let msg, color = C.gold;
    haptic(18);
    if (it.type === "chai") {
      heat = Math.min(100, heat + 30);
      boost = Math.min(100, boost + 40);
      addScore(30 * mult);
      msg = "Chai! +30 heat";
      coachDid(3);
    } else if (it.type === "lassi") {
      player.shield = true;
      addScore(30 * mult);
      msg = "Lassi shield!";
      color = C.cream;
      snd.playShield();
    } else if (it.type === "mirchi") {
      player.mirchi = 4.2;
      addScore(60 * mult);
      msg = "Mirchi! Smash everything";
      color = C.mint;
    } else if (it.type === "bike" || it.type === "car") {
      player.vehicle = it.type;
      player.metres = 100;
      player.invuln = Math.max(player.invuln, 1); // time to get used to the new speed
      player.squash = 0.5;
      addScore(50 * mult);
      msg = it.type === "bike" ? "Sports bike! 100 m" : "Armoured car! 100 m";
      color = "#9cc8ff";
    } else {
      const pts = 15 * combo * mult;
      addScore(pts);
      addBank(1);
      msg = `+${pts}`;
    }
    popup(it.x, player.y - 46, msg, color);
    burst(it.x, it.y, [C.cream, color], 9, 100);
    if (it.type !== "lassi") snd.playPickup(it.type);
  }

  function closeCall(o) {
    o.near = true;
    combo = Math.min(8, combo + 1);
    bestCombo = Math.max(bestCombo, combo);
    comboTimer = 3.2;
    boost = Math.min(100, boost + 12);
    const pts = 12 * combo * (night ? 2 : 1);
    addScore(pts);
    popup(player.x, player.y - 46, `Close call! +${pts}`, C.gold);
    advance("closeCalls");
    snd.playNearMiss(combo);
  }

  function deliver() {
    drop.done = true;
    deliveries++;
    const kerb = player.lane === 2;
    const pts = (80 + (kerb ? 25 : 0)) * (night ? 2 : 1);
    addScore(pts);
    addBank(kerb ? 5 : 3);
    heat = Math.min(100, heat + 14);
    nextDrop = elapsed + 14;
    haptic(40);
    parcels.push({ x: player.x, y: player.y, t: 0 });
    popup(player.x, player.y - 46, kerb ? `Right lane drop! +${pts}` : `Delivered! +${pts}`, C.mint);
    advance("drops");
    if (kerb) advance("curbside");
    snd.playDeliver();
  }

  // ===== One step of the game =====
  function update(dt) {
    if (freeze > 0) { freeze -= dt; return; }
    const teaching = !!coach;
    if (!teaching) elapsed += dt;
    clock += dt;
    hornWait = Math.max(0, hornWait - dt);
    honkRing = Math.max(0, honkRing - dt);
    flash = Math.max(0, flash - dt * 2.5);
    shake = Math.max(0, shake - dt);

    // Speed and boost
    const turbo = player.mirchi > 0 || player.vehicle !== "scooter";
    const wantsBoost = input.boost && !boostLock;
    const boosting = turbo || wantsBoost;
    const braking = input.brake && !boosting;
    if (wantsBoost && !turbo) {
      boost -= dt * 36;
      coachDid(2, dt, 0.7);
      if (boost <= 0) { boost = 0; boostLock = true; } // let go, then press again
    } else boost = Math.min(100, boost + dt * (ride === "rocket" ? 18 : 13));
    player.mirchi = Math.max(0, player.mirchi - dt);
    const goal = baseSpeed() * (player.vehicle === "bike" ? 1.55 : boosting ? 1.42 : braking ? 0.68 : 1);
    speed += (goal - speed) * Math.min(1, dt * 8);
    const step = speed * dt;
    dist += step;
    snd.updateEngine((speed - 180) / 400, boosting);

    if (player.vehicle !== "scooter" && (player.metres -= step * 0.095) <= 0) {
      player.vehicle = "scooter";
      player.metres = 0;
      player.invuln = 1.1;
      popup(player.x, player.y - 46, "Back on the scooter", C.cream);
    }

    // Score, heat, combo
    if (!teaching) {
      addScore(dt * (boosting ? 7 : 3) * (1 + (combo - 1) * 0.15) * (night ? 2 : 1));
      heat = Math.max(0, heat - dt * (boosting ? 0.65 : 1.05));
    }
    if (comboTimer > 0 && (comboTimer -= dt) <= 0) combo = 1;

    // Night, overtime and districts follow your peak score, so a puddle can't undo them
    const isNight = Math.floor(peak / NIGHT_EVERY) % 2 === 1;
    if (isNight !== night) {
      night = isNight;
      toast(night ? "Night shift: everything pays double" : "Morning rush", 2);
    }
    dark += clamp((night ? 1 : 0) - dark, -dt * 0.6, dt * 0.6);
    rain += clamp((loc === 2 ? 1 : 0) - rain, -dt * 0.5, dt * 0.5);
    fog += clamp((loc >= 4 ? 1 : 0) - fog, -dt * 0.4, dt * 0.4);
    if (!overtime && peak >= OVERTIME_AT) {
      overtime = true;
      toast("Full route done! You're on overtime", 2.4);
      snd.playDeliver();
    }
    if (!gate && loc + 1 < LOCATIONS.length && peak >= LOCATIONS[loc + 1].min) {
      const g = { y: -60, to: loc + 1 };
      if (![...things, ...items].some((o) => o.sf === 1 && Math.abs(o.y - g.y) < 75)) gate = g;
    }
    if (gate) {
      gate.y += step;
      if (loc !== gate.to && gate.y > player.y) {
        loc = gate.to;
        if (loc === 2) advance("rajouri");
        snd.playDeliver();
      }
      if (gate.y > H + 60) gate = null;
    }

    // Deliveries
    if (!drop && !teaching && elapsed >= nextDrop) {
      const d = { lane: 2, y: -110, h: 150, sf: 1, solid: false, done: false };
      if (fits(d, everything())) drop = d;
    }
    if (drop) {
      drop.y += step;
      if (!drop.done && drop.y >= player.y) deliver();
      if (drop.y > H + 120) drop = null;
    }

    // Rider
    const target = LANES[player.lane];
    for (let i = 0; i < 2; i++) { // two half steps keep the spring steady on slow phones
      player.vx += ((target - player.x) * 285 - player.vx * 24) * dt / 2;
      player.x += player.vx * dt / 2;
    }
    if (queued && Math.abs(target - player.x) <= 36) move(queued);
    if (player.slip > 0) {
      player.slip -= dt;
      player.tilt = Math.sin(clock * 26) * 0.35;
    } else player.tilt += (clamp(player.vx * 0.0011, -0.34, 0.34) - player.tilt) * Math.min(1, dt * 18);
    player.squash = Math.max(0, player.squash - dt * 2.4);
    player.invuln = Math.max(0, player.invuln - dt);
    player.lift = (player.lift || 0) + ((boosting ? 26 : braking ? -14 : 0) - (player.lift || 0)) * Math.min(1, dt * 8);
    if (boosting && Math.random() < dt * 50) {
      bits.push({ x: player.x + rand(-5, 5), y: player.y - player.lift + 28, vx: rand(-18, 18), vy: rand(90, 170), size: rand(3, 6), life: 0.26, color: player.mirchi > 0 ? pick([C.red, C.orange]) : player.vehicle === "bike" ? "#7fb8ff" : pick([C.orange, C.gold]) });
    }

    if (teaching) updateCoach(dt); else updateSpawns(dt, boosting);

    // Traffic
    const half = player.vehicle === "car" ? 16 : player.vehicle === "bike" ? 9 : 11;
    for (const o of things) {
      o.y += step * o.sf;
      if (o.run) o.x += o.run * 340 * dt;
      else if (o.type === "rickshaw") o.x = LANES[o.lane] + Math.sin(clock * 4 + o.phase) * 4;
      if (!o.horned && (o.type === "auto" || o.type === "bus") && o.lane === player.lane && o.y > player.y - 160 && o.y < player.y - 55) {
        o.horned = true;
        if (Math.random() < 0.7) snd.playRandomDelhiHorn(0.85);
      }
      const dx = Math.abs(o.x - player.x), dy = o.y - player.y, reach = o.w / 2 + half;
      if (!o.hit && Math.abs(dy) < o.h / 2 + 15 && dx < reach) collide(o);
      else if (!o.hit && !o.near && !o.run && o.type !== "puddle" && dy > -12 && dy < 34 && dx < reach + 28) closeCall(o);
      if (!o.hit && !o.run && !o.passed && dy > 38) { o.passed = true; addScore(5 * (night ? 2 : 1)); }
    }
    things = things.filter((o) => !o.gone && o.y < H + 80 && Math.abs(o.x) < ROAD + 90);

    for (const it of items) {
      it.y += step;
      if (Math.abs(player.x - it.x) < 30 && Math.abs(player.y - it.y) < 36) collect(it);
    }
    items = items.filter((i) => !i.gone && i.y < H + 40);

    // Effects
    for (const p of parcels) p.t += dt * 2.2;
    parcels = parcels.filter((p) => p.t < 1);
    for (const w of wrecks) { w.x += w.vx * dt; w.y += (w.vy + speed * 0.4) * dt; w.a += w.spin * dt; w.life -= dt; }
    wrecks = wrecks.filter((w) => w.life > 0);
    for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }
    bits = bits.filter((b) => b.life > 0);
    for (const p of popups) { p.y -= 38 * dt; p.life -= dt; }
    popups = popups.filter((p) => p.life > 0);
    if (coachTimer > 0 && coachTimer !== Infinity && (coachTimer -= dt) <= 0) hideBubble();

    if (teaching) heat = 100; // mistakes are free during the guided ride
    if (heat <= 0) finish();
    updateHud();
  }

  // ===== Drawing =====
  let clock = 0;

  function sprite(name, x, y, flip = false, size = 1, angle = 0) {
    if (!flip && !angle) return art.draw(ctx, name, x, y, size);
    ctx.save();
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    if (flip) ctx.scale(-1, 1);
    art.draw(ctx, name, 0, 0, size);
    ctx.restore();
  }

  // Calls fn(index, y) for everything that repeats every `gap` units along the road
  function along(gap, margin, fn) {
    const first = Math.floor((dist - margin) / gap), lastK = Math.ceil((dist + H + margin) / gap);
    for (let k = first; k <= lastK; k++) fn(k, H + dist - k * gap);
  }

  function propAt(k, side) {
    const r = hash(k * 2 + (side > 0 ? 1 : 0));
    return r < 0.34 ? "person" : r < 0.5 ? "tree" : r < 0.64 ? "stall" : r < 0.74 ? "crate" : r < 0.9 ? "lamp" : "";
  }
  const PROP_GAP = 66;

  function drawDistrict(i) {
    const l = LOCATIONS[i], edge = ROAD + KERB + PATH, half = W / 2;
    ctx.fillStyle = l.ground;
    ctx.fillRect(-half - 8, -8, W + 16, H + 16);

    along(ROOF, ROOF, (k, y) => {
      for (let col = 0, x = edge + ROOF / 2; x - ROOF / 2 < half; col++, x += ROOF + 26) {
        sprite(`roof:${i}:${Math.floor(hash(k * 7 + col * 3) * 3)}`, x, y);
        sprite(`roof:${i}:${Math.floor(hash(k * 5 + col * 11 + 2) * 3)}`, -x, y, true);
      }
    });

    if (half > 260) { // wide screens: quieten the rooftops so the road and the panels stand out
      for (const side of [-1, 1]) {
        const g = ctx.createLinearGradient(side * edge, 0, side * (edge + 190), 0);
        g.addColorStop(0, "#1a143000");
        g.addColorStop(1, "#1a143099");
        ctx.fillStyle = g;
        ctx.fillRect(side > 0 ? edge : -half - 8, -8, half - edge + 8, H + 16);
      }
    }

    ctx.fillStyle = l.path;
    ctx.fillRect(-edge, -8, PATH, H + 16);
    ctx.fillRect(ROAD + KERB, -8, PATH, H + 16);
    ctx.fillStyle = "#1a143026";
    ctx.fillRect(-ROAD - KERB - 1, -8, 1, H + 16);
    ctx.fillRect(edge - 5, -8, 5, H + 16);
    ctx.fillRect(-edge, -8, 5, H + 16);
    along(22, 22, (k, y) => {
      ctx.fillRect(-edge, y, PATH, 1.5);
      ctx.fillRect(ROAD + KERB, y, PATH, 1.5);
    });

    ctx.fillStyle = art.roadColor(i);
    ctx.fillRect(-ROAD, -8, ROAD * 2, H + 16);
    along(320, 320, (k, y) => sprite(`road:${i}`, 0, y));
    ctx.fillStyle = "#1a143030";
    ctx.fillRect(-ROAD, -8, 5, H + 16);
    ctx.fillRect(ROAD - 5, -8, 5, H + 16);

    // Delhi's yellow and black kerbstones
    ctx.fillStyle = "#2b2540";
    ctx.fillRect(-ROAD - KERB, -8, KERB, H + 16);
    ctx.fillRect(ROAD, -8, KERB, H + 16);
    ctx.fillStyle = "#f2c230";
    along(36, 36, (k, y) => {
      ctx.fillRect(-ROAD - KERB, y, KERB, 18);
      ctx.fillRect(ROAD, y, KERB, 18);
    });
    ctx.fillStyle = "#efe5cf";
    along(80, 80, (k, y) => {
      ctx.fillRect(-41, y, 4, 38);
      ctx.fillRect(37, y, 4, 38);
    });
  }

  function drawProps() {
    const x = ROAD + KERB + PATH / 2;
    along(PROP_GAP, 60, (k, y) => {
      for (const side of [-1, 1]) {
        const type = propAt(k, side);
        if (!type || (side > 0 && drop && Math.abs(y - drop.y) < 70)) continue;
        if (type === "person") {
          const near = Math.abs(y - player.y) < 190;
          sprite(`person:${Math.floor(hash(k * 13 + side) * 6)}:${near && Math.sin(clock * 9 + k) > 0 ? 1 : 0}`, side * x, y);
        } else if (type === "lamp") sprite("lamp", side * (ROAD + 2), y, side > 0);
        else sprite(type, side * (type === "tree" ? x + 8 : x), y, side < 0);
      }
    });
  }

  function drawDropZone() {
    const { y, done } = drop, x = LANES[2], pulse = 0.5 + 0.5 * Math.sin(clock * 7);
    const color = done ? C.mint : C.gold;
    ctx.save();
    ctx.globalAlpha = done ? 0.35 : 0.28 + pulse * 0.2;
    ctx.fillStyle = color;
    ctx.fillRect(x - 36, y - 66, 72, 132);
    ctx.globalAlpha = 1;
    ctx.fillRect(x - 36, y - 66, 72, 4);
    ctx.fillRect(x - 36, y + 62, 72, 4);
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(x - 36, y - 60 + i * 26, 4, 16);
      ctx.fillRect(x + 32, y - 60 + i * 26, 4, 16);
    }
    ctx.restore();
    label(done ? "Thanks!" : "DROP", x, y + 8, 28, done ? C.mint : C.cream);
    const cx = ROAD + KERB + PATH / 2;
    const hop = done ? Math.abs(Math.sin(clock * 12)) * 7 : Math.abs(Math.sin(clock * 6)) * 3;
    sprite(`person:2:${Math.sin(clock * 10) > 0 || done ? 1 : 0}`, cx, y - hop);
    if (!done) {
      ctx.fillStyle = C.gold;
      const py = y - 30 - pulse * 5;
      for (let i = 0; i < 4; i++) ctx.fillRect(cx - 8 + i * 2, py + i * 2.5, 16 - i * 4, 2.5);
    }
  }

  function label(str, x, y, size, color, align = "center") {
    ctx.font = `400 ${size}px "Jersey 10", Hind, sans-serif`;
    ctx.textAlign = align;
    ctx.lineJoin = "round";
    ctx.lineWidth = size * 0.24;
    ctx.strokeStyle = C.ink;
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  // A pickup always sits in a ring, a hazard never does
  function drawItem(it) {
    const big = it.type === "bike" || it.type === "car";
    const r = (big ? 38 : 23) + Math.sin(clock * 5 + it.phase) * 1.5;
    const y = it.y;
    sprite(`glow:${big ? "rgba(90,165,255,.75)" : "rgba(255,200,80,.75)"}`, it.x, y, false, (r * 2.7) / 128);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(it.x, y, r, 0, 7); ctx.stroke();
    ctx.strokeStyle = big ? "#9cc8ff" : C.gold;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    sprite(it.type, it.x, y + Math.sin(clock * 4 + it.phase) * 1.5, false, big ? 0.9 : 1.15);
  }

  function drawWarning(w) {
    const x = LANES[w.lane], on = Math.sin(clock * 18) > -0.2;
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.75);
    g.addColorStop(0, on ? "rgba(255,60,60,.5)" : "rgba(255,60,60,.25)");
    g.addColorStop(1, "rgba(255,60,60,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - 37, 0, 74, H * 0.75);
    if (!on) return;
    for (let i = 0; i < 3; i++) {
      const y = hudUnits + 46 + i * 22;
      for (const [c, grow] of [[C.ink, 3], [C.red, 0]]) {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(x - 18 - grow, y - grow); ctx.lineTo(x, y + 10 - grow); ctx.lineTo(x + 18 + grow, y - grow);
        ctx.lineTo(x + 18 + grow, y + 7 + grow); ctx.lineTo(x, y + 17 + grow); ctx.lineTo(x - 18 - grow, y + 7 + grow);
        ctx.fill();
      }
    }
    label("!", x, hudUnits + 40, 44, C.red);
  }

  // Overhead sign in the style of Delhi road signs; the new district starts behind it
  function drawGate() {
    const y = gate.y, l = LOCATIONS[gate.to], w = ROAD + KERB + 6;
    ctx.fillStyle = "#0a061855";
    ctx.fillRect(-w, y + 26, w * 2, 9);
    ctx.fillStyle = C.ink;
    ctx.fillRect(-w - 5, y - 8, 12, 34); ctx.fillRect(w - 7, y - 8, 12, 34);
    ctx.fillRect(-w, y - 2, w * 2, 12);
    ctx.fillStyle = "#9a98b5";
    ctx.fillRect(-w - 3, y - 6, 8, 30); ctx.fillRect(w - 5, y - 6, 8, 30);
    ctx.fillRect(-w, y, w * 2, 8);
    ctx.fillStyle = C.ink; ctx.fillRect(-99, y - 33, 198, 64);
    ctx.fillStyle = "#f5f5f0"; ctx.fillRect(-97, y - 31, 194, 60);
    ctx.fillStyle = "#1458a8"; ctx.fillRect(-94, y - 28, 188, 54);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "700 21px Hind, sans-serif";
    ctx.fillText(l.hindi, 0, y - 5);
    ctx.font = '400 24px "Jersey 10", Hind, sans-serif';
    ctx.fillText(l.name, 0, y + 18);
  }

  function drawPlayer() {
    const y = player.y - (player.lift || 0);
    if (player.invuln > 0 && Math.floor(clock * 12) % 2) return;
    if (honkRing > 0) {
      const t = 1 - honkRing / 0.5;
      ctx.lineWidth = 4;
      for (const d of [0, 0.22]) {
        ctx.strokeStyle = `rgba(255,241,207,${clamp(1 - t, 0, 1)})`;
        ctx.beginPath();
        ctx.arc(player.x, y - 20, 24 + Math.max(0, t - d) * 190, Math.PI * 1.25, Math.PI * 1.75);
        ctx.stroke();
      }
    }
    ctx.save();
    ctx.translate(player.x, y);
    if (player.mirchi > 0) {
      sprite("glow:rgba(255,80,40,.95)", 0, 0, false, 0.85 + Math.sin(clock * 20) * 0.05);
    }
    ctx.rotate(player.tilt);
    ctx.scale(1 + player.squash * 0.3, 1 - player.squash * 0.18);
    const braking = input.brake && !input.boost;
    art.draw(ctx, player.vehicle === "scooter" ? `scooter:${ride}${braking ? ":brake" : ""}` : player.vehicle, 0, 0, 1.08);
    ctx.restore();
    if (player.shield) {
      ctx.strokeStyle = C.cream;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.75 + Math.sin(clock * 6) * 0.25;
      ctx.beginPath(); ctx.ellipse(player.x, y, 30, 41, 0, 0, 7); ctx.stroke();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = C.cream;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function drawNight() {
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = dark;
    ctx.fillStyle = "#7d76c4";
    ctx.fillRect(-W / 2 - 8, -8, W + 16, H + 16);
    ctx.globalCompositeOperation = "lighter";
    sprite("glow:rgba(150,140,220,.5)", player.x, player.y - (player.lift || 0), false, 0.9);
    along(PROP_GAP, 60, (k, y) => {
      for (const side of [-1, 1]) {
        if (propAt(k, side) === "lamp") sprite("glow:rgba(255,190,90,.5)", side * (ROAD - 12), y, false, 1.5);
        else if (propAt(k, side) === "stall") sprite("glow:rgba(255,130,50,.5)", side * (ROAD + 20), y, false, 0.7);
      }
    });
    const py = player.y - (player.lift || 0) - 26;
    const g = ctx.createLinearGradient(0, py, 0, py - 230);
    g.addColorStop(0, "rgba(255,235,160,.55)");
    g.addColorStop(1, "rgba(255,235,160,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(player.x - 8, py); ctx.lineTo(player.x + 8, py); ctx.lineTo(player.x + 52, py - 230); ctx.lineTo(player.x - 52, py - 230);
    ctx.fill();
    for (const o of things) {
      if (o.type === "auto" || o.type === "bus") {
        sprite("glow:rgba(255,50,50,.6)", o.x - 14, o.y + o.h / 2, false, 0.24);
        sprite("glow:rgba(255,50,50,.6)", o.x + 14, o.y + o.h / 2, false, 0.24);
      } else if (o.type === "vip" || o.type === "wrongway") sprite("glow:rgba(255,245,200,.7)", o.x, o.y + o.h / 2 + 14, false, 0.8);
      else if (o.type === "baraat") sprite("glow:rgba(255,160,60,.6)", o.x, o.y, false, 0.9);
      else sprite("glow:rgba(170,170,255,.35)", o.x, o.y, false, 0.6); // keeps cows and potholes readable
    }
    for (const it of items) sprite("glow:rgba(255,200,90,.4)", it.x, it.y, false, 0.7);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  function drawWeather() {
    if (rain > 0) {
      ctx.fillStyle = `rgba(50,60,120,${0.2 * rain})`;
      ctx.fillRect(-W / 2 - 8, -8, W + 16, H + 16);
      ctx.strokeStyle = `rgba(190,225,255,${0.42 * rain})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const n = Math.min(110, Math.round(W / 7));
      for (let i = 0; i < n; i++) {
        const len = 12 + hash(i) * 12;
        const y = (hash(i + 500) * (H + 40) + dist * 0.7 + clock * 620) % (H + 40) - 20;
        const x = -W / 2 + hash(i + 900) * W;
        ctx.moveTo(x, y); ctx.lineTo(x - 3, y + len);
      }
      ctx.stroke();
    }
    if (fog > 0) {
      const g = ctx.createLinearGradient(0, 0, 0, H * 0.6);
      g.addColorStop(0, `rgba(222,214,222,${0.5 * fog})`);
      g.addColorStop(1, "rgba(222,214,222,0)");
      ctx.fillStyle = g;
      ctx.fillRect(-W / 2 - 8, -8, W + 16, H * 0.6 + 8);
    }
  }

  function render() {
    const k = dpr * scale, jolt = shake > 0 && !calm.matches ? shake * 16 : 0;
    ctx.setTransform(k, 0, 0, k, canvas.width / 2 + rand(-jolt, jolt) * dpr, rand(-jolt, jolt) * dpr);
    ctx.imageSmoothingEnabled = true; // sprites are stored 4x, so shrinking them stays crisp and even
    ctx.imageSmoothingQuality = "high";

    drawDistrict(loc);
    if (gate) {
      const other = gate.to === loc ? loc - 1 : gate.to; // the sign is the border between two districts
      ctx.save();
      ctx.beginPath();
      if (gate.to === loc) ctx.rect(-W, gate.y, W * 2, H); else ctx.rect(-W, -8, W * 2, gate.y + 8);
      ctx.clip();
      drawDistrict(other);
      ctx.restore();
    }
    if (drop) drawDropZone();
    drawProps();
    for (const o of things) if (o.sf === 1) sprite(o.type, o.x, o.y);
    for (const it of items) drawItem(it);
    for (const o of things) {
      if (o.sf === 1) continue;
      const bob = o.type === "cow" || o.type === "baraat" ? Math.sin(clock * (o.run ? 22 : 7) + o.phase) * 1.5 : 0;
      sprite(o.type === "vip" ? `vip${Math.floor(clock * 8) % 2}` : o.type, o.x, o.y + bob, o.type === "cow" && o.run > 0);
    }
    for (const b of bits) {
      ctx.globalAlpha = clamp(b.life * 4, 0, 1);
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size);
    }
    ctx.globalAlpha = 1;
    drawPlayer();
    for (const w of wrecks) {
      ctx.globalAlpha = clamp(w.life * 2.5, 0, 1);
      sprite(w.type, w.x, w.y, false, 1, w.a);
    }
    ctx.globalAlpha = 1;
    if (dark > 0) drawNight();
    drawWeather();
    if (gate) drawGate();
    for (const p of parcels) {
      const tx = ROAD + KERB + PATH / 2, ty = drop ? drop.y : p.y;
      sprite("samosa", p.x + (tx - p.x) * p.t, p.y + (ty - p.y) * p.t - Math.sin(p.t * Math.PI) * 60, false, 1.2, p.t * 9);
    }
    for (const w of warnings) drawWarning(w);
    if (speed > baseSpeed() * 1.2 && !calm.matches) {
      ctx.fillStyle = "rgba(255,241,207,.3)";
      along(150, 150, (n, y) => {
        const x = (hash(n * 3) - 0.5) * 230;
        ctx.fillRect(x, (y * 1.6 + H) % (H + 80) - 80, 2, 54);
      });
    }
    for (const p of popups) {
      ctx.globalAlpha = clamp(p.life * 3, 0, 1);
      ctx.font = '400 23px "Jersey 10"';
      const room = Math.max(0, Math.min(W / 2, 220) - ctx.measureText(p.text).width / 2 - 8);
      label(p.text, clamp(p.x, -room, room), p.y, 23, p.color);
    }
    ctx.globalAlpha = 1;

    const cold = heat < 25 ? (0.25 + 0.12 * Math.sin(clock * 7)) * (1 - heat / 40) : 0;
    const red = Math.max(cold, flash * 0.35);
    if (red > 0) {
      const g = ctx.createRadialGradient(0, H / 2, H * 0.28, 0, H / 2, H * 0.72);
      g.addColorStop(0, "rgba(255,50,50,0)");
      g.addColorStop(1, `rgba(255,50,50,${red})`);
      ctx.fillStyle = g;
      ctx.fillRect(-W / 2 - 8, -8, W + 16, H + 16);
    }
  }

  // ===== Input =====
  const input = { boost: false, brake: false };
  const keys = new Set();
  const gestures = new Map();

  function syncInput() {
    const wasBoosting = input.boost;
    input.boost = keys.has("Space") || keys.has("ArrowUp") || keys.has("KeyW") || gestures.has("boost");
    input.brake = keys.has("ArrowDown") || keys.has("KeyS") || [...gestures.values()].some((g) => g.brake);
    if (wasBoosting && !input.boost) boostLock = false;
  }
  function clearInput() {
    keys.clear();
    for (const g of gestures.values()) clearTimeout(g.timer);
    gestures.clear();
    document.querySelectorAll(".pad .active").forEach((b) => b.classList.remove("active"));
    syncInput();
  }

  function padButton(id, down, up) {
    const btn = $(id);
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      snd.init();
      btn.classList.add("active");
      down();
    });
    for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) {
      btn.addEventListener(ev, () => { btn.classList.remove("active"); if (up) up(); });
    }
  }
  // One press is one lane, however long you hold it
  padButton("leftBtn", () => move(-1));
  padButton("rightBtn", () => move(1));
  padButton("hornBtn", honk);
  padButton("boostBtn", () => { gestures.set("boost", {}); syncInput(); }, () => { gestures.delete("boost"); syncInput(); });
  $("pad").addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  window.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") setTouch(true); }, true);

  canvas.addEventListener("pointerdown", (e) => {
    if (state !== "playing") return;
    snd.init();
    const g = { x: e.clientX, y: e.clientY, used: false, brake: false };
    if (e.clientY > window.innerHeight * 0.6) {
      g.timer = setTimeout(() => { if (!g.used) { g.used = g.brake = true; syncInput(); } }, 220);
    }
    gestures.set(e.pointerId, g);
  });
  canvas.addEventListener("pointermove", (e) => {
    const g = gestures.get(e.pointerId);
    if (!g || (g.used && !g.brake)) return;
    const dx = e.clientX - g.x;
    if (Math.abs(dx) < 24 || Math.abs(dx) < Math.abs(e.clientY - g.y) * 0.8) return;
    g.used = true;
    g.brake = false;
    clearTimeout(g.timer);
    syncInput();
    move(dx > 0 ? 1 : -1);
  });
  canvas.addEventListener("pointerup", (e) => {
    const g = gestures.get(e.pointerId);
    if (!g) return;
    clearTimeout(g.timer);
    gestures.delete(e.pointerId);
    syncInput();
    if (g.used) return;
    const at = e.clientX / window.innerWidth;
    if (at < 0.45) move(-1);
    else if (at > 0.55) move(1);
  });
  canvas.addEventListener("pointercancel", (e) => {
    const g = gestures.get(e.pointerId);
    if (!g) return;
    clearTimeout(g.timer);
    gestures.delete(e.pointerId);
    syncInput();
  });

  const GAME_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "KeyA", "KeyD", "KeyW", "KeyS", "KeyH"];
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target === $("tagInput") || document.querySelector("dialog[open]")) return;
    const code = e.code;
    if (state === "playing") {
      if (GAME_KEYS.includes(code)) {
        e.preventDefault();
        setTouch(false);
        if (e.repeat || keys.has(code)) return;
        snd.init();
        keys.add(code);
        syncInput();
        if (code === "ArrowLeft" || code === "KeyA") move(-1);
        if (code === "ArrowRight" || code === "KeyD") move(1);
        if (code === "KeyH") honk();
      } else if (!e.repeat && (code === "KeyP" || code === "Escape")) pause();
    } else if (!e.repeat) {
      const loose = document.activeElement === body || !document.activeElement; // otherwise the focused button handles it
      if (state === "paused" && (code === "KeyP" || code === "Escape")) resume();
      else if (loose && (code === "Enter" || code === "Space")) {
        e.preventDefault();
        if (state === "menu") start();
        else if (state === "paused") resume();
        else again();
      }
    }
    if (code === "KeyM" && !e.repeat) toggleSound("sfx");
  });
  window.addEventListener("keyup", (e) => { if (keys.delete(e.code)) syncInput(); });
  window.addEventListener("blur", clearInput);

  // ===== Buttons and dialogs =====
  // A tap or Space meant for the ride shouldn't skip the results
  function again() { if (performance.now() - overAt > 700) start(); }
  const click = (id, fn) => $(id).addEventListener("click", fn);
  const open = (id) => $(id).showModal();
  click("startBtn", start);
  click("againBtn", again);
  click("pauseBtn", pause);
  click("resumeBtn", resume);
  click("restartBtn", start);
  click("quitBtn", quit);
  click("overMenuBtn", quit);
  click("helpBtn", () => open("helpDlg"));
  click("pauseHelpBtn", () => open("helpDlg"));
  click("contactBtn", () => open("contactDlg"));
  click("replayCoachBtn", () => {
    save("samosaCoach", "");
    $("helpDlg").close();
    start();
  });
  for (const dlg of document.querySelectorAll("dialog")) {
    dlg.querySelector(".js-close").addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  }
  click("copyContactBtn", async () => {
    const btn = $("copyContactBtn");
    try {
      await navigator.clipboard.writeText("rounakdey_1@proton.me");
      btn.textContent = "Copied";
    } catch (e) { btn.textContent = "rounakdey_1@proton.me"; }
    setTimeout(() => { btn.textContent = "Copy email address"; }, 2500);
  });

  function renderGarage() {
    syncBank();
    $("garageList").replaceChildren(...RIDES.map((r) => {
      const has = owned.has(r.id), on = ride === r.id, short = r.cost - bank;
      const card = document.createElement("div"), img = new Image(), info = document.createElement("div");
      const name = document.createElement("b"), desc = document.createElement("span"), btn = document.createElement("button");
      card.className = `ride${on ? " on" : ""}`;
      img.src = art.url(`scooter:${r.id}`);
      img.alt = "";
      name.textContent = r.name;
      desc.textContent = r.desc;
      info.append(name, desc);
      btn.className = `btn${has ? "" : " buy"}`;
      btn.textContent = on ? "Riding" : has ? "Ride" : short > 0 ? `${short} more` : `Buy for ${r.cost}`;
      btn.disabled = on || (!has && short > 0);
      btn.addEventListener("click", () => {
        if (!owned.has(r.id)) {
          if (bank < r.cost) return;
          bank -= r.cost;
          owned.add(r.id);
          saveNumber("samosaBank", bank);
          save("samosaUnlocked", JSON.stringify([...owned]));
          snd.init();
          snd.playDeliver();
        }
        ride = r.id;
        save("samosaRide", ride);
        renderGarage();
      });
      card.append(img, info, btn);
      return card;
    }));
  }
  for (const id of ["garageBtn", "overGarageBtn"]) click(id, () => { renderGarage(); open("garageDlg"); });

  function listRanks(entries, note) {
    $("ranksNote").textContent = entries.length ? note : "No scores yet. Finish a run and save it to get on the board.";
    $("ranksList").replaceChildren(...entries.map((e, i) => {
      const li = document.createElement("li");
      for (const [tag, value] of [["i", i + 1], ["b", e.tag], ["span", `${e.deliveries} ${e.deliveries === 1 ? "delivery" : "deliveries"}`], ["strong", fmt(e.score)]]) {
        const el = document.createElement(tag);
        el.textContent = value;
        li.append(el);
      }
      return li;
    }));
  }
  async function showRanks() {
    listRanks(localRanks, "Best runs on this device");
    open("ranksDlg");
    try {
      const res = await fetch("/api/score");
      const data = res.ok ? await res.json() : null;
      if (data && data.shared) listRanks(cleanEntries(data.entries), "Best runs from all over Delhi");
    } catch (e) { /* offline: the list on this device is already showing */ }
  }
  for (const id of ["ranksBtn", "overRanksBtn"]) click(id, showRanks);

  $("tagForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if ($("saveScoreBtn").disabled) return;
    const [entry] = cleanEntries([{ tag: $("tagInput").value, score, deliveries }]);
    localRanks = cleanEntries([...localRanks, entry]);
    save("samosaRanks", JSON.stringify(localRanks));
    save("samosaTag", entry.tag);
    $("tagInput").value = entry.tag;
    $("tagInput").disabled = $("saveScoreBtn").disabled = true;
    $("saveScoreBtn").textContent = "Saved";
    fetch("/api/score", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(entry) }).catch(() => {});
    focus("againBtn");
  });

  function syncTools() {
    document.querySelectorAll(".js-music").forEach((b) => b.setAttribute("aria-pressed", musicOn));
    document.querySelectorAll(".js-sfx").forEach((b) => b.setAttribute("aria-pressed", sfxOn));
    const full = !!(document.fullscreenElement || document.webkitFullscreenElement);
    document.querySelectorAll(".js-full").forEach((b) => b.setAttribute("aria-label", full ? "Leave fullscreen" : "Fullscreen"));
  }
  function toggleSound(which) {
    if (which === "music") { musicOn = !musicOn; save("samosaMusic", musicOn ? "on" : "off"); snd.setMusic(musicOn); }
    else { sfxOn = !sfxOn; save("samosaSfx", sfxOn ? "on" : "off"); snd.setSfx(sfxOn); }
    snd.init();
    syncTools();
  }
  function toggleFull() {
    const el = document.fullscreenElement || document.webkitFullscreenElement;
    const go = el ? document.exitFullscreen || document.webkitExitFullscreen : root.requestFullscreen || root.webkitRequestFullscreen;
    const done = go.call(el ? document : root);
    if (done && done.catch) done.catch(() => {});
  }
  document.querySelectorAll(".js-music").forEach((b) => b.addEventListener("click", () => toggleSound("music")));
  document.querySelectorAll(".js-sfx").forEach((b) => b.addEventListener("click", () => toggleSound("sfx")));
  document.querySelectorAll(".js-full").forEach((b) => b.addEventListener("click", toggleFull));
  for (const ev of ["fullscreenchange", "webkitfullscreenchange"]) {
    document.addEventListener(ev, () => {
      syncTools();
      if (document.fullscreenElement || document.webkitFullscreenElement) return;
      pause();
      toast("Delhi people have big hearts, big ego, and a big screen!", 3.5);
    });
  }

  // ===== Leaving and coming back. The page may be frozen and restored, so nothing is torn down. =====
  function away() {
    pause();
    recordBest();
    snd.sleep();
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) away(); else snd.wake(); });
  window.addEventListener("pagehide", away);
  window.addEventListener("pageshow", () => snd.wake());

  // ===== Main loop =====
  let last = performance.now();
  function loop(now) {
    const dt = clamp((now - last) / 1000, 0, 0.04);
    last = now;
    if (toastTimer > 0 && (toastTimer -= dt) <= 0) hideToast();
    if (state === "playing") update(dt);
    if (state === "playing" || (needsPaint && state !== "menu")) { render(); needsPaint = false; }
    requestAnimationFrame(loop);
  }

  snd.setMusic(musicOn);
  snd.setSfx(sfxOn);
  art.hydrate(document);
  reset();
  saved = true;
  syncBank();
  syncTools();
  updateHud();
  setState("menu");
  focus("startBtn");
  // Canvas text needs its fonts ready before the first road sign appears
  if (document.fonts) ["400 24px 'Jersey 10'", "700 21px Hind"].forEach((f) => document.fonts.load(f, "Aक").catch(() => {}));
  requestAnimationFrame(loop);
})();
