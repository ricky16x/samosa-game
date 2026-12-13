(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const $ = (id) => document.getElementById(id);
  const Audio = window.SamosaAudio;
  const Sprites = window.SamosaSprites;

  // Logical road world (centered horizontally on any screen aspect ratio)
  const ROAD_W = 244;
  const WORLD_H = 640;
  const LANES = [-78, 0, 78]; // Relative to road center (x = 0)

  const LOCATIONS = [
    { min: 0, name: "Uttam Nagar", short: "Uttam Nagar", kerb: "#6ec6ff" },
    { min: 500, name: "Janakpuri", short: "Janakpuri", kerb: "#ffd45a" },
    { min: 1000, name: "Rajouri Garden", short: "Rajouri", kerb: "#ff9d58" },
    { min: 1600, name: "Karol Bagh", short: "Karol Bagh", kerb: "#ff6b9d" },
    { min: 2300, name: "Connaught Place", short: "CP", kerb: "#f0c96b" },
    { min: 3200, name: "India Gate", short: "India Gate", kerb: "#ffe38f" }
  ];

  const GARAGE_RIDES = [
    { id: "chetak", name: "Chetak Classic", desc: "Balanced Delhi scooter", cost: 0, sprite: "scooter:chetak" },
    { id: "rocket", name: "Delivery Rocket", desc: "+35% faster boost recharge", cost: 25, sprite: "scooter:rocket" },
    { id: "auto", name: "Delhi Auto", desc: "Starts with Lassi Shield", cost: 50, sprite: "scooter:auto" }
  ];

  const CHALLENGES = [
    { id: "closeCalls", label: "Get 3 close calls", target: 3 },
    { id: "curbside", label: "Deliver 2 kerbside orders", target: 2 },
    { id: "rajouri", label: "Reach Rajouri Garden (1000)", target: 1000 }
  ];

  function setCookie(name, value, days = 365) {
    const exp = new Date(Date.now() + days * 864e5).toUTCString();
    document.cookie = `${name}=${encodeURIComponent(value)}; expires=${exp}; path=/; SameSite=Lax`;
  }
  function getCookie(name) {
    const m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : null;
  }

  // Touch & fullscreen capability classes
  const isTouchDevice = "ontouchstart" in window || navigator.maxTouchPoints > 0 || window.matchMedia("(pointer: coarse)").matches;
  if (isTouchDevice) document.body.classList.add("touch");
  const canFullscreen = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  if (!canFullscreen) document.body.classList.add("no-full");

  let state = "menu";
  let isNight = false;
  let overtime = false;
  let score = 0;
  let deliveries = 0;
  let runSamosas = 0;
  let bestCombo = 1;
  let best = Math.max(Number(localStorage.getItem("samosaBest") || 0), Number(getCookie("samosaBest") || 0));
  let samosaBank = Math.max(Number(localStorage.getItem("samosaBank") || 0), Number(getCookie("samosaBank") || 0));
  let unlockedRides = JSON.parse(localStorage.getItem("samosaUnlocked") || '["chetak"]');
  let equippedRide = localStorage.getItem("samosaRide") || "chetak";
  let localRanks = JSON.parse(localStorage.getItem("samosaRanks") || "[]");

  let player = {
    lane: 1, x: LANES[1], y: 500, vx: 0, tilt: 0, squash: 0,
    invuln: 0, mirchi: 0, shield: false, vehicle: "scooter", vehicleDist: 0, slip: 0
  };

  let obstacles = [];
  let items = [];
  let particles = [];
  let popups = [];
  let roadside = [];
  let rainDrops = [];
  let dropoff = null;

  let roadOffset = 0;
  let spawnTimer = 0;
  let itemTimer = 0;
  let eventTimer = 13;
  let curSpeed = 240;
  let elapsed = 0;
  let nextDeliveryAt = 12;
  let heat = 100;
  let boostMeter = 100;
  let hornCooldown = 0;
  let honkRing = 0;
  let combo = 1;
  let comboTimer = 0;
  let toastTimer = 0;
  let coachTimer = 0;
  let shake = 0;
  let currentLocIndex = 0;
  let weather = "clear";

  let activeChallenge = CHALLENGES[0];
  let challengeProgress = 0;
  let challengeDone = false;

  let queuedMove = 0;
  let boostHeld = false;
  let brakeHeld = false;
  let keysDown = new Set();
  let musicOn = true;
  let sfxOn = true;
  let activeRepeatTimer = null;

  // Viewport sizing
  let viewW = 360;
  let viewH = 640;
  let worldScale = 1;

  const rand = (a, b) => Math.random() * (b - a) + a;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    worldScale = Math.min(viewW / 320, viewH / WORLD_H);
    if (viewW > 520) worldScale = Math.max(1, viewH / WORLD_H);
  }
  window.addEventListener("resize", resize);
  resize();

  function setState(next) {
    state = next;
    document.body.dataset.state = next;
  }

  function haptic(pattern) {
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {}
  }

  function ensureAudio() {
    if (Audio) Audio.init();
  }

  function clearToast() {
    toastTimer = 0;
    $("toast").classList.remove("show");
  }

  function toast(text) {
    if (state !== "playing") return;
    const el = $("toast");
    el.textContent = text;
    el.classList.add("show");
    toastTimer = 1.25;
  }

  function showCoach(text, duration = 3.2) {
    const el = $("coach");
    el.textContent = text;
    el.hidden = false;
    coachTimer = duration;
  }

  function addPopup(x, y, text, color = "#ffb02e") {
    if (popups.length >= 12) popups.shift();
    popups.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  }

  function spawnParticles(x, y, color, count = 8, spreadX = 90, minVy = -120, maxVy = 40) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= 70) particles.shift();
      particles.push({
        x, y, vx: rand(-spreadX, spreadX), vy: rand(minVy, maxVy),
        size: rand(3, 5), life: rand(0.25, 0.55), maxLife: 0.55, color
      });
    }
  }

  function initRoadside() {
    roadside = [];
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      roadside.push({
        side,
        y: i * 110 - 60,
        roofVariant: i % 3,
        personIdx: i % 6,
        prop: i % 3 === 0 ? "stall" : i % 3 === 1 ? "tree" : "lamp",
        phase: rand(0, Math.PI * 2)
      });
    }
    rainDrops = Array.from({ length: 32 }, () => ({ x: rand(-220, 220), y: rand(0, WORLD_H), l: rand(10, 18) }));
  }
  initRoadside();

  // Build route stops list in HUD
  const routeStopsEl = $("routeStops");
  routeStopsEl.innerHTML = LOCATIONS.map((l) => `<li><span>${l.short}</span></li>`).join("");

  function pickChallenge() {
    activeChallenge = pick(CHALLENGES);
    challengeProgress = 0;
    challengeDone = false;
    $("menuMission").textContent = activeChallenge.label;
    $("hudMission").textContent = activeChallenge.label;
  }
  pickChallenge();

  function syncBankUI() {
    document.querySelectorAll(".bank").forEach((el) => { el.textContent = samosaBank; });
    $("best").textContent = best.toLocaleString();
  }
  syncBankUI();

  function saveBank() {
    localStorage.setItem("samosaBank", samosaBank);
    setCookie("samosaBank", samosaBank, 365);
    syncBankUI();
  }

  function saveBestScore(finalScore) {
    best = Math.max(best, Math.floor(finalScore));
    localStorage.setItem("samosaBest", best);
    setCookie("samosaBest", best, 365);
    syncBankUI();
  }

  function getLocationForScore(sc) {
    for (let i = LOCATIONS.length - 1; i >= 0; i--) {
      if (sc >= LOCATIONS[i].min) return i;
    }
    return 0;
  }

  function updateHud() {
    $("score").textContent = Math.floor(score).toLocaleString();

    const comboEl = $("combo");
    if (combo > 1) {
      comboEl.textContent = `${combo}x`;
      comboEl.hidden = false;
    } else {
      comboEl.hidden = true;
    }
    $("nightTag").hidden = !isNight;

    // Heat bar
    const heatEl = $("heat");
    heatEl.dataset.level = heat > 60 ? "hot" : heat > 25 ? "warm" : "cold";
    $("heatFill").style.transform = `scaleX(${clamp(heat / 100, 0, 1)})`;
    $("heatLabel").textContent = heat > 60 ? "Piping hot" : heat > 25 ? "Getting warm" : "Going cold!";

    // Route progress
    const routeProg = clamp(score / 3200, 0, 1);
    routeStopsEl.style.setProperty("--p", routeProg.toFixed(3));
    const itemsLi = routeStopsEl.children;
    for (let i = 0; i < itemsLi.length; i++) {
      itemsLi[i].classList.toggle("done", i < currentLocIndex);
      itemsLi[i].classList.toggle("here", i === currentLocIndex);
    }
    $("routeName").textContent = overtime ? "Overtime!" : LOCATIONS[currentLocIndex].short;

    // Dropoff chip
    const dropChip = $("dropChip");
    if (dropoff) {
      dropChip.classList.add("now");
      $("dropText").textContent = "Right lane!";
      $("dropFill").style.transform = "scaleX(1)";
    } else {
      dropChip.classList.remove("now");
      const rem = Math.max(0, Math.ceil(nextDeliveryAt - elapsed));
      $("dropText").textContent = `${rem}s`;
      $("dropFill").style.transform = `scaleX(${clamp(1 - rem / 14, 0, 1)})`;
    }

    // Touch gauges
    $("boostFill").style.transform = `scaleY(${clamp(boostMeter / 100, 0, 1)})`;
    $("boostBtn").classList.toggle("spent", boostMeter < 4);
    $("hornFill").style.transform = `scaleY(${clamp(1 - hornCooldown / 2.2, 0, 1)})`;

    // Active powers
    const powers = [];
    if (player.shield) powers.push({ icon: "lassi", label: "Shield" });
    if (player.mirchi > 0) powers.push({ icon: "mirchi", label: `${Math.ceil(player.mirchi)}s` });
    if (player.vehicle !== "scooter") powers.push({ icon: player.vehicle, label: `${Math.ceil(player.vehicleDist)}m` });
    const powersEl = $("powers");
    if (powersEl.dataset.sig !== JSON.stringify(powers)) {
      powersEl.dataset.sig = JSON.stringify(powers);
      powersEl.innerHTML = powers.map((p) => `<span class="power"><img src="${Sprites.url(p.icon)}" alt="">${p.label}</span>`).join("");
    }
  }

  function start() {
    ensureAudio();
    clearToast();
    isNight = false;
    overtime = false;
    score = 0;
    deliveries = 0;
    runSamosas = 0;
    bestCombo = 1;
    heat = 100;
    elapsed = 0;
    nextDeliveryAt = 12;
    currentLocIndex = 0;
    boostMeter = 100;
    hornCooldown = 0;
    honkRing = 0;
    combo = 1;
    comboTimer = 0;
    curSpeed = 240;
    roadOffset = 0;
    spawnTimer = 0.6;
    itemTimer = 1.6;
    eventTimer = 12;
    weather = "clear";
    obstacles = [];
    items = [];
    particles = [];
    popups = [];
    dropoff = null;
    queuedMove = 0;
    boostHeld = false;
    brakeHeld = false;
    player = {
      lane: 1, x: LANES[1], y: 500, vx: 0, tilt: 0, squash: 0,
      invuln: 0, mirchi: 0,
      shield: equippedRide === "auto",
      vehicle: "scooter", vehicleDist: 0, slip: 0
    };
    initRoadside();
    $("pauseScreen").hidden = true;
    $("overScreen").hidden = true;
    $("menuScreen").hidden = true;
    setState("playing");
    updateHud();
    showCoach(isTouchDevice ? "Swipe or tap to dodge traffic!" : "Use ← → to dodge, Space to boost!", 3.0);
    if (Audio) {
      Audio.setState(true, false);
      Audio.playRandomDelhiHorn(0.65);
    }
  }

  function finish() {
    setState("over");
    clearToast();
    $("coach").hidden = true;
    boostHeld = false;
    brakeHeld = false;
    const prevBest = best;
    saveBestScore(score);
    haptic([120, 40, 120]);

    $("overTitle").textContent = deliveries >= 3 ? "Great shift!" : "Gone cold!";
    $("overText").textContent = overtime
      ? `Worked overtime past India Gate with ${deliveries} deliveries!`
      : `Made it to ${LOCATIONS[currentLocIndex].name}.`;
    $("finalScore").textContent = Math.floor(score).toLocaleString();
    $("finalBest").textContent = score > prevBest ? "New personal best!" : `Best: ${best.toLocaleString()}`;
    $("statDel").textContent = deliveries;
    $("statSam").textContent = runSamosas;
    $("statCombo").textContent = `${bestCombo}x`;
    $("overArt").hidden = deliveries < 2 && score < 800;

    $("saveScoreBtn").disabled = false;
    $("saveScoreBtn").textContent = "Save score";
    $("overScreen").hidden = false;

    if (Audio) {
      Audio.setState(false, false);
      Audio.playFinish(deliveries >= 3);
    }
    pickChallenge();
  }

  function pause() {
    if (state === "playing") {
      setState("paused");
      clearToast();
      $("coach").hidden = true;
      boostHeld = false;
      brakeHeld = false;
      $("pauseText").textContent = overtime
        ? `Working overtime • Score ${Math.floor(score).toLocaleString()}`
        : `${LOCATIONS[currentLocIndex].name} • Score ${Math.floor(score).toLocaleString()}`;
      $("pauseScreen").hidden = false;
      if (Audio) Audio.setState(true, true);
    } else if (state === "paused") {
      setState("playing");
      $("pauseScreen").hidden = true;
      if (Audio) Audio.setState(true, false);
    }
  }

  function quitToMenu() {
    setState("menu");
    clearToast();
    $("coach").hidden = true;
    $("pauseScreen").hidden = true;
    $("overScreen").hidden = true;
    $("menuScreen").hidden = false;
    if (Audio) Audio.setState(false, false);
    pickChallenge();
  }

  function move(dir) {
    if (state !== "playing") return;
    ensureAudio();
    const targetLane = clamp(player.lane + dir, 0, 2);
    if (targetLane === player.lane) {
      if (Math.abs(LANES[player.lane] - player.x) > 10) queuedMove = dir;
      return;
    }
    if (Math.abs(LANES[player.lane] - player.x) > 36) {
      queuedMove = dir;
      return;
    }
    player.lane = targetLane;
    player.squash = 0.28;
    player.tilt = dir * 0.34;
    haptic(12);
    spawnParticles(player.x, player.y + 18, "#c9bda8", 5, 45, 20, 75);
    if (Audio) Audio.playLaneSnap(dir);
  }

  function honk() {
    if (state !== "playing" || hornCooldown > 0) return;
    ensureAudio();
    hornCooldown = 2.2;
    honkRing = 0.45;
    haptic([20, 30, 20]);
    if (Audio) Audio.playHonk();
    let scared = 0;
    for (const o of obstacles) {
      if ((o.type === "cow" || o.type === "rickshaw") && o.lane === player.lane && o.y < player.y && o.y > player.y - 250) {
        const alt = o.lane === 1 ? (Math.random() < 0.5 ? 0 : 2) : 1;
        o.lane = alt;
        o.x = LANES[alt];
        scared++;
      }
    }
    if (scared > 0) {
      score += 15 * scared;
      toast("Side de bhai! +15");
      addPopup(player.x, player.y - 42, "CLEARED!", "#7fd6ae");
    }
  }

  // --- CONTROLS ---
  function bindSteerButton(id, dir) {
    const btn = $(id);
    const stopRepeat = () => {
      btn.classList.remove("active");
      if (activeRepeatTimer) { clearInterval(activeRepeatTimer); activeRepeatTimer = null; }
    };
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      ensureAudio();
      btn.classList.add("active");
      move(dir);
      if (activeRepeatTimer) clearInterval(activeRepeatTimer);
      activeRepeatTimer = setInterval(() => move(dir), 160);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => btn.addEventListener(ev, stopRepeat));
  }
  bindSteerButton("leftBtn", -1);
  bindSteerButton("rightBtn", 1);

  $("hornBtn").addEventListener("pointerdown", (e) => { e.preventDefault(); honk(); });

  const boostBtn = $("boostBtn");
  const setBoostUI = (on) => { boostHeld = on; boostBtn.classList.toggle("active", on); };
  boostBtn.addEventListener("pointerdown", (e) => { e.preventDefault(); ensureAudio(); setBoostUI(true); });
  ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => boostBtn.addEventListener(ev, () => setBoostUI(false)));

  let swipeStartX = null;
  let swipeStartY = null;
  let swipeHandled = false;
  canvas.addEventListener("pointerdown", (e) => {
    ensureAudio();
    swipeStartX = e.clientX;
    swipeStartY = e.clientY;
    swipeHandled = false;
    if (state === "playing" && e.clientY > viewH * 0.72) brakeHeld = true;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (swipeStartX === null || swipeHandled || state !== "playing") return;
    const dx = e.clientX - swipeStartX;
    if (Math.abs(dx) >= 24) {
      move(dx > 0 ? 1 : -1);
      swipeHandled = true;
      brakeHeld = false;
    }
  });
  canvas.addEventListener("pointerup", (e) => {
    brakeHeld = false;
    if (swipeStartX !== null && !swipeHandled && state === "playing") {
      const relX = e.clientX / viewW;
      if (relX < 0.42) move(-1);
      else if (relX > 0.58) move(1);
    }
    swipeStartX = null;
    swipeHandled = false;
  });
  canvas.addEventListener("pointercancel", () => { swipeStartX = null; swipeHandled = false; brakeHeld = false; });

  function isDialogOpen() {
    return ["garageDlg", "ranksDlg", "helpDlg", "contactDlg"].some((id) => $(id).open);
  }

  window.addEventListener("keydown", (e) => {
    if (document.activeElement === $("tagInput") || isDialogOpen()) return;
    const code = e.code;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(code)) e.preventDefault();
    if (keysDown.has(code)) return;
    keysDown.add(code);
    ensureAudio();

    if (code === "ArrowLeft" || code === "KeyA") move(-1);
    else if (code === "ArrowRight" || code === "KeyD") move(1);
    else if (code === "KeyH") honk();
    else if (code === "ArrowUp" || code === "KeyW" || code === "Space") {
      if (state === "menu" || state === "over") start();
      else if (state === "playing") setBoostUI(true);
    } else if (code === "ArrowDown" || code === "KeyS") brakeHeld = true;
    else if (code === "KeyP" || code === "Escape") {
      if (state === "playing" || state === "paused") pause();
    } else if (code === "Enter") {
      if (state === "menu" || state === "over") start();
      else if (state === "paused") pause();
    } else if (code === "KeyM") toggleSfx();
  });

  window.addEventListener("keyup", (e) => {
    const code = e.code;
    keysDown.delete(code);
    if (code === "ArrowUp" || code === "KeyW" || code === "Space") {
      if (!keysDown.has("ArrowUp") && !keysDown.has("KeyW") && !keysDown.has("Space")) setBoostUI(false);
    }
    if (code === "ArrowDown" || code === "KeyS") {
      if (!keysDown.has("ArrowDown") && !keysDown.has("KeyS")) brakeHeld = false;
    }
  });

  // --- DIALOGS & BUTTONS ---
  $("startBtn").addEventListener("click", start);
  $("againBtn").addEventListener("click", start);
  $("resumeBtn").addEventListener("click", pause);
  $("pauseBtn").addEventListener("click", pause);
  $("restartBtn").addEventListener("click", start);
  $("quitBtn").addEventListener("click", quitToMenu);
  $("overMenuBtn").addEventListener("click", quitToMenu);

  document.querySelectorAll("dialog .js-close").forEach((btn) => {
    btn.addEventListener("click", () => btn.closest("dialog").close());
  });
  document.querySelectorAll("dialog").forEach((dlg) => {
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  });

  function openHelp() { if (state === "playing") pause(); $("helpDlg").showModal(); }
  $("helpBtn").addEventListener("click", openHelp);
  $("pauseHelpBtn").addEventListener("click", openHelp);
  $("contactBtn").addEventListener("click", () => $("contactDlg").showModal());
  $("copyContactBtn").addEventListener("click", () => {
    if (navigator.clipboard) navigator.clipboard.writeText("rounakdey_1@proton.me").catch(() => {});
    $("copyContactBtn").textContent = "Copied!";
    setTimeout(() => { $("copyContactBtn").textContent = "Copy email address"; }, 1200);
  });

  function renderGarage() {
    syncBankUI();
    const list = $("garageList");
    list.innerHTML = "";
    GARAGE_RIDES.forEach((r) => {
      const owned = unlockedRides.includes(r.id);
      const eq = equippedRide === r.id;
      const card = document.createElement("div");
      card.className = `ride${eq ? " on" : ""}`;
      card.innerHTML = `<img src="${Sprites.url(r.sprite)}" alt=""><div><b>${r.name}</b><span>${r.desc}</span></div>`;
      const btn = document.createElement("button");
      btn.className = `btn${!owned ? " buy" : ""}`;
      btn.textContent = eq ? "Equipped" : owned ? "Equip" : `${r.cost} ▲`;
      btn.disabled = eq || (!owned && samosaBank < r.cost);
      btn.onclick = () => {
        if (!owned && samosaBank >= r.cost) {
          samosaBank -= r.cost;
          unlockedRides.push(r.id);
          localStorage.setItem("samosaUnlocked", JSON.stringify(unlockedRides));
          saveBank();
        }
        equippedRide = r.id;
        localStorage.setItem("samosaRide", equippedRide);
        renderGarage();
      };
      card.appendChild(btn);
      list.appendChild(card);
    });
  }
  $("garageBtn").addEventListener("click", () => { renderGarage(); $("garageDlg").showModal(); });
  $("overGarageBtn").addEventListener("click", () => { renderGarage(); $("garageDlg").showModal(); });

  async function renderRanks() {
    $("ranksNote").textContent = "Loading top riders...";
    $("ranksList").innerHTML = "";
    $("ranksDlg").showModal();
    let entries = [...localRanks];
    let shared = false;
    try {
      const res = await fetch("/api/score");
      if (res.ok) {
        const data = await res.json();
        if (data.shared && Array.isArray(data.entries) && data.entries.length) {
          entries = data.entries;
          shared = true;
        }
      }
    } catch (e) {}
    entries.sort((a, b) => b.score - a.score);
    $("ranksNote").textContent = shared ? "Global Delhi leaderboard" : "Local browser Top 10";
    $("ranksList").innerHTML = entries.length
      ? entries.slice(0, 10).map((e, i) => `<li><i>#${i + 1}</i><b>${e.tag}</b><span>${e.deliveries} del</span><strong>${e.score.toLocaleString()}</strong></li>`).join("")
      : `<li><i>-</i><b>DEL</b><span>No runs yet</span><strong>0</strong></li>`;
  }
  $("ranksBtn").addEventListener("click", renderRanks);
  $("overRanksBtn").addEventListener("click", renderRanks);

  $("tagForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const tag = ($("tagInput").value || "DEL").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3) || "DEL";
    const entry = { tag, score: Math.floor(score), deliveries };
    localRanks.push(entry);
    localRanks.sort((a, b) => b.score - a.score);
    localRanks = localRanks.slice(0, 10);
    localStorage.setItem("samosaRanks", JSON.stringify(localRanks));
    fetch("/api/score", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry)
    }).catch(() => {});
    $("saveScoreBtn").disabled = true;
    $("saveScoreBtn").textContent = "Saved";
  });

  function syncToolButtons() {
    document.querySelectorAll(".js-music").forEach((b) => b.setAttribute("aria-pressed", String(musicOn)));
    document.querySelectorAll(".js-sfx").forEach((b) => b.setAttribute("aria-pressed", String(sfxOn)));
    const isFull = !!document.fullscreenElement;
    document.querySelectorAll(".js-full").forEach((b) => b.setAttribute("aria-pressed", String(isFull)));
  }
  function toggleMusic() { ensureAudio(); musicOn = !musicOn; if (Audio) Audio.setMusic(musicOn); syncToolButtons(); }
  function toggleSfx() { ensureAudio(); sfxOn = !sfxOn; if (Audio) Audio.setSfx(sfxOn); syncToolButtons(); }
  function toggleFull() {
    const el = document.documentElement;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el)?.catch(() => {});
  }
  document.querySelectorAll(".js-music").forEach((b) => b.addEventListener("click", toggleMusic));
  document.querySelectorAll(".js-sfx").forEach((b) => b.addEventListener("click", toggleSfx));
  document.querySelectorAll(".js-full").forEach((b) => b.addEventListener("click", toggleFull));
  document.addEventListener("fullscreenchange", syncToolButtons);
  syncToolButtons();

  // --- SPAWNERS (GUARANTEED WINNABLE) ---
  function isLaneClear(lane, y, clearance = 135) {
    return !obstacles.some((o) => o.lane === lane && Math.abs(o.y - y) < clearance);
  }

  function hasOpenLaneNear(y, clearance = 125) {
    let blocked = 0;
    for (let l = 0; l < 3; l++) {
      if (obstacles.some((o) => o.lane === l && Math.abs(o.y - y) < clearance)) blocked++;
    }
    return blocked < 2;
  }

  function spawnObstacle(forcedLane = null, forcedType = null) {
    const type = forcedType || pick(["auto", "auto", "cow", "pothole", "bus", "rickshaw", "barricade", "puddle"]);
    const lane = forcedLane !== null ? forcedLane : Math.floor(rand(0, 3));
    const y = -85;
    if (!isLaneClear(lane, y, 130)) return;
    if (forcedType !== "baraat" && !hasOpenLaneNear(y, 125)) return;

    const specs = {
      bus: { w: 48, h: 86, speedFactor: 0.68 },
      auto: { w: 38, h: 48, speedFactor: 0.78 },
      rickshaw: { w: 34, h: 46, speedFactor: 0.84 },
      cow: { w: 42, h: 32, speedFactor: 0.96 },
      pothole: { w: 38, h: 22, speedFactor: 1.0 },
      barricade: { w: 44, h: 24, speedFactor: 1.0 },
      puddle: { w: 46, h: 26, speedFactor: 1.0 },
      baraat: { w: 50, h: 46, speedFactor: 0.9 }
    };
    const s = specs[type];
    obstacles.push({
      type, lane, x: LANES[lane], y, w: s.w, h: s.h,
      speedFactor: s.speedFactor, passed: false, nearMissed: false,
      honked: false, swayPhase: rand(0, Math.PI * 2)
    });
  }

  function triggerRandomEvent() {
    const r = Math.random();
    if (r < 0.35) {
      // Only spawn Baraat if all 3 lanes are clear near top so the 1 open lane is truly open!
      if (![0, 1, 2].every((l) => isLaneClear(l, -85, 160))) return;
      const openLane = Math.floor(rand(0, 3));
      toast("Baraat ahead! Take the open lane!");
      for (let l = 0; l < 3; l++) if (l !== openLane) spawnObstacle(l, "baraat");
      if (Audio) Audio.playRandomDelhiHorn(0.9);
    } else if (r < 0.6) {
      const lane = Math.floor(rand(0, 3));
      if (!isLaneClear(lane, -85, 150) || !hasOpenLaneNear(-85, 140)) return;
      toast("VIP convoy! Clear the lane!");
      obstacles.push({ type: "vip", lane, x: LANES[lane], y: -85, w: 40, h: 58, speedFactor: 1.38, passed: false, nearMissed: false, honked: false, swayPhase: 0 });
      if (Audio) Audio.playSiren();
    } else if (r < 0.82) {
      const lane = Math.floor(rand(0, 3));
      if (!isLaneClear(lane, -85, 150) || !hasOpenLaneNear(-85, 140)) return;
      toast("Wrong-side e-rickshaw!");
      obstacles.push({ type: "wrongway", lane, x: LANES[lane], y: -85, w: 36, h: 46, speedFactor: 1.45, passed: false, nearMissed: false, honked: false, swayPhase: 0 });
      if (Audio) Audio.playRandomDelhiHorn(0.95);
    } else {
      toast("Waterlogged road ahead!");
      const l1 = Math.floor(rand(0, 3));
      spawnObstacle(l1, "puddle");
    }
  }

  function spawnItem() {
    const r = Math.random();
    let type = "samosa";
    let lane = Math.floor(rand(0, 3));
    if (r < 0.13 && player.vehicle === "scooter") {
      type = Math.random() < 0.5 ? "bike" : "car";
      lane = 1;
    } else if (r < 0.24) type = "lassi";
    else if (r < 0.33) type = "mirchi";
    else if (r < 0.58) type = "chai";
    items.push({ type, x: LANES[lane], y: -30, r: 15, bob: rand(0, 6) });
  }

  function completeChallenge() {
    if (challengeDone) return;
    challengeDone = true;
    samosaBank += 25;
    score += 100;
    saveBank();
    toast("Mission complete! +25 samosas");
    addPopup(0, 180, "MISSION +25▲", "#7fd6ae");
    if (Audio) Audio.playDeliver();
  }

  function crash(o) {
    o.passed = true;
    o.nearMissed = true;
    if (o.type === "puddle") {
      if (player.vehicle === "car" || player.mirchi > 0) return;
      player.slip = 0.65;
      heat = Math.max(0, heat - 12);
      score = Math.max(0, score - 35);
      shake = 0.18;
      haptic(60);
      toast("Soggy samosas! -12 heat");
      addPopup(player.x, player.y - 36, "-12 HEAT", "#4a9bff");
      spawnParticles(player.x, player.y + 12, "#4a9bff", 12, 85, -70, 60);
      if (Audio) Audio.playCrash();
      o.y = 900;
      if (heat <= 0) finish();
      return;
    }
    if (player.mirchi > 0 || player.vehicle === "car") {
      score += 45;
      shake = 0.16;
      haptic(25);
      addPopup(o.x, o.y, "SMASH! +45", "#7fd6ae");
      spawnParticles(o.x, o.y, "#ffb02e", 12, 120, -140, 60);
      o.y = 900;
      if (Audio) Audio.playNearMiss(combo);
      return;
    }
    if (player.shield) {
      player.shield = false;
      player.invuln = 1.2;
      shake = 0.2;
      haptic([30, 30]);
      toast("Lassi shield saved you!");
      addPopup(player.x, player.y - 36, "SHIELD!", "#fff1cf");
      spawnParticles(player.x, player.y, "#fff1cf", 12, 100, -120, 40);
      o.y = 900;
      if (Audio) Audio.playShield();
      return;
    }
    if (player.invuln > 0) return;
    player.invuln = 1.4;
    heat = Math.max(0, heat - 26);
    combo = 1;
    comboTimer = 0;
    shake = 0.32;
    haptic([90, 40, 90]);
    toast("Samosa alert!");
    addPopup(player.x, player.y - 36, "-26 HEAT", "#ff5a5a");
    spawnParticles(player.x, player.y, "#ffb02e", 14, 110, -150, 50);
    o.y = 900;
    if (Audio) Audio.playCrash();
    if (heat <= 0) finish();
  }

  // --- UPDATE LOOP ---
  function update(dt) {
    if (state !== "playing") return;
    elapsed += dt;
    if (hornCooldown > 0) hornCooldown = Math.max(0, hornCooldown - dt);
    if (honkRing > 0) honkRing = Math.max(0, honkRing - dt);
    if (coachTimer > 0) {
      coachTimer -= dt;
      if (coachTimer <= 0) $("coach").hidden = true;
    }

    const scoreSpeedBonus = Math.min(310, score * 0.085);
    const baseSpeed = 240 + scoreSpeedBonus;

    const nextNight = Math.floor(score / 1500) % 2 === 1;
    if (nextNight !== isNight) {
      isNight = nextNight;
      toast(isNight ? "Night shift! 2x score" : "Morning rush!");
      addPopup(0, 170, isNight ? "NIGHT 2X" : "DAY MODE", isNight ? "#c3b0ff" : "#ffb02e");
    }

    if (!overtime && score >= 4000) {
      overtime = true;
      toast("Working overtime!");
      addPopup(0, 195, "OVERTIME!", "#7fd6ae");
      if (Audio) Audio.playDeliver();
    } else if (!overtime) {
      const newLoc = getLocationForScore(score);
      if (newLoc !== currentLocIndex) {
        currentLocIndex = newLoc;
        toast(`Entering ${LOCATIONS[currentLocIndex].name}!`);
        addPopup(0, 190, LOCATIONS[currentLocIndex].name, "#7fd6ae");
        weather = currentLocIndex === 2 ? "rain" : currentLocIndex >= 4 ? "fog" : "clear";
        if (Audio) Audio.playDeliver();
      }
    }

    if (!challengeDone && activeChallenge.id === "rajouri" && score >= 1000) completeChallenge();

    if (player.vehicle !== "scooter") {
      player.vehicleDist -= curSpeed * dt * 0.095;
      if (player.vehicleDist <= 0) {
        player.vehicle = "scooter";
        player.vehicleDist = 0;
        player.invuln = 1.1;
        toast("Back on scooter!");
      }
    }

    const isMirchi = player.mirchi > 0;
    const isVehicleBoost = player.vehicle === "bike" || player.vehicle === "car";
    const isBoosting = (boostHeld && boostMeter > 2) || isMirchi || isVehicleBoost;
    const isBraking = brakeHeld && !isBoosting;

    const rechargeRate = equippedRide === "rocket" ? 18 : 13;
    if (isMirchi) player.mirchi = Math.max(0, player.mirchi - dt);
    else if (boostHeld && !isVehicleBoost) {
      boostMeter = Math.max(0, boostMeter - dt * 36);
      if (boostMeter <= 1) boostHeld = false;
    } else boostMeter = Math.min(100, boostMeter + dt * rechargeRate);

    const speedMult = player.vehicle === "bike" ? 1.55 : isBoosting ? 1.42 : isBraking ? 0.68 : 1.0;
    curSpeed += (baseSpeed * speedMult - curSpeed) * Math.min(1, dt * 12);
    if (Audio) Audio.updateEngine((curSpeed - 180) / 400, isBoosting);

    const mult = isNight ? 2 : 1;
    score += dt * (isBoosting ? 7 : 3) * (1 + (combo - 1) * 0.15) * mult;
    roadOffset = (roadOffset + curSpeed * dt) % 320;
    heat = Math.max(0, heat - dt * (isBoosting ? 0.65 : 1.05));

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 1;
    }

    for (const r of roadside) {
      r.y += curSpeed * dt;
      if (r.y > WORLD_H + 140) r.y -= 12 * 110;
    }
    if (weather === "rain") {
      for (const r of rainDrops) {
        r.y += curSpeed * 1.4 * dt;
        r.x -= 40 * dt;
        if (r.y > WORLD_H) { r.y = -20; r.x = rand(-220, 220); }
      }
    }

    if (!dropoff && elapsed >= nextDeliveryAt) {
      dropoff = { y: -70, delivered: false };
    }
    if (dropoff) {
      dropoff.y += curSpeed * dt;
      if (!dropoff.delivered && dropoff.y >= player.y - 25) {
        dropoff.delivered = true;
        deliveries++;
        const kerbBonus = player.lane === 2 ? 25 : 0;
        const pts = (80 + kerbBonus) * mult;
        score += pts;
        samosaBank += kerbBonus ? 5 : 3;
        runSamosas += kerbBonus ? 5 : 3;
        saveBank();
        heat = Math.min(100, heat + 14);
        nextDeliveryAt = elapsed + 14;
        haptic(40);
        toast(kerbBonus ? `Kerbside drop! +${pts}` : `Delivered! +${pts}`);
        addPopup(player.x, player.y - 36, `+${pts}`, "#7fd6ae");
        spawnParticles(112, dropoff.y, "#ffb02e", 14, 80, -140, 20);
        if (!challengeDone && activeChallenge.id === "curbside" && kerbBonus) {
          challengeProgress++;
          if (challengeProgress >= activeChallenge.target) completeChallenge();
        }
        if (Audio) Audio.playDeliver();
      }
      if (dropoff.y > WORLD_H + 80) dropoff = null;
    }

    const targetX = LANES[player.lane];
    const diffX = targetX - player.x;
    player.vx += (diffX * 285 - player.vx * 24) * dt;
    player.x += player.vx * dt;

    if (player.slip > 0) {
      player.slip -= dt;
      player.tilt = Math.sin(elapsed * 26) * 0.35;
    } else {
      const targetTilt = clamp(player.vx * 0.0014, -0.34, 0.34);
      player.tilt += (targetTilt - player.tilt) * Math.min(1, dt * 18);
    }

    if (Math.abs(diffX) < 3 && Math.abs(player.vx) < 18) {
      player.x = targetX;
      player.vx = 0;
      if (queuedMove !== 0) {
        const nextDir = queuedMove;
        queuedMove = 0;
        move(nextDir);
      }
    }

    player.squash = Math.max(0, player.squash - dt * 2.4);
    const targetY = isBoosting ? 470 : isBraking ? 520 : 500;
    player.y += (targetY - player.y) * Math.min(1, dt * 10);
    player.invuln = Math.max(0, player.invuln - dt);

    if (isBoosting && Math.random() < 0.78) {
      particles.push({
        x: player.x + rand(-5, 5), y: player.y + 26, vx: rand(-18, 18), vy: rand(75, 145),
        size: rand(3, 6), life: 0.22, maxLife: 0.22,
        color: isMirchi ? "#7fd6ae" : player.vehicle === "bike" ? "#4a9bff" : pick(["#f4632a", "#ffb02e"])
      });
    }

    spawnTimer -= dt * (isBoosting ? 1.25 : 1);
    if (spawnTimer <= 0) {
      spawnObstacle();
      if (score > 750 && Math.random() < 0.26) spawnObstacle();
      spawnTimer = Math.max(0.38, rand(0.95, 1.35) - score * 0.0002);
    }

    eventTimer -= dt;
    if (eventTimer <= 0) {
      triggerRandomEvent();
      eventTimer = rand(11, 16);
    }

    itemTimer -= dt;
    if (itemTimer <= 0) {
      spawnItem();
      itemTimer = rand(1.5, 2.5);
    }

    for (const o of obstacles) {
      o.y += curSpeed * o.speedFactor * dt;
      if (o.type === "rickshaw") o.x = LANES[o.lane] + Math.sin(elapsed * 4 + o.swayPhase) * 4;
      if (!o.honked && (o.type === "auto" || o.type === "bus") && o.lane === player.lane && o.y > player.y - 160 && o.y < player.y - 55) {
        o.honked = true;
        if (Audio && Math.random() < 0.7) Audio.playRandomDelhiHorn(0.85);
      }

      const riderHalfW = player.vehicle === "car" ? 16 : player.vehicle === "bike" ? 9 : 11;
      const hitW = o.w * 0.5 + riderHalfW;
      const hitH = o.h * 0.5 + 15;
      if (Math.abs(o.y - player.y) < hitH && Math.abs(o.x - player.x) < hitW) {
        crash(o);
      } else if (!o.nearMissed && o.type !== "puddle" && o.y > player.y - 12 && o.y < player.y + 34 && Math.abs(o.x - player.x) < hitW + 28) {
        o.nearMissed = true;
        combo = Math.min(8, combo + 1);
        bestCombo = Math.max(bestCombo, combo);
        comboTimer = 3.2;
        const pts = 12 * combo * mult;
        score += pts;
        boostMeter = Math.min(100, boostMeter + 12);
        addPopup(player.x, player.y - 34, `CLOSE CALL ${combo}x! +${pts}`, "#ffb02e");
        if (!challengeDone && activeChallenge.id === "closeCalls") {
          challengeProgress++;
          if (challengeProgress >= activeChallenge.target) completeChallenge();
        }
        if (Audio) Audio.playNearMiss(combo);
      }

      if (!o.passed && o.y > player.y + 38) {
        o.passed = true;
        score += 5 * mult;
      }
    }
    obstacles = obstacles.filter((o) => o.y < WORLD_H + 100);

    for (const it of items) {
      it.y += curSpeed * dt;
      it.bob += dt * 6;
      if (Math.abs(player.x - it.x) < 28 && Math.abs(player.y - it.y) < 32) {
        it.y = 900;
        haptic(18);
        if (it.type === "chai") {
          heat = Math.min(100, heat + 30);
          boostMeter = Math.min(100, boostMeter + 35);
          score += 40 * mult;
          toast("Chai power!");
          addPopup(player.x, player.y - 32, "+30 HEAT & BOOST", "#ffb02e");
        } else if (it.type === "lassi") {
          player.shield = true;
          score += 30 * mult;
          toast("Lassi shield!");
          addPopup(player.x, player.y - 32, "1-HIT SHIELD", "#fff1cf");
          if (Audio) Audio.playShield();
        } else if (it.type === "mirchi") {
          player.mirchi = 4.2;
          score += 60 * mult;
          toast("Mirchi turbo!");
          addPopup(player.x, player.y - 34, "TURBO SMASH!", "#7fd6ae");
        } else if (it.type === "bike") {
          player.vehicle = "bike";
          player.vehicleDist = 100;
          score += 50 * mult;
          toast("100m Sports bike!");
          addPopup(player.x, player.y - 34, "100m SPEED!", "#4a9bff");
        } else if (it.type === "car") {
          player.vehicle = "car";
          player.vehicleDist = 100;
          score += 50 * mult;
          toast("100m Turbo car!");
          addPopup(player.x, player.y - 34, "100m ARMOUR!", "#7fd6ae");
        } else {
          const pts = 15 * combo * mult;
          score += pts;
          samosaBank += 1;
          runSamosas += 1;
          saveBank();
          addPopup(player.x, player.y - 30, `SAMOSA +${pts}`, "#ffb02e");
        }
        spawnParticles(player.x, player.y, "#fff1cf", 8, 75, -95, 30);
        if (Audio && it.type !== "lassi") Audio.playPickup(it.type);
      }
    }
    items = items.filter((i) => i.y < WORLD_H + 40);

    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    particles = particles.filter((p) => p.life > 0);
    for (const pop of popups) { pop.y -= 42 * dt; pop.life -= dt; }
    popups = popups.filter((p) => p.life > 0);

    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) $("toast").classList.remove("show");
    }
    if (shake > 0) shake -= dt;
    if (heat <= 0) finish();
    updateHud();
  }

  // --- RENDER ---
  function render() {
    ctx.save();
    ctx.fillStyle = isNight ? "#120d22" : "#221b38";
    ctx.fillRect(0, 0, viewW, viewH);

    const shakeX = shake > 0 ? rand(-4, 4) : 0;
    const shakeY = shake > 0 ? rand(-4, 4) : 0;
    ctx.translate(viewW / 2 + shakeX, shakeY);
    ctx.scale(worldScale, worldScale);

    // Sidewalks & rooftops outside the 244px road
    const halfRoad = ROAD_W / 2;
    ctx.fillStyle = isNight ? "#1b162e" : "#322b49";
    ctx.fillRect(-400, 0, 800, WORLD_H);

    // Rooftops on both sides
    for (const r of roadside) {
      const rx = r.side < 0 ? -halfRoad - 108 : halfRoad + 108;
      Sprites.draw(ctx, `roof:${currentLocIndex}:${r.roofVariant}`, rx, r.y, 1);
    }

    // Seamless road tile
    for (let y = -320 + roadOffset; y < WORLD_H + 320; y += 320) {
      Sprites.draw(ctx, `road:${currentLocIndex}`, 0, y + 160, 1);
    }

    // Kerb stripes & lane dashes
    ctx.fillStyle = isNight ? "#a855f7" : LOCATIONS[currentLocIndex].kerb;
    ctx.fillRect(-halfRoad, 0, 5, WORLD_H);
    ctx.fillRect(halfRoad - 5, 0, 5, WORLD_H);

    ctx.fillStyle = "#efe5cf";
    for (let y = -80 + (roadOffset % 80); y < WORLD_H; y += 80) {
      ctx.fillRect(-41, y, 4, 38);
      ctx.fillRect(37, y, 4, 38);
    }

    // Roadside props & waving bystanders
    for (const r of roadside) {
      const px = r.side < 0 ? -halfRoad - 22 : halfRoad + 22;
      if (r.prop === "tree") Sprites.draw(ctx, "tree", px, r.y, 1);
      else if (r.prop === "stall") Sprites.draw(ctx, "stall", px, r.y, 1);
      else {
        Sprites.draw(ctx, "lamp", r.side < 0 ? -halfRoad - 8 : halfRoad + 8, r.y, 1);
        if (isNight) Sprites.draw(ctx, "glow:rgba(255,212,90,0.22)", r.side < 0 ? -halfRoad + 16 : halfRoad - 16, r.y, 1);
      }
      const wave = Math.sin(elapsed * 5 + r.phase) > 0 ? "1" : "0";
      Sprites.draw(ctx, `person:${r.personIdx}:${wave}`, r.side < 0 ? -halfRoad - 12 : halfRoad + 12, r.y + 34, 1);
    }

    // Delivery dropoff zone
    if (dropoff) {
      ctx.fillStyle = dropoff.delivered ? "#7fd6ae" : "#ffb02e";
      ctx.fillRect(halfRoad - 24, dropoff.y - 34, 20, 68);
      ctx.fillStyle = "#1a1430";
      ctx.fillRect(halfRoad - 20, dropoff.y - 28, 12, 56);
      Sprites.draw(ctx, "person:0:1", halfRoad + 14, dropoff.y, 1);
    }

    // Items in glowing rings
    for (const it of items) {
      const yy = it.y + Math.sin(it.bob) * 3;
      Sprites.draw(ctx, it.type === "bike" || it.type === "car" ? "glow:rgba(74,155,255,0.45)" : "glow:rgba(255,176,46,0.42)", it.x, yy, 0.45);
      Sprites.draw(ctx, it.type, it.x, yy, 1);
    }

    // Obstacles
    for (const o of obstacles) {
      const sp = o.type === "vip" ? (Math.floor(elapsed * 10) % 2 ? "vip1" : "vip0") : o.type;
      Sprites.draw(ctx, sp, o.x, o.y, 1);
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Player
    if (state !== "menu" && !(player.invuln > 0 && Math.floor(performance.now() / 80) % 2)) {
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.tilt);
      ctx.scale(1 + player.squash * 0.3, 1 - player.squash * 0.18);

      // Headlight cone
      const beamLen = isNight ? -170 : -110;
      const grad = ctx.createLinearGradient(0, -24, 0, beamLen);
      grad.addColorStop(0, isNight ? "rgba(255,243,176,0.48)" : "rgba(255,243,176,0.22)");
      grad.addColorStop(1, "rgba(255,243,176,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-8, -24); ctx.lineTo(8, -24); ctx.lineTo(34, beamLen); ctx.lineTo(-34, beamLen);
      ctx.closePath();
      ctx.fill();

      if (honkRing > 0) {
        ctx.strokeStyle = `rgba(74,155,255,${honkRing * 2})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -10, (0.45 - honkRing) * 140 + 18, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
      if (player.shield) {
        ctx.strokeStyle = "#fff1cf";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (player.mirchi > 0) {
        ctx.strokeStyle = "#7fd6ae";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 36, 0, Math.PI * 2);
        ctx.stroke();
      }

      const pSprite = player.vehicle === "scooter"
        ? `scooter:${equippedRide}${brakeHeld ? ":brake" : ""}`
        : player.vehicle;
      Sprites.draw(ctx, pSprite, 0, 0, 1);
      ctx.restore();
    }

    // Weather / Night overlay
    if (weather === "rain") {
      ctx.strokeStyle = "rgba(156,230,255,0.35)";
      ctx.lineWidth = 1.5;
      for (const r of rainDrops) {
        ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - 4, r.y + r.l); ctx.stroke();
      }
    } else if (weather === "fog" || isNight) {
      ctx.fillStyle = isNight ? "rgba(18,12,34,0.22)" : "rgba(210,220,235,0.12)";
      ctx.fillRect(-400, 0, 800, WORLD_H);
    }

    // Floating popups
    for (const pop of popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = pop.color;
      ctx.font = "700 13px Hind, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  let last = performance.now();
  let rafId = null;

  function loop(now) {
    const dt = Math.min(0.04, (now - last) / 1000 || 0);
    last = now;
    update(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  // Lifecycle & bfcache-safe cleanup
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state === "playing") pause();
  });
  window.addEventListener("pagehide", (e) => {
    if (state === "playing") pause();
    if (!e.persisted && Audio && Audio.destroy) Audio.destroy();
  });
  window.addEventListener("pageshow", () => {
    last = performance.now();
    if (!rafId) rafId = requestAnimationFrame(loop);
  });

  Sprites.hydrate(document);
  setState("menu");
  rafId = requestAnimationFrame(loop);
})();
