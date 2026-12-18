/**
 * iPad 觸控 3D 磁力正方體手動旋轉渲染引擎 (零外部依賴 HTML5 Canvas)
 * 支援：單指 360° 自由旋轉、雙指/滾輪縮放、平滑視角切換動畫（一鍵對準正視/右視/俯視/立體角）、逐層透視拆解
 */

(function (global) {
  const { LAYER_PALETTE } = global.CubePuzzleBank;

  // 6 個立方體面定義：外法向量 normal 及 4 個頂點偏移 [dx, dy, dz]
  const CUBE_FACES = [
    { name: 'top',    n: [0, 0, 1],  light: 1.06, verts: [[0,0,1],[1,0,1],[1,1,1],[0,1,1]] },
    { name: 'bottom', n: [0, 0, -1], light: 0.52, verts: [[0,1,0],[1,1,0],[1,0,0],[0,0,0]] },
    { name: 'front',  n: [0, 1, 0],  light: 0.90, verts: [[0,1,1],[1,1,1],[1,1,0],[0,1,0]] },
    { name: 'back',   n: [0, -1, 0], light: 0.72, verts: [[1,0,1],[0,0,1],[0,0,0],[1,0,0]] },
    { name: 'right',  n: [1, 0, 0],  light: 0.78, verts: [[1,1,1],[1,0,1],[1,0,0],[1,1,0]] },
    { name: 'left',   n: [-1, 0, 0], light: 0.84, verts: [[0,0,1],[0,1,1],[0,1,0],[0,0,0]] }
  ];

  function shadeHex(hex, factor) {
    const num = parseInt(hex.slice(1), 16);
    let r = Math.round(((num >> 16) & 255) * factor);
    let g = Math.round(((num >> 8) & 255) * factor);
    let b = Math.round((num & 255) * factor);
    r = Math.max(0, Math.min(255, r));
    g = Math.max(0, Math.min(255, g));
    b = Math.max(0, Math.min(255, b));
    return `rgb(${r},${g},${b})`;
  }

  function resolveCubeColor(voxel, colorMode) {
    if (colorMode === 'mono') {
      return { hex: '#38bdf8', top: '#7dd3fc', front: '#38bdf8', side: '#0284c7', text: '#ffffff' };
    }
    // 預設同一層（相同 z 高度）統一使用同一款顏色
    return LAYER_PALETTE[voxel.z % LAYER_PALETTE.length];
  }

  class MagneticCubeViewer3D {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.puzzle = null;
      this.colorMode = options.colorMode || 'layer'; // 'layer' (同層同色) | 'mono' (純色)
      this.sideMode = options.sideMode || 'right';  // 'right' | 'left'
      this.maxVisibleLayer = 99; // 逐層拆解：1..4 或 99(全部)

      // 預設角度：右前上方標準等角立體視角
      this.yaw = Math.PI / 4;
      this.pitch = 0.61548; // asin(1/sqrt(3)) ≈ 35.26°
      this.zoom = 1.0;

      this.animId = null;
      this.pointers = new Map();
      this.lastPinchDist = null;
      this.isDragging = false;
      this.lastX = 0;
      this.lastY = 0;

      this._bindEvents();
      this._observeResize();
    }

    setPuzzle(puzzle) {
      this.puzzle = puzzle;
      this.maxVisibleLayer = 99;
      this.zoom = 1.0;
      this.snapTo('iso-fr', false);
      requestAnimationFrame(() => this.draw());
      setTimeout(() => this.draw(), 60);
    }

    setOptions({ colorMode, sideMode, maxVisibleLayer }) {
      if (colorMode !== undefined) this.colorMode = colorMode;
      if (sideMode !== undefined) this.sideMode = sideMode;
      if (maxVisibleLayer !== undefined) this.maxVisibleLayer = maxVisibleLayer;
      this.draw();
    }

    zoomBy(delta) {
      this.zoom = Math.max(0.65, Math.min(1.65, this.zoom + delta));
      this.draw();
    }

    // 預設視角快捷鍵（平滑過渡動畫，讓學生親眼看見 3D 立體如何變成 2D 三視圖！）
    snapTo(preset, animate = true) {
      const ISO_PITCH = 0.61548;
      const targets = {
        'iso-fr': { yaw: Math.PI / 4,        pitch: ISO_PITCH },
        'iso-bl': { yaw: -3 * Math.PI / 4,   pitch: ISO_PITCH },
        'front':  { yaw: 0,                  pitch: 0 },
        'right':  { yaw: Math.PI / 2,        pitch: 0 },
        'left':   { yaw: -Math.PI / 2,       pitch: 0 },
        'top':    { yaw: 0,                  pitch: Math.PI / 2 - 0.0001 }
      };
      const t = targets[preset] || targets['iso-fr'];
      if (!animate) {
        this.yaw = t.yaw;
        this.pitch = t.pitch;
        this.draw();
        return;
      }
      this._animateTo(t.yaw, t.pitch);
    }

    _animateTo(targetYaw, targetPitch) {
      if (this.animId) cancelAnimationFrame(this.animId);
      // 取最短旋轉角距離
      let startYaw = this.yaw;
      let diff = ((targetYaw - startYaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      const endYaw = startYaw + diff;
      const startPitch = this.pitch;
      const startTime = performance.now();
      const duration = 380;

      const step = (now) => {
        const p = Math.min(1, (now - startTime) / duration);
        const ease = 1 - Math.pow(1 - p, 3);
        this.yaw = startYaw + (endYaw - startYaw) * ease;
        this.pitch = startPitch + (targetPitch - startPitch) * ease;
        this.draw();
        if (p < 1) {
          this.animId = requestAnimationFrame(step);
        } else {
          this.animId = null;
        }
      };
      this.animId = requestAnimationFrame(step);
    }

    _observeResize() {
      if (typeof ResizeObserver !== 'undefined') {
        this._ro = new ResizeObserver(() => this.draw());
        this._ro.observe(this.canvas);
      } else {
        window.addEventListener('resize', () => this.draw());
      }
    }

    _bindEvents() {
      const c = this.canvas;
      c.style.touchAction = 'none';

      c.addEventListener('pointerdown', (e) => {
        if (this.animId) {
          cancelAnimationFrame(this.animId);
          this.animId = null;
        }
        c.setPointerCapture(e.pointerId);
        this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.pointers.size === 1) {
          this.isDragging = true;
          this.lastX = e.clientX;
          this.lastY = e.clientY;
        } else if (this.pointers.size === 2) {
          this.isDragging = false;
          this.lastPinchDist = this._getPinchDist();
        }
      });

      c.addEventListener('pointermove', (e) => {
        if (!this.pointers.has(e.pointerId)) return;
        this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (this.pointers.size === 2) {
          const dist = this._getPinchDist();
          if (this.lastPinchDist) {
            const ratio = dist / this.lastPinchDist;
            this.zoom = Math.max(0.65, Math.min(1.65, this.zoom * ratio));
            this.draw();
          }
          this.lastPinchDist = dist;
          return;
        }

        if (this.isDragging && this.pointers.size === 1) {
          const dx = e.clientX - this.lastX;
          const dy = e.clientY - this.lastY;
          this.lastX = e.clientX;
          this.lastY = e.clientY;

          // 直覺觸控跟手旋轉
          this.yaw -= dx * 0.0115;
          this.pitch = Math.max(-1.35, Math.min(1.569, this.pitch + dy * 0.0115));
          this.draw();
        }
      });

      const endPointer = (e) => {
        this.pointers.delete(e.pointerId);
        if (this.pointers.size < 2) this.lastPinchDist = null;
        if (this.pointers.size === 1) {
          const rem = Array.from(this.pointers.values())[0];
          this.isDragging = true;
          this.lastX = rem.x;
          this.lastY = rem.y;
        } else if (this.pointers.size === 0) {
          this.isDragging = false;
        }
      };

      c.addEventListener('pointerup', endPointer);
      c.addEventListener('pointercancel', endPointer);

      c.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.zoomBy(e.deltaY < 0 ? 0.08 : -0.08);
      }, { passive: false });
    }

    _getPinchDist() {
      const pts = Array.from(this.pointers.values());
      if (pts.length < 2) return 0;
      return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }

    draw() {
      const canvas = this.canvas;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const W = Math.round(rect.width);
      const H = Math.round(rect.height);
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }

      const ctx = this.ctx;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, W, H);

      if (!this.puzzle) {
        ctx.restore();
        return;
      }

      const N = this.puzzle.size;
      const actualMaxZ = Math.max(...this.puzzle.voxels.map(v => v.z + 1), 2);

      // 正交相機基底 (R: 螢幕右, U: 螢幕上, V: 指向相機)
      const sinT = Math.sin(this.yaw), cosT = Math.cos(this.yaw);
      const sinP = Math.sin(this.pitch), cosP = Math.cos(this.pitch);

      const V = [sinT * cosP, cosT * cosP, sinP];
      const R = [cosT, -sinT, 0];
      const U = [-sinT * sinP, -cosT * sinP, cosP];

      const midX = N / 2;
      const midY = N / 2;
      const midZ = actualMaxZ / 2;

      const baseSpan = Math.max(N * 1.65, actualMaxZ * 1.65, 5.2);
      const scale = (Math.min(W, H) / baseSpan) * this.zoom;
      const cx = W / 2;
      const cy = H / 2 + (sinP * scale * 0.18);

      const project = (x, y, z) => {
        const dx = x - midX;
        const dy = y - midY;
        const dz = z - midZ;
        const sx = cx + (dx * R[0] + dy * R[1] + dz * R[2]) * scale;
        const sy = cy - (dx * U[0] + dy * U[1] + dz * U[2]) * scale;
        return [sx, sy];
      };

      // 1. 若由上方或平視觀看，先畫底板定位墊 (Z = 0)
      if (V[2] >= -0.05) {
        this._drawBasePlate(ctx, N, project, scale);
      }

      // 2. 嚴格拓撲深度排序 (整數格點正交投影零誤差遮擋排序)
      const sxSign = V[0] >= 0 ? 1 : -1;
      const sySign = V[1] >= 0 ? 1 : -1;
      const szSign = V[2] >= 0 ? 1 : -1;

      const activeVoxels = this.puzzle.voxels.filter(v => v.z < this.maxVisibleLayer);
      const ghostVoxels = this.puzzle.voxels.filter(v => v.z >= this.maxVisibleLayer);

      const sortFn = (a, b) => {
        const ka = sxSign * a.x + sySign * a.y + szSign * a.z;
        const kb = sxSign * b.x + sySign * b.y + szSign * b.z;
        if (ka !== kb) return ka - kb;
        return (a.x * V[0] + a.y * V[1] + a.z * V[2]) - (b.x * V[0] + b.y * V[1] + b.z * V[2]);
      };

      activeVoxels.sort(sortFn);
      ghostVoxels.sort(sortFn);

      // 繪製實心磁力正方體
      for (const v of activeVoxels) {
        this._drawCube(ctx, v, V, project, false);
      }

      // 若開啟逐層拆解，上層以半透明虛線幽靈框顯示，方便對照位置
      for (const v of ghostVoxels) {
        this._drawCube(ctx, v, V, project, true);
      }

      // 若由底部仰視 (pitch < 0)，底板畫在後面或半透明網格
      if (V[2] < -0.05) {
        ctx.globalAlpha = 0.32;
        this._drawBasePlate(ctx, N, project, scale);
        ctx.globalAlpha = 1;
      }

      ctx.restore();
    }

    _drawBasePlate(ctx, N, project, scale = 42) {
      // 底墊棋盤格
      for (let gx = 0; gx < N; gx++) {
        for (let gy = 0; gy < N; gy++) {
          const p0 = project(gx, gy, 0);
          const p1 = project(gx + 1, gy, 0);
          const p2 = project(gx + 1, gy + 1, 0);
          const p3 = project(gx, gy + 1, 0);
          ctx.beginPath();
          ctx.moveTo(p0[0], p0[1]);
          ctx.lineTo(p1[0], p1[1]);
          ctx.lineTo(p2[0], p2[1]);
          ctx.lineTo(p3[0], p3[1]);
          ctx.closePath();
          ctx.fillStyle = (gx + gy) % 2 === 0 ? 'rgba(148, 163, 184, 0.16)' : 'rgba(148, 163, 184, 0.08)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(100, 116, 139, 0.38)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // 🔴 正面基準紅線 (Y = N, X: 0 -> N)
      const f0 = project(0, N, 0);
      const f1 = project(N, N, 0);
      ctx.beginPath();
      ctx.moveTo(f0[0], f0[1]);
      ctx.lineTo(f1[0], f1[1]);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();

      // 🔵 側面基準藍線 (右視圖 X = N；左視圖 X = 0)
      const sideX = this.sideMode === 'left' ? 0 : N;
      const s0 = project(sideX, 0, 0);
      const s1 = project(sideX, N, 0);
      ctx.beginPath();
      ctx.moveTo(s0[0], s0[1]);
      ctx.lineTo(s1[0], s1[1]);
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();

      // 3D 隨動方向標籤膠囊（字體隨畫布比例自動放大）
      const labelFontPx = Math.round(Math.max(14, Math.min(24, scale * 0.34)));
      const fMid = project(N / 2, N + 0.42, 0);
      this._drawPillLabel(ctx, fMid[0], fMid[1], '正面', '#ef4444', labelFontPx);

      const sMid = project(this.sideMode === 'left' ? -0.42 : N + 0.42, N / 2, 0);
      this._drawPillLabel(ctx, sMid[0], sMid[1], this.sideMode === 'left' ? '左面' : '右面', '#2563eb', labelFontPx);
    }

    _drawPillLabel(ctx, x, y, text, bg, fontPx = 15) {
      ctx.save();
      ctx.font = `900 ${fontPx}px system-ui, -apple-system, sans-serif`;
      const w = ctx.measureText(text).width + fontPx * 1.05;
      const h = fontPx * 1.55;
      ctx.fillStyle = bg;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
      } else {
        ctx.rect(x - w / 2, y - h / 2, w, h);
      }
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y + 0.5);
      ctx.restore();
    }

    _drawCube(ctx, voxel, V, project, isGhost) {
      const col = resolveCubeColor(voxel, this.colorMode);
      const { x, y, z } = voxel;

      for (const face of CUBE_FACES) {
        // 背面剔除 (Back-face culling)
        const dot = face.n[0] * V[0] + face.n[1] * V[1] + face.n[2] * V[2];
        if (dot <= 0.0001) continue;

        const pts = face.verts.map(([ox, oy, oz]) => project(x + ox, y + oy, z + oz));
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        ctx.lineTo(pts[1][0], pts[1][1]);
        ctx.lineTo(pts[2][0], pts[2][1]);
        ctx.lineTo(pts[3][0], pts[3][1]);
        ctx.closePath();

        if (isGhost) {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.07)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.fillStyle = shadeHex(col.hex, face.light);
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.35;
          ctx.lineJoin = 'round';
          ctx.stroke();

          // 內層微高光質感（模擬 2cm 塑膠磁力方塊圓潤邊角）
          const cx = (pts[0][0] + pts[1][0] + pts[2][0] + pts[3][0]) / 4;
          const cy = (pts[0][1] + pts[1][1] + pts[2][1] + pts[3][1]) / 4;
          ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            const ix = cx + (pts[i][0] - cx) * 0.76;
            const iy = cy + (pts[i][1] - cy) * 0.76;
            if (i === 0) ctx.moveTo(ix, iy);
            else ctx.lineTo(ix, iy);
          }
          ctx.closePath();
          ctx.strokeStyle = 'rgba(255,255,255,0.22)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
  }

  global.MagneticCubeViewer3D = MagneticCubeViewer3D;
  global.resolveCubeColor = resolveCubeColor;
})(typeof window !== 'undefined' ? window : globalThis);
