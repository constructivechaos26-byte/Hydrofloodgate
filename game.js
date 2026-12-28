(function () {
  "use strict";
  const STORAGE_KEY = "hydro_floodgate_save_v1";
  const LEVELS = window.HYDRO_LEVELS;

  function loadState() {
    try {
      const r = localStorage.getItem(STORAGE_KEY);
      if (r) {
        const p = JSON.parse(r);
        return { stars: p.stars || {}, sound: p.sound !== false, colorblind: !!p.colorblind, rulesSeen: !!p.rulesSeen };
      }
    } catch (_) {}
    return { stars: {}, sound: true, colorblind: false, rulesSeen: false };
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appState)); } catch (_) {}
  }

  let appState = loadState(), currentLevelIdx = 0, gateDirs = {}, tapCount = 0;
  let isRunning = false, animTimer = null, resetConfirm = false, audioCtx = null;
  let activeWater = new Set(), burstTiles = new Set(), winTiles = new Set();

  function playTone(f, d, t, g) {
    if (!appState.sound) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const o = audioCtx.createOscillator(), gn = audioCtx.createGain();
      o.type = t || "sine";
      o.frequency.setValueAtTime(f, audioCtx.currentTime);
      gn.gain.setValueAtTime(g || 0.08, audioCtx.currentTime);
      gn.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + d);
      o.connect(gn); gn.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + d);
    } catch (_) {}
  }

  const playClick = () => playTone(520, 0.06, "triangle", 0.07);
  const playFlowStep = (s) => playTone(260 + s * 35, 0.09, "sine", 0.05);
  const playCrash = () => { playTone(130, 0.28, "sawtooth", 0.12); setTimeout(() => playTone(85, 0.35, "square", 0.1), 90); };
  const playWin = () => { playTone(523, 0.12, "triangle", 0.09); setTimeout(() => playTone(659, 0.12, "triangle", 0.09), 100); setTimeout(() => playTone(784, 0.25, "triangle", 0.11), 200); };

  const $ = (id) => document.getElementById(id);
  const elHome = $("screen-home"), elGame = $("screen-game"), elHomeStars = $("home-stars"), elLevelBtns = $("level-buttons");
  const elBtnPlay = $("btn-play"), elBtnSound = $("btn-sound"), elBtnColorblind = $("btn-colorblind"), elBtnReset = $("btn-reset");
  const elBtnBack = $("btn-back"), elLevelTitle = $("game-level-title"), elLevelStars = $("game-level-stars"), elBtnRules = $("btn-rules-toggle");
  const elRulesBox = $("rules-box"), elHudPressure = $("hud-pressure"), elHudTaps = $("hud-taps"), elGrid = $("grid");
  const elBtnRun = $("btn-run"), elBtnResetGates = $("btn-reset-gates"), elModalOverlay = $("result-overlay"), elModalCard = $("result-card");
  const elResBadge = $("result-badge"), elResTitle = $("result-title"), elResStars = $("result-stars"), elResDesc = $("result-desc"), elResScience = $("result-science");
  const elBtnFixRetry = $("btn-fix-retry"), elBtnPlayAgain = $("btn-play-again"), elBtnNextLevel = $("btn-next-level"), elBtnResultMenu = $("btn-result-menu");

  function getTotalStars() { return LEVELS.reduce((a, l) => a + (appState.stars[l.id] || 0), 0); }
  function renderStars(n) { return "★★★".slice(0, n) + "☆☆☆".slice(0, 3 - n); }

  function applyTheme() {
    document.body.classList.toggle("colorblind", appState.colorblind);
    elBtnSound.textContent = "Sound: " + (appState.sound ? "ON" : "OFF");
    elBtnColorblind.textContent = "Colorblind: " + (appState.colorblind ? "ON" : "OFF");
  }

  function renderHome() {
    applyTheme();
    elHomeStars.textContent = "★ " + getTotalStars() + " / " + (LEVELS.length * 3) + " Stars";
    let next = 0;
    for (let i = 0; i < LEVELS.length; i++) {
      if (!(appState.stars[LEVELS[i].id] || 0)) { next = i; break; }
    }
    elBtnPlay.textContent = "PLAY LEVEL " + LEVELS[next].id + ": " + LEVELS[next].name.toUpperCase();
    elBtnPlay.onclick = () => { playClick(); openLevel(next); };
    elLevelBtns.innerHTML = "";
    LEVELS.forEach((l, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "level-btn";
      b.innerHTML = '<span class="lvl-num">Level ' + l.id + '</span><span class="lvl-name">' + l.name + '</span><span class="lvl-stars">' + renderStars(appState.stars[l.id] || 0) + '</span>';
      b.onclick = () => { playClick(); openLevel(i); };
      elLevelBtns.appendChild(b);
    });
  }

  function clearTimer() { if (animTimer !== null) { clearTimeout(animTimer); animTimer = null; } }

  function resetLevelGates() {
    clearTimer(); isRunning = false; activeWater = new Set(); burstTiles = new Set(); winTiles = new Set();
    tapCount = 0; gateDirs = {};
    const cells = LEVELS[currentLevelIdx].cells;
    Object.keys(cells).forEach((k) => { if (cells[k].type === "gate") gateDirs[k] = cells[k].dir; });
    elModalOverlay.classList.add("hidden"); elGrid.classList.remove("shake");
    renderGame();
  }

  function openLevel(i) {
    currentLevelIdx = i;
    elHome.classList.remove("active"); elGame.classList.add("active");
    elRulesBox.classList.toggle("hidden", appState.rulesSeen);
    resetLevelGates();
  }

  function clearWaterOnly() {
    clearTimer(); isRunning = false; activeWater = new Set(); burstTiles = new Set(); winTiles = new Set();
    elModalOverlay.classList.add("hidden"); elGrid.classList.remove("shake");
    renderGame();
  }

  function renderGame() {
    const lvl = LEVELS[currentLevelIdx];
    elLevelTitle.textContent = "Level " + lvl.id + ": " + lvl.name;
    elLevelStars.textContent = renderStars(appState.stars[lvl.id] || 0);
    elHudPressure.textContent = "Storm: " + lvl.pressure + "X";
    elHudTaps.textContent = "Taps: " + tapCount + " (3★ ≤ " + lvl.optimalTaps + ")";
    elBtnRun.disabled = isRunning;
    elGrid.innerHTML = "";

    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const k = r + "," + c, cell = lvl.cells[k];
        const tile = document.createElement(cell && cell.type === "gate" ? "button" : "div");
        if (tile.tagName === "BUTTON") tile.type = "button";
        let cls = "tile ", ic = "", lb = "", sb = "", tg = "";
        if (!cell) { cls += "tile-rock"; }
        else if (cell.type === "inlet") { cls += "tile-inlet"; ic = "⛈️"; lb = cell.pressure + "X IN"; sb = "↓"; }
        else if (cell.type === "gate") {
          const d = gateDirs[k];
          cls += "tile-gate" + (cell.material === "steel" ? " tile-steel" : "");
          ic = d === "down" ? "⬇️" : "➡️"; lb = d === "down" ? "DOWN" : "RIGHT";
          sb = cell.material === "steel" ? "MAX 2X" : "GATE"; tg = '<span class="tap-tag">TAP</span>';
          tile.disabled = isRunning;
          tile.onclick = () => { if (isRunning) return; playClick(); gateDirs[k] = gateDirs[k] === "down" ? "right" : "down"; tapCount++; renderGame(); };
        } else if (cell.type === "pipe_v" || cell.type === "pipe_h") {
          cls += "tile-pipe" + (cell.material === "wood" ? " tile-wood" : "");
          ic = cell.type === "pipe_v" ? "│" : "─"; lb = cell.material === "wood" ? "WOOD" : "PIPE"; sb = cell.material === "wood" ? "MAX 1X" : "";
        } else if (cell.type === "corner_dr") { cls += "tile-pipe"; ic = "┐"; lb = "TURN"; sb = "→ to ↓"; }
        else if (cell.type === "splitter") { cls += "tile-steel"; ic = "⑂"; lb = "SPLIT"; sb = "2X→1X"; }
        else if (cell.type === "junction") { cls += "tile-steel"; ic = "╋"; lb = "STEEL"; sb = "MAX 2X"; }
        else if (cell.type === "town") { cls += "tile-town"; ic = "🏘️"; lb = cell.label || "TOWN"; sb = "DANGER"; }
        else if (cell.type === "mud") { cls += "tile-mud"; ic = "⚠️"; lb = "MUD"; sb = "TRAP"; }
        else if (cell.type === "reservoir") { cls += "tile-goal"; ic = "💧"; lb = cell.label || "TANK"; sb = "MAX " + cell.maxP + "X"; }
        else if (cell.type === "turbine") { cls += "tile-goal"; ic = "⚡"; lb = cell.label || "TURBINE"; sb = "MAX " + cell.maxP + "X"; }

        if (activeWater.has(k)) cls += " water-active";
        if (burstTiles.has(k)) cls += " tile-burst";
        if (winTiles.has(k)) cls += " tile-win-lit";
        tile.className = cls;
        tile.innerHTML = tg + '<span class="tile-icon">' + ic + '</span>' + (lb ? '<span class="tile-label">' + lb + '</span>' : '') + (sb ? '<span class="tile-sub">' + sb + '</span>' : '');
        elGrid.appendChild(tile);
      }
    }
  }

  function simulateFlow() {
    const lvl = LEVELS[currentLevelIdx], steps = [], failures = [], goalsHit = [];
    const ik = Object.keys(lvl.cells).find((k) => lvl.cells[k].type === "inlet"), p = ik.split(",");
    let frontier = [{ r: +p[0], c: +p[1], p: lvl.pressure }];

    for (let g = 0; g < 14 && frontier.length > 0; g++) {
      const map = {};
      frontier.forEach((s) => { const k = s.r + "," + s.c; if (!map[k]) map[k] = { r: s.r, c: s.c, p: s.p }; else map[k].p += s.p; });
      const keys = Object.keys(map);
      steps.push(keys);
      const next = [];
      keys.forEach((k) => {
        const st = map[k], cell = lvl.cells[k];
        if (!cell) { failures.push({ key: k, title: "Pipe Missing!", desc: "Water spilled into open canyon rock." }); return; }
        if (cell.type === "town") { failures.push({ key: k, title: (cell.label || "Town") + " Flooded!", desc: "Stormwater reached the houses. Flip a gate to steer clear!" }); return; }
        if (cell.type === "mud") { failures.push({ key: k, title: "Mud Trap Overflow!", desc: "Water hit the unstable mudslide hazard." }); return; }
        if (cell.maxP && st.p > cell.maxP) { failures.push({ key: k, title: "Pipe Burst at " + st.p + "X!", desc: "That pipe only holds " + cell.maxP + "X pressure. Split the flow or use Steel!" }); return; }
        if (cell.type === "turbine" || cell.type === "reservoir") { goalsHit.push(k); return; }
        if (cell.type === "inlet" || cell.type === "pipe_v" || cell.type === "corner_dr" || cell.type === "junction") next.push({ r: st.r + 1, c: st.c, p: st.p });
        else if (cell.type === "pipe_h") next.push({ r: st.r, c: st.c + 1, p: st.p });
        else if (cell.type === "gate") next.push(gateDirs[k] === "down" ? { r: st.r + 1, c: st.c, p: st.p } : { r: st.r, c: st.c + 1, p: st.p });
        else if (cell.type === "splitter") { const sp = Math.max(1, Math.floor(st.p / 2)); next.push({ r: st.r + 1, c: st.c, p: sp }, { r: st.r, c: st.c + 1, p: sp }); }
      });
      frontier = next;
    }
    return { steps, failures, goalsHit };
  }

  function runSimulation() {
    if (isRunning) return;
    isRunning = true; appState.rulesSeen = true; saveState(); elRulesBox.classList.add("hidden");
    activeWater = new Set(); burstTiles = new Set(); winTiles = new Set(); renderGame();
    const sim = simulateFlow();
    let idx = 0;
    function step() {
      if (idx < sim.steps.length) { sim.steps[idx].forEach((k) => activeWater.add(k)); playFlowStep(idx++); renderGame(); animTimer = setTimeout(step, 240); }
      else { finishSim(sim); }
    }
    step();
  }

  function finishSim(sim) {
    isRunning = false;
    const lvl = LEVELS[currentLevelIdx];
    if (sim.failures.length > 0) {
      sim.failures.forEach((f) => burstTiles.add(f.key)); elGrid.classList.add("shake"); playCrash(); renderGame();
      showModal(false, sim.failures[0].title, 0, sim.failures[0].desc, lvl.failScience);
    } else {
      sim.goalsHit.forEach((k) => winTiles.add(k)); playWin(); renderGame();
      const stars = tapCount <= lvl.optimalTaps ? 3 : 2;
      appState.stars[lvl.id] = Math.max(appState.stars[lvl.id] || 0, stars); saveState();
      const final = currentLevelIdx === LEVELS.length - 1;
      showModal(true, final ? "All 5 Levels Complete!" : "Grid Powered!", stars, stars === 3 ? "Flawless efficiency in " + tapCount + " tap" + (tapCount === 1 ? "" : "s") + "!" : "Safe routing! Solve in ≤ " + lvl.optimalTaps + " taps for 3 Stars.", lvl.winScience);
    }
  }

  function showModal(win, title, stars, desc, sci) {
    elModalCard.className = "modal-card " + (win ? "win" : "fail");
    elResBadge.textContent = win ? "SUCCESS!" : "DISASTER!";
    elResTitle.textContent = title;
    elResStars.textContent = win ? renderStars(stars) : "💥";
    elResDesc.textContent = desc;
    elResScience.textContent = sci;
    elBtnFixRetry.classList.toggle("hidden", win);
    elBtnNextLevel.classList.toggle("hidden", !win || currentLevelIdx >= LEVELS.length - 1);
    elModalOverlay.classList.remove("hidden");
  }

  elBtnSound.onclick = () => { appState.sound = !appState.sound; saveState(); applyTheme(); playClick(); };
  elBtnColorblind.onclick = () => { playClick(); appState.colorblind = !appState.colorblind; saveState(); applyTheme(); };
  elBtnReset.onclick = () => {
    playClick();
    if (!resetConfirm) { resetConfirm = true; elBtnReset.textContent = "Tap Again to Confirm Reset"; setTimeout(() => { resetConfirm = false; elBtnReset.textContent = "Reset All Progress"; }, 3000); return; }
    resetConfirm = false; elBtnReset.textContent = "Reset All Progress"; appState.stars = {}; appState.rulesSeen = false; saveState(); renderHome();
  };
  elBtnBack.onclick = () => { playClick(); clearTimer(); isRunning = false; elModalOverlay.classList.add("hidden"); elGame.classList.remove("active"); elHome.classList.add("active"); renderHome(); };
  elBtnRules.onclick = () => { playClick(); elRulesBox.classList.toggle("hidden"); };
  elBtnRun.onclick = runSimulation;
  elBtnResetGates.onclick = () => { playClick(); resetLevelGates(); };
  elBtnFixRetry.onclick = () => { playClick(); clearWaterOnly(); };
  elBtnPlayAgain.onclick = () => { playClick(); resetLevelGates(); };
  elBtnNextLevel.onclick = () => { playClick(); if (currentLevelIdx < LEVELS.length - 1) openLevel(currentLevelIdx + 1); };
  elBtnResultMenu.onclick = () => elBtnBack.click();
  renderHome();
})();
// END OF GAME