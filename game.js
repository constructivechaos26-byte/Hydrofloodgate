(function () {
  "use strict";
  const STORAGE_KEY = "hydro_floodgate_v2";
  const LEVELS = window.HYDRO_LEVELS;
  const DELTA = { N:[-1,0], E:[0,1], S:[1,0], W:[0,-1] };
  const OPP = { N:"S", E:"W", S:"N", W:"E" };

  // Inject shared 3D pipe gradients once
  (function injectDefs() {
    if (document.getElementById("hydro-svg-defs")) return;
    const d = document.createElement("div");
    d.innerHTML = '<svg id="hydro-svg-defs" width="0" height="0" style="position:absolute;visibility:hidden"><defs>' +
      '<linearGradient id="gBrass" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fbbf24"/><stop offset="50%" stop-color="#d97706"/><stop offset="100%" stop-color="#78350f"/></linearGradient>' +
      '<linearGradient id="gSteel" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f1f5f9"/><stop offset="50%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#475569"/></linearGradient>' +
      '<linearGradient id="gWood" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#d97706"/><stop offset="55%" stop-color="#92400e"/><stop offset="100%" stop-color="#451a03"/></linearGradient>' +
      '<linearGradient id="gFixed" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#64748b"/><stop offset="50%" stop-color="#475569"/><stop offset="100%" stop-color="#1e293b"/></linearGradient>' +
      '<linearGradient id="gCloud" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#7dd3fc"/><stop offset="100%" stop-color="#0284c7"/></linearGradient>' +
      '<linearGradient id="gCity" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#334155"/><stop offset="100%" stop-color="#0f172a"/></linearGradient>' +
      '</defs></svg>';
    document.body.appendChild(d.firstChild);
  })();

  function loadState() {
    try { const r = localStorage.getItem(STORAGE_KEY); if (r) { const p = JSON.parse(r); return { stars:p.stars||{}, sound:p.sound!==false, colorblind:!!p.colorblind, rulesSeen:!!p.rulesSeen }; } } catch (_) {}
    return { stars:{}, sound:true, colorblind:false, rulesSeen:false };
  }
  function saveState() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appState)); } catch (_) {} }

  let appState = loadState(), curIdx = 0, rots = {}, tapCount = 0, isRunning = false, animTimer = null, resetConfirm = false, audioCtx = null;
  let activeTiles = new Set(), poweredGoals = new Set(), burstTiles = new Set();

  function playTone(f, d, t, g) {
    if (!appState.sound) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const o = audioCtx.createOscillator(), gn = audioCtx.createGain();
      o.type = t||"sine"; o.frequency.setValueAtTime(f, audioCtx.currentTime);
      gn.gain.setValueAtTime(g||0.07, audioCtx.currentTime);
      gn.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + d);
      o.connect(gn); gn.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + d);
    } catch (_) {}
  }
  const playClick = () => playTone(580, 0.05, "triangle", 0.06);
  const playStep = (s) => playTone(250 + s * 28, 0.08, "sine", 0.045);
  const playCrash = () => { playTone(130, 0.25, "sawtooth", 0.11); setTimeout(() => playTone(80, 0.32, "square", 0.09), 90); };
  const playWin = () => { playTone(523, 0.11, "triangle", 0.08); setTimeout(() => playTone(659, 0.11, "triangle", 0.08), 100); setTimeout(() => playTone(784, 0.22, "triangle", 0.1), 200); };

  const $ = (id) => document.getElementById(id);
  const elHome = $("screen-home"), elGame = $("screen-game"), elHomeStars = $("home-stars"), elLevelBtns = $("level-buttons");
  const elBtnPlay = $("btn-play"), elBtnSound = $("btn-sound"), elBtnColorblind = $("btn-colorblind"), elBtnReset = $("btn-reset");
  const elBtnBack = $("btn-back"), elLevelTitle = $("game-level-title"), elLevelStars = $("game-level-stars"), elBtnRules = $("btn-rules-toggle");
  const elRulesBox = $("rules-box"), elHudPressure = $("hud-pressure"), elHudTaps = $("hud-taps"), elGrid = $("grid");
  const elBtnRun = $("btn-run"), elBtnResetGates = $("btn-reset-gates"), elModalOverlay = $("result-overlay"), elModalCard = $("result-card");
  const elResBadge = $("result-badge"), elResTitle = $("result-title"), elResStars = $("result-stars"), elResDesc = $("result-desc"), elResScience = $("result-science");
  const elBtnFixRetry = $("btn-fix-retry"), elBtnPlayAgain = $("btn-play-again"), elBtnNextLevel = $("btn-next-level"), elBtnResultMenu = $("btn-result-menu");

  function getPorts(cell, rot) {
    if (cell.type === "straight") return (rot % 2 === 0) ? ["N","S"] : ["E","W"];
    if (cell.type === "elbow") return [["N","E"],["E","S"],["S","W"],["W","N"]][rot % 4];
    if (cell.type === "tee") return [["W","E","S"],["N","S","W"],["W","E","N"],["N","S","E"]][rot % 4];
    return [];
  }

  function svgTile(cell, rot, isWet, isBurst, isGoalLit) {
    if (!cell) {
      return '<svg viewBox="0 0 100 100"><circle cx="14" cy="14" r="2.2" fill="#1e293b"/><circle cx="86" cy="14" r="2.2" fill="#1e293b"/><circle cx="14" cy="86" r="2.2" fill="#1e293b"/><circle cx="86" cy="86" r="2.2" fill="#1e293b"/></svg>';
    }
    const gRef = cell.mat === "steel" ? "url(#gSteel)" : cell.mat === "wood" ? "url(#gWood)" : (cell.fixed ? "url(#gFixed)" : "url(#gBrass)");
    const wCore = isWet ? '<path d="{D}" stroke="var(--water)" stroke-width="14" stroke-linecap="round" fill="none"/><path d="{D}" stroke="var(--water-glow)" stroke-width="8" stroke-linecap="round" fill="none" class="water-flow"/>' : "";

    if (cell.type === "inlet") {
      return '<svg viewBox="0 0 100 100"><rect x="33" y="42" width="34" height="58" fill="url(#gSteel)"/><rect x="39" y="44" width="22" height="56" fill="#070b12"/><path d="M49,46 L49,100" stroke="var(--water)" stroke-width="15"/><path d="M49,46 L49,100" stroke="var(--water-glow)" stroke-width="8" class="water-flow"/><path d="M22,44 Q18,24 38,22 Q48,8 66,18 Q84,20 80,44 Z" fill="url(#gCloud)" stroke="#bae6fd" stroke-width="2"/><polygon points="52,18 44,31 50,31 46,42 58,28 52,28" fill="#fef08a"/><rect x="30" y="91" width="40" height="9" rx="2" fill="url(#gSteel)"/></svg><span class="badge-mini">' + cell.p + 'X</span>';
    }
    if (cell.type === "town") {
      return '<svg viewBox="0 0 100 100"><rect x="14" y="40" width="24" height="48" rx="2" fill="url(#gCity)" stroke="#475569" stroke-width="1.5"/><rect x="38" y="24" width="28" height="64" rx="2" fill="url(#gCity)" stroke="#64748b" stroke-width="1.5"/><rect x="64" y="46" width="22" height="42" rx="2" fill="url(#gCity)" stroke="#475569" stroke-width="1.5"/><line x1="52" y1="12" x2="52" y2="24" stroke="#ef4444" stroke-width="2.5"/><circle cx="52" cy="11" r="3" fill="#ef4444"/><rect x="44" y="34" width="6" height="6" fill="#fbbf24"/><rect x="54" y="34" width="6" height="6" fill="#fbbf24"/><rect x="44" y="46" width="6" height="6" fill="#fbbf24"/><rect x="20" y="50" width="5" height="5" fill="#fde047"/><rect x="70" y="56" width="5" height="5" fill="#fde047"/><rect x="10" y="86" width="80" height="5" rx="2" fill="#ef4444" opacity=".6"/></svg><span class="badge-mini">' + (cell.label||"TOWN") + '</span>';
    }
    if (cell.type === "mud") {
      return '<svg viewBox="0 0 100 100"><path d="M16,74 Q50,54 84,74 L84,86 L16,86 Z" fill="#78350f" stroke="#b45309" stroke-width="2"/><polygon points="50,18 76,66 24,66" fill="#f59e0b" stroke="#78350f" stroke-width="3" stroke-linejoin="round"/><rect x="47" y="33" width="6" height="16" rx="2" fill="#111"/><circle cx="50" cy="56" r="3.5" fill="#111"/></svg><span class="badge-mini">MUD</span>';
    }
    if (cell.type === "reservoir") {
      const fC = isGoalLit ? "var(--safe)" : "#475569";
      return '<svg viewBox="0 0 100 100"><rect x="20" y="16" width="60" height="68" rx="8" fill="#070b12" stroke="' + fC + '" stroke-width="4"/><rect x="25" y="' + (isGoalLit?28:64) + '" width="50" height="' + (isGoalLit?51:15) + '" rx="4" fill="var(--water)"/><rect x="16" y="12" width="68" height="10" rx="3" fill="url(#gSteel)"/><rect x="16" y="78" width="68" height="10" rx="3" fill="url(#gSteel)"/><line x1="30" y1="38" x2="42" y2="38" stroke="rgba(255,255,255,.35)" stroke-width="2"/><line x1="30" y1="54" x2="42" y2="54" stroke="rgba(255,255,255,.35)" stroke-width="2"/></svg><span class="badge-mini">' + cell.label + '</span>';
    }
    if (cell.type === "turbine") {
      const spin = isGoalLit ? " turbine-spin" : "", ring = isGoalLit ? "var(--safe)" : "#475569";
      return '<svg viewBox="0 0 100 100"><circle cx="50" cy="48" r="34" fill="#070b12" stroke="url(#gSteel)" stroke-width="6"/><circle cx="50" cy="48" r="28" fill="none" stroke="' + ring + '" stroke-width="3"/><g class="' + spin + '"><path d="M50,48 L43,22 L57,22 Z M50,48 L43,74 L57,74 Z M50,48 L24,41 L24,55 Z M50,48 L76,41 L76,55 Z" fill="' + (isGoalLit?"#38bdf8":"#64748b") + '"/></g><circle cx="50" cy="48" r="8" fill="url(#gBrass)" stroke="#fef08a" stroke-width="1.5"/></svg><span class="badge-mini">' + cell.label + '</span>';
    }
    if (cell.type === "cross") {
      return '<svg viewBox="0 0 100 100"><path d="M50,0 L50,100" stroke="url(#gFixed)" stroke-width="26"/><path d="M50,0 L50,100" stroke="#070b12" stroke-width="14"/>' + (isWet?'<path d="M50,0 L50,100" stroke="var(--water-glow)" stroke-width="9" class="water-flow"/>':'') + '<rect x="0" y="31" width="100" height="38" fill="rgba(0,0,0,.45)"/><path d="M0,50 L100,50" stroke="url(#gSteel)" stroke-width="30"/><path d="M0,50 L100,50" stroke="#070b12" stroke-width="16"/>' + (isWet?'<path d="M0,50 L100,50" stroke="var(--water-glow)" stroke-width="10" class="water-flow"/>':'') + '<rect x="32" y="32" width="36" height="36" rx="6" fill="#1e293b" stroke="#cbd5e1" stroke-width="2.5"/><circle cx="39" cy="39" r="2" fill="#94a3b8"/><circle cx="61" cy="39" r="2" fill="#94a3b8"/><circle cx="39" cy="61" r="2" fill="#94a3b8"/><circle cx="61" cy="61" r="2" fill="#94a3b8"/></svg><span class="badge-mini">BRIDGE</span>';
    }
    if (cell.type === "junction") {
      const pD = "M0,50 L100,50 M50,50 L50,100";
      return '<svg viewBox="0 0 100 100"><path d="' + pD + '" stroke="url(#gSteel)" stroke-width="32" fill="none"/><path d="' + pD + '" stroke="#070b12" stroke-width="18" fill="none"/>' + wCore.replace(/\{D\}/g, pD) + '<rect x="0" y="30" width="8" height="40" rx="2" fill="url(#gSteel)"/><rect x="92" y="30" width="8" height="40" rx="2" fill="url(#gSteel)"/><rect x="30" y="92" width="40" height="8" rx="2" fill="url(#gSteel)"/><circle cx="50" cy="50" r="15" fill="#1e293b" stroke="#f8fafc" stroke-width="3"/></svg><span class="badge-mini">2X</span>';
    }

    let pathD = "", flanges = "";
    if (cell.type === "straight") {
      pathD = "M50,0 L50,100";
      flanges = '<rect x="30" y="0" width="40" height="8" rx="2" fill="' + gRef + '"/><rect x="30" y="92" width="40" height="8" rx="2" fill="' + gRef + '"/>';
    } else if (cell.type === "elbow") {
      pathD = "M50,0 L50,50 L100,50";
      flanges = '<rect x="30" y="0" width="40" height="8" rx="2" fill="' + gRef + '"/><rect x="92" y="30" width="8" height="40" rx="2" fill="' + gRef + '"/><circle cx="50" cy="50" r="17" fill="' + gRef + '"/><circle cx="50" cy="50" r="9" fill="#070b12"/>';
    } else if (cell.type === "tee") {
      pathD = "M0,50 L100,50 M50,50 L50,100";
      flanges = '<rect x="0" y="30" width="8" height="40" rx="2" fill="' + gRef + '"/><rect x="92" y="30" width="8" height="40" rx="2" fill="' + gRef + '"/><rect x="30" y="92" width="40" height="8" rx="2" fill="' + gRef + '"/><circle cx="50" cy="50" r="14" fill="' + gRef + '"/>';
    }
    const deg = rot * 90, wTag = cell.mat === "wood" ? '<span class="badge-mini">1X</span>' : (cell.mat === "steel" ? '<span class="badge-mini">2X</span>' : "");
    return '<svg viewBox="0 0 100 100"><g class="pipe-g" style="transform:rotate(' + deg + 'deg)"><path d="' + pathD + '" stroke="' + gRef + '" stroke-width="32" stroke-linecap="square" fill="none"/><path d="' + pathD + '" stroke="#070b12" stroke-width="18" stroke-linecap="square" fill="none"/>' + flanges + wCore.replace(/\{D\}/g, pathD) + '</g></svg>' + wTag;
  }

  function renderHome() {
    document.body.classList.toggle("colorblind", appState.colorblind);
    elBtnSound.textContent = "Sound: " + (appState.sound ? "ON" : "OFF");
    elBtnColorblind.textContent = "Colorblind: " + (appState.colorblind ? "ON" : "OFF");
    const total = LEVELS.reduce((a, l) => a + (appState.stars[l.id] || 0), 0);
    elHomeStars.textContent = "★ " + total + " / " + (LEVELS.length * 3) + " Stars";
    let next = 0;
    for (let i = 0; i < LEVELS.length; i++) { if (!(appState.stars[LEVELS[i].id] || 0)) { next = i; break; } }
    elBtnPlay.textContent = "PLAY LEVEL " + LEVELS[next].id + ": " + LEVELS[next].name.toUpperCase();
    elBtnPlay.onclick = () => { playClick(); openLevel(next); };
    elLevelBtns.innerHTML = "";
    LEVELS.forEach((l, i) => {
      const s = appState.stars[l.id] || 0, b = document.createElement("button");
      b.type = "button"; b.className = "level-btn";
      b.innerHTML = '<span class="lvl-num">Level ' + l.id + '</span><span class="lvl-name">' + l.name + '</span><span class="lvl-stars">' + ("★★★".slice(0,s)+"☆☆☆".slice(0,3-s)) + '</span>';
      b.onclick = () => { playClick(); openLevel(i); };
      elLevelBtns.appendChild(b);
    });
  }

  function clearTimer() { if (animTimer !== null) { clearTimeout(animTimer); animTimer = null; } }
  function resetLevel() {
    clearTimer(); isRunning = false; activeTiles = new Set(); poweredGoals = new Set(); burstTiles = new Set(); tapCount = 0; rots = {};
    const cells = LEVELS[curIdx].cells;
    Object.keys(cells).forEach((k) => { if (cells[k].rot !== undefined) rots[k] = cells[k].rot; });
    elModalOverlay.classList.add("hidden"); elGrid.classList.remove("shake"); renderGame();
  }
  function openLevel(i) { curIdx = i; elHome.classList.remove("active"); elGame.classList.add("active"); elRulesBox.classList.toggle("hidden", appState.rulesSeen); resetLevel(); }
  function clearWater() { clearTimer(); isRunning = false; activeTiles = new Set(); poweredGoals = new Set(); burstTiles = new Set(); elModalOverlay.classList.add("hidden"); elGrid.classList.remove("shake"); renderGame(); }

  function renderGame() {
    const lvl = LEVELS[curIdx], s = appState.stars[lvl.id] || 0;
    elLevelTitle.textContent = "Level " + lvl.id + ": " + lvl.name;
    elLevelStars.textContent = "★★★".slice(0,s) + "☆☆☆".slice(0,3-s);
    elHudPressure.textContent = "Storm: " + lvl.pressure;
    elHudTaps.textContent = "Taps: " + tapCount + " (3★ ≤ " + lvl.optimalTaps + ")";
    elBtnRun.disabled = isRunning; elGrid.innerHTML = "";
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 4; c++) {
        const k = r + "," + c, cell = lvl.cells[k];
        const canTap = cell && !cell.fixed && (cell.type === "straight" || cell.type === "elbow" || cell.type === "tee");
        const tile = document.createElement(canTap ? "button" : "div");
        if (canTap) tile.type = "button";
        let cls = "tile ";
        if (!cell) cls += "tile-rock";
        else if (canTap) {
          cls += "tile-rotatable" + (cell.mat === "steel" ? " tile-steel" : cell.mat === "wood" ? " tile-wood" : "");
          tile.disabled = isRunning;
          tile.onclick = () => { if (isRunning) return; playClick(); rots[k] = (rots[k] + 1) % (cell.type === "straight" ? 2 : 4); tapCount++; renderGame(); };
        } else if (cell.type === "inlet") cls += "tile-inlet";
        else if (cell.type === "town" || cell.type === "mud") cls += "tile-hazard";
        else if (cell.type === "turbine" || cell.type === "reservoir") cls += "tile-goal";
        else cls += "tile-fixed-pipe";
        if (burstTiles.has(k)) cls += " tile-burst";
        if (poweredGoals.has(k)) cls += " tile-win-lit";
        tile.className = cls;
        tile.innerHTML = svgTile(cell, rots[k] || 0, activeTiles.has(k), burstTiles.has(k), poweredGoals.has(k));
        elGrid.appendChild(tile);
      }
    }
  }

  function simulate() {
    const lvl = LEVELS[curIdx], steps = [], fails = [], goalsHit = new Set(), visited = new Set();
    let totalGoals = 0, frontier = [];
    Object.keys(lvl.cells).forEach((k) => {
      const cell = lvl.cells[k], [r, c] = k.split(",").map(Number);
      if (cell.type === "turbine" || cell.type === "reservoir") totalGoals++;
      if (cell.type === "inlet") frontier.push({ r, c, inSide:null, p:cell.p, prev:null });
    });
    for (let g = 0; g < 22 && frontier.length > 0; g++) {
      const buckets = {};
      frontier.forEach((s) => { const k = s.r + "," + s.c; if (!buckets[k]) buckets[k] = []; buckets[k].push(s); });
      const stepHit = [], next = [];
      Object.keys(buckets).forEach((k) => {
        const list = buckets[k], cell = lvl.cells[k];
        if (!cell) { fails.push({ key:list[0].prev||k, title:"Pipe Leak!", desc:"An open pipe spilled water into the canyon!" }); return; }
        stepHit.push(k);
        if (cell.type === "town") { fails.push({ key:k, title:(cell.label||"Town")+" Flooded!", desc:"Stormwater hit the houses! Rotate pipes away." }); return; }
        if (cell.type === "mud") { fails.push({ key:k, title:"Mudslide!", desc:"Water triggered an unstable mud hazard." }); return; }
        if (cell.type === "inlet") { const out = cell.out, d = DELTA[out], s = list[0]; next.push({ r:s.r+d[0], c:s.c+d[1], inSide:OPP[out], p:cell.p, prev:k }); return; }
        if (cell.type === "cross") {
          list.forEach((s) => { const out = OPP[s.inSide], vk = k+":"+out; if (visited.has(vk)) return; visited.add(vk); if (s.p > cell.maxP) { fails.push({ key:k, title:"Bridge Burst!", desc:"Too much pressure on the bridge." }); return; } const d = DELTA[out]; next.push({ r:s.r+d[0], c:s.c+d[1], inSide:OPP[out], p:s.p, prev:k }); }); return;
        }
        if (cell.type === "junction") {
          const bad = list.find((s) => s.inSide !== "W" && s.inSide !== "E"); if (bad) { fails.push({ key:bad.prev||k, title:"Pipe Leak!", desc:"Steel Junction only accepts streams from Left & Right!" }); return; }
          const tot = list.reduce((a, b) => a + b.p, 0); if (tot > cell.maxP) { fails.push({ key:k, title:"Junction Burst!", desc:"Pressure exceeded 2X!" }); return; }
          const vk = k+":S"; if (visited.has(vk)) return; visited.add(vk); next.push({ r:list[0].r+1, c:list[0].c, inSide:"N", p:tot, prev:k }); return;
        }
        if (cell.type === "turbine" || cell.type === "reservoir") {
          const tot = list.reduce((a, b) => a + b.p, 0); if (tot > cell.maxP) { fails.push({ key:k, title:"Overload Burst!", desc:"Goal only holds "+cell.maxP+"X pressure!" }); return; }
          goalsHit.add(k); return;
        }
        const ports = getPorts(cell, rots[k] || 0);
        const bad = list.find((s) => !ports.includes(s.inSide)); if (bad) { fails.push({ key:bad.prev||k, title:"Pipe Disconnected!", desc:"A pipe opening wasn't lined up!" }); return; }
        const tot = list.reduce((a, b) => a + b.p, 0);
        if (cell.maxP && tot > cell.maxP) { fails.push({ key:k, title:"Wood Pipe Burst!", desc:"2X surge snapped a 1X Wood pipe! Split flow or use Steel." }); return; }
        const outs = ports.filter((pt) => !list.some((s) => s.inSide === pt));
        const outP = cell.type === "tee" ? Math.max(1, Math.floor(tot / Math.max(1, outs.length))) : tot;
        outs.forEach((out) => { const vk = k+":"+out; if (visited.has(vk)) return; visited.add(vk); const d = DELTA[out]; next.push({ r:list[0].r+d[0], c:list[0].c+d[1], inSide:OPP[out], p:outP, prev:k }); });
      });
      if (stepHit.length) steps.push(stepHit);
      frontier = next;
    }
    return { steps, fails, goalsHit, totalGoals };
  }

  function runSim() {
    if (isRunning) return;
    isRunning = true; appState.rulesSeen = true; saveState(); elRulesBox.classList.add("hidden");
    activeTiles = new Set(); poweredGoals = new Set(); burstTiles = new Set(); renderGame();
    cons