'use strict';

// 扫描与采样控制器：
// - 全景模式：驱动 stage.js 的真 3D 扫描线圈 + 右侧悬浮格子监视器 + 双层电流波形 + 实时脉冲连线。
// - 微距模式：驱动独立 2D 真实二维高斯卷积台 + 三层一维亮度剖面。
function createSampling(state, requestStage, syncPlay) {
  const O = samplingOptics;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const el = id => document.getElementById(id);
  const stageEl = el('stage');
  const microRoot = el('samplingStage');
  const topRow = el('sampTop');
  const bridge = el('sampBridge');
  const fanSvg = el('sampFan');
  const linkSvg = el('sampLink');
  const cMon = el('sampMonCanvas');
  const cWave = el('sampWaveCanvas');
  const cLeft = el('sampLeftCanvas');
  const cRight = el('sampRightCanvas');
  const cBot = el('sampBottomCanvas');
  const ctxM = cMon.getContext('2d');
  const ctxW = cWave.getContext('2d');
  const ctxL = cLeft.getContext('2d');
  const ctxR = cRight.getContext('2d');
  const ctxB = cBot.getContext('2d');
  const scrub = el('sampScrub');
  const pinHint = el('sampPinHint');

  const reduced = () => motion.matches;
  const cache = new Map();
  function setText(node, text) {
    if (node && cache.get(node) !== text) { cache.set(node, text); node.textContent = text; }
  }
  function setHTML(node, html) {
    if (node && cache.get(node) !== html) { cache.set(node, html); node.innerHTML = html; }
  }

  function palette() {
    if (state.light) {
      return {
        bg: '#edf3f7', screen: '#0d1520', screenDim: '#080e16', emptyCell: '#101a26',
        grid: '#cbd8e4', gridSub: '#e2eaf1', axis: '#9cb0c2',
        text: '#112332', sub: '#455d72', soft: '#687f93',
        accent: '#007c70', field: '#00796d', fieldSoft: 'rgba(0,121,109,0.12)',
        beam: '#c45b00', beamBright: '#e0720f', beamGlow: 'rgba(208,100,8,',
        alt: '#2f58aa', altSoft: 'rgba(47,88,170,0.14)',
        warn: '#c4451c', outline: '#ffffff',
        pillBg: 'rgba(13,21,32,0.84)', pillText: '#edf4fa',
        overlap: 'rgba(0,124,112,0.28)'
      };
    }
    return {
      bg: '#0b121c', screen: '#091019', screenDim: '#060b12', emptyCell: '#0e1724',
      grid: '#253345', gridSub: '#172230', axis: '#43566d',
      text: '#edf4fa', sub: '#9fb0c3', soft: '#72859a',
      accent: '#5de0ca', field: '#59dfcd', fieldSoft: 'rgba(89,223,205,0.11)',
      beam: '#ffbb67', beamBright: '#ffd79b', beamGlow: 'rgba(255,174,72,',
      alt: '#90b9ff', altSoft: 'rgba(144,185,255,0.14)',
      warn: '#ff8a65', outline: '#090e16',
      pillBg: 'rgba(9,14,22,0.84)', pillText: '#edf4fa',
      overlap: 'rgba(93,224,202,0.28)'
    };
  }

  // ---------------------------------------------------------------------------
  // 离屏缓存（原理档精确像素网格 + 真实档位图 + 微距卷积场）
  // ---------------------------------------------------------------------------
  function makeOffscreen(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  const teachCache = new Map();
  function getTeachGrid(mag, nx, ny, continuous, digital) {
    if (digital && mag > O.BASE_MAG + 2) {
      const base = getTeachGrid(O.BASE_MAG, nx, ny, continuous, false);
      const key = `crop|${mag.toFixed(1)}|${nx}x${ny}|${Number(continuous)}`;
      if (teachCache.has(key)) return teachCache.get(key);
      const g = O.digitalCropGrid(base, mag);
      if (teachCache.size > 16) teachCache.delete(teachCache.keys().next().value);
      teachCache.set(key, g);
      return g;
    }
    const fovW = (O.REF_WIDTH_MM * 1000) / mag;
    const key = `${fovW.toFixed(2)}|${nx}x${ny}|${Number(continuous)}`;
    if (teachCache.has(key)) return teachCache.get(key);
    const g = O.sampleWaferGrid(fovW, nx, ny, continuous);
    if (teachCache.size > 16) teachCache.delete(teachCache.keys().next().value);
    teachCache.set(key, g);
    return g;
  }

  const realBmpCache = {
    a: { key: '', canvas: makeOffscreen(360, 240) },
    b: { key: '', canvas: makeOffscreen(360, 240) },
    base: { key: '', canvas: makeOffscreen(360, 240) }
  };
  function getRealBitmap(slot, fovW, pitchUm, continuous, draft) {
    const bw = draft ? 210 : 360, bh = draft ? 140 : 240;
    const key = `${fovW.toFixed(2)}|${pitchUm.toFixed(4)}|${Number(continuous)}|${bw}`;
    const entry = realBmpCache[slot];
    if (entry.key === key) return entry.canvas;
    if (entry.canvas.width !== bw || entry.canvas.height !== bh) {
      entry.canvas.width = bw; entry.canvas.height = bh;
    }
    const ctx = entry.canvas.getContext('2d');
    const img = ctx.createImageData(bw, bh), d = img.data;
    const fovH = fovW / O.ASPECT;
    const filter = Math.max(fovW / bw, pitchUm * (continuous ? 0.95 : 0.6));
    for (let y = 0; y < bh; y++) {
      const yUm = ((y + 0.5) / bh - 0.5) * fovH;
      for (let x = 0; x < bw; x++) {
        const xUm = ((x + 0.5) / bw - 0.5) * fovW;
        const v = Math.round(O.sampleWafer(xUm, yUm, filter) * 255);
        const i = (y * bw + x) * 4;
        d[i] = Math.min(255, v * 0.97); d[i + 1] = Math.min(255, v * 0.99); d[i + 2] = Math.min(255, v * 1.03 + 2); d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    entry.key = key;
    return entry.canvas;
  }

  let microField = null, microFieldKey = '', microTruthCanvas = null;
  const microSampleCache = { key: '', a: null, b: null };
  const microProfileCache = { key: '', data: null };
  function ensureMicroData() {
    const fKey = `${state.sampSpecimen}|${state.sampPitch}|${state.sampFwhm}`;
    if (microFieldKey !== fKey) {
      microField = O.buildMicroField(state.sampSpecimen, state.sampPitch, state.sampFwhm);
      microFieldKey = fKey;
      microSampleCache.key = '';
      microProfileCache.key = '';
      if (!microTruthCanvas) microTruthCanvas = makeOffscreen(microField.w, microField.h);
      const ctx = microTruthCanvas.getContext('2d');
      const img = ctx.createImageData(microField.w, microField.h), d = img.data;
      for (let i = 0; i < microField.truth.length; i++) {
        const v = Math.round(microField.truth[i] * 255), k = i * 4;
        d[k] = Math.min(255, v * 0.97); d[k + 1] = Math.min(255, v * 0.99); d[k + 2] = Math.min(255, v * 1.03 + 2); d[k + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    }
    const [pIdxA, pIdxB] = O.pairFor('real');
    const idxA = state.sampCompare ? pIdxA : state.sampGrid;
    const pA = O.metrics(O.MICRO_MAG, idxA, state.sampDwell, 'real').pitchNm;
    const pB = O.metrics(O.MICRO_MAG, pIdxB, state.sampDwell, 'real').pitchNm;
    const sKey = `${fKey}|${idxA}|${Number(state.sampCompare)}|${Number(state.sampRamp)}`;
    if (microSampleCache.key !== sKey) {
      microSampleCache.a = O.sampleMicroGrid(microField, pA, state.sampRamp);
      microSampleCache.b = state.sampCompare ? O.sampleMicroGrid(microField, pB, state.sampRamp) : null;
      microSampleCache.key = sKey;
    }
    const sliceY = activeSliceY();
    const prKey = `${sKey}|${sliceY.toFixed(1)}`;
    if (microProfileCache.key !== prKey) {
      microProfileCache.data = O.microProfile(microField, sliceY, pA, state.sampRamp);
      microProfileCache.key = prKey;
    }
    return { field: microField, a: microSampleCache.a, b: microSampleCache.b, profile: microProfileCache.data, sliceY, pA, pB };
  }

  // ---------------------------------------------------------------------------
  // 交互与动画状态
  // ---------------------------------------------------------------------------
  let active = false;
  let playing = !reduced();
  let phase = 0.42; // [0, 1]
  let microPhase = 0.44;
  let visualSweep = 0.35;
  let pulsePhase = 0;
  let lastWaveOffset = 0;
  let microRaf = 0, microLast = 0, microDirty = true, visible = true;
  let busy = false;

  let animLogMag = Math.log10(state.sampMag);
  let animRamp = state.sampRamp ? 1 : 0;
  let animDiv = O.scopeDivMa(state.sampMag, state.sampTier);
  let animAxisUs = O.metrics(O.BASE_MAG, 2, state.sampDwell, state.sampTier).lineUs;
  let animFwhm = state.sampFwhm;
  let lastDiv = animDiv, divFlash = 0;
  let lastCause = '', causePulse = 0, prevCause = null, baseFieldMt = null;
  let lastFocusIdx = -1, hopFlash = 0;

  function peakFieldMt(iMax) {
    if (baseFieldMt === null) {
      if (typeof scanOptics !== 'undefined' && scanOptics.field) {
        const b = [0, 0, 0];
        scanOptics.field(0, 0, 0, O.BASE_MAX_CURRENT, 0, b);
        baseFieldMt = Math.hypot(b[0], b[1], b[2]) * 1000;
      } else {
        baseFieldMt = 9.4;
      }
    }
    return baseFieldMt * (iMax / O.BASE_MAX_CURRENT);
  }

  function clearOverlays() {
    setHTML(linkSvg, '');
    setHTML(fanSvg, '');
  }

  let overHover = null; // { which: 'a'|'b', u, v }
  let microHover = null;
  let microPin = null;
  let sliceYNm = O.MICRO_H_NM * 0.5;
  let draggingSlice = false;
  let proj3d = { x: 0, y: 0, ok: false, corners: null };
  let activePixelCss = { x: 0, y: 0, ok: false, color: '#ffbb67', gray: null, isTeach: false };
  let activeMonitorCss = { x: 0, y: 0, w: 0, h: 0, ok: false };

  const geom = { monitors: [], microLeft: null, microRight: [], profilePlot: null };

  function activeSliceY() {
    if (microHover) return clamp(microHover.yNm, 0, O.MICRO_H_NM - 1);
    if (microPin) return clamp(microPin.yNm, 0, O.MICRO_H_NM - 1);
    return sliceYNm;
  }

  function resizeCanvas(cvs) {
    const rect = cvs.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (cvs.width !== pw || cvs.height !== ph) { cvs.width = pw; cvs.height = ph; }
    const ctx = cvs.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }
  function fitRect(cx, cy, maxW, maxH, aspect) {
    let w = maxW, h = w / aspect;
    if (h > maxH) { h = maxH; w = h * aspect; }
    return { x: cx - w * 0.5, y: cy - h * 0.5, w, h };
  }
  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
  function drawCornerBrackets(ctx, x, y, w, h, len, color, lw = 1.5) {
    ctx.strokeStyle = color; ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x, y + len); ctx.lineTo(x, y); ctx.lineTo(x + len, y);
    ctx.moveTo(x + w - len, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + len);
    ctx.moveTo(x, y + h - len); ctx.lineTo(x, y + h); ctx.lineTo(x + len, y + h);
    ctx.moveTo(x + w - len, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - len);
    ctx.stroke();
  }
  function drawScaleBar(ctx, x, y, pxLen, label, pal) {
    ctx.save();
    ctx.font = '500 10px "SFMono-Regular",Consolas,monospace';
    const tw = ctx.measureText(label).width;
    const bw = Math.max(pxLen, tw) + 10, bh = 20;
    roundRectPath(ctx, x, y - bh, bw, bh, 4);
    ctx.fillStyle = pal.pillBg; ctx.fill();
    ctx.fillStyle = pal.pillText; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(label, x + 5, y - bh + 2.5);
    ctx.fillRect(x + 5, y - 5.5, pxLen, 2);
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // 进度换算（原理档逐格跳步，真实档按平滑行扫）
  // ---------------------------------------------------------------------------
  function cellState(tier, gridIdx, progress, smoothU = null) {
    const g = O.gridList(tier)[gridIdx];
    const total = g.nx * g.ny;
    const p = clamp(progress, 0, 1);
    if (p >= 1) return { p: 1, done: true, idx: total - 1, row: g.ny - 1, col: g.nx - 1, frac: 1, u: (g.nx - 0.5) / g.nx, v: (g.ny - 0.5) / g.ny };
    if (tier === 'teach') {
      const idx = Math.min(total - 1, Math.floor(p * total));
      const row = Math.floor(idx / g.nx);
      const col = idx - row * g.nx;
      const frac = p * total - idx;
      const u = state.sampRamp ? (col + frac) / g.nx : (col + 0.5) / g.nx;
      return { p, done: false, idx, row, col, frac, u: clamp(u, 0, 1), v: (row + 0.5) / g.ny };
    }
    const rowF = p * g.ny;
    const row = Math.min(g.ny - 1, Math.floor(rowF));
    const u = smoothU !== null ? clamp(smoothU, 0, 1) : rowF - row;
    const col = Math.min(g.nx - 1, Math.floor(u * g.nx));
    return { p, done: false, idx: row * g.nx + col, row, col, frac: 0.5, u, v: (row + 0.5) / g.ny };
  }

  function overviewClock() {
    const tier = state.sampTier;
    const [pairA, pairB] = O.pairFor(tier);
    const idxA = state.sampCompare ? pairA : state.sampGrid;
    const mA = O.metrics(state.sampMag, idxA, state.sampDwell, tier);
    const mB = state.sampCompare ? O.metrics(state.sampMag, pairB, state.sampDwell, tier) : null;
    const baseLine = O.metrics(state.sampMag, pairA, O.BASE_DWELL, tier).lineUs;
    const smoothU = (tier === 'real' && playing && !reduced()) ? ((visualSweep * (baseLine / mA.lineUs)) % 1) : null;

    if (!state.sampCompare) {
      const fA = cellState(tier, idxA, phase, smoothU);
      return { tier, mA, mB: null, fA, fB: null, tA: phase * mA.frameS, tB: 0, totalS: mA.frameS };
    }
    if (state.sampSync === 'clock') {
      const t = phase * mB.frameS;
      const pA = clamp(t / mA.frameS, 0, 1);
      const pB = clamp(t / mB.frameS, 0, 1);
      const smoothUB = (tier === 'real' && playing && !reduced()) ? ((visualSweep * (baseLine / mB.lineUs)) % 1) : null;
      return {
        tier, mA, mB,
        fA: cellState(tier, pairA, pA, smoothU),
        fB: cellState(tier, pairB, pB, smoothUB),
        tA: Math.min(t, mA.frameS), tB: t, tGlobal: t, totalS: mB.frameS
      };
    }
    const p = clamp(phase, 0, 1);
    const sharedU = smoothU !== null ? smoothU : null;
    return {
      tier, mA, mB,
      fA: cellState(tier, pairA, p, sharedU),
      fB: cellState(tier, pairB, p, sharedU),
      tA: p * mA.frameS, tB: p * mB.frameS, tGlobal: p * mB.frameS, totalS: mB.frameS
    };
  }

  // ---------------------------------------------------------------------------
  // 全景右侧悬浮监视器（原理档真 1:1 格子 / 真实档宏网格 + 常驻 1:1 放大角窗）
  // ---------------------------------------------------------------------------
  function drawRealCornerInset(ctx, pal, box, meta, focusU, focusV, color, small) {
    const iw = small ? 58 : 90, ih = small ? 40 : 62;
    const ix = box.x + box.w - iw - 6;
    const iy = box.y + box.h - ih - 6;
    // 物理宽度锁定为 10 个 768 档像素，确保 768 vs 1536 的格子差一倍一眼可见
    const refPitch = O.metrics(meta.mag, 1, meta.dwellUs, 'real').pitchUm;
    const spanUm = refPitch * (small ? 8 : 10);
    const cxUm = (focusU - 0.5) * meta.fovW;
    const cyUm = (focusV - 0.5) * meta.fovH;

    // 标出被放大的采样点并连到角窗
    const sx = box.x + focusU * box.w;
    const sy = box.y + focusV * box.h;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ix, iy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeRect(sx - 3, sy - 3, 6, 6);
    ctx.restore();

    ctx.save();
    roundRectPath(ctx, ix, iy, iw, ih, 4);
    ctx.clip();
    ctx.fillStyle = pal.screen; ctx.fillRect(ix, iy, iw, ih);
    const cellPx = (meta.pitchUm / spanUm) * iw;
    const halfX = Math.ceil(iw / Math.max(1.5, cellPx) * 0.5) + 1;
    const halfY = Math.ceil(ih / Math.max(1.5, cellPx) * 0.5) + 1;
    const bc = Math.floor((cxUm + meta.fovW * 0.5) / meta.pitchUm);
    const br = Math.floor((cyUm + meta.fovH * 0.5) / meta.pitchUm);
    const filter = meta.pitchUm * (state.sampRamp ? 0.9 : 0.45);
    for (let dr = -halfY; dr <= halfY; dr++) {
      const rr = br + dr, yUm = (rr + 0.5) * meta.pitchUm - meta.fovH * 0.5;
      const py = iy + ih * 0.5 + ((yUm - cyUm) / spanUm) * iw - cellPx * 0.5;
      for (let dc = -halfX; dc <= halfX; dc++) {
        const cc = bc + dc, xUm = (cc + 0.5) * meta.pitchUm - meta.fovW * 0.5;
        const px = ix + iw * 0.5 + ((xUm - cxUm) / spanUm) * iw - cellPx * 0.5;
        const v = Math.round(O.sampleWafer(xUm, yUm, filter) * 255);
        ctx.fillStyle = `rgb(${v},${v},${Math.min(255, v + 3)})`;
        ctx.fillRect(px, py, cellPx + 0.5, cellPx + 0.5);
        if (cellPx >= 3.2) {
          ctx.strokeStyle = 'rgba(93,224,202,0.24)';
          ctx.lineWidth = 0.5;
          ctx.strokeRect(px, py, cellPx, cellPx);
        }
      }
    }
    ctx.restore();

    roundRectPath(ctx, ix, iy, iw, ih, 4);
    ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.stroke();

    const tag = '1:1 · ' + O.formatLengthUm(meta.pitchUm);
    ctx.font = '600 9px "SFMono-Regular",Consolas,monospace';
    const tw = ctx.measureText(tag).width;
    roundRectPath(ctx, ix + iw - tw - 6, iy + 2, tw + 4, 12, 3);
    ctx.fillStyle = pal.pillBg; ctx.fill();
    ctx.fillStyle = pal.pillText; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(tag, ix + iw - 4, iy + 8);
  }

  function drawFloatingMonitorBox(ctx, pal, rect, slot, meta, fState, tSec, color, label, dualBars, mag, digital, draft, isFocused) {
    const { x, y, w, h } = rect;
    const isTeach = meta.tier === 'teach';
    const { nx, ny } = meta.grid;
    const hoverHere = overHover && (!state.sampCompare || overHover.which === slot);
    const activeCol = overHover ? clamp(Math.floor(overHover.u * nx), 0, nx - 1) : fState.col;
    const activeRow = overHover ? clamp(Math.floor(overHover.v * ny), 0, ny - 1) : fState.row;

    ctx.save();
    roundRectPath(ctx, x, y, w, h, 6);
    ctx.clip();
    ctx.fillStyle = pal.emptyCell;
    ctx.fillRect(x, y, w, h);

    let sampledGray = null;
    if (isTeach) {
      const gridData = getTeachGrid(mag, nx, ny, state.sampRamp, digital);
      const cw = w / nx, ch = h / ny;
      const doneCount = (fState.done || digital) ? nx * ny : fState.idx + 1;
      sampledGray = Math.round(gridData.values[activeRow * nx + activeCol] * 255);
      for (let r = 0; r < ny; r++) {
        const sy = y + r * ch;
        for (let c = 0; c < nx; c++) {
          const idx = r * nx + c;
          const sx = x + c * cw;
          if (idx < doneCount) {
            const v = Math.round(gridData.values[idx] * 255);
            ctx.fillStyle = `rgb(${v},${v},${Math.min(255, v + 3)})`;
            ctx.fillRect(sx, sy, cw + 0.4, ch + 0.4);
          } else {
            // 未扫描格子保留极淡十字绣底影
            const v = Math.round(gridData.values[idx] * 38 + 10);
            ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
            ctx.fillRect(sx, sy, cw + 0.4, ch + 0.4);
          }
        }
      }
      // 真实 1:1 像素网格线、停顿落点阵与当前格蓄力环（数码拉大下隐藏）
      const isDigital = digital && mag > O.BASE_MAG + 2;
      if (!isDigital && cw >= 3.2) {
        ctx.strokeStyle = cw >= 10 ? 'rgba(130,175,205,0.30)' : 'rgba(130,175,205,0.18)';
        ctx.lineWidth = cw >= 10 ? 0.75 : 0.5;
        ctx.beginPath();
        for (let c = 1; c < nx; c++) { const sx = x + c * cw; ctx.moveTo(sx, y); ctx.lineTo(sx, y + h); }
        for (let r = 1; r < ny; r++) { const sy = y + r * ch; ctx.moveTo(x, sy); ctx.lineTo(x + w, sy); }
        ctx.stroke();
      }
      if (!isDigital && cw >= 10) {
        const pr = clamp(cw * 0.085, 1.0, 1.8);
        for (let r = 0; r < ny; r++) {
          if (r === activeRow) continue;
          const cy = y + (r + 0.5) * ch;
          for (let c = 0; c < nx; c++) {
            const cx = x + (c + 0.5) * cw;
            const past = r * nx + c < doneCount;
            ctx.fillStyle = past ? (slot === 'b' ? 'rgba(144,185,255,0.34)' : 'rgba(255,194,108,0.34)') : 'rgba(130,185,208,0.22)';
            ctx.beginPath(); ctx.arc(cx, cy, past ? pr : pr * 0.78, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      if (!isDigital && cw >= 4.2) {
        const rowCy = y + (activeRow + 0.5) * ch;
        // 当前行跳步虚线轨迹
        ctx.save();
        ctx.strokeStyle = color; ctx.globalAlpha = 0.36; ctx.lineWidth = 1;
        ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.moveTo(x + cw * 0.5, rowCy); ctx.lineTo(x + w - cw * 0.5, rowCy); ctx.stroke();
        ctx.setLineDash([]);
        // 已停实心点（近 5 格更亮形成停顿尾迹）与待停空心圈
        const sr = clamp(cw * 0.145, 1.15, 2.75);
        for (let c = 0; c < nx; c++) {
          if (c === activeCol) continue;
          const cx = x + (c + 0.5) * cw;
          if (c < activeCol) {
            const dist = activeCol - c;
            ctx.globalAlpha = dist <= 5 ? (0.94 - dist * 0.11) : 0.46;
            ctx.fillStyle = color;
            ctx.beginPath(); ctx.arc(cx, rowCy, dist <= 3 ? sr * 1.1 : sr * 0.85, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.globalAlpha = 0.62;
            ctx.strokeStyle = 'rgba(128,205,222,0.92)';
            ctx.lineWidth = cw >= 10 ? 1.1 : 0.75;
            ctx.beginPath(); ctx.arc(cx, rowCy, sr * 0.82, 0, Math.PI * 2); ctx.stroke();
          }
        }
        ctx.restore();
      }
      if (!isDigital) {
        const cellX = x + activeCol * cw, cellY = y + activeRow * ch;
        const cellCx = cellX + cw * 0.5, cellCy = cellY + ch * 0.5;
        const frac = overHover ? 0.62 : (fState.done ? 1 : (fState.frac ?? 0.55));
        ctx.strokeStyle = color;
        ctx.lineWidth = cw >= 8 ? 2.0 : 1.3;
        ctx.strokeRect(cellX + 0.5, cellY + 0.5, Math.max(2, cw - 1), Math.max(2, ch - 1));
        if (cw >= 7) {
          ctx.save();
          if (animRamp >= 0.5) {
            // 斜坡连续滑行：水平拖影 + 移动亮点
            const gx = cellX + clamp(frac, 0.08, 0.92) * cw;
            const sg = ctx.createLinearGradient(cellX + 1, cellCy, gx, cellCy);
            sg.addColorStop(0, 'rgba(255,220,150,0.08)');
            sg.addColorStop(1, color);
            ctx.strokeStyle = sg; ctx.lineWidth = Math.max(2, ch * 0.22); ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(cellX + 2, cellCy); ctx.lineTo(gx, cellCy); ctx.stroke();
            ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#091019'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(gx, cellCy, clamp(cw * 0.16, 1.8, 3.0), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          } else {
            // 阶梯停顿：中心定格点 + 驻留蓄力进度环 + 刚落点涟漪
            const ringR = clamp(cw * 0.34, 2.8, 7.2);
            if (isFocused && hopFlash > 0.02) {
              ctx.strokeStyle = color; ctx.globalAlpha = hopFlash * 0.65; ctx.lineWidth = 1.4;
              ctx.beginPath(); ctx.arc(cellCx, cellCy, ringR + (1 - hopFlash) * cw * 0.45, 0, Math.PI * 2); ctx.stroke();
              ctx.globalAlpha = 1;
            }
            ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = cw >= 14 ? 2.0 : 1.4;
            ctx.beginPath(); ctx.arc(cellCx, cellCy, ringR, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = color; ctx.lineWidth = cw >= 14 ? 2.2 : 1.6; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.arc(cellCx, cellCy, ringR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * clamp(frac, 0.06, 1)); ctx.stroke();
            ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#091019'; ctx.lineWidth = 0.9;
            ctx.beginPath(); ctx.arc(cellCx, cellCy, clamp(cw * 0.14, 1.5, 2.8), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
          ctx.restore();
        }
      }
    } else {
      const fovW = (O.REF_WIDTH_MM * 1000) / mag;
      const bmp = digital && mag > O.BASE_MAG + 2
        ? getRealBitmap('base', O.REF_WIDTH_MM * 1000 / O.BASE_MAG, O.metrics(O.BASE_MAG, 1, meta.dwellUs, 'real').pitchUm, state.sampRamp, false)
        : getRealBitmap(slot, fovW, fovW / nx, state.sampRamp, draft);
      const frac = digital && mag > O.BASE_MAG + 2 ? O.BASE_MAG / mag : 1;
      const sx0 = bmp.width * (0.5 - frac * 0.5), sy0 = bmp.height * (0.5 - frac * 0.5);
      const sw = bmp.width * frac, sh = bmp.height * frac;
      ctx.imageSmoothingEnabled = !(digital && mag > O.BASE_MAG + 2);
      ctx.globalAlpha = 0.16;
      ctx.drawImage(bmp, sx0, sy0, sw, sh, x, y, w, h);
      ctx.globalAlpha = 1;
      const sweepY = (fState.done || digital) ? h : (fState.row / ny) * h;
      if (sweepY > 0) {
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, sweepY); ctx.clip();
        ctx.drawImage(bmp, sx0, sy0, sw, sh, x, y, w, h);
        ctx.restore();
      }
      if (!fState.done && !digital) {
        const curX = fState.u * w;
        ctx.fillStyle = color; ctx.globalAlpha = 0.85;
        ctx.fillRect(x, y + sweepY, curX, 1.4);
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(x + curX, y + sweepY + 0.7, 2.5, 0, Math.PI * 2); ctx.fill();
      }
      // 真实档 64×64 像素宏分组网格（768→12×8，1536→24×16，一眼看清密度翻倍）
      if (state.sampGrid3d && !digital) {
        const mx = nx / O.REAL_MACRO_CELL, my = ny / O.REAL_MACRO_CELL;
        ctx.strokeStyle = 'rgba(120,195,205,0.22)';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        for (let c = 1; c < mx; c++) { const gx = x + (c / mx) * w; ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); }
        for (let r = 1; r < my; r++) { const gy = y + (r / my) * h; ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); }
        ctx.stroke();
      }
      // 常驻 1:1 单像素放大角窗（默认对准中心附近细节，悬停时跟随鼠标）
      if (!digital) {
        const fu = overHover ? overHover.u : (mag >= 500 ? 0.62 : 0.231);
        const fv = overHover ? overHover.v : (mag >= 500 ? 0.30 : 0.48);
        drawRealCornerInset(ctx, pal, rect, { ...meta, mag, fovW, pitchUm: fovW / nx }, fu, fv, color, state.sampCompare);
      }
    }

    // 动态比例尺
    const fovW = (O.REF_WIDTH_MM * 1000) / mag;
    const scaleUm = O.niceScaleUm(fovW);
    drawScaleBar(ctx, x + 6, y + h - 6, (scaleUm / fovW) * w, O.formatLengthUm(scaleUm), pal);

    // 原理档坐标 / 数码拉大提示 / A 完成提示
    if (digital && mag > O.BASE_MAG + 2) {
      const msg = '裁切自 100× · 未重扫';
      ctx.font = '600 10px -apple-system,"PingFang SC",sans-serif';
      const mw = ctx.measureText(msg).width;
      roundRectPath(ctx, x + w - mw - 14, y + 6, mw + 10, 18, 5);
      ctx.fillStyle = pal.pillBg; ctx.fill();
      ctx.fillStyle = pal.warn; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(msg, x + w - 9, y + 15);
    } else if (fState.done && state.sampCompare && state.sampSync === 'clock' && slot === 'a' && phase < 0.999) {
      const msg = '已扫完 · 等 B';
      ctx.font = '600 10px -apple-system,"PingFang SC",sans-serif';
      const mw = ctx.measureText(msg).width;
      roundRectPath(ctx, x + w - mw - 14, y + 6, mw + 10, 18, 5);
      ctx.fillStyle = pal.pillBg; ctx.fill();
      ctx.fillStyle = color; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(msg, x + w - 9, y + 15);
    } else if (isTeach && !state.sampCompare) {
      const txt = `第 ${activeRow * nx + activeCol + 1}/${nx * ny} 站 · 灰度 ${sampledGray ?? 0}`;
      ctx.font = '500 10px "SFMono-Regular",Consolas,monospace';
      const tw = ctx.measureText(txt).width;
      roundRectPath(ctx, x + w - tw - 14, y + h - 24, tw + 10, 18, 4);
      ctx.fillStyle = pal.pillBg; ctx.fill();
      ctx.fillStyle = pal.pillText; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, x + w - 9, y + h - 15);
    }
    ctx.restore();

    // 锁死外框与四角锁定刻度（调倍率时轻轻加粗四角，强调显示窗口不变）
    const isDigital = digital && mag > O.BASE_MAG + 2;
    const lockBoost = !isDigital && lastCause === 'mag' ? (0.4 + causePulse * 1.1) : 0;
    roundRectPath(ctx, x, y, w, h, 6);
    ctx.strokeStyle = isDigital ? pal.warn : (state.sampCompare ? color : pal.grid);
    ctx.lineWidth = hoverHere || isFocused ? 1.6 : 1.1;
    ctx.stroke();
    drawCornerBrackets(ctx, x - 3, y - 3, w + 6, h + 6, 7 + lockBoost * 1.5, isDigital ? pal.warn : (state.sampCompare ? color : pal.accent), 1.4 + lockBoost);

    if (isFocused) {
      activePixelCss = {
        x: x + ((activeCol + 0.5) / nx) * w,
        y: y + ((activeRow + 0.5) / ny) * h,
        ok: true,
        color,
        gray: sampledGray,
        isTeach
      };
      activeMonitorCss = { x, y, w, h, ok: true };
    }

    if (label) {
      ctx.font = '600 10.5px "SFMono-Regular",Consolas,monospace';
      ctx.fillStyle = color; ctx.textAlign = 'left';
      ctx.fillText(label, x, y - 8);
      ctx.font = '500 10px "SFMono-Regular",Consolas,monospace';
      ctx.fillStyle = pal.sub; ctx.textAlign = 'right';
      ctx.fillText(O.formatTimeS(tSec), x + w, y - 8);
    }

    if (dualBars) {
      const by = y + h + 10;
      const drawBar = (oy, name, frac, note) => {
        ctx.font = '500 9.5px "SFMono-Regular",Consolas,monospace';
        ctx.fillStyle = pal.sub; ctx.textAlign = 'left';
        ctx.fillText(name, x, oy + 3.5);
        const tx = x + 15, tw = Math.max(24, w - 58);
        roundRectPath(ctx, tx, oy - 1, tw, 3.5, 2);
        ctx.fillStyle = pal.grid; ctx.fill();
        roundRectPath(ctx, tx, oy - 1, Math.max(2, tw * clamp(frac, 0, 1)), 3.5, 2);
        ctx.fillStyle = color; ctx.fill();
        ctx.fillStyle = pal.sub; ctx.textAlign = 'right';
        ctx.fillText(note, x + w, oy + 3.5);
      };
      drawBar(by, '行', fState.done ? 1 : (isTeach ? (fState.col + 1) / nx : fState.u), O.formatTimeUs(meta.lineUs));
      drawBar(by + 12, '帧', fState.p, Math.round(fState.p * 100) + '%');
    }
  }

  function drawMonitorPanel(pal, clock, mag, digital, focus, draft) {
    const { w, h } = resizeCanvas(cMon);
    const ctx = ctxM;
    ctx.clearRect(0, 0, w, h);
    geom.monitors = [];
    activePixelCss.ok = false;
    activeMonitorCss.ok = false;

    if (!state.sampCompare) {
      const box = fitRect(w * 0.5, (h - 14) * 0.5 + 2, w - 10, h - 18, O.ASPECT);
      geom.monitors.push({ which: 'a', ...box });
      drawFloatingMonitorBox(ctx, pal, box, 'a', clock.mA, clock.fA, clock.tA, pal.beam, null, false, mag, digital, draft, true);
      ctx.font = '500 10px -apple-system,"PingFang SC",sans-serif';
      ctx.fillStyle = pal.soft; ctx.textAlign = 'center';
      const isDigital = digital && mag > O.BASE_MAG + 2;
      const rateWan = Math.round(100 / state.sampDwell);
      const foot = isDigital
        ? '3D 扫描锥留在 100×，此处仅放大旧图中心区域'
        : clock.tier === 'teach'
          ? (state.sampRamp
            ? `连续滑行不刹停 · 每 ${state.sampDwell} µs 记 1 格（真实 ${rateWan} 万次/秒）`
            : `实心点=已停 · 空心圈=待停 · 真实 ${rateWan} 万次/秒（‹ › 单步）`)
          : '虚线 1 大格 = 64×64 像素 · 悬停移动右下 1:1 角窗';
      ctx.fillText(foot, w * 0.5, box.y + box.h + 13);
      return;
    }

    const gap = 12, padX = 5, padTop = 20, padBot = 28;
    const eachW = (w - padX * 2 - gap) * 0.5, eachH = h - padTop - padBot;
    const b0 = fitRect(0, 0, eachW, eachH, O.ASPECT);
    const boxA = { x: padX + (eachW - b0.w) * 0.5, y: padTop + (eachH - b0.h) * 0.5, w: b0.w, h: b0.h };
    const boxB = { x: padX + eachW + gap + (eachW - b0.w) * 0.5, y: boxA.y, w: b0.w, h: b0.h };
    geom.monitors.push({ which: 'a', ...boxA }, { which: 'b', ...boxB });
    drawFloatingMonitorBox(ctx, pal, boxA, 'a', clock.mA, clock.fA, clock.tA, pal.beam, 'A · ' + clock.mA.grid.short, true, mag, digital, draft, focus !== 'b');
    drawFloatingMonitorBox(ctx, pal, boxB, 'b', clock.mB, clock.fB, clock.tB, pal.alt, 'B · ' + clock.mB.grid.short, true, mag, digital, draft, focus === 'b');
  }

  // ---------------------------------------------------------------------------
  // 全景右侧下方：双层 X 线圈电流波形（原理档实时高亮当前活跃台阶）
  // ---------------------------------------------------------------------------
  function drawWavePanel(pal, clock, mag, digital, focus) {
    const { w, h } = resizeCanvas(cWave);
    const ctx = ctxW;
    ctx.clearRect(0, 0, w, h);

    const padL = 44, padR = 12, padTop = 6, padBot = 17;
    const plotW = Math.max(80, w - padL - padR);
    const topH = Math.max(32, (h - padTop - padBot) * 0.30);
    const gapH = Math.max(12, (h - padTop - padBot) * 0.12);
    const botY = padTop + topH + gapH;
    const botH = Math.max(54, h - botY - padBot);

    const effMag = digital && mag > O.BASE_MAG + 2 ? O.BASE_MAG : mag;
    const tier = clock.tier;
    const isTeach = tier === 'teach';
    const [pairA, pairB] = O.pairFor(tier);
    const mA = O.metrics(effMag, state.sampCompare ? pairA : state.sampGrid, state.sampDwell, tier);
    const mB = state.sampCompare ? O.metrics(effMag, pairB, state.sampDwell, tier) : null;
    const refLineUs = state.sampCompare
      ? Math.max(mA.lineUs, mB.lineUs)
      : animAxisUs;
    const axisUs = refLineUs * (1 + O.FLYBACK_RATIO);
    const iRef = O.BASE_MAX_CURRENT;
    const yTop = amp => padTop + topH * (0.5 - (amp / (iRef * 1.18)) * 0.5);
    const xTop = us => padL + (us / axisUs) * plotW;

    // 上层：整行概览（锁定 ±4.0 A 与参考行时长，升倍压矮与提像素拉长一眼区分）
    roundRectPath(ctx, padL, padTop, plotW, topH, 5);
    ctx.fillStyle = pal.bg; ctx.fill();
    ctx.strokeStyle = pal.gridSub; ctx.lineWidth = 1; ctx.stroke();

    ctx.save();
    roundRectPath(ctx, padL, padTop, plotW, topH, 5);
    ctx.clip();
    // 0 A 中心线
    ctx.strokeStyle = pal.gridSub; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, yTop(0)); ctx.lineTo(padL + plotW, yTop(0)); ctx.stroke();

    // 单模式下标出 12/24/48（或 384/768/1536）参照行时长竖线
    if (!state.sampCompare) {
      const refGrid = O.gridList(tier)[2];
      const refUs = refGrid.nx * state.sampDwell;
      if (refUs > mA.lineUs * 1.08 && refUs < axisUs * 0.96) {
        const rx = xTop(refUs);
        ctx.strokeStyle = pal.grid; ctx.globalAlpha = 0.55; ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.moveTo(rx, padTop + 2); ctx.lineTo(rx, padTop + topH - 2); ctx.stroke();
        ctx.setLineDash([]); ctx.globalAlpha = 0.72;
        ctx.font = '500 8.5px "SFMono-Regular",Consolas,monospace';
        ctx.fillStyle = pal.soft; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
        ctx.fillText(`${refGrid.nx}格 · ${O.formatTimeUs(refUs)}`, rx - 3, yTop(-iRef) - 2);
        ctx.globalAlpha = 1;
      }
    }

    // 升倍时保留 100× (±4.0 A) 虚影斜坡与上下压缩阴影带
    const shrunk = effMag > O.BASE_MAG + 4;
    if (shrunk) {
      ctx.fillStyle = state.light ? 'rgba(0,124,112,0.08)' : 'rgba(93,224,202,0.08)';
      ctx.fillRect(padL, yTop(iRef), plotW, yTop(mA.iMax) - yTop(iRef));
      ctx.fillRect(padL, yTop(-mA.iMax), plotW, yTop(-iRef) - yTop(-mA.iMax));
      ctx.strokeStyle = pal.soft; ctx.globalAlpha = 0.50; ctx.setLineDash([2, 3]); ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(padL, yTop(iRef)); ctx.lineTo(padL + plotW, yTop(iRef));
      ctx.moveTo(padL, yTop(-iRef)); ctx.lineTo(padL + plotW, yTop(-iRef));
      ctx.moveTo(xTop(0), yTop(-iRef)); ctx.lineTo(xTop(mA.lineUs), yTop(iRef));
      ctx.stroke();
      ctx.setLineDash([]);
      // 压矮指示短箭头
      const ax = Math.min(padL + plotW - 10, xTop(mA.lineUs) + 10);
      if (yTop(mA.iMax) - yTop(iRef) > 8) {
        ctx.strokeStyle = pal.accent; ctx.fillStyle = pal.accent; ctx.globalAlpha = 0.78; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(ax, yTop(iRef) + 1); ctx.lineTo(ax, yTop(mA.iMax) - 2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ax, yTop(mA.iMax) - 1); ctx.lineTo(ax - 2.6, yTop(mA.iMax) - 5); ctx.lineTo(ax + 2.6, yTop(mA.iMax) - 5);
        ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    ctx.strokeStyle = pal.field; ctx.globalAlpha = 0.65; ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(padL, yTop(mA.iMax)); ctx.lineTo(padL + plotW, yTop(mA.iMax));
    ctx.moveTo(padL, yTop(-mA.iMax)); ctx.lineTo(padL + plotW, yTop(-mA.iMax));
    ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;

    // 放大切片框
    const winUs = O.WAVE_WINDOW_US;
    const focusMeta = mB && focus === 'b' ? mB : mA;
    const focusState = mB && focus === 'b' ? clock.fB : clock.fA;
    const activeCol = overHover ? clamp(Math.floor(overHover.u * focusMeta.grid.nx), 0, focusMeta.grid.nx - 1) : focusState.col;
    const startUs = isTeach
      ? clamp(Math.floor((activeCol * state.sampDwell) / (winUs * 0.5)) * (winUs * 0.5), 0, Math.max(0, focusMeta.lineUs - winUs))
      : mA.lineUs * 0.5 - winUs * 0.5;
    const sx0 = xTop(startUs), sx1 = Math.max(sx0 + 6, xTop(Math.min(focusMeta.lineUs, startUs + winUs)));
    ctx.fillStyle = pal.fieldSoft; ctx.strokeStyle = pal.accent; ctx.lineWidth = 1;
    ctx.fillRect(sx0, padTop + 1, sx1 - sx0, topH - 2);
    ctx.strokeRect(sx0, padTop + 1, sx1 - sx0, topH - 2);

    const drawSaw = (meta, color, fState, uOv) => {
      const x0 = xTop(0), x1 = xTop(meta.lineUs), y0 = yTop(-meta.iMax), y1 = yTop(meta.iMax);
      const nx = meta.grid.nx;
      ctx.strokeStyle = color; ctx.lineWidth = 1.65;
      ctx.beginPath();
      if (isTeach && nx <= 48 && animRamp < 0.92) {
        const dtStep = meta.lineUs / nx;
        const dA = (2 * meta.iMax) / nx;
        for (let k = 0; k < nx; k++) {
          const t0 = k * dtStep, t1 = (k + 1) * dtStep;
          const a0 = -meta.iMax + (k * dA) * (1 - animRamp) + (t0 * dA / dtStep) * animRamp;
          const a1 = -meta.iMax + (k * dA) * (1 - animRamp) + (t1 * dA / dtStep) * animRamp;
          if (k === 0) ctx.moveTo(xTop(t0), yTop(a0)); else ctx.lineTo(xTop(t0), yTop(a0));
          ctx.lineTo(xTop(t1), yTop(a1));
        }
      } else {
        ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      }
      ctx.stroke();

      // 原理格在概览斜坡上直接标出每个停顿采样点（12 / 24 / 48 颗清晰对比）
      if (isTeach) {
        const stride = nx > 48 ? 2 : 1;
        const rDot = nx <= 12 ? 2.1 : nx <= 24 ? 1.55 : nx <= 48 ? 1.05 : 0.85;
        ctx.fillStyle = color;
        for (let k = 0; k < nx; k += stride) {
          const frac = (k + 0.5) / nx;
          const amp = -meta.iMax + (animRamp * frac + (1 - animRamp) * (k / nx)) * (2 * meta.iMax);
          ctx.beginPath(); ctx.arc(xTop(frac * meta.lineUs), yTop(amp), rDot, 0, Math.PI * 2); ctx.fill();
        }
      }

      ctx.save(); ctx.globalAlpha = 0.36; ctx.setLineDash([2, 2]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(xTop(meta.lineUs * (1 + O.FLYBACK_RATIO)), y0); ctx.stroke();
      ctx.restore();
      ctx.font = '500 9px "SFMono-Regular",Consolas,monospace'; ctx.fillStyle = color;
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(O.formatTimeUs(meta.lineUs), Math.max(padL + 30, x1 - 3), padTop + topH - 7);
      const u = uOv !== null ? uOv : (fState.done ? 1 : fState.u);
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(xTop(u * meta.lineUs), yTop(meta.iMax * (u * 2 - 1)), 3.1, 0, Math.PI * 2); ctx.fill();
    };
    const uOv = overHover ? overHover.u : null;
    if (mB) drawSaw(mB, pal.alt, clock.fB, uOv);
    drawSaw(mA, pal.beam, clock.fA, uOv);
    ctx.restore();

    ctx.font = '500 9.5px "SFMono-Regular",Consolas,monospace';
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    if (shrunk && yTop(mA.iMax) - yTop(iRef) > 10) {
      ctx.fillStyle = pal.soft; ctx.globalAlpha = 0.65;
      ctx.fillText('+4A', padL - 4, yTop(iRef));
      ctx.fillText('−4A', padL - 4, yTop(-iRef));
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = pal.field;
    if (yTop(-mA.iMax) - yTop(mA.iMax) < 18) {
      ctx.fillText('±' + mA.iMax.toFixed(1) + 'A', padL - 4, yTop(0));
    } else if (!shrunk || yTop(mA.iMax) - yTop(iRef) > 10) {
      ctx.fillText('+' + mA.iMax.toFixed(1) + 'A', padL - 4, yTop(mA.iMax));
      ctx.fillText('−' + mA.iMax.toFixed(1) + 'A', padL - 4, yTop(-mA.iMax));
    } else {
      ctx.fillText('±' + mA.iMax.toFixed(1) + 'A', padL - 4, yTop(0));
    }

    const tg = ctx.createLinearGradient(0, padTop + topH, 0, botY);
    tg.addColorStop(0, state.light ? 'rgba(0,124,112,0.16)' : 'rgba(93,224,202,0.18)');
    tg.addColorStop(1, 'rgba(93,224,202,0.02)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(sx0, padTop + topH); ctx.lineTo(sx1, padTop + topH);
    ctx.lineTo(padL + plotW, botY); ctx.lineTo(padL, botY);
    ctx.closePath(); ctx.fill();

    // 下层：微距阶梯窗（固定 5 µs）
    roundRectPath(ctx, padL, botY, plotW, botH, 5);
    ctx.fillStyle = pal.bg; ctx.fill();
    ctx.strokeStyle = pal.grid; ctx.lineWidth = 1; ctx.stroke();

    const divMa = animDiv;
    const spanMa = divMa * 7.5;
    const baseMa = -divMa * 0.7;
    const xBot = relUs => padL + (relUs / winUs) * plotW;
    const yBot = ma => botY + botH - 11 - ((ma - baseMa) / spanMa) * (botH - 20);
    const dwell = state.sampDwell;
    const steps = Math.ceil(winUs / dwell);
    const startStep = isTeach ? Math.round(startUs / dwell) : 0;

    ctx.save();
    roundRectPath(ctx, padL, botY, plotW, botH, 5);
    ctx.clip();
    ctx.strokeStyle = pal.gridSub; ctx.lineWidth = 1;
    for (let u = 1; u < winUs; u++) { const gx = xBot(u); ctx.beginPath(); ctx.moveTo(gx, botY); ctx.lineTo(gx, botY + botH); ctx.stroke(); }
    for (let k = 0; k <= 7; k += 2) { const gy = yBot(k * divMa); ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(padL + plotW, gy); ctx.stroke(); }

    if (animRamp > 0.02) {
      ctx.fillStyle = state.light ? `rgba(0,124,112,${0.06 * animRamp})` : `rgba(93,224,202,${0.06 * animRamp})`;
      for (let k = 0; k * dwell < winUs; k += 2) ctx.fillRect(xBot(k * dwell), botY, (dwell / winUs) * plotW, botH);
    }

    const activeFrac = overHover ? 0.62 : (focusState.done ? 1 : (focusState.frac ?? 0.55));
    const drawCurve = (meta, color, lw, highlightCol, isPrimary) => {
      const dI = meta.deltaIMa;
      const maxK = isTeach ? Math.min(steps, Math.max(1, meta.grid.nx - startStep)) : steps;
      const curveEndUs = Math.min(winUs, maxK * dwell);
      ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let k = 0; k < maxK; k++) {
        const t0 = k * dwell, t1 = Math.min(curveEndUs, (k + 1) * dwell);
        if (t0 >= curveEndUs) break;
        const v0 = (k * dI) * (1 - animRamp) + (t0 * dI / dwell) * animRamp;
        const v1 = (k * dI) * (1 - animRamp) + (t1 * dI / dwell) * animRamp;
        if (k === 0) ctx.moveTo(xBot(t0), yBot(v0)); else ctx.lineTo(xBot(t0), yBot(v0));
        ctx.lineTo(xBot(t1), yBot(v1));
      }
      ctx.stroke();

      // 单曲线阶梯模式下叠加一阶电感响应（τ_coil = 180 ns）：2 µs 稳稳刹停，0.25 µs 明显磨圆
      if (isPrimary && !mB && animRamp < 0.72) {
        const tauCoil = scanTiming.tau;
        const samples = Math.min(240, Math.max(100, Math.round(plotW * 0.85)));
        const dtS = curveEndUs / samples;
        let yReal = 0;
        ctx.save();
        ctx.strokeStyle = pal.accent;
        ctx.globalAlpha = (1 - animRamp / 0.72) * (state.light ? 0.82 : 0.86);
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 2]);
        ctx.beginPath();
        for (let i = 0; i <= samples; i++) {
          const t = i * dtS;
          const k = Math.min(maxK - 1, Math.floor(t / dwell));
          const cmd = k * dI;
          if (i > 0) yReal = scanTiming.response(yReal, cmd, 0, dtS, tauCoil);
          else yReal = cmd;
          if (i === 0) ctx.moveTo(xBot(t), yBot(yReal)); else ctx.lineTo(xBot(t), yBot(yReal));
        }
        ctx.stroke();
        ctx.restore();
      }

      for (let k = 0; k < maxK; k++) {
        const tm = (k + 0.5) * dwell;
        if (tm > winUs) break;
        const vm = (k * dI) * (1 - animRamp) + (tm * dI / dwell) * animRamp;
        const isHit = isTeach && (startStep + k) === highlightCol;
        if (isHit) {
          const t0 = k * dwell, tCur = Math.min(winUs, t0 + clamp(activeFrac, 0.04, 1) * dwell);
          const v0 = (k * dI) * (1 - animRamp) + (t0 * dI / dwell) * animRamp;
          const vCur = (k * dI) * (1 - animRamp) + (tCur * dI / dwell) * animRamp;
          ctx.save();
          ctx.fillStyle = color; ctx.globalAlpha = 0.20;
          ctx.fillRect(xBot(t0), botY, (dwell / winUs) * plotW, botH);
          // 沿平阶推进的实心进度段（体现“时间往前走，但电流不动 = 电子束停在原地”）
          ctx.globalAlpha = 1;
          ctx.strokeStyle = color; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(xBot(t0), yBot(v0)); ctx.lineTo(xBot(tCur), yBot(vCur)); ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(xBot(tCur), yBot(vCur), 3.9, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = color; ctx.lineWidth = 1.9; ctx.stroke();
          ctx.restore();
        } else {
          ctx.fillStyle = color;
          ctx.beginPath(); ctx.arc(xBot(tm), yBot(vm), 1.8, 0, Math.PI * 2); ctx.fill();
        }
      }
    };
    const colA = overHover ? clamp(Math.floor(overHover.u * mA.grid.nx), 0, mA.grid.nx - 1) : clock.fA.col;
    const colB = mB ? (overHover ? clamp(Math.floor(overHover.u * mB.grid.nx), 0, mB.grid.nx - 1) : clock.fB.col) : -1;
    if (mB) drawCurve(mB, pal.alt, focus === 'b' ? 2.2 : 1.7, colB, false);
    drawCurve(mA, pal.beam, focus !== 'b' ? 2.2 : 1.7, colA, true);

    // 单模式直接在阶梯上标出「停住·数电子」与「↑跳」
    if (!mB && animRamp < 0.65 && dwell >= 0.5 && (dwell / winUs) * plotW >= 18) {
      const kHit = isTeach ? clamp(colA - startStep, 0, Math.max(0, steps - 2)) : Math.min(6, Math.max(1, Math.floor(steps * 0.55)));
      const minK = plotW < 260 ? 6 : 5;
      const kLbl = kHit <= 3 && steps >= minK + 2 ? Math.min(steps - 2, minK) : kHit;
      const sx0 = xBot(kLbl * dwell), sx1 = xBot((kLbl + 1) * dwell);
      const sy = yBot(kLbl * mA.deltaIMa), syNext = yBot((kLbl + 1) * mA.deltaIMa);
      const txt = '停住·数电子';
      ctx.save();
      ctx.globalAlpha = 1 - animRamp / 0.65;
      ctx.font = '600 8.5px -apple-system,"PingFang SC",sans-serif';
      const tw = ctx.measureText(txt).width;
      const lx = clamp((sx0 + sx1) * 0.5 - tw * 0.5, padL + (plotW < 260 ? 112 : 4), padL + plotW - tw - 22);
      const ly = Math.max(botY + 19, sy - 11);
      ctx.fillStyle = pal.bg; ctx.globalAlpha *= 0.88;
      ctx.fillRect(lx - 2, ly - 5, tw + 4, 10.5);
      ctx.globalAlpha = 1 - animRamp / 0.65;
      ctx.fillStyle = pal.accent; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, lx, ly);
      if (sy - syNext >= 2.2 && sx1 < padL + plotW - 18) {
        ctx.fillStyle = pal.beam; ctx.textAlign = 'left';
        ctx.fillText('↑跳', sx1 + 2.5, (sy + syNext) * 0.5 + 1);
      }
      ctx.restore();
    }

    // 步宽 τ 与步高 ΔI 紧凑标注
    if (animRamp < 0.7) {
      const kRef = Math.min(2, Math.max(0, Math.floor(winUs / dwell) - 2));
      const tx0 = xBot(kRef * dwell), tx1 = xBot((kRef + 1) * dwell);
      const y0 = yBot(kRef * mA.deltaIMa), y1 = yBot((kRef + 1) * mA.deltaIMa);
      const by = Math.min(botY + botH - 12, y0 + 10);
      ctx.save(); ctx.globalAlpha = 1 - animRamp / 0.7;
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(tx0, by - 3); ctx.lineTo(tx0, by); ctx.lineTo(tx1, by); ctx.lineTo(tx1, by - 3); ctx.stroke();
      ctx.font = '600 9.5px "SFMono-Regular",Consolas,monospace'; ctx.fillStyle = pal.accent; ctx.textAlign = 'center';
      ctx.fillText('τ=' + dwell + 'µs', (tx0 + tx1) * 0.5, by + 9);

      if (y1 > botY + 14) {
        const vx = tx0 - 4;
        ctx.strokeStyle = pal.beam;
        ctx.beginPath(); ctx.moveTo(vx + 2.5, y0); ctx.lineTo(vx, y0); ctx.lineTo(vx, y1); ctx.lineTo(vx + 2.5, y1); ctx.stroke();
        const label = 'ΔI ' + O.formatCurrentMa(mA.deltaIMa);
        const lw = ctx.measureText(label).width;
        const flipRight = vx - 3 - lw < padL + 4;
        const lx = flipRight ? vx + 5 : vx - 3 - lw;
        const ly = Math.max(botY + 20, flipRight ? y1 - 14 : y1 - 6);
        ctx.fillStyle = pal.bg;
        ctx.globalAlpha = (1 - animRamp / 0.7) * 0.88;
        ctx.fillRect(lx - 2, ly - 5.5, lw + 4, 11);
        ctx.globalAlpha = 1 - animRamp / 0.7;
        ctx.fillStyle = pal.beam;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, lx, ly);
      }
      if (mB) {
        const kb = Math.min(5, Math.max(1, Math.floor(winUs / dwell) - 2));
        const b0 = yBot(kb * mB.deltaIMa), bx = xBot((kb + 1) * dwell) + 4;
        ctx.fillStyle = pal.alt; ctx.textAlign = 'left';
        ctx.fillText('B: ' + O.formatCurrentMa(mB.deltaIMa), Math.min(bx, padL + plotW - 64), b0 + 11);
      }
      ctx.restore();
    }

    ctx.font = '500 9.5px "SFMono-Regular",Consolas,monospace';
    ctx.fillStyle = pal.soft; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(isTeach ? `微距 5 µs · 第 ${activeCol + 1}/${focusMeta.grid.nx} 站` : '微距 5 µs（同起点）', padL + 6, botY + 10);
    if (!mB) {
      ctx.font = '500 8.5px -apple-system,"PingFang SC",sans-serif';
      ctx.fillStyle = animRamp < 0.7 ? pal.accent : pal.soft;
      ctx.textAlign = 'right';
      ctx.fillText(animRamp < 0.7 ? (dwell <= 0.25 ? '电感磨圆 · 快刹不住' : '实线指令 · 虚线电感') : '连续滑行 · 定时切片', padL + plotW - 6, botY + 10);
    }
    ctx.font = '500 9.5px "SFMono-Regular",Consolas,monospace';
    ctx.fillStyle = divFlash > 0 ? pal.accent : pal.soft; ctx.textAlign = 'right';
    ctx.fillText(O.formatDivLabel(O.scopeDivMa(effMag, tier)), padL + plotW - 6, botY + botH - 7);
    ctx.restore();

    // 纵轴与横轴刻度
    ctx.font = '500 9.5px "SFMono-Regular",Consolas,monospace';
    ctx.fillStyle = pal.soft; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    const shownDiv = O.scopeDivMa(effMag, tier);
    for (const k of [0, 3, 6]) {
      const gy = yBot(k * shownDiv);
      if (gy >= botY + 4 && gy <= botY + botH - 4) ctx.fillText(O.formatAxisTickMa(k * shownDiv), padL - 4, gy);
    }
    ctx.textBaseline = 'top';
    for (let u = 0; u <= winUs; u += 1) {
      ctx.textAlign = u === 0 ? 'left' : u === winUs ? 'right' : 'center';
      ctx.fillText((isTeach ? (startUs + u).toFixed(startUs % 1 ? 1 : 0) : u) + ' µs', xBot(u), botY + botH + 4);
    }
  }

  // 3D FOV 矩形 → 右侧锁死显示器四角“拉伸映射带”与实时脉冲连线
  function drawProjectionFan() {
    const corners = proj3d.corners;
    if (!corners || !activeMonitorCss.ok || state.sampCompare || stageEl.classList.contains('samp-stacked')) {
      setHTML(fanSvg, '');
      return;
    }
    const sr = stageEl.getBoundingClientRect();
    const mr = cMon.getBoundingClientRect();
    const ml = mr.left - sr.left + activeMonitorCss.x;
    const mt = mr.top - sr.top + activeMonitorCss.y;
    const mb = mt + activeMonitorCss.h;
    const maxCx = Math.max(corners[0][0], corners[1][0], corners[2][0], corners[3][0]);
    const fade = clamp((ml - maxCx - 12) / 44, 0, 1);
    if (fade <= 0.02) { setHTML(fanSvg, ''); return; }

    // 选出相对显示器左上/左下角的外切顶点，避免映射带自身交叉
    let pTop = corners[0], pBot = corners[0];
    let minAng = Infinity, maxAng = -Infinity;
    for (let i = 0; i < 4; i++) {
      const c = corners[i];
      const aTop = Math.atan2(c[1] - mt, ml - c[0]);
      const aBot = Math.atan2(c[1] - mb, ml - c[0]);
      if (aTop < minAng) { minAng = aTop; pTop = c; }
      if (aBot > maxAng) { maxAng = aBot; pBot = c; }
    }
    const isDigital = state.sampDigital && state.sampMag > O.BASE_MAG + 2;
    const pal = palette();
    const col = isDigital ? pal.warn : pal.field;
    const boost = !isDigital && lastCause === 'mag' ? (0.04 + causePulse * 0.09) : 0;
    const op0 = ((state.light ? 0.14 : 0.16) + boost) * fade;
    const op1 = ((state.light ? 0.03 : 0.04) + boost * 0.35) * fade;
    const edgeOp = ((state.light ? 0.36 : 0.38) + boost * 2.2) * fade;
    const minCx = Math.min(corners[0][0], corners[1][0], corners[2][0], corners[3][0]);
    fanSvg.setAttribute('viewBox', `0 0 ${sr.width} ${sr.height}`);
    const poly = `${pTop[0].toFixed(1)},${pTop[1].toFixed(1)} ${ml.toFixed(1)},${mt.toFixed(1)} ${ml.toFixed(1)},${mb.toFixed(1)} ${pBot[0].toFixed(1)},${pBot[1].toFixed(1)}`;
    setHTML(fanSvg,
      `<defs><linearGradient id="sampFanGrad" gradientUnits="userSpaceOnUse" x1="${minCx.toFixed(1)}" y1="${((mt + mb) * 0.5).toFixed(1)}" x2="${ml.toFixed(1)}" y2="${((mt + mb) * 0.5).toFixed(1)}">` +
      `<stop offset="0%" stop-color="${col}" stop-opacity="${op0.toFixed(3)}"/>` +
      `<stop offset="100%" stop-color="${col}" stop-opacity="${op1.toFixed(3)}"/></linearGradient></defs>` +
      `<polygon points="${poly}" fill="url(#sampFanGrad)"/>` +
      `<line x1="${pTop[0].toFixed(1)}" y1="${pTop[1].toFixed(1)}" x2="${ml.toFixed(1)}" y2="${mt.toFixed(1)}" stroke="${col}" stroke-opacity="${edgeOp.toFixed(3)}" stroke-width="1" stroke-dasharray="3 4"/>` +
      `<line x1="${pBot[0].toFixed(1)}" y1="${pBot[1].toFixed(1)}" x2="${ml.toFixed(1)}" y2="${mb.toFixed(1)}" stroke="${col}" stroke-opacity="${edgeOp.toFixed(3)}" stroke-width="1" stroke-dasharray="3 4"/>`
    );
  }

  // 3D 束斑落点 → 右侧像素格的实时弯曲脉冲连线
  function drawPulseLink() {
    if (!proj3d.ok || !activePixelCss.ok || stageEl.classList.contains('samp-stacked') || (state.sampDigital && state.sampMag > O.BASE_MAG + 2)) {
      setHTML(linkSvg, '');
      return;
    }
    const sr = stageEl.getBoundingClientRect();
    const mr = cMon.getBoundingClientRect();
    const x1 = proj3d.x, y1 = proj3d.y;
    const x2 = mr.left - sr.left + activePixelCss.x;
    const y2 = mr.top - sr.top + activePixelCss.y;
    if (x2 - x1 < 24 || x1 < 0 || x1 > sr.width) { setHTML(linkSvg, ''); return; }
    linkSvg.setAttribute('viewBox', `0 0 ${sr.width} ${sr.height}`);
    const cx1 = x1 + (x2 - x1) * 0.42;
    const cx2 = x2 - (x2 - x1) * 0.36;
    const cy1 = y1 + (y2 - y1) * 0.1;
    const cy2 = y2;
    const col = activePixelCss.color;
    // 沿贝塞尔曲线运行的微光信号点
    const t = playing && !reduced() ? (pulsePhase % 1) : 0.62;
    const mt = 1 - t;
    const px = mt * mt * mt * x1 + 3 * mt * mt * t * cx1 + 3 * mt * t * t * cx2 + t * t * t * x2;
    const py = mt * mt * mt * y1 + 3 * mt * mt * t * cy1 + 3 * mt * t * t * cy2 + t * t * t * y2;
    const isB = state.sampCompare && overHover?.which === 'b';
    const d = `M${x1.toFixed(1)},${y1.toFixed(1)} C${cx1.toFixed(1)},${cy1.toFixed(1)} ${cx2.toFixed(1)},${cy2.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
    let pill = '';
    const monCardLeft = mr.left - sr.left - 16;
    if (!state.sampCompare && activePixelCss.isTeach && activePixelCss.gray !== null && monCardLeft - x1 >= 175 && x2 - x1 >= 140) {
      const g = activePixelCss.gray;
      const txt = `${state.sampRamp ? '滑过' : '停顿'} → 灰度 ${g}`;
      const pw = 108, ph = 20;
      const tm = 0.62, mm = 1 - tm;
      const bx = mm * mm * mm * x1 + 3 * mm * mm * tm * cx1 + 3 * mm * tm * tm * cx2 + tm * tm * tm * x2;
      const by = mm * mm * mm * y1 + 3 * mm * mm * tm * cy1 + 3 * mm * tm * tm * cy2 + tm * tm * tm * y2;
      const rx = clamp(bx - pw * 0.5, x1 + 20, monCardLeft - pw - 6);
      const ry = clamp(by - ph - 8, 60, sr.height - 96);
      const bg = state.light ? 'rgba(244,248,251,0.92)' : 'rgba(11,18,28,0.90)';
      const fg = state.light ? '#112332' : '#edf4fa';
      pill =
        `<g transform="translate(${rx.toFixed(1)},${ry.toFixed(1)})">` +
        `<rect width="${pw}" height="${ph}" rx="6" fill="${bg}" stroke="${col}" stroke-opacity="0.72" stroke-width="1"/>` +
        `<rect x="6" y="5" width="10" height="10" rx="2" fill="rgb(${g},${g},${g})" stroke="${col}" stroke-opacity="0.5" stroke-width="0.8"/>` +
        `<text x="21" y="13.5" fill="${fg}" font-size="9.5" font-weight="600" font-family="SFMono-Regular,Consolas,-apple-system,sans-serif">${txt}</text>` +
        `</g>`;
    }
    setHTML(linkSvg,
      `<path d="${d}" fill="none" stroke="${col}" stroke-opacity="${isB ? '0.68' : '0.52'}" stroke-width="1.3" stroke-dasharray="4 4"/>` +
      `<circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="3.4" fill="none" stroke="${col}" stroke-width="1.4"/>` +
      `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.2" fill="${col}"/>` +
      `<circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="2.6" fill="${col}"/>` +
      pill
    );
  }

  // ---------------------------------------------------------------------------
  // 模式 2：微距 · 束斑与采样（真实二维高斯卷积 + 三层一维剖面）
  // ---------------------------------------------------------------------------
  function activeProbePos(md) {
    if (microHover) {
      const grid = microHover.which === 'b' && md.b ? md.b : md.a;
      if (microHover.which === 'left') return { xNm: microHover.xNm, yNm: microHover.yNm, snapped: false, col: Math.floor(microHover.xNm / md.pA), row: Math.floor(microHover.yNm / md.pA), grid: md.a };
      const c = clamp(Math.floor(microHover.xNm / grid.pixelNm), 0, grid.cols - 1);
      const r = clamp(Math.floor(microHover.yNm / grid.pixelNm), 0, grid.rows - 1);
      return { xNm: (c + 0.5) * grid.pixelNm, yNm: (r + 0.5) * grid.pixelNm, snapped: true, col: c, row: r, grid };
    }
    if (microPin) {
      const c = clamp(Math.floor(microPin.xNm / md.pA), 0, md.a.cols - 1);
      const r = clamp(Math.floor(microPin.yNm / md.pA), 0, md.a.rows - 1);
      return { xNm: (c + 0.5) * md.pA, yNm: (r + 0.5) * md.pA, snapped: true, col: c, row: r, grid: md.a };
    }
    const r = clamp(Math.floor(md.sliceY / md.pA), 0, md.a.rows - 1);
    const c = clamp(Math.floor(microPhase * (O.MICRO_W_NM / md.pA)), 0, md.a.cols - 1);
    const xNm = state.sampRamp ? microPhase * O.MICRO_W_NM : (c + 0.5) * md.pA;
    return { xNm: clamp(xNm, 0, O.MICRO_W_NM), yNm: (r + 0.5) * md.pA, snapped: !state.sampRamp, col: c, row: r, grid: md.a };
  }

  function drawMicro(pal) {
    const md = ensureMicroData();
    const probe = activeProbePos(md);
    // 左图：真实连续样品
    {
      const { w, h } = resizeCanvas(cLeft);
      const ctx = ctxL; ctx.clearRect(0, 0, w, h);
      const box = fitRect(w * 0.5, h * 0.5, w - 16, h - 16, O.ASPECT);
      geom.microLeft = box;
      const toX = nm => box.x + (nm / O.MICRO_W_NM) * box.w;
      const toY = nm => box.y + (nm / O.MICRO_H_NM) * box.h;
      const pxPerNm = box.w / O.MICRO_W_NM;
      ctx.save(); roundRectPath(ctx, box.x, box.y, box.w, box.h, 7); ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(microTruthCanvas, box.x, box.y, box.w, box.h);
      if (state.sampGridLines) {
        ctx.strokeStyle = 'rgba(200,225,240,0.22)'; ctx.lineWidth = 0.8; ctx.beginPath();
        for (let x = md.pA; x < O.MICRO_W_NM; x += md.pA) { const sx = toX(x); ctx.moveTo(sx, box.y); ctx.lineTo(sx, box.y + box.h); }
        for (let y = md.pA; y < O.MICRO_H_NM; y += md.pA) { const sy = toY(y); ctx.moveTo(box.x, sy); ctx.lineTo(box.x + box.w, sy); }
        ctx.stroke();
      }
      const sliceSy = toY(md.sliceY);
      ctx.strokeStyle = pal.accent; ctx.globalAlpha = 0.72; ctx.lineWidth = 1.1; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(box.x, sliceSy); ctx.lineTo(box.x + box.w, sliceSy); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;

      const px = toX(probe.xNm), py = toY(probe.yNm);
      const fwhmR = animFwhm * 0.5 * pxPerNm;
      const outerR = Math.max(4, animFwhm * O.FWHM_TO_SIGMA * pxPerNm * 2.6);
      const stepPx = probe.grid.pixelNm * pxPerNm;
      if (state.sampOverlap && fwhmR > 2) {
        const nx = probe.xNm + probe.grid.pixelNm <= O.MICRO_W_NM ? px + stepPx : px - stepPx;
        if (fwhmR * 2 > stepPx) {
          ctx.save(); ctx.beginPath(); ctx.arc(px, py, fwhmR, 0, Math.PI * 2); ctx.clip();
          ctx.fillStyle = pal.overlap; ctx.beginPath(); ctx.arc(nx, py, fwhmR, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
        ctx.save(); ctx.strokeStyle = state.sampCompare && probe.grid === md.b ? pal.alt : pal.accent;
        ctx.globalAlpha = 0.72; ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.arc(nx, py, fwhmR, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
      const g = ctx.createRadialGradient(px, py, 0, px, py, outerR);
      g.addColorStop(0, 'rgba(255,232,170,0.88)'); g.addColorStop(0.24, 'rgba(255,180,76,0.62)');
      g.addColorStop(0.5, 'rgba(255,148,38,0.26)'); g.addColorStop(1, 'rgba(255,120,20,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, outerR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffcf86'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.arc(px, py, Math.max(2, fwhmR), 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      if (probe.snapped) {
        ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.78; ctx.lineWidth = 1.2;
        ctx.strokeRect(toX(probe.col * probe.grid.pixelNm), toY(probe.row * probe.grid.pixelNm), stepPx, stepPx);
        ctx.globalAlpha = 1;
      }
      const bLabel = '束斑 ' + Math.round(animFwhm) + ' nm';
      ctx.font = '600 10.5px "SFMono-Regular",Consolas,monospace';
      const bw = ctx.measureText(bLabel).width;
      const bx = clamp(px - bw * 0.5 - 5, box.x + 6, box.x + box.w - bw - 16);
      const by = clamp(py - fwhmR - 24 > box.y + 6 ? py - fwhmR - 24 : py + fwhmR + 8, box.y + 6, box.y + box.h - 24);
      roundRectPath(ctx, bx, by, bw + 10, 17, 5);
      ctx.fillStyle = pal.pillBg; ctx.fill();
      ctx.fillStyle = '#ffcf86'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(bLabel, bx + 5, by + 8.5);
      drawScaleBar(ctx, box.x + 8, box.y + box.h - 8, 300 * pxPerNm, '300 nm', pal);
      ctx.restore();
      roundRectPath(ctx, box.x, box.y, box.w, box.h, 7); ctx.strokeStyle = pal.grid; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = pal.accent; ctx.beginPath();
      ctx.moveTo(box.x - 1, sliceSy); ctx.lineTo(box.x - 7, sliceSy - 4); ctx.lineTo(box.x - 7, sliceSy + 4); ctx.closePath(); ctx.fill();
    }
    // 右图：离散像素输出
    {
      const { w, h } = resizeCanvas(cRight);
      const ctx = ctxR; ctx.clearRect(0, 0, w, h);
      geom.microRight = [];
      const drawBox = (rect, sample, color, title) => {
        const { x, y, w: rw, h: rh } = rect, pxPerNm = rw / O.MICRO_W_NM, cellPx = sample.pixelNm * pxPerNm;
        ctx.save(); roundRectPath(ctx, x, y, rw, rh, 7); ctx.clip();
        ctx.fillStyle = pal.screen; ctx.fillRect(x, y, rw, rh);
        for (let r = 0; r < sample.rows; r++) {
          const sy = y + r * cellPx; if (sy > y + rh) break;
          for (let c = 0; c < sample.cols; c++) {
            const sx = x + c * cellPx; if (sx > x + rw) break;
            const v = Math.round(sample.values[r * sample.cols + c] * 255);
            ctx.fillStyle = `rgb(${v},${v},${Math.min(255, v + 3)})`;
            ctx.fillRect(sx, sy, cellPx + 0.5, cellPx + 0.5);
          }
        }
        if (state.sampGridLines && cellPx >= 5) {
          ctx.strokeStyle = 'rgba(130,170,200,0.22)'; ctx.lineWidth = 0.7; ctx.beginPath();
          for (let c = 1; c < sample.cols; c++) { const sx = x + c * cellPx; ctx.moveTo(sx, y); ctx.lineTo(sx, y + rh); }
          for (let r = 1; r < sample.rows; r++) { const sy = y + r * cellPx; ctx.moveTo(x, sy); ctx.lineTo(x + rw, sy); }
          ctx.stroke();
        }
        const hc = clamp(Math.floor(probe.xNm / sample.pixelNm), 0, sample.cols - 1);
        const hr = clamp(Math.floor(probe.yNm / sample.pixelNm), 0, sample.rows - 1);
        ctx.strokeStyle = color; ctx.lineWidth = 2;
        ctx.strokeRect(x + hc * cellPx + 0.5, y + hr * cellPx + 0.5, cellPx - 1, cellPx - 1);
        drawScaleBar(ctx, x + 8, y + rh - 8, 300 * pxPerNm, '300 nm', pal);
        ctx.restore();
        roundRectPath(ctx, x, y, rw, rh, 7); ctx.strokeStyle = state.sampCompare ? color : pal.grid; ctx.lineWidth = 1.4; ctx.stroke();
        drawCornerBrackets(ctx, x - 3, y - 3, rw + 6, rh + 6, 8, color, 1.5);
        if (title) {
          ctx.font = '600 11px "SFMono-Regular",Consolas,monospace'; ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.fillText(title, x, y - 10);
          ctx.font = '500 10.5px "SFMono-Regular",Consolas,monospace'; ctx.fillStyle = pal.sub; ctx.textAlign = 'right'; ctx.fillText(Math.round(sample.pixelNm) + ' nm/格', x + rw, y - 10);
        }
      };
      if (!state.sampCompare) {
        const box = fitRect(w * 0.5, h * 0.5, w - 16, h - 16, O.ASPECT);
        geom.microRight.push({ which: 'a', ...box });
        drawBox(box, md.a, pal.accent, null);
      } else {
        const gap = 20, padX = 12, padTop = 26, padBot = 10;
        const eachW = (w - padX * 2 - gap) * 0.5, eachH = h - padTop - padBot;
        const bA = fitRect(padX + eachW * 0.5, padTop + eachH * 0.5, eachW, eachH, O.ASPECT);
        const bB = fitRect(padX + eachW + gap + eachW * 0.5, padTop + eachH * 0.5, eachW, eachH, O.ASPECT);
        geom.microRight.push({ which: 'a', ...bA }, { which: 'b', ...bB });
        drawBox(bA, md.a, pal.accent, 'A · 768');
        drawBox(bB, md.b, pal.alt, 'B · 1536');
      }
    }
    // 底部：三层一维剖面
    {
      const { w, h } = resizeCanvas(cBot);
      const ctx = ctxB; ctx.clearRect(0, 0, w, h);
      const padL = 46, padR = 24, padTop = 22, padBot = 22;
      const pw = Math.max(80, w - padL - padR), ph = Math.max(50, h - padTop - padBot);
      geom.profilePlot = { x: padL, y: padTop, w: pw, h: ph };
      const toX = nm => padL + (nm / O.MICRO_W_NM) * pw;
      const toY = v => padTop + (1 - clamp(v, 0, 1)) * ph;
      roundRectPath(ctx, padL, padTop, pw, ph, 6); ctx.fillStyle = pal.bg; ctx.fill(); ctx.strokeStyle = pal.grid; ctx.stroke();
      ctx.strokeStyle = pal.gridSub;
      for (let nm = 300; nm < O.MICRO_W_NM; nm += 300) { const gx = toX(nm); ctx.beginPath(); ctx.moveTo(gx, padTop); ctx.lineTo(gx, padTop + ph); ctx.stroke(); }
      for (const v of [0.25, 0.5, 0.75]) { const gy = toY(v); ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(padL + pw, gy); ctx.stroke(); }
      const { raw, conv, effective } = md.profile;
      const trace = (arr, stroke, lw, dash, fill) => {
        ctx.save(); ctx.beginPath();
        for (let i = 0; i < arr.length; i++) { const sx = toX((i + 0.5) * O.MICRO_STEP_NM), sy = toY(arr[i]); if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); }
        if (fill) { ctx.save(); ctx.lineTo(toX(O.MICRO_W_NM), toY(0)); ctx.lineTo(toX(0), toY(0)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.restore(); }
        ctx.strokeStyle = stroke; ctx.lineWidth = lw; if (dash) ctx.setLineDash(dash); ctx.stroke(); ctx.restore();
      };
      trace(raw, pal.sub, 1.35, [4, 4]);
      trace(conv, pal.beam, 2.2, null, pal.beamGlow + '0.09)');
      if (state.sampRamp) trace(effective, pal.beamBright, 1.2, [2, 2]);
      const drawDots = (sample, color, r) => {
        const hr = clamp(Math.floor(md.sliceY / sample.pixelNm), 0, sample.rows - 1);
        ctx.save(); ctx.strokeStyle = color; ctx.globalAlpha = 0.42; ctx.lineWidth = 1.2; ctx.beginPath();
        for (let c = 0; c < sample.cols; c++) {
          const x0 = toX(c * sample.pixelNm), x1 = toX(Math.min(O.MICRO_W_NM, (c + 1) * sample.pixelNm));
          if (x0 > padL + pw) break;
          const sy = toY(sample.values[hr * sample.cols + c]);
          if (c === 0) ctx.moveTo(x0, sy); else ctx.lineTo(x0, sy); ctx.lineTo(x1, sy);
        }
        ctx.stroke(); ctx.globalAlpha = 1; ctx.fillStyle = color; ctx.strokeStyle = pal.outline; ctx.lineWidth = 1.1;
        for (let c = 0; c < sample.cols; c++) {
          const xc = (c + 0.5) * sample.pixelNm; if (xc > O.MICRO_W_NM) break;
          const hit = probe.grid === sample && probe.col === c;
          ctx.beginPath(); ctx.arc(toX(xc), toY(sample.values[hr * sample.cols + c]), hit ? r + 2.2 : r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      };
      if (md.b) drawDots(md.b, pal.alt, 2.6);
      drawDots(md.a, pal.accent, md.a.cols > 24 ? 2.4 : 3.4);
      const drawCaliper = (x, lenNm, color, text) => {
        const len = Math.max(3, (lenNm / O.MICRO_W_NM) * pw), cy = 10;
        ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath();
        ctx.moveTo(x, cy - 3); ctx.lineTo(x, cy + 3); ctx.moveTo(x, cy); ctx.lineTo(x + len, cy); ctx.moveTo(x + len, cy - 3); ctx.lineTo(x + len, cy + 3); ctx.stroke();
        ctx.font = '500 10px "SFMono-Regular",Consolas,monospace'; ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(text, x + len + 5, cy);
        return x + len + 5 + ctx.measureText(text).width;
      };
      const e1 = drawCaliper(padL + 2, animFwhm, pal.beam, '束斑 ' + Math.round(animFwhm) + ' nm');
      drawCaliper(e1 + 14, md.pA, pal.accent, (md.b ? 'A ' : '1 格 ') + Math.round(md.pA) + ' nm');
      if (md.profile.visibility !== null) {
        const pct = Math.round(md.profile.visibility * 100);
        ctx.font = '600 10.5px "SFMono-Regular",Consolas,monospace'; ctx.fillStyle = pct < 16 ? pal.warn : pal.sub;
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText('束斑后峰谷对比 ' + pct + '%', padL + pw, 10);
      }
      ctx.font = '500 10px "SFMono-Regular",Consolas,monospace'; ctx.fillStyle = pal.soft; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText('亮 1', padL - 6, toY(0.95)); ctx.fillText('0.5', padL - 6, toY(0.5)); ctx.fillText('暗 0', padL - 6, toY(0.05));
      ctx.textBaseline = 'top';
      for (let nm = 0; nm <= O.MICRO_W_NM; nm += 300) {
        ctx.textAlign = nm === 0 ? 'left' : nm === O.MICRO_W_NM ? 'right' : 'center';
        ctx.fillText(nm + ' nm', toX(nm), padTop + ph + 6);
      }
    }
    // 桥接线
    if (geom.microLeft && geom.microRight.length) {
      const tr = topRow.getBoundingClientRect(), lr = cLeft.getBoundingClientRect(), rr = cRight.getBoundingClientRect();
      if (tr.width > 10) {
        bridge.setAttribute('viewBox', `0 0 ${tr.width} ${tr.height}`);
        const l = geom.microLeft, r = geom.microRight[0], f = md.sliceY / O.MICRO_H_NM;
        setHTML(bridge, `<line x1="${lr.left - tr.left + l.x + l.w}" y1="${lr.top - tr.top + l.y + l.h * f}" x2="${rr.left - tr.left + r.x}" y2="${rr.top - tr.top + r.y + r.h * f}" stroke="${pal.accent}" stroke-opacity="0.5" stroke-width="1.1" stroke-dasharray="3 3"/>`);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 读数与时间轴同步
  // ---------------------------------------------------------------------------
  function syncReadouts() {
    const isMicro = state.sampView === 'micro';
    const tier = isMicro ? 'real' : state.sampTier;
    const cmp = state.sampCompare;
    const digital = !isMicro && state.sampDigital && state.sampMag > O.BASE_MAG + 2;
    const [pairA, pairB] = O.pairFor(tier);
    const mag = isMicro ? O.MICRO_MAG : state.sampMag;
    const effMag = digital ? O.BASE_MAG : mag;
    const mA = O.metrics(effMag, cmp ? pairA : state.sampGrid, state.sampDwell, tier);
    const mB = cmp ? O.metrics(effMag, pairB, state.sampDwell, tier) : null;

    setText(el('sampDwellOut'), state.sampDwell + ' µs');
    setText(el('sampGridOut'), cmp ? `A ${mA.grid.short} / B ${mB.grid.short}` : mA.grid.label);
    setText(el('sampCompare').lastChild, cmp ? `退出对比` : `对比 ${O.gridList(tier)[pairA].short} / ${O.gridList(tier)[pairB].short}`);

    if (!isMicro) {
      el('sampZoomSeg').hidden = state.sampMag <= O.BASE_MAG + 2;
      setHTML(el('sampMonMeta'), cmp
        ? `<span class="a">${O.formatLengthUm(mA.pitchUm)}</span> / <span class="b">${O.formatLengthUm(mB.pitchUm)}</span>`
        : `${mA.grid.label} · ${O.formatLengthUm(mA.pitchUm)}/格`);
      const tagEl = el('sampMonTag');
      setText(tagEl, digital ? '数码裁切' : '外框锁死');
      tagEl.classList.toggle('locked-hot', !digital && lastCause === 'mag');
      tagEl.classList.toggle('warn-hot', digital);

      // 同步四段因果联动条（电流 → 磁场 → FOV | 行停顿点）
      const causal = el('sampCausal');
      causal.dataset.changed = digital ? 'digital' : lastCause;
      const frac = clamp(mA.iMax / O.BASE_MAX_CURRENT, 0.08, 1);
      const bMt = peakFieldMt(mA.iMax);
      setText(el('scCurrent'), '±' + mA.iMax.toFixed(mA.iMax >= 1 ? 1 : 2) + ' A');
      setText(el('scField'), (bMt >= 10 ? bMt.toFixed(1) : bMt.toFixed(2)) + ' mT');
      setText(el('scFov'), O.formatLengthUm(mA.fovW));
      setText(el('scSteps'), cmp ? `${mA.grid.nx} / ${mB.grid.nx}` : `${mA.grid.nx} 格`);
      const pct = (frac * 100).toFixed(1) + '%';
      el('scBarI').style.width = pct;
      el('scBarB').style.width = pct;
      el('scBarF').style.width = pct;
      const dotCount = cmp ? 8 : (mA.grid.nx <= 12 || mA.grid.nx === 384 ? 4 : mA.grid.nx <= 24 || mA.grid.nx === 768 ? 8 : mA.grid.nx <= 48 || mA.grid.nx === 1536 ? 14 : 22);
      const dotsEl = el('scDots');
      dotsEl.classList.toggle('dense', dotCount >= 14);
      setHTML(dotsEl, '<i></i>'.repeat(dotCount));
      const ratio = effMag / O.BASE_MAG;
      const rTxt = ratio >= 1.95 ? String(Math.round(ratio)) : ratio.toFixed(1);
      setText(el('sampWaveMeta'), digital
        ? '100× 满摆幅（未缩）'
        : effMag > O.BASE_MAG + 4
          ? `摆幅 1/${rTxt} · 参照 ±4A`
          : '满摆幅 ±4.0 A');
      const note = digital
        ? '数码拉大：电流与 3D 扫描锥未动，仅裁切 100× 旧图放大'
        : lastCause === 'mag'
          ? (effMag > O.BASE_MAG + 2
            ? `升倍：摆幅缩为 1/${rTxt} → 扫描锥变窄 → 撑满锁死右框`
            : '回到 100×：线圈满摆幅 ±4.0 A，扫描锥最大')
          : lastCause === 'grid'
            ? (cmp
              ? `对比：摆幅与 FOV 不变，B 的单行停顿点翻倍（ΔI 减半）`
              : `改网格：摆幅与 FOV 不变，单行停顿 ${mA.grid.nx} 格（ΔI ${O.formatCurrentMa(mA.deltaIMa)}）`)
            : lastCause === 'dwell'
              ? `改驻点 τ：摆幅与格数不变，每格停顿 ${state.sampDwell} µs`
              : '拖倍率看前 3 项缩水 · 切网格看第 4 项加密';
      setText(el('scNote'), note);
    } else {
      setText(el('sampLeftMeta'), `1000× 视场下 · 束斑 ${state.sampFwhm} nm`);
      setHTML(el('sampRightMeta'), cmp
        ? `<span class="a">165 nm</span>/格 · <span class="b">83 nm</span>/格`
        : `${mA.grid.label} · ${Math.round(mA.pitchNm)} nm/格`);
      setText(el('sampLegendMicroA'), cmp ? 'A · 768' : '采样像素');
      el('sampLegendMicroB').hidden = !cmp;
      setText(el('sampBottomMeta'), state.sampRamp ? '虚线=真实 · 橙实线=高斯模糊 · 细虚线=含扫动' : '改网格只动圆点，橙实线纹丝不动');
    }

    setText(el('srFov'), O.formatLengthUm((O.REF_WIDTH_MM * 1000) / mag) + (isMicro ? '（1000×）' : digital ? '（裁切）' : ''));
    setHTML(el('srPitch'), cmp
      ? `<span class="a">${O.formatLengthUm(mA.pitchUm)}</span> / <span class="b">${O.formatLengthUm(mB.pitchUm)}</span>`
      : O.formatLengthUm(mA.pitchUm));
    setHTML(el('srTime'), cmp
      ? `<span class="a">${O.formatTimeS(mA.frameS)}</span> / <span class="b">${O.formatTimeS(mB.frameS)}</span> <span class="dim">(4×)</span>`
      : `${O.formatTimeUs(mA.lineUs)} / ${O.formatTimeS(mA.frameS)}`);
    setHTML(el('srDeltaI'), cmp
      ? `<span class="a">${O.formatCurrentMa(mA.deltaIMa)}</span> / <span class="b">${O.formatCurrentMa(mB.deltaIMa)}</span>`
      : O.formatCurrentMa(mA.deltaIMa));
    if (!isMicro) {
      setHTML(el('srSpeed'), cmp
        ? `<span class="a">${O.formatSpeedMs(mA.speedMs)}</span> / <span class="b">${O.formatSpeedMs(mB.speedMs)}</span>`
        : O.formatSpeedMs(mA.speedMs));
    }

    const baseDose = isMicro ? O.metrics(O.MICRO_MAG, 1, state.sampDwell, 'real').doseRel : 1;
    const dA = mA.doseRel / baseDose, dB = mB ? mB.doseRel / baseDose : 0;
    setText(el('srDoseLabel'), isMicro ? '相对 768 剂量' : '单位面积剂量');
    setHTML(el('srDose'), cmp ? `<span class="a">${O.formatDose(dA)}</span> / <span class="b">${O.formatDose(dB)}</span>` : O.formatDose(dA));
    const maxLog = isMicro ? Math.log10(64) : Math.log10(6400);
    const barPct = v => clamp((Math.log10(Math.max(0.25, v)) + 0.6) / (maxLog + 0.6) * 100, 4, 100);
    el('srDoseFillA').style.width = barPct(dA) + '%';
    const fillB = el('srDoseFillB'); fillB.hidden = !cmp;
    if (cmp) fillB.style.width = barPct(dB) + '%';

    const badge = el('sampBadge');
    if (isMicro) {
      const md = ensureMicroData();
      const vA = O.samplingVerdict(state.sampFwhm, mA.pitchNm, state.sampSpecimen, state.sampPitch, md.profile.visibility);
      setText(badge, vA.badge); badge.dataset.kind = vA.kind;
      if (cmp) {
        const vB = O.samplingVerdict(state.sampFwhm, mB.pitchNm, state.sampSpecimen, state.sampPitch, md.profile.visibility);
        setText(el('sampRatio'), `A ${vA.ratioText} · B ${vB.ratioText}`);
        setText(el('sampNote'), `同一束斑下：768 档「${vA.badge}」，1536 档「${vB.badge}」。悬停右图可同步看两档覆盖。`);
      } else {
        setText(el('sampRatio'), '束斑 / 像素 = ' + vA.ratioText);
        setText(el('sampNote'), vA.note);
      }
      if (microHover || microPin) {
        const probe = activeProbePos(md);
        const val = Math.round(probe.grid.values[probe.row * probe.grid.cols + probe.col] * 255);
        setText(pinHint, `${microPin ? '已锁定 · ' : ''}格 (${probe.col + 1},${probe.row + 1}) · 灰度 ${val} · 束斑 ${(state.sampFwhm / probe.grid.pixelNm).toFixed(1)} 格`);
        pinHint.classList.add('show');
      } else pinHint.classList.remove('show');
    } else {
      pinHint.classList.remove('show');
      if (digital) {
        setText(badge, '数码拉大 · 未重扫'); badge.dataset.kind = 'warn';
        setText(el('sampRatio'), `100× 裁切 ${Math.round(mag / 100)}×`);
        setText(el('sampNote'), '3D 扫描锥并未缩小，只是把 100× 旧图中间裁出来放大，所以变成大块马赛克。');
      } else if (cmp) {
        setText(badge, state.sampSync === 'clock' ? '同一时钟 · 4× 耗时' : '同一落点 · 步距减半'); badge.dataset.kind = 'good';
        setText(el('sampRatio'), '1 格 → 2×2 格');
        setText(el('sampNote'), state.sampSync === 'clock'
          ? `A 扫完 1 帧时 B 刚到 1/4；悬停 A 或 B 可切换 3D 主束，下方波形 τ 相同、B 步高减半。`
          : 'A 与 B 停在同一位置：同一块 3D 视场内，B 的每边格数翻倍、步高减半、耗时 4 倍。');
      } else {
        setText(badge, tier === 'teach' ? '原理格 · 真实 1:1' : '真实电镜档'); badge.dataset.kind = 'good';
        setText(el('sampRatio'), `${mag}× · ${mA.grid.short}`);
        setText(el('sampNote'), tier === 'teach'
          ? '按底部 ‹ › 逐格前进：波形升 1 级、3D 束跳 1 格、右图填 1 格。点上方「贴近」可近看束斑。'
          : '只是把原理格继续细切；右图右下常驻 1:1 单像素角窗，悬停可移动观察。');
      }
    }
  }

  function syncTimeline(clock) {
    const isMicro = state.sampView === 'micro';
    el('sampPrev').hidden = isMicro;
    el('sampNext').hidden = isMicro;
    if (isMicro) {
      scrub.value = microPhase;
      el('sampStops').hidden = true;
      setText(el('sampTimeRead'), Math.round(microPhase * O.MICRO_W_NM) + ' nm');
      return;
    }
    el('sampStops').hidden = false;
    scrub.value = phase;
    const isTeach = clock.tier === 'teach';
    el('sampPrev').title = isTeach ? '上一格' : '上一行';
    el('sampNext').title = isTeach ? '下一格' : '下一行';
    if (state.sampCompare && state.sampSync === 'clock') {
      setText(el('sampTimeRead'), `${O.formatTimeS(clock.tGlobal)}/${O.formatTimeS(clock.totalS)}`);
      setText(el('stopMid'), 'A 完');
    } else if (state.sampCompare) {
      setText(el('sampTimeRead'), `${O.formatTimeS(clock.tA)} / ${O.formatTimeS(clock.tB)}`);
      setText(el('stopMid'), '50%');
    } else if (isTeach) {
      setText(el('sampTimeRead'), `${clock.fA.idx + 1}/${clock.mA.totalPx} 格`);
      setText(el('stopMid'), '50%');
    } else {
      setText(el('sampTimeRead'), `${O.formatTimeS(clock.tA)} · ${Math.round(phase * 100)}%`);
      setText(el('stopMid'), '50%');
    }
    const mid = state.sampCompare && state.sampSync === 'clock' ? 0.25 : 0.5;
    el('stopStart').setAttribute('aria-current', String(phase < 0.01));
    el('stopMid').setAttribute('aria-current', String(Math.abs(phase - mid) < 0.02));
    el('stopEnd').setAttribute('aria-current', String(phase > 0.99));
  }

  // ---------------------------------------------------------------------------
  // 供 stage.js 每帧调用（全景 3D 模式）与独立微距循环
  // ---------------------------------------------------------------------------
  function stepDamping(dt) {
    const damp = reduced() ? 1 : 1 - Math.exp(-dt * 14);
    let moving = false;
    const targetLog = Math.log10(state.sampMag);
    if (Math.abs(targetLog - animLogMag) > 0.0004) { animLogMag += (targetLog - animLogMag) * damp; moving = true; }
    else animLogMag = targetLog;

    const targetRamp = state.sampRamp ? 1 : 0;
    if (Math.abs(targetRamp - animRamp) > 0.002) { animRamp += (targetRamp - animRamp) * damp; moving = true; }
    else animRamp = targetRamp;

    const effMag = state.sampDigital && state.sampMag > O.BASE_MAG + 2 ? O.BASE_MAG : state.sampMag;
    const targetDiv = O.scopeDivMa(effMag, state.sampTier);
    if (targetDiv !== lastDiv) { lastDiv = targetDiv; divFlash = 0.85; }
    if (Math.abs(targetDiv - animDiv) > 0.005) { animDiv += (targetDiv - animDiv) * damp; moving = true; }
    else animDiv = targetDiv;
    if (divFlash > 0) { divFlash = Math.max(0, divFlash - dt); moving = true; }
    if (causePulse > 0) { causePulse = Math.max(0, causePulse - dt * 1.15); moving = true; }
    if (hopFlash > 0) { hopFlash = Math.max(0, hopFlash - dt * 3.4); moving = true; }

    const tier = state.sampTier;
    const curLineUs = O.metrics(effMag, state.sampGrid, state.sampDwell, tier).lineUs;
    const targetAxisUs = Math.max(curLineUs, O.metrics(effMag, 2, state.sampDwell, tier).lineUs);
    if (Math.abs(targetAxisUs - animAxisUs) > Math.max(0.05, targetAxisUs * 0.002)) {
      animAxisUs += (targetAxisUs - animAxisUs) * damp;
      moving = true;
    } else animAxisUs = targetAxisUs;

    if (Math.abs(state.sampFwhm - animFwhm) > 0.2) { animFwhm += (state.sampFwhm - animFwhm) * damp; moving = true; }
    else animFwhm = state.sampFwhm;
    return moving;
  }

  function update(dt) {
    const moving = stepDamping(dt);
    const tier = state.sampTier;
    const [pairA] = O.pairFor(tier);
    const isTeach = tier === 'teach';

    if (playing && dt > 0 && !reduced() && !overHover) {
      const spd = state.sampSpeed || 1;
      const clock0 = overviewClock();
      const mBase = O.metrics(state.sampMag, pairA, O.BASE_DWELL, tier).frameS;
      const baseSec = isTeach ? 14.0 : 4.2; // 原理档约 145 ms/站（0.25× 时 ~580 ms/站），肉眼看清“停→跳”
      const durSec = clamp((clock0.totalS / mBase) * baseSec, 2.0, isTeach ? 180 : 28);
      phase += (dt * spd) / durSec;
      if (phase > 1) phase -= 1;
      visualSweep += dt * spd * 0.85;
      pulsePhase += dt * spd * 1.9;
      lastWaveOffset += dt * spd * 1.4;
    }

    const clock = overviewClock();
    const animMag = 10 ** animLogMag;
    const digital = state.sampDigital && state.sampMag > O.BASE_MAG + 2;
    const draft = Math.abs(Math.log10(state.sampMag) - animLogMag) > 0.005;
    const focus = state.sampCompare && overHover?.which === 'b' ? 'b' : 'a';
    const focusState0 = focus === 'b' && clock.fB ? clock.fB : clock.fA;
    if (isTeach && !digital && !overHover && focusState0.idx !== lastFocusIdx) {
      if (lastFocusIdx !== -1 && (playing || dt === 0)) hopFlash = 1;
      lastFocusIdx = focusState0.idx;
    }
    const pal = palette();

    drawMonitorPanel(pal, clock, animMag, digital, focus, draft);
    drawWavePanel(pal, clock, animMag, digital, focus);
    syncReadouts();
    syncTimeline(clock);
    busy = moving || hopFlash > 0 || (playing && !reduced() && !overHover);

    // 返回给 3D sampling-scene.js 的同步状态
    const mapU = (u) => digital && overHover ? 0.5 + (u - 0.5) * (O.BASE_MAG / animMag) : u;
    const uA = overHover ? mapU(overHover.u) : clock.fA.u;
    const vA = overHover ? mapU(overHover.v) : clock.fA.v;
    const uB = clock.fB ? (overHover ? mapU(overHover.u) : clock.fB.u) : uA;
    const vB = clock.fB ? (overHover ? mapU(overHover.v) : clock.fB.v) : vA;
    return {
      tier, animMag, digital, focus,
      ramp: state.sampRamp,
      dwellFrac: overHover ? 0.62 : (focusState0.frac ?? 0.55),
      hopFlash,
      compare: state.sampCompare,
      nxA: clock.mA.grid.nx, nyA: clock.mA.grid.ny,
      nxB: clock.mB ? clock.mB.grid.nx : 0, nyB: clock.mB ? clock.mB.grid.ny : 0,
      uA, vA, pA: clock.fA.p,
      uB, vB, pB: clock.fB ? clock.fB.p : 0,
      onProject(x, y, ok, corners) {
        proj3d.x = x; proj3d.y = y; proj3d.ok = ok; proj3d.corners = corners || null;
        drawProjectionFan();
        drawPulseLink();
      }
    };
  }

  function requestMicro() {
    microDirty = true;
    if (active && visible && state.sampView === 'micro' && !microRaf) {
      microRaf = requestAnimationFrame(tickMicro);
    }
  }
  function tickMicro(now) {
    microRaf = 0;
    if (!active || !visible || state.sampView !== 'micro') { microLast = 0; return; }
    const dt = microLast ? Math.min(0.05, (now - microLast) / 1000) : 0;
    microLast = now;
    const moving = stepDamping(dt);
    if (playing && dt > 0 && !reduced() && !microHover && !microPin) {
      microPhase = (microPhase + dt * 0.14 * (state.sampSpeed || 1)) % 1;
    }
    if (microDirty || moving || (playing && !reduced())) {
      drawMicro(palette());
      syncReadouts();
      syncTimeline(overviewClock());
      microDirty = false;
    }
    if (moving || (playing && !reduced() && !microHover && !microPin)) {
      microRaf = requestAnimationFrame(tickMicro);
    } else microLast = 0;
  }

  function request() {
    if (!active) return;
    if (state.sampView === 'micro') requestMicro();
    else requestStage();
  }

  // ---------------------------------------------------------------------------
  // 控件绑定
  // ---------------------------------------------------------------------------
  function syncControls() {
    document.body.dataset.samp = state.sampView;
    const isMicro = state.sampView === 'micro';
    const tier = isMicro ? 'real' : state.sampTier;
    const list = O.gridList(tier);
    const [pairA, pairB] = O.pairFor(tier);

    document.querySelectorAll('[data-samp-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sampView === state.sampView)));
    document.querySelectorAll('[data-samp-tier]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sampTier === state.sampTier)));
    const gridWrap = el('sampGridPills');
    gridWrap.classList.toggle('comparing', state.sampCompare);
    gridWrap.querySelectorAll('button').forEach((b, i) => {
      const g = list[i];
      setText(b, g.short);
      b.title = g.label;
      b.setAttribute('aria-pressed', String(!state.sampCompare && state.sampGrid === i));
      b.classList.toggle('cmp-a', state.sampCompare && i === pairA);
      b.classList.toggle('cmp-b', state.sampCompare && i === pairB);
    });
    document.querySelectorAll('[data-mag-stop]').forEach(b => b.setAttribute('aria-pressed', String(Math.abs(state.sampMag - Number(b.dataset.magStop)) <= 2)));
    document.querySelectorAll('[data-dwell]').forEach(b => b.setAttribute('aria-pressed', String(state.sampDwell === Number(b.dataset.dwell))));
    document.querySelectorAll('[data-ramp]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.ramp === '1') === state.sampRamp)));
    document.querySelectorAll('[data-digital]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.digital === '1') === state.sampDigital)));
    document.querySelectorAll('[data-samp-sync]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sampSync === state.sampSync)));
    document.querySelectorAll('[data-samp-spec]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sampSpec === state.sampSpecimen)));
    el('sampCompare').setAttribute('aria-pressed', String(state.sampCompare));
    el('sampSync').hidden = !(state.sampCompare && !isMicro);
    const pitchCtrl = el('sampPitch')?.parentNode;
    if (pitchCtrl) pitchCtrl.hidden = state.sampSpecimen === 'beads';
    el('sampFieldToggle').setAttribute('aria-pressed', String(state.sampField3d));
    el('sampGrid3dToggle').setAttribute('aria-pressed', String(state.sampGrid3d));
    el('sampRefToggle').setAttribute('aria-pressed', String(state.sampRef));
    el('sampCutToggle').setAttribute('aria-pressed', String(state.cut));
    el('sampGridToggle').setAttribute('aria-pressed', String(state.sampGridLines));
    el('sampOverlapToggle').setAttribute('aria-pressed', String(state.sampOverlap));
    if (state.sampMag <= O.BASE_MAG + 2) state.sampDigital = false;
  }

  document.querySelectorAll('[data-samp-view]').forEach(b => {
    b.onclick = () => {
      if (state.sampView === b.dataset.sampView) return;
      state.sampView = b.dataset.sampView;
      overHover = null; microHover = null;
      cancelAnimationFrame(microRaf); microRaf = 0;
      el('notice')?.classList.remove('show');
      clearOverlays();
      render();
      if (state.sampView === 'micro') enter(microRoot, [{ opacity: 0.45 }, { opacity: 1 }], 210);
      else enter(el('sampMonitor'), [{ opacity: 0.45 }, { opacity: 1 }], 210);
    };
  });
  document.querySelectorAll('[data-samp-tier]').forEach(b => {
    b.onclick = () => {
      if (state.sampTier === b.dataset.sampTier) return;
      state.sampTier = b.dataset.sampTier;
      state.sampGrid = 1; // 24×16 或 768×512
      overHover = null;
      resetUndo();
      load();
    };
  });
  el('sampGridPills').querySelectorAll('button').forEach((b, i) => {
    b.onclick = () => {
      if (state.sampCompare) state.sampCompare = false;
      state.sampGrid = i;
      resetUndo();
      load();
    };
  });
  document.querySelectorAll('[data-mag-stop]').forEach(b => {
    b.onclick = () => {
      state.sampMag = Number(b.dataset.magStop);
      state.sampMagPos = O.sliderFromMag(state.sampMag);
      resetUndo(); rangeUI(); load();
    };
  });
  document.querySelectorAll('[data-dwell]').forEach(b => {
    b.onclick = () => { state.sampDwell = Number(b.dataset.dwell); resetUndo(); load(); };
  });
  document.querySelectorAll('[data-ramp]').forEach(b => {
    b.onclick = () => { state.sampRamp = b.dataset.ramp === '1'; resetUndo(); load(); };
  });
  document.querySelectorAll('[data-digital]').forEach(b => {
    b.onclick = () => { state.sampDigital = b.dataset.digital === '1'; resetUndo(); load(); };
  });
  el('sampCompare').onclick = () => {
    state.sampCompare = !state.sampCompare;
    if (state.sampCompare && state.sampSync === 'clock' && state.sampView === 'overview') phase = 0.25;
    overHover = null;
    resetUndo(); load();
    enter(state.sampView === 'micro' ? cRight : cMon, [{ opacity: 0.55 }, { opacity: 1 }], 180);
  };
  document.querySelectorAll('[data-samp-sync]').forEach(b => {
    b.onclick = () => { state.sampSync = b.dataset.sampSync; phase = state.sampSync === 'clock' ? 0.25 : 0.5; load(); };
  });
  document.querySelectorAll('[data-samp-spec]').forEach(b => {
    b.onclick = () => {
      state.sampSpecimen = b.dataset.sampSpec;
      if (state.sampSpecimen === 'grating' && state.sampFwhm > 110) {
        state.sampFwhm = 60; state.sampPitch = 200;
        message('已将束斑调至 60 nm、周期 200 nm 以便观察混叠');
      } else if (state.sampSpecimen === 'pair') state.sampPitch = 240;
      microPin = null; resetUndo(); rangeUI(); load();
    };
  });
  for (const [id, key] of [
    ['sampFieldToggle', 'sampField3d'],
    ['sampGrid3dToggle', 'sampGrid3d'],
    ['sampRefToggle', 'sampRef'],
    ['sampGridToggle', 'sampGridLines'],
    ['sampOverlapToggle', 'sampOverlap']
  ]) {
    el(id).onclick = () => { state[key] = !state[key]; syncControls(); request(); };
  }
  el('sampCutToggle').onclick = () => { state.cut = !state.cut; syncControls(); render(); };

  // 时间轴与单步
  function stepBy(delta) {
    playing = false; syncPlay(); overHover = null;
    const tier = state.sampTier;
    const [pairA, pairB] = O.pairFor(tier);
    const refIdx = state.sampCompare && state.sampSync === 'clock' ? pairB : (state.sampCompare ? pairA : state.sampGrid);
    const g = O.gridList(tier)[refIdx];
    const inc = tier === 'teach' ? 1 / (g.nx * g.ny) : 1 / g.ny;
    phase = clamp(phase + delta * inc, 0, 1);
    request();
  }
  el('sampPrev').onclick = () => stepBy(-1);
  el('sampNext').onclick = () => stepBy(1);
  scrub.oninput = () => {
    playing = false; syncPlay();
    if (state.sampView === 'micro') { microPin = null; microPhase = Number(scrub.value); }
    else phase = Number(scrub.value);
    request();
  };
  el('stopStart').onclick = () => { playing = false; phase = 0; syncPlay(); request(); };
  el('stopMid').onclick = () => {
    playing = false;
    if (state.sampCompare && state.sampSync === 'clock') phase = 0.25;
    else {
      const g = O.gridList(state.sampTier)[state.sampCompare ? O.pairFor(state.sampTier)[0] : state.sampGrid];
      phase = state.sampTier === 'teach' ? 0.5 + 0.5 / (g.nx * g.ny) : 0.5 + 0.62 / g.ny;
    }
    syncPlay(); request();
  };
  el('stopEnd').onclick = () => { playing = false; phase = 1; syncPlay(); request(); };

  // 双向悬停/点击：右监视器 → 3D 电子束
  const hitRect = (rects, x, y) => rects.find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  cMon.addEventListener('pointermove', e => {
    if (state.sampDigital && state.sampMag > O.BASE_MAG + 2) { overHover = null; return; }
    const r = cMon.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const m = hitRect(geom.monitors, x, y);
    overHover = m ? { which: m.which, u: clamp((x - m.x) / m.w, 0, 0.9999), v: clamp((y - m.y) / m.h, 0, 0.9999) } : null;
    request();
  });
  cMon.addEventListener('pointerleave', () => { overHover = null; request(); });
  cMon.addEventListener('click', e => {
    if (state.sampDigital && state.sampMag > O.BASE_MAG + 2) return;
    const r = cMon.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const m = hitRect(geom.monitors, x, y);
    if (!m) return;
    const tier = state.sampTier;
    const [pairA, pairB] = O.pairFor(tier);
    const idx = state.sampCompare ? (m.which === 'b' ? pairB : pairA) : state.sampGrid;
    const g = O.gridList(tier)[idx];
    const col = clamp(Math.floor(((x - m.x) / m.w) * g.nx), 0, g.nx - 1);
    const row = clamp(Math.floor(((y - m.y) / m.h) * g.ny), 0, g.ny - 1);
    const localP = (row * g.nx + col + 0.15) / (g.nx * g.ny);
    phase = state.sampCompare && state.sampSync === 'clock' && m.which === 'a' ? localP * 0.25 : localP;
    playing = false; syncPlay(); request();
  });

  // 微距画布指针
  cRight.addEventListener('pointermove', e => {
    if (state.sampView !== 'micro') return;
    const r = cRight.getBoundingClientRect(), m = hitRect(geom.microRight, e.clientX - r.left, e.clientY - r.top);
    microHover = m ? { which: m.which, xNm: ((e.clientX - r.left - m.x) / m.w) * O.MICRO_W_NM, yNm: ((e.clientY - r.top - m.y) / m.h) * O.MICRO_H_NM } : null;
    request();
  });
  cRight.addEventListener('pointerleave', () => { microHover = null; request(); });
  cRight.addEventListener('click', e => {
    if (state.sampView !== 'micro') return;
    const r = cRight.getBoundingClientRect(), m = hitRect(geom.microRight, e.clientX - r.left, e.clientY - r.top);
    if (!m) { microPin = null; request(); return; }
    const xNm = ((e.clientX - r.left - m.x) / m.w) * O.MICRO_W_NM, yNm = ((e.clientY - r.top - m.y) / m.h) * O.MICRO_H_NM;
    if (microPin && Math.hypot(microPin.xNm - xNm, microPin.yNm - yNm) < 28) microPin = null;
    else { microPin = { xNm, yNm }; sliceYNm = yNm; playing = false; syncPlay(); }
    request();
  });
  cLeft.addEventListener('pointerdown', e => {
    if (state.sampView !== 'micro' || !geom.microLeft) return;
    const r = cLeft.getBoundingClientRect(), l = geom.microLeft, x = e.clientX - r.left, y = e.clientY - r.top;
    if (x >= l.x - 10 && x <= l.x + l.w && y >= l.y && y <= l.y + l.h) {
      draggingSlice = true; cLeft.setPointerCapture(e.pointerId);
      sliceYNm = clamp(((y - l.y) / l.h) * O.MICRO_H_NM, 0, O.MICRO_H_NM - 1);
      microPin = { xNm: clamp(((x - l.x) / l.w) * O.MICRO_W_NM, 0, O.MICRO_W_NM), yNm: sliceYNm };
      playing = false; syncPlay(); request();
    }
  });
  cLeft.addEventListener('pointermove', e => {
    if (state.sampView !== 'micro' || !geom.microLeft) return;
    const r = cLeft.getBoundingClientRect(), l = geom.microLeft, x = e.clientX - r.left, y = e.clientY - r.top;
    if (draggingSlice) {
      sliceYNm = clamp(((y - l.y) / l.h) * O.MICRO_H_NM, 0, O.MICRO_H_NM - 1);
      microPin = { xNm: clamp(((x - l.x) / l.w) * O.MICRO_W_NM, 0, O.MICRO_W_NM), yNm: sliceYNm };
      request();
    } else if (x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + l.h) {
      microHover = { which: 'left', xNm: ((x - l.x) / l.w) * O.MICRO_W_NM, yNm: ((y - l.y) / l.h) * O.MICRO_H_NM };
      request();
    } else if (microHover) { microHover = null; request(); }
  });
  cLeft.addEventListener('pointerup', () => { draggingSlice = false; });
  cLeft.addEventListener('pointerleave', () => { draggingSlice = false; if (microHover?.which === 'left') { microHover = null; request(); } });
  cBot.addEventListener('pointermove', e => {
    if (state.sampView !== 'micro' || !geom.profilePlot) return;
    const r = cBot.getBoundingClientRect(), g = geom.profilePlot, x = e.clientX - r.left, y = e.clientY - r.top;
    microHover = (x >= g.x && x <= g.x + g.w && y >= g.y && y <= g.y + g.h) ? { which: 'a', xNm: ((x - g.x) / g.w) * O.MICRO_W_NM, yNm: sliceYNm } : null;
    request();
  });
  cBot.addEventListener('pointerleave', () => { if (state.sampView === 'micro') { microHover = null; request(); } });

  new ResizeObserver(() => { if (active) request(); }).observe(stageEl);
  const narrow = matchMedia('(max-width:760px)');
  narrow.addEventListener('change', () => {
    if (active && narrow.matches) document.querySelector('header nav [data-mode=sampling]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  });
  document.addEventListener('visibilitychange', () => {
    visible = !document.hidden; microLast = 0;
    if (visible && active) request();
  });

  function load() {
    active = true;
    state.sampMag = O.magFromSlider(state.sampMagPos);
    syncControls();
    const isDigital = state.sampDigital && state.sampMag > O.BASE_MAG + 2;
    const snap = { mag: state.sampMag, grid: state.sampGrid, tier: state.sampTier, dwell: state.sampDwell, digital: isDigital, compare: state.sampCompare };
    if (prevCause) {
      if (snap.tier !== prevCause.tier) {
        lastCause = '';
        animAxisUs = Math.max(
          O.metrics(O.BASE_MAG, snap.grid, snap.dwell, snap.tier).lineUs,
          O.metrics(O.BASE_MAG, 2, snap.dwell, snap.tier).lineUs
        );
      } else if (snap.digital !== prevCause.digital) {
        lastCause = snap.digital ? 'digital' : 'mag';
        causePulse = 1;
        if (snap.digital) overHover = null;
      } else if (Math.abs(snap.mag - prevCause.mag) > 0.5) {
        lastCause = snap.digital ? 'digital' : 'mag';
        causePulse = 1;
      } else if (snap.grid !== prevCause.grid || snap.compare !== prevCause.compare) {
        lastCause = 'grid';
        causePulse = 1;
      } else if (snap.dwell !== prevCause.dwell) {
        lastCause = 'dwell';
        causePulse = 1;
      }
    }
    prevCause = snap;
    if (narrow.matches) document.querySelector('header nav [data-mode=sampling]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    if (state.sampView === 'micro') {
      clearOverlays();
      requestMicro();
    } else {
      cancelAnimationFrame(microRaf); microRaf = 0;
      // 即使无 WebGL 降级，也立即绘制右侧监视器与波形
      update(0);
      requestStage();
    }
  }
  function leave() {
    active = false;
    cancelAnimationFrame(microRaf); microRaf = 0; microLast = 0;
    overHover = null; microHover = null; busy = false;
    el('notice')?.classList.remove('show');
    clearOverlays();
  }
  function togglePlay() {
    playing = !playing;
    if (playing && state.sampView === 'overview' && phase >= 0.999) phase = 0;
    syncPlay(); request();
  }
  function stop() {
    playing = false; busy = false;
    cancelAnimationFrame(microRaf); microRaf = 0; microLast = 0;
  }

  function guide() {
    return `<h3>倍率、像素网格和束斑，各自到底改了什么？</h3>
    <p>SEM 不靠光学镜头一次曝光成图。两对正交马鞍扫描线圈用洛伦兹力带着电子束在样品上逐格停顿，电脑按当前行、列把信号填进一张尺寸固定的画面里。三个参数在物理上彼此正交：</p>
    <code>FOV = 127 mm / Mag<br>单像素当量 = FOV / Nₓ<br>ΔI = 2 Iₘₐₓ / Nₓ　　T_frame = Nₓ · Nᵧ · τ</code>
    <h4>1. 先用「原理格」看清一格一格的对应</h4>
    <p>默认的 <strong>12×8 / 24×16 / 48×32</strong> 档位让每个像素肉眼可见：左边 3D 样品台上电子束停下一次，右边画框对应的一格就填上一次灰度。按底部 <strong>‹ / ›</strong> 可逐格前进；把鼠标直接悬停在右图任意一格，左边 3D 电子束和磁感线会立刻同步转向那一格。切到上方 <strong>「贴近」</strong> 视角，能看到束斑大小在切换网格时纹丝不动。</p>
    <h4>2. 为什么「真升倍」不是「数码拉大」？</h4>
    <p>提高倍率 <strong>Mag</strong> 会减小线圈峰值电流 ±Iₘₐₓ，让 3D 倒四棱锥扫描包络收窄，电子束在更小的样品面积上重新打满整张网格。把倍率调高后切到 <strong>「数码拉大」</strong>，3D 扫描锥会留在 100× 原位，仅裁切旧图中心放大，立刻变成大块马赛克。</p>
    <h4>3. 提高像素网格时，线圈磁场变了吗？</h4>
    <p><strong>变了。</strong>最大偏转幅度 ±Iₘₐₓ 和每格驻点时间 τ 都不变，但网格翻倍时，每级台阶的电流增量 ΔI 减半、步数翻倍、整帧像素与理论耗时变为 4 倍。切到 <strong>「真实档」</strong>（768 / 1536）时，整图叠有 <strong>64×64 像素</strong>分组虚线，右下角常驻 1:1 真实单像素角窗。</p>
    <h4>4. 像素比束斑还小会怎样？</h4>
    <p>切到 <strong>「微距 · 束斑」</strong>。底部剖面把成像拆成三层：<strong>真实样品（虚线）→ 束斑模糊后（橙实线）→ 离散采样像素（圆点）</strong>。切换像素网格时，橙实线纹丝不动，只有圆点变密。</p>
    <h4>5. 电子剂量的代价与模型范围</h4>
    <code>单位面积剂量 ∝ Mag² · Nₓ · Nᵧ · τ</code>
    <p>驻点 τ 不变时，网格翻倍或倍率翻倍都会让单位面积电子剂量增至 4 倍。3D 轨迹复用 15 kV 下 40 匝空芯马鞍线圈的毕奥–萨伐尔计算（100× 对应 ±4.0 A），单帧与单行时间为不含回扫的纯驻留时间。微距模式固定在 1000× 的 1.50 × 1.00 µm 窗口内，未计入散射作用区展宽与散粒噪声。</p>`;
  }

  return {
    load, leave, update, togglePlay, stop, request, guide,
    get playing() { return playing; },
    get busy() { return busy; }
  };
}
