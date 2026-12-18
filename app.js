/**
 * 立體神探：磁力方塊大挑戰 — iPad 攤位主程式 (app.js)
 * 功能：幸運轉盤抽獎 (防重複抽題 + 音效)、全彩色三視圖渲染、計時與3秒閃視錦囊、360°觸控旋轉3D核對、老師攤位設定
 */

(function () {
  const { LAYER_PALETTE, PUZZLES, generateRandomPuzzle } = window.CubePuzzleBank;
  const { MagneticCubeViewer3D, resolveCubeColor } = window;

  const TIER_META = {
    all:    { label: '全級隨機大抽獎', badge: '🌟 全級隨機', color: '#2563eb', bg: '#dbeafe', desc: '小一至小六全部 40 款混合抽獎' },
    easy:   { label: '初階組 (小一至小二)', badge: '🟢 初階 P1–P2', color: '#15803d', bg: '#dcfce7', desc: '6–9 粒｜3×3 底板｜直觀造型' },
    medium: { label: '中階組 (小三至小四)', badge: '🟡 中階 P3–P4', color: '#b45309', bg: '#fef3c7', desc: '11–14 粒｜含秘密天井與高低遮擋' },
    hard:   { label: '高階組 (小五至小六)', badge: '🔴 高階 P5–P6', color: '#b91c1c', bg: '#fee2e2', desc: '16–20 粒｜4×4 底板＋六面磁吸拱門' },
    boss:   { label: '魔王挑戰組 (資優挑戰)', badge: '🟣 魔王挑戰', color: '#6d28d9', bg: '#ede9fe', desc: '17–20 粒｜鏤空魔方、雙拱橋與視覺陷阱' }
  };

  // 讀取或初始化老師設定（預設強制採用「同層同色」layer 模式）
  const savedSettings = JSON.parse(localStorage.getItem('mc_booth_settings_v2') || '{}');
  const state = {
    selectedTier: savedSettings.selectedTier || 'all',
    includeRandomGen: savedSettings.includeRandomGen ?? false,
    colorMode: savedSettings.colorMode === 'mono' ? 'mono' : 'layer', // 'layer' (同一層同一款顏色) | 'mono' (單一純色)
    sideMode: savedSettings.sideMode || 'right',      // 'right' (右視圖) | 'left' (左視圖)
    timerMode: savedSettings.timerMode ?? 90,         // 90 | 120 | 180 | 0 (正計時)
    holdToReveal: savedSettings.holdToReveal ?? false,
    soundOn: savedSettings.soundOn ?? true,
    uiScale: savedSettings.uiScale || 1.0,

    drawnHistory: [],
    currentPuzzle: null,
    isSpinning: false,
    peekUsed: false,
    timerInterval: null,
    secondsLeft: 90,
    secondsElapsed: 0
  };

  function applyUiScale() {
    document.documentElement.style.setProperty('--ui-scale', String(state.uiScale));
  }

  function saveSettings() {
    localStorage.setItem('mc_booth_settings_v2', JSON.stringify({
      selectedTier: state.selectedTier,
      includeRandomGen: state.includeRandomGen,
      colorMode: state.colorMode,
      sideMode: state.sideMode,
      timerMode: state.timerMode,
      holdToReveal: state.holdToReveal,
      soundOn: state.soundOn,
      uiScale: state.uiScale
    }));
  }

  // ---------------- Web Audio 輕快抽獎與過關音效 (零外部音檔) ----------------
  let audioCtx = null;
  function playTone(freq, duration = 0.06, type = 'triangle', gainVal = 0.12) {
    if (!state.soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  function playWinFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => setTimeout(() => playTone(n, 0.18, 'sine', 0.16), i * 95));
  }

  // ---------------- 畫面切換 ----------------
  function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(el => {
      el.classList.toggle('active', el.id === screenId);
    });
    if (screenId !== 'screen-challenge') {
      stopTimer();
    }
  }

  // ---------------- 首頁難度選單與抽獎機 ----------------
  function renderTierButtons() {
    const container = document.getElementById('tier-list');
    const tiers = ['all', 'easy', 'medium', 'hard', 'boss'];
    container.innerHTML = tiers.map(t => {
      const m = TIER_META[t];
      const count = t === 'all' ? PUZZLES.length : PUZZLES.filter(p => p.tier === t).length;
      const sel = state.selectedTier === t ? 'selected' : '';
      const icon = m.badge.split(' ')[0];
      return `
        <button type="button" class="tier-btn ${sel}" data-tier="${t}">
          <div class="tier-left">
            <div class="tier-dot" style="background:${m.bg};color:${m.color};">${icon}</div>
            <div>
              <div class="tier-name">${m.label}</div>
              <div class="tier-desc">${m.desc}</div>
            </div>
          </div>
          <span class="tier-count-pill">${count}${state.includeRandomGen ? '+' : ''} 款</span>
        </button>
      `;
    }).join('');

    container.querySelectorAll('.tier-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (state.isSpinning) return;
        state.selectedTier = btn.dataset.tier;
        saveSettings();
        applyUiScale();
  renderTierButtons();
        playTone(620, 0.05);
      });
    });

    document.getElementById('random-gen-checkbox').checked = state.includeRandomGen;
  }

  function pickCandidatePool() {
    return state.selectedTier === 'all'
      ? PUZZLES
      : PUZZLES.filter(p => p.tier === state.selectedTier);
  }

  function drawNextPuzzle() {
    const pool = pickCandidatePool();
    // 若開啟無限隨機模式，有 35% 機率即時生成全新隨機組合
    if (state.includeRandomGen && Math.random() < 0.35) {
      const randTier = state.selectedTier === 'all'
        ? ['easy', 'medium', 'hard', 'boss'][Math.floor(Math.random() * 4)]
        : state.selectedTier;
      return generateRandomPuzzle(randTier);
    }

    // 防重複抽題：優先從未抽過的關卡抽取，抽完一輪自動重置
    let unseen = pool.filter(p => !state.drawnHistory.includes(p.id));
    if (unseen.length === 0) {
      state.drawnHistory = state.drawnHistory.filter(id => !pool.some(p => p.id === id));
      unseen = pool;
    }
    const chosen = unseen[Math.floor(Math.random() * unseen.length)];
    state.drawnHistory.push(chosen.id);
    return chosen;
  }

  function startGachaSpin() {
    if (state.isSpinning) return;
    state.isSpinning = true;

    const machine = document.getElementById('gacha-machine');
    const drawBtn = document.getElementById('draw-btn');
    const startBtn = document.getElementById('start-mission-btn');
    const emojiEl = document.getElementById('slot-emoji');
    const titleEl = document.getElementById('slot-title');
    const metaEl = document.getElementById('slot-meta');

    machine.classList.add('spinning');
    drawBtn.disabled = true;
    startBtn.style.display = 'none';

    const pool = pickCandidatePool();
    const finalPuzzle = drawNextPuzzle();

    const totalSteps = 20;
    let step = 0;

    function tick() {
      step++;
      if (step < totalSteps) {
        const temp = pool[Math.floor(Math.random() * pool.length)];
        const tm = TIER_META[temp.tier];
        emojiEl.textContent = temp.emoji;
        titleEl.textContent = `${temp.code}《${temp.title}》`;
        metaEl.innerHTML = `<span class="badge-pill" style="background:${tm.bg};color:${tm.color};">${tm.badge}</span>
                            <span class="badge-pill" style="background:#334155;color:#fff;">共 ${temp.count} 粒</span>`;
        playTone(340 + (step * 18), 0.045, 'triangle', 0.1);
        const delay = 45 + Math.pow(step, 1.72) * 1.9;
        setTimeout(tick, delay);
      } else {
        // 定格揭曉抽中題目！
        state.isSpinning = false;
        state.currentPuzzle = finalPuzzle;
        machine.classList.remove('spinning');
        drawBtn.disabled = false;
        drawBtn.innerHTML = '🔄 再抽另一題';

        const fm = TIER_META[finalPuzzle.tier];
        emojiEl.textContent = finalPuzzle.emoji;
        titleEl.textContent = `🎉 ${finalPuzzle.code}《${finalPuzzle.title}》`;
        metaEl.innerHTML = `
          <span class="badge-pill" style="background:${fm.bg};color:${fm.color};">${fm.badge}</span>
          <span class="badge-pill" style="background:#f59e0b;color:#fff;">🎯 用磚 ${finalPuzzle.count} / 20 粒</span>
          ${finalPuzzle.hasOverhang ? '<span class="badge-pill" style="background:#ec4899;color:#fff;">🧲 磁吸懸空關卡</span>' : ''}
        `;

        startBtn.style.display = 'inline-flex';
        playWinFanfare();
      }
    }
    tick();
  }

  // ---------------- 全彩色 2D 三視圖 SVG 渲染 ----------------
  function buildColoredOrthoSVG(puzzle, viewType, compact = false) {
    const N = puzzle.size;
    const maxZ = Math.max(...puzzle.voxels.map(v => v.z + 1), 3);
    const cols = N;
    const rows = viewType === 'top' ? N : maxZ;

    const cell = compact ? Math.floor(74 / Math.max(cols, rows)) : Math.min(54, Math.floor(196 / Math.max(cols, rows)));
    const pad = compact ? 8 : 18;
    const gridW = cols * cell;
    const gridH = rows * cell;
    const W = gridW + pad * 2;
    const H = gridH + pad * 2;
    const ox = pad;
    const oy = pad - (compact ? 1 : 3);

    // 找出從該視角看過去「最貼近觀察者」的一粒可見方塊及其顏色
    function getVisibleVoxel(col, row) {
      if (viewType === 'front') {
        const x = col;
        const z = rows - 1 - row;
        // 正視圖：由 y 最大 (最前排) 往後看
        let best = null;
        for (const v of puzzle.voxels) {
          if (v.x === x && v.z === z && (!best || v.y > best.y)) best = v;
        }
        return best;
      }
      if (viewType === 'side') {
        const z = rows - 1 - row;
        if (state.sideMode === 'right') {
          // 右視圖：左邊 col=0 對應正面 y=N-1；取 x 最大 (最靠右) 的方塊
          const y = (N - 1) - col;
          let best = null;
          for (const v of puzzle.voxels) {
            if (v.y === y && v.z === z && (!best || v.x > best.x)) best = v;
          }
          return best;
        } else {
          // 左視圖：右邊 col=N-1 對應正面 y=N-1；取 x 最小 (最靠左) 的方塊
          const y = col;
          let best = null;
          for (const v of puzzle.voxels) {
            if (v.y === y && v.z === z && (!best || v.x < best.x)) best = v;
          }
          return best;
        }
      }
      // 俯視圖：x = col, y = row；取 z 最大 (最高層) 的方塊
      let best = null;
      for (const v of puzzle.voxels) {
        if (v.x === col && v.y === row && (!best || v.z > best.z)) best = v;
      }
      return best;
    }

    let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="auto" style="display:block;">`;

    // 背景棋盤底格
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = ox + c * cell;
        const py = oy + r * cell;
        const vis = getVisibleVoxel(c, r);
        if (!vis) {
          svg += `<rect x="${px}" y="${py}" width="${cell}" height="${cell}" fill="#f8fafc" stroke="#cbd5e1" stroke-width="${compact ? 0.9 : 1.4}" />`;
        } else {
          const colObj = resolveCubeColor(vis, state.colorMode);
          const inset = compact ? 1.5 : 3.5;
          svg += `<rect x="${px}" y="${py}" width="${cell}" height="${cell}" fill="${colObj.hex}" stroke="#0f172a" stroke-width="${compact ? 1.1 : 1.8}" />`;
          // 塑膠磁力方塊高光立體倒角
          svg += `<rect x="${px + inset}" y="${py + inset}" width="${cell - inset * 2}" height="${cell - inset * 2}" rx="${compact ? 1.5 : 4}" fill="${colObj.top}" fill-opacity="0.45" />`;
        }
      }
    }

    svg += `<rect x="${ox}" y="${oy}" width="${gridW}" height="${gridH}" fill="none" stroke="#334155" stroke-width="${compact ? 1.2 : 2}" />`;

    // 方向定位色線 (與 3D 底板完全一致)
    const lw = compact ? 2.5 : 4.5;
    if (viewType === 'front') {
      const gy = oy + gridH + (compact ? 3 : 6);
      svg += `<line x1="${ox - 4}" y1="${gy}" x2="${ox + gridW + 4}" y2="${gy}" stroke="#ef4444" stroke-width="${lw}" stroke-linecap="round" />`;
    } else if (viewType === 'side') {
      const gy = oy + gridH + (compact ? 3 : 6);
      const frontDotX = state.sideMode === 'right' ? ox : ox + gridW;
      svg += `<line x1="${ox - 4}" y1="${gy}" x2="${ox + gridW + 4}" y2="${gy}" stroke="#2563eb" stroke-width="${lw}" stroke-linecap="round" />`;
      svg += `<circle cx="${frontDotX}" cy="${gy}" r="${compact ? 3 : 5.5}" fill="#ef4444" />`;
    } else if (viewType === 'top') {
      const by = oy + gridH + (compact ? 3 : 6);
      const sx = state.sideMode === 'right' ? ox + gridW + (compact ? 3 : 6) : ox - (compact ? 3 : 6);
      svg += `<line x1="${ox}" y1="${by}" x2="${ox + gridW}" y2="${by}" stroke="#ef4444" stroke-width="${lw}" stroke-linecap="round" />`;
      svg += `<line x1="${sx}" y1="${oy}" x2="${sx}" y2="${oy + gridH}" stroke="#2563eb" stroke-width="${lw}" stroke-linecap="round" />`;
    }

    svg += `</svg>`;
    return svg;
  }

  // 小助手 3 秒核對：彩色俯視層數密碼圖 SVG
  function buildHeightCheckSVG(puzzle) {
    const N = puzzle.size;
    const cell = Math.min(48, Math.floor(176 / N));
    const pad = 16;
    const gridW = N * cell;
    const gridH = N * cell;
    const W = gridW + pad * 2;
    const H = gridH + pad * 2;
    const ox = pad, oy = pad - 2;

    const stacks = Array.from({ length: N }, () => Array.from({ length: N }, () => []));
    for (const v of puzzle.voxels) {
      stacks[v.y][v.x].push(v);
    }

    let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="auto" style="display:block;">`;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const px = ox + x * cell;
        const py = oy + y * cell;
        const list = stacks[y][x].sort((a, b) => a.z - b.z);
        if (list.length === 0) {
          svg += `<rect x="${px}" y="${py}" width="${cell}" height="${cell}" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.3" />`;
        } else {
          const topV = list[list.length - 1];
          const colObj = resolveCubeColor(topV, state.colorMode);
          const isSolid = list.length === topV.z + 1 && list[0].z === 0;
          const label = isSolid ? String(list.length) : `橋${topV.z + 1}`;
          const fs = isSolid ? Math.round(cell * 0.46) : Math.round(cell * 0.31);

          svg += `<rect x="${px}" y="${py}" width="${cell}" height="${cell}" fill="${colObj.hex}" stroke="#0f172a" stroke-width="1.6" />`;
          svg += `<text x="${px + cell / 2}" y="${py + cell / 2 + fs * 0.35}" text-anchor="middle" font-size="${fs}" font-weight="900" fill="${colObj.text}">${label}</text>`;
        }
      }
    }

    const by = oy + gridH + 5;
    const sx = state.sideMode === 'right' ? ox + gridW + 5 : ox - 5;
    svg += `<line x1="${ox}" y1="${by}" x2="${ox + gridW}" y2="${by}" stroke="#ef4444" stroke-width="4" stroke-linecap="round" />`;
    svg += `<line x1="${sx}" y1="${oy}" x2="${sx}" y2="${oy + gridH}" stroke="#2563eb" stroke-width="4" stroke-linecap="round" />`;
    svg += `</svg>`;
    return svg;
  }

  // ---------------- 挑戰主畫面渲染 ----------------
  function enterChallenge(puzzle) {
    state.currentPuzzle = puzzle;
    state.peekUsed = false;
    document.getElementById('hint-banner').classList.remove('show');
    showScreen('screen-challenge');
    renderChallengeContent();
    startTimer();
  }

  function renderInventoryChips(puzzle) {
    const bar = document.getElementById('inventory-bar');
    if (state.colorMode === 'layer') {
      const maxFloor = Math.max(...puzzle.voxels.map(v => v.z + 1));
      const chips = LAYER_PALETTE.slice(0, Math.max(3, maxFloor)).map((c) => {
        return `<span class="color-chip" style="background:${c.top}38;">
          <span class="color-swatch" style="background:${c.hex};"></span>
          ${c.floor}${c.short}
        </span>`;
      }).join('');
      bar.innerHTML = `<span>🎯 指定用磚 ${puzzle.count} / 20 粒｜樓層色：</span>${chips}<span class="sub-note">（實物不限顏色）</span>`;
    } else {
      bar.innerHTML = `<span>🎯 純空間挑戰：共需 ${puzzle.count} / 20 粒（不限顏色）</span>`;
    }
  }

  function renderChallengeContent() {
    const p = state.currentPuzzle;
    if (!p) return;
    const tm = TIER_META[p.tier];

    const badge = document.getElementById('ch-tier-badge');
    badge.textContent = tm.badge;
    badge.style.background = tm.bg;
    badge.style.color = tm.color;

    document.getElementById('ch-title').textContent = `${p.emoji} ${p.code}《${p.title}》`;
    const overhangBadge = document.getElementById('ch-overhang-badge');
    overhangBadge.style.display = p.hasOverhang ? 'inline-flex' : 'none';

    renderInventoryChips(p);

    // 側視圖標題同步 (右視圖 / 左視圖)
    const isLeft = state.sideMode === 'left';
    document.getElementById('side-view-title').innerHTML = isLeft ? '👈 左視圖' : '👉 右視圖';
    document.getElementById('side-view-caption').textContent = isLeft
      ? '從左邊平視（紅點側＝近正面）'
      : '從右邊平視（紅點側＝近正面）';
    document.getElementById('top-view-caption').textContent = isLeft
      ? '從正上方往下看（紅底邊面向自己・藍左邊）'
      : '從正上方往下看（紅底邊面向自己・藍右邊）';

    document.getElementById('svg-front').innerHTML = buildColoredOrthoSVG(p, 'front', false);
    document.getElementById('svg-side').innerHTML = buildColoredOrthoSVG(p, 'side', false);
    document.getElementById('svg-top').innerHTML = buildColoredOrthoSVG(p, 'top', false);

    document.getElementById('hint-banner').textContent = `💡 解題錦囊：${p.hint}`;

    const revealLabel = document.getElementById('reveal-btn-text');
    revealLabel.textContent = state.holdToReveal
      ? '長按 1 秒揭曉 3D 旋轉立體圖'
      : '我拼好了！揭曉 3D 旋轉立體圖';
  }

  // ---------------- 計時器 ----------------
  function stopTimer() {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
  }

  function startTimer() {
    stopTimer();
    const pill = document.getElementById('timer-pill');
    pill.classList.remove('warning');
    state.secondsLeft = state.timerMode;
    state.secondsElapsed = 0;

    const updateText = () => {
      const sec = state.timerMode > 0 ? state.secondsLeft : state.secondsElapsed;
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      pill.textContent = `⏱️ ${m}:${s}`;
      if (state.timerMode > 0 && state.secondsLeft <= 15) {
        pill.classList.add('warning');
      } else {
        pill.classList.remove('warning');
      }
    };

    updateText();
    state.timerInterval = setInterval(() => {
      if (state.timerMode > 0) {
        if (state.secondsLeft > 0) {
          state.secondsLeft--;
          if (state.secondsLeft <= 10 && state.secondsLeft > 0) {
            playTone(880, 0.04, 'sine', 0.06);
          }
        }
      } else {
        state.secondsElapsed++;
      }
      updateText();
    }, 1000);
  }

  // ---------------- 3D 手動旋轉核對畫面 ----------------
  let mainViewer = null;
  let peekViewer = null;

  function openRevealScreen() {
    const p = state.currentPuzzle;
    if (!p) return;
    stopTimer();
    showScreen('screen-reveal');
    playWinFanfare();

    const tm = TIER_META[p.tier];
    const badge = document.getElementById('rev-tier-badge');
    badge.textContent = tm.badge;
    badge.style.background = tm.bg;
    badge.style.color = tm.color;
    document.getElementById('rev-title').textContent = `${p.emoji} ${p.code}《${p.title}》— 共 ${p.count} 粒`;

    // 同步側視快捷按鈕文字
    const sideSnapBtn = document.getElementById('snap-side-btn');
    sideSnapBtn.textContent = state.sideMode === 'left' ? '👈 對準左視' : '👉 對準右視';
    sideSnapBtn.dataset.snap = state.sideMode === 'left' ? 'left' : 'right';

    if (!mainViewer) {
      mainViewer = new MagneticCubeViewer3D(document.getElementById('cube3d-canvas'), {
        colorMode: state.colorMode,
        sideMode: state.sideMode
      });
    }
    mainViewer.setOptions({ colorMode: state.colorMode, sideMode: state.sideMode, maxVisibleLayer: 99 });
    mainViewer.setPuzzle(p);

    // 動態產生逐層透視按鈕
    const actualMaxZ = Math.max(...p.voxels.map(v => v.z + 1));
    const layerBar = document.getElementById('layer-buttons');
    let layerHTML = `<button type="button" class="layer-btn active" data-layer="99">全部 (${p.count}粒)</button>`;
    for (let lv = 1; lv <= actualMaxZ; lv++) {
      layerHTML += `<button type="button" class="layer-btn" data-layer="${lv}">${lv === 1 ? '只看 1 樓' : `1–${lv} 樓`}</button>`;
    }
    layerBar.innerHTML = layerHTML;
    layerBar.querySelectorAll('.layer-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        layerBar.querySelectorAll('.layer-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        mainViewer.setOptions({ maxVisibleLayer: Number(btn.dataset.layer) });
        playTone(580, 0.04);
      });
    });

    // 右側小助手 3 秒層數密碼圖 & 迷你三視圖對照
    document.getElementById('helper-height-svg').innerHTML = buildHeightCheckSVG(p);
    document.getElementById('mini-front').innerHTML = buildColoredOrthoSVG(p, 'front', true);
    document.getElementById('mini-side').innerHTML = buildColoredOrthoSVG(p, 'side', true);
    document.getElementById('mini-top').innerHTML = buildColoredOrthoSVG(p, 'top', true);
    document.getElementById('mini-side-label').textContent = state.sideMode === 'left' ? '左視圖' : '右視圖';

    requestAnimationFrame(() => mainViewer.draw());
  }

  // ---------------- 3 秒立體閃視錦囊 ----------------
  function trigger3SecPeek() {
    const p = state.currentPuzzle;
    if (!p) return;
    const modal = document.getElementById('peek-modal');
    const countEl = document.getElementById('peek-countdown');
    modal.classList.add('open');

    if (!peekViewer) {
      peekViewer = new MagneticCubeViewer3D(document.getElementById('peek-canvas'), {
        colorMode: state.colorMode,
        sideMode: state.sideMode
      });
    }
    peekViewer.setOptions({ colorMode: state.colorMode, sideMode: state.sideMode, maxVisibleLayer: 99 });
    peekViewer.setPuzzle(p);
    requestAnimationFrame(() => peekViewer.draw());

    let rem = 3;
    countEl.textContent = rem;
    playTone(740, 0.08);

    const iv = setInterval(() => {
      rem--;
      if (rem > 0) {
        countEl.textContent = rem;
        playTone(740, 0.08);
      } else {
        clearInterval(iv);
        modal.classList.remove('open');
      }
    }, 1000);
  }

  // ---------------- 全部 40 款題庫瀏覽器 ----------------
  function openLibraryModal() {
    const grid = document.getElementById('library-grid');
    grid.innerHTML = PUZZLES.map(p => {
      const tm = TIER_META[p.tier];
      return `
        <button type="button" class="lib-item" data-id="${p.id}">
          <div style="display:flex;justify-content:space-between;width:100%;align-items:center;">
            <span style="font-size:0.85rem;font-weight:900;padding:0.15rem 0.55rem;border-radius:99px;background:${tm.bg};color:${tm.color};">${p.code}</span>
            <span style="font-size:0.9rem;font-weight:800;color:#475569;">${p.count}粒 ${p.hasOverhang ? '🧲' : ''}</span>
          </div>
          <div style="font-size:1.05rem;font-weight:900;margin-top:0.15rem;">${p.emoji} ${p.title}</div>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('.lib-item').forEach(btn => {
      btn.addEventListener('click', () => {
        const found = PUZZLES.find(p => p.id === btn.dataset.id);
        if (found) {
          document.getElementById('library-modal').classList.remove('open');
          enterChallenge(found);
        }
      });
    });

    document.getElementById('library-modal').classList.add('open');
  }

  // ---------------- 老師攤位設定 ----------------
  function syncSettingsUI() {
    document.querySelectorAll('[data-setting]').forEach(btn => {
      const key = btn.dataset.setting;
      const val = key === 'timerMode' ? Number(btn.dataset.val)
        : key === 'holdToReveal' ? (btn.dataset.val === 'true')
        : btn.dataset.val;
      btn.classList.toggle('active', state[key] === val);
    });
    document.getElementById('sound-btn').textContent = state.soundOn ? '🔊 音效' : '🔇 靜音';
  }

  // ---------------- 事件綁定 ----------------
  function initEvents() {
    document.getElementById('draw-btn').addEventListener('click', startGachaSpin);
    document.getElementById('start-mission-btn').addEventListener('click', () => {
      if (state.currentPuzzle) enterChallenge(state.currentPuzzle);
    });

    document.getElementById('random-gen-checkbox').addEventListener('change', (e) => {
      state.includeRandomGen = e.target.checked;
      saveSettings();
      applyUiScale();
  renderTierButtons();
    });

    const scaleDownBtn = document.getElementById('scale-down-btn');
    const scaleUpBtn = document.getElementById('scale-up-btn');
    if (scaleDownBtn && scaleUpBtn) {
      scaleDownBtn.addEventListener('click', () => {
        state.uiScale = Math.max(0.85, +(state.uiScale - 0.1).toFixed(2));
        applyUiScale();
        saveSettings();
        if (mainViewer) mainViewer.draw();
      });
      scaleUpBtn.addEventListener('click', () => {
        state.uiScale = Math.min(1.4, +(state.uiScale + 0.1).toFixed(2));
        applyUiScale();
        saveSettings();
        if (mainViewer) mainViewer.draw();
      });
    }

    document.getElementById('sound-btn').addEventListener('click', () => {
      state.soundOn = !state.soundOn;
      saveSettings();
      syncSettingsUI();
      if (state.soundOn) playTone(660, 0.06);
    });

    document.getElementById('library-btn').addEventListener('click', openLibraryModal);
    document.getElementById('settings-btn').addEventListener('click', () => {
      syncSettingsUI();
      document.getElementById('settings-modal').classList.add('open');
    });

    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => {
        btn.closest('.modal-backdrop').classList.remove('open');
      });
    });

    document.querySelectorAll('[data-setting]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.setting;
        const val = key === 'timerMode' ? Number(btn.dataset.val)
          : key === 'holdToReveal' ? (btn.dataset.val === 'true')
          : btn.dataset.val;
        state[key] = val;
        saveSettings();
        syncSettingsUI();
        if (state.currentPuzzle && document.getElementById('screen-challenge').classList.contains('active')) {
          renderChallengeContent();
        }
        if (state.currentPuzzle && document.getElementById('screen-reveal').classList.contains('active')) {
          openRevealScreen();
        }
      });
    });

    document.getElementById('reset-history-btn').addEventListener('click', () => {
      state.drawnHistory = [];
      playTone(700, 0.08);
      alert('已重置本機抽題紀錄，所有 40 款題目重新進入抽獎池！');
    });

    // 挑戰頁操作
    document.getElementById('back-home-btn').addEventListener('click', () => showScreen('screen-home'));
    document.getElementById('hint-btn').addEventListener('click', () => {
      document.getElementById('hint-banner').classList.toggle('show');
      playTone(540, 0.05);
    });
    document.getElementById('peek-btn').addEventListener('click', trigger3SecPeek);

    // 揭曉按鈕 (支援直接點擊 或 長按1秒防誤觸)
    const revealBtn = document.getElementById('reveal-btn');
    const progBar = document.getElementById('reveal-progress');
    let holdTimer = null;
    let holdStart = 0;

    function cancelHold() {
      if (holdTimer) {
        cancelAnimationFrame(holdTimer);
        holdTimer = null;
      }
      progBar.style.width = '0%';
    }

    revealBtn.addEventListener('pointerdown', () => {
      if (!state.holdToReveal) {
        openRevealScreen();
        return;
      }
      holdStart = performance.now();
      const step = (now) => {
        const pct = Math.min(100, ((now - holdStart) / 900) * 100);
        progBar.style.width = `${pct}%`;
        if (pct >= 100) {
          cancelHold();
          openRevealScreen();
        } else {
          holdTimer = requestAnimationFrame(step);
        }
      };
      holdTimer = requestAnimationFrame(step);
    });
    revealBtn.addEventListener('pointerup', cancelHold);
    revealBtn.addEventListener('pointerleave', cancelHold);
    revealBtn.addEventListener('pointercancel', cancelHold);

    // 3D 核對頁操作
    document.getElementById('back-to-views-btn').addEventListener('click', () => {
      showScreen('screen-challenge');
    });

    document.querySelectorAll('[data-snap]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (mainViewer) mainViewer.snapTo(btn.dataset.snap, true);
        playTone(600, 0.04);
      });
    });

    document.getElementById('zoom-in-btn').addEventListener('click', () => mainViewer && mainViewer.zoomBy(0.14));
    document.getElementById('zoom-out-btn').addEventListener('click', () => mainViewer && mainViewer.zoomBy(-0.14));

    document.getElementById('finish-next-btn').addEventListener('click', () => {
      playWinFanfare();
      document.getElementById('start-mission-btn').style.display = 'none';
      document.getElementById('draw-btn').innerHTML = '🎲 按此開始抽獎！';
      document.getElementById('slot-emoji').textContent = '🎁';
      document.getElementById('slot-title').textContent = '準備好迎接下一位挑戰者！';
      document.getElementById('slot-meta').innerHTML = '<span class="badge-pill" style="background:#334155;color:#fff;">確認 20 粒磁石已排滿 4×5 盒</span>';
      showScreen('screen-home');
    });
  }

  applyUiScale();
  renderTierButtons();
  syncSettingsUI();
  initEvents();
})();
