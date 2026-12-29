(function () {
  "use strict";
  const STORAGE_KEY = "hydro_floodgate_v2";
  const LEVELS = window.HYDRO_LEVELS;
  const DELTA = { N:[-1,0], E:[0,1], S:[1,0], W:[0,-1] };
  const OPP = { N:"S", E:"W", S:"N", W:"E" };

  function loadState() {
    try {
      const r = localStorage.getItem(STORAGE_KEY);
      if (r) { const p = JSON.parse(r); return { stars:p.stars||{}, sound:p.sound!==false, colorblind:!!p.colorblind, rulesSeen:!!p.rulesSeen }; }
    } catch (_) {}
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
    const outerCol = cell.mat === "steel" ? "#cbd5e1" : cell.mat === "wood" ? "#b45309" : (cell.fixed ? "#64748b" : "#d97706");
    const waterLine = isWet ? 'stroke="var(--water-glow)" stroke-width="11" stroke-linecap="round" fill="none" class="water-flow"' : "";
    if (cell.type === "inlet") {
      return '<svg viewBox="0 0 100 100"><path d="M25,40 Q25,20 45,20 Q55,10 70,22 Q85,25 80,45 L25,45 Z" fill="#38bdf8"/><path d="M50,45 L50,100" stroke="#0284c7" stroke-width="26"/><path d="M50,45 L50,100" stroke="var(--water-glow)" stroke-width="12" class="water-flow"/></svg><span class="badge-mini">' + cell.p + 'X</span>';
    }
    if (cell.type === "town") {
      return '<svg viewBox="0 0 100 100"><polygon points="20,48 50,22 80,48" fill="#ef4444"/><rect x="26" y="48" width="48" height="36" rx="3" fill="#e2e8f0"/><rect x="44" y="62" width="12" height="22" fill="#475569"/><rect x="32" y="55" width="9" height="9" fill="#fbbf24"/><rect x="59" y="55" width="9" height="9" fill="#fbbf24"/></svg><span class="badge-mini">' + (cell.label||"TOWN") + '</span>';
    }
    if (cell.type === "mud") {
      return '<svg viewBox="0 0 100 100"><ellipse cx="50" cy="68" rx="36" ry="18" fill="#78350f"/><path d="M35,55 L50,22 L65,55 Z" fill="#f59e0b"/><text x="50" y="50" text-anchor="middle" font-size="18" font-weight="900" fill="#111">!</text></svg><span class="badge-mini">MUD</span>';
    }
    if (cell.type === "turbine" || cell.type === "reservoir") {
      const spin = isGoalLit ? " turbine-spin" : "";
      const fillC = isGoalLit ? "var(--safe)" : "#334155";
      if (cell.type === "reservoir") {
        return '<svg viewBox="0 0 100 100"><rect x="20" y="22" width="60" height="62" rx="8" fill="#1e293b" stroke="' + fillC + '" stroke-width="5"/><rect x="25" y="' + (isGoalLit ? 32 : 66) + '" width="50" height="' + (isGoalLit ? 47 : 13) + '" rx="4" fill="var(--water)"/></svg><span class="badge-mini">' + cell.label + '</span>';
      }
      return '<svg viewBox="0 0 100 100"><circle cx="50" cy="48" r="30" fill="#0f172a" stroke="' + fillC + '" stroke-width="6"/><g class="' + spin + '"><rect x="46" y="22" width="8" height="52" rx="3" fill="' + (isGoalLit?"#38bdf8":"#94a3b8") + '"/><rect x="24" y="44" width="52" height="8" rx="3" fill="' + (isGoalLit?"#38bdf8":"#94a3b8") + '"/></g><circle cx="50" cy="48" r="7" fill="#fbbf24"/></svg><span class="badge-mini">' + cell.label + '</span>';
    }
    if (cell.type === "cross") {
      return '<svg viewBox="0 0 100 100"><path d="M50,0 L50,100" stroke="#64748b" stroke-width="24"/><path d="M50,0 L50,100" stroke="#0f172a" stroke-width="14"/>' + (isWet ? '<path d="M50,0 L50,100" ' + waterLine + '/>' : '') + '<path d="M0,50 L100,50" stroke="#94a3b8" stroke-width="26"/><path d="M0,50 L100,50" stroke="#0f172a" stroke-width="16"/>' + (isWet ? '<path d="M0,50 L100,50" ' + waterLine + '/>' : '') + '<rect x="34" y="34" width="32" height="32" rx="5" fill="#1e293b" stroke="#cbd5e1" stroke-width="2"/></svg><span class="badge-mini">BRIDGE</span>';
    }
    if (cell.type === "junction") {
      return '<svg viewBox="0 0 100 100"><path d="M0,50 L100,50 M50,50 L50,100" stroke="#cbd5e1" stroke-width="28" fill="none"/><path d="M0,50 L100,50 M50,50 L50,100" stroke="#0f172a" stroke-width="17" fill="none"/>' + (isWet ? '<path d="M0,50 L100,50 M50,50 L50,100" ' + waterLine + '/>' : '') + '<circle cx="50" cy="50" r="14" fill="#334155" stroke="#cbd5e1" stroke-width="3"/></svg><span class="badge-mini">2X MERGE</span>';
    }
    let pathD = "";
    if (cell.type === "straight") pathD = "M50,0 L50,100";
    else if (cell.type === "elbow") pathD = "M50,0 L50,50 L100,50";
    else if (cell.type === "tee") pathD = "M0,50 L100,50 M50,50 L50,100";
    const deg = rot * 90;
    const wTag = cell.mat === "wood" ? '<span class="badge-mini">1X</span>' : (cell.mat === "steel" ? '<span class="badge-mini">2X</span>' : "");
    return '<svg viewBox="0 0 100 100"><g class="pipe-g" style="transform:rotate(' + deg + 'deg)"><path d="' + pathD + '" stroke="' + outerCol + '" stroke-width="28" stroke-linecap="square" fill="none"/><path d="' + pathD + '" stroke="#0f172a" stroke-width="17" stroke-linecap="square" fill="none"/>' + (isWet ? '<path d="' + pathD + '" ' + waterLine + '/>' : '') + '<circle cx="50" cy="50" r="6" fill="' + outerCol + '"/></g></svg>' + wTag;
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

  function openLevel(i) {
    curIdx = i; elHome.classList.remove("active"); elGame.classList.add("active");
    elRulesBox.classList.toggle("hidden", appState.rulesSeen); resetLevel();
  }

  function clearWater() {
    clearTimer(); isRunning = false; activeTiles = new Set(); poweredGoals = new Set(); burstTiles = new Set();
    elModalOverlay.classList.add("hidden"); elGrid.classList.remove("shake"); renderGame();
  }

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
        if (cell) tile.innerHTML = svgTile(cell, rots[k] || 0, activeTiles.has(k), burstTiles.has(k), poweredGoals.has(k));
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
        if (cell.type === "inlet") {
          const out = cell.out, d = DELTA[out], s = list[0];
          next.push({ r:s.r+d[0], c:s.c+d[1], inSide:OPP[out], p:cell.p, prev:k }); return;
        }
        if (cell.type === "cross") {
          list.forEach((s) => {
            const out = OPP[s.inSide], vk = k+":"+out; if (visited.has(vk)) return; visited.add(vk);
            if (s.p > cell.maxP) { fails.push({ key:k, title:"Bridge Burst!", desc:"Too much pressure on the bridge." }); return; }
            const d = DELTA[out]; next.push({ r:s.r+d[0], c:s.c+d[1], inSide:OPP[out], p:s.p, prev:k });
          }); return;
        }
        if (cell.type === "junction") {
          const bad = list.find((s) => s.inSide !== "W" && s.inSide !== "E");
          if (bad) { fails.push({ key:bad.prev||k, title:"Pipe Leak!", desc:"Steel Junction only accepts streams from Left & Right!" }); return; }
          const tot = list.reduce((a, b) => a + b.p, 0);
          if (tot > cell.maxP) { fails.push({ key:k, title:"Junction Burst!", desc:"Pressure exceeded 2X!" }); return; }
          const vk = k+":S"; if (visited.has(vk)) return; visited.add(vk);
          next.push({ r:list[0].r+1, c:list[0].c, inSide:"N", p:tot, prev:k }); return;
        }
        if (cell.type === "turbine" || cell.type === "reservoir") {
          const tot = list.reduce((a, b) => a + b.p, 0);
          if (tot > cell.maxP) { fails.push({ key:k, title:"Overload Burst!", desc:"Goal only holds "+cell.maxP+"X pressure!" }); return; }
          goalsHit.add(k); return;
        }
        const ports = getPorts(cell, rots[k] || 0);
        const bad = list.find((s) => !ports.includes(s.inSide));
        if (bad) { fails.push({ key:bad.prev||k, title:"Pipe Disconnected!", desc:"A pipe opening wasn't lined up!" }); return; }
        const tot = list.reduce((a, b) => a + b.p, 0);
        if (cell.maxP && tot > cell.maxP) { fails.push({ key:k, title:"Wood Pipe Burst!", desc:"2X surge snapped a 1X Wood pipe! Split flow or use Steel." }); return; }
        const outs = ports.filter((pt) => !list.some((s) => s.inSide === pt));
        const outP = cell.type === "tee" ? Math.max(1, Math.floor(tot / Math.max(1, outs.length))) : tot;
        outs.forEach((out) => {
          const vk = k+":"+out; if (visited.has(vk)) return; visited.add(vk);
          const d = DELTA[out]; next.push({ r:list[0].r+d[0], c:list[0].c+d[1], inSide:OPP[out], p:outP, prev:k });
        });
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
    const sim = simulate(); let i = 0;
    function tick() {
      if (i < sim.steps.length) { sim.steps[i].forEach((k) => activeTiles.add(k)); playStep(i++); renderGame(); animTimer = setTimeout(tick, 180); }
      else finishSim(sim);
    }
    tick();
  }

  function finishSim(sim) {
    isRunning = false; const lvl = LEVELS[curIdx];
    if (sim.fails.length > 0) {
      sim.fails.forEach((f) => burstTiles.add(f.key)); elGrid.classList.add("shake"); playCrash(); renderGame();
      showModal(false, sim.fails[0].title, 0, sim.fails[0].desc, lvl.failScience);
    } else if (sim.goalsHit.size < sim.totalGoals) {
      elGrid.classList.add("shake"); playCrash(); renderGame();
      showModal(false, "Goal Missed!", 0, "Water didn't reach every Turbine/Tank!", lvl.failScience);
    } else {
      sim.goalsHit.forEach((k) => poweredGoals.add(k)); playWin(); renderGame();
      const stars = tapCount <= lvl.optimalTaps ? 3 : tapCount <= lvl.optimalTaps + 4 ? 2 : 1;
      appState.stars[lvl.id] = Math.max(appState.stars[lvl.id] || 0, stars); saveState();
      const fin = curIdx === LEVELS.length - 1;
      showModal(true, fin ? "All 8 Levels Mastered!" : "Grid Powered!", stars, stars === 3 ? "Master efficiency in " + tapCount + " taps!" : "Solved in " + tapCount + " taps (≤ " + lvl.optimalTaps + " for 3★).", lvl.winScience);
    }
  }

  function showModal(win, title, stars, desc, sci) {
    elModalCard.className = "modal-card " + (win ? "win" : "fail");
    elResBadge.textContent = win ? "SUCCESS!" : "DISASTER!";
    elResTitle.textContent = title; elResStars.textContent = win ? ("★★★".slice(0,stars)+"☆☆☆".slice(0,3-stars)) : "💥";
    elResDesc.textContent = desc; elResScience.textContent = sci;
    elBtnFixRetry.classList.toggle("hidden", win);
    elBtnNextLevel.classList.toggle("hidden", !win || curIdx >= LEVELS.length - 1);
    elModalOverlay.classList.remove("hidden");
  }

  elBtnSound.onclick = () => { appState.sound = !appState.sound; saveState(); renderHome(); playClick(); };
  elBtnColorblind.onclick = () => { playClick(); appState.colorblind = !appState.colorblind; saveState(); renderHome(); };
  elBtnReset.onclick = () => {
    playClick();
    if (!resetConfirm) { resetConfirm = true; elBtnReset.textContent = "Tap Again to Confirm"; setTimeout(() => { resetConfirm = false; elBtnReset.textContent = "Reset All Progress"; }, 3000); return; }
    resetConfirm = false; elBtnReset.textContent = "Reset All Progress"; appState.stars = {}; appState.rulesSeen = false; saveState(); renderHome();
  };
  elBtnBack.onclick = () => { playClick(); clearTimer(); isRunning = false; elModalOverlay.classList.add("hidden"); elGame.classList.remove("active"); elHome.classList.add("active"); renderHome(); };
  elBtnRules.onclick = () => { playClick(); elRulesBox.classList.toggle("hidden"); };
  elBtnRun.onclick = runSim;
  elBtnResetGates.onclick = () => { playClick(); resetLevel(); };
  elBtnFixRetry.onclick = () => { playClick(); clearWater(); };
  elBtnPlayAgain.onclick = () => { playClick(); resetLevel(); };
  elBtnNextLevel.onclick = () => { playClick(); if (curIdx < LEVELS.length - 1) openLevel(curIdx + 1); };
  elBtnResultMenu.onclick = () => elBtnBack.click();
  renderHome();
})();
// END OF GAME