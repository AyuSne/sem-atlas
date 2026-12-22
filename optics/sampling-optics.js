'use strict';

// 扫描与采样的纯物理模型：长度用 µm / nm，时间用 µs / s，电流用 A / mA。
// 同一套函数同时驱动 3D 扫描线圈、输出像素网格、波形微距、微距二维卷积与一维剖面。
const samplingOptics = (() => {
  const REF_WIDTH_MM = 127; // 传统 5 英寸参考显示宽：FOV_µm = 127000 / Mag
  const ASPECT = 3 / 2;
  const BASE_MAG = 100;
  const BASE_MAX_CURRENT = 4.0; // 100× 下 X 线圈峰值电流 (A)，直接送入 scanOptics 15 kV 轨迹
  const BEAM_KV = 15;
  const WAFER_W_UM = 1800; // 对应 3D 硅片表面标定纹理宽
  const WAFER_H_UM = WAFER_W_UM / ASPECT;
  const MICRO_MAG = 1000;
  const MICRO_W_NM = 1500;
  const MICRO_H_NM = MICRO_W_NM / ASPECT;
  const MICRO_RES_X = 300; // 5 nm / 采样点
  const MICRO_RES_Y = 200;
  const MICRO_STEP_NM = MICRO_W_NM / MICRO_RES_X;
  const FWHM_TO_SIGMA = 1 / (2 * Math.sqrt(2 * Math.LN2));
  const FLYBACK_RATIO = 0.14;
  const WAVE_WINDOW_US = 5.0; // 微距波形固定时间窗 (5 µs)
  const REAL_MACRO_CELL = 64; // 真实档宏分组：1 大格 = 64×64 像素（768→12×8，1536→24×16）

  const tiers = {
    teach: [
      { nx: 12, ny: 8, label: '12×8', short: '12×8' },
      { nx: 24, ny: 16, label: '24×16', short: '24×16' },
      { nx: 48, ny: 32, label: '48×32', short: '48×32' },
      { nx: 96, ny: 64, label: '96×64', short: '96×64' }
    ],
    real: [
      { nx: 384, ny: 256, label: '384×256', short: '384' },
      { nx: 768, ny: 512, label: '768×512', short: '768' },
      { nx: 1536, ny: 1024, label: '1536×1024', short: '1536' },
      { nx: 3072, ny: 2048, label: '3072×2048', short: '3072' }
    ]
  };
  const comparePair = { teach: [0, 1], real: [1, 2] }; // 12×8 vs 24×16 / 768 vs 1536
  const dwells = [0.25, 0.5, 1, 2]; // µs
  const magStops = [100, 200, 500, 1000];
  const BASE_GRID = 1;
  const BASE_DWELL = 0.5;

  const gridList = tier => tiers[tier === 'real' ? 'real' : 'teach'];
  const pairFor = tier => comparePair[tier === 'real' ? 'real' : 'teach'];

  // 滑块 0..1000 对数映射到 100..1000×，让每翻一倍倍率的手感一致。
  const magFromSlider = t => Math.round(BASE_MAG * 10 ** (Math.max(0, Math.min(1000, t)) / 1000));
  const sliderFromMag = m => Math.round(Math.log10(Math.max(BASE_MAG, Math.min(1000, m)) / BASE_MAG) * 1000);

  function metrics(mag, gridIndex, dwellUs, tier = 'teach') {
    const list = gridList(tier);
    const g = list[gridIndex] || list[BASE_GRID];
    const base = list[BASE_GRID];
    const fovW = (REF_WIDTH_MM * 1000) / mag; // µm
    const fovH = fovW / ASPECT;
    const pitchUm = fovW / g.nx;
    const pitchNm = pitchUm * 1000;
    const iMax = BASE_MAX_CURRENT * (BASE_MAG / mag); // A
    const iyMax = iMax / ASPECT; // 保持 3:2 视场纵横比
    const deltaIMa = ((2 * iMax) / g.nx) * 1000; // mA
    const lineUs = g.nx * dwellUs;
    const frameS = g.nx * g.ny * dwellUs * 1e-6;
    const speedMs = pitchUm / dwellUs;
    const doseRel = (mag / BASE_MAG) ** 2 * (g.nx / base.nx) * (g.ny / base.ny) * (dwellUs / BASE_DWELL);
    return {
      tier, grid: g, mag, dwellUs,
      fovW, fovH, pitchUm, pitchNm,
      iMax, iyMax, deltaIMa,
      lineUs, frameS, speedMs, doseRel,
      totalPx: g.nx * g.ny
    };
  }

  // 微距波形纵轴量程（mA/格，共 7.5 格），在同档位切换分辨率和驻点时保持锁定。
  function niceDiv(raw) {
    const pow = 10 ** Math.floor(Math.log10(Math.max(0.01, raw)));
    const n = raw / pow;
    const step = n <= 1.12 ? 1 : n <= 2.15 ? 2 : n <= 5.15 ? 5 : 10;
    return step * pow;
  }

  function scopeDivMa(mag, tier = 'teach') {
    const refIdx = pairFor(tier)[0]; // 12×8 或 768×512
    const dRef = metrics(mag, refIdx, BASE_DWELL, tier).deltaIMa;
    return niceDiv((dRef * 10) / 7.0);
  }

  function formatCurrentMa(ma) {
    if (Math.abs(ma) >= 1000) return (ma / 1000).toFixed(2) + ' A';
    if (Math.abs(ma) >= 100) return Math.round(ma) + ' mA';
    if (Math.abs(ma) >= 10) return ma.toFixed(1) + ' mA';
    return ma.toFixed(2) + ' mA';
  }

  function formatDivLabel(ma) {
    if (ma >= 1000) return (ma / 1000).toFixed(ma % 1000 ? 1 : 0) + ' A/格';
    return (ma >= 1 ? ma.toFixed(ma % 1 ? 1 : 0) : ma.toFixed(2)) + ' mA/格';
  }

  function formatAxisTickMa(ma) {
    if (ma === 0) return '0';
    if (ma >= 1000) return '+' + (ma / 1000).toFixed(ma % 1000 ? 1 : 0) + 'A';
    return '+' + (ma >= 1 ? ma.toFixed(0) : ma.toFixed(1)) + 'mA';
  }

  function niceScaleUm(fovW) {
    const target = fovW * 0.24;
    const pow = 10 ** Math.floor(Math.log10(target));
    const norm = target / pow;
    const step = norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10;
    return step * pow;
  }

  function formatLengthUm(um) {
    if (um >= 1000) {
      const mm = um / 1000;
      return (mm >= 10 ? mm.toFixed(1) : mm.toFixed(2).replace(/\.?0+$/, '')) + ' mm';
    }
    if (um >= 100) return um.toFixed(0) + ' µm';
    if (um >= 10) return um.toFixed(1).replace(/\.0$/, '') + ' µm';
    if (um >= 1) return um.toFixed(2) + ' µm';
    const nm = um * 1000;
    return nm.toFixed(nm >= 100 ? 0 : 1) + ' nm';
  }

  function formatTimeUs(us) {
    if (us >= 1000) return (us / 1000).toFixed(us >= 10000 ? 1 : 2) + ' ms';
    return (us >= 100 ? us.toFixed(0) : us.toFixed(1).replace(/\.0$/, '')) + ' µs';
  }

  function formatTimeS(s) {
    if (s >= 0.1) return s.toFixed(2) + ' s';
    if (s >= 0.001) return (s * 1000).toFixed(1) + ' ms';
    return (s * 1e6).toFixed(0) + ' µs';
  }

  function formatDose(rel) {
    if (rel >= 100) return '×' + Math.round(rel);
    if (rel >= 10) return '×' + rel.toFixed(1).replace(/\.0$/, '');
    return '×' + rel.toFixed(2).replace(/\.?0+$/, '');
  }

  function formatSpeedMs(ms) {
    if (ms >= 100) return Math.round(ms) + ' m/s';
    if (ms >= 10) return ms.toFixed(1) + ' m/s';
    if (ms >= 0.1) return ms.toFixed(2) + ' m/s';
    return Math.max(1, Math.round(ms * 1000)) + ' mm/s';
  }

  // ---------------------------------------------------------------------------
  // 多尺度连续标定芯片（单位 µm，中心 (0,0)，100× 到 1000× 均有高对比真实结构）
  // ---------------------------------------------------------------------------
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smoothstep = (e0, e1, x) => {
    const t = clamp01((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
  };
  const box = (ax, ay, hw, hh, edge) =>
    Math.min(smoothstep(hw + edge, hw - edge, ax), smoothstep(hh + edge, hh - edge, ay));
  const frameRect = (ax, ay, hw, hh, thick, edge) =>
    clamp01(box(ax, ay, hw, hh, edge) - box(ax, ay, Math.max(0, hw - thick), Math.max(0, hh - thick), edge));

  const waferBeads = [
    [-28, -19, 8.5], [-16, -24, 5.2], [-35, -9, 4.4], [-22, -10, 3.1],
    [-39, -22, 2.8], [-12, -14, 2.4], [-29, -29, 3.8], [-44, -14, 3.2],
    [-19, -31, 2.1], [-26, -3, 1.9], [-34, -3, 2.5], [-10, -28, 3.0]
  ];

  function sampleWafer(x, y, filterUm = 0) {
    const e = Math.max(0.22, filterUm * 0.45);
    const ax = Math.abs(x);
    const ay = Math.abs(y);
    const r = Math.hypot(x, y);
    let v = 0.14 + 0.04 * smoothstep(950, 120, r);

    // 1) 宏观 100× 层级（~1100 µm 外框、四角粗 L 标、光栅与同心圆）
    v = Math.max(v, 0.14 + 0.56 * frameRect(ax, ay, 560, 370, 22, e * 1.4));
    if (ax < 610 && ax > 470 && ay < 12) v = Math.max(v, 0.62);
    if (ay < 410 && ay > 300 && ax < 12) v = Math.max(v, 0.62);
    if (Math.abs(ax - 430) < 92 && Math.abs(ay - 265) < 92) {
      const lbar = Math.max(
        box(Math.abs(ax - 430), Math.abs(ay - 298), 80, 26, e),
        box(Math.abs(ax - 468), Math.abs(ay - 262), 26, 76, e)
      );
      v = Math.max(v, 0.14 + 0.72 * lbar);
    }
    if (ax > 290 && ax < 505 && ay < 130) {
      const p = 52;
      const vis = clamp01((p - filterUm * 0.65) / Math.max(1, p * 0.5));
      const stripe = 0.5 + 0.5 * vis * Math.tanh(Math.cos(((ax - 290) / p) * Math.PI * 2) * 3);
      const mask = box(ax - 397, ay, 98, 114, e);
      v = Math.max(v, 0.14 + mask * (0.2 + 0.62 * stripe));
    }
    if (ax < 180 && ay > 180 && ay < 345) {
      const dr = Math.hypot(x, ay - 262);
      const ring = smoothstep(14, 4, Math.abs(dr - 56)) + smoothstep(20, 8, dr) * 0.85;
      v = Math.max(v, 0.14 + 0.68 * clamp01(ring));
    }

    // 2) 中观 200–500× 层级（~240 µm 嵌套框与焊盘）
    v = Math.max(v, 0.14 + 0.62 * frameRect(ax, ay, 240, 160, 11, e));
    v = Math.max(v, 0.14 + 0.66 * frameRect(ax, ay, 120, 80, 5.5, e));
    if (ax > 142 && ax < 216 && ay < 96) {
      const p = 24;
      const vis = clamp01((p - filterUm * 0.7) / Math.max(0.8, p * 0.5));
      const s = 0.5 + 0.5 * vis * Math.tanh(Math.cos((ay / p) * Math.PI * 2) * 3);
      const m = box(ax - 179, ay, 34, 88, e);
      v = Math.max(v, 0.14 + m * (0.18 + 0.60 * s));
    }
    if (ax > 148 && ax < 210 && ay > 106 && ay < 142) {
      const pad = box(ax - 179, ay - 124, 24, 13, e);
      const rim = frameRect(ax - 179, ay - 124, 24, 13, 3.5, e);
      v = Math.max(v, 0.14 + 0.40 * pad + 0.36 * rim);
    }

    // 3) 微观 1000× 层级（127 × 84.7 µm 中心靶区）
    if (ax < 68 && ay < 46) {
      v = Math.max(v, 0.14 + 0.68 * frameRect(ax, ay, 56, 37, 2.2, e));
      if (ax > 6 && ax < 52 && ay < 1.3) v = Math.max(v, 0.55);
      if (ay > 6 && ay < 33 && ax < 1.3) v = Math.max(v, 0.55);
      if (r < 6.5) {
        const cRing = smoothstep(1.2, 0.3, Math.abs(r - 4.2));
        const dot = smoothstep(1.6, 0.4, r);
        v = Math.max(v, 0.14 + 0.76 * cRing + 0.80 * dot);
      }
      if (x < -4 && y < -0.5) {
        for (let i = 0; i < waferBeads.length; i++) {
          const [bx, by, br] = waferBeads[i];
          const d = Math.hypot(x - bx, y - by);
          if (d < br + 1.5) {
            const u = d / br;
            const body = smoothstep(1.04, 0.88, u);
            const rim = Math.pow(clamp01(u), 2.3) * 0.54 + 0.30;
            v = Math.max(v, 0.14 + body * rim);
          }
        }
      }
      if (x > 8 && x < 51 && y > -33 && y < -4) {
        for (const [x0, x1, p] of [[11, 23, 6.0], [26, 37, 3.0], [40, 49, 1.6]]) {
          if (x >= x0 - 0.5 && x <= x1 + 0.5) {
            const vis = clamp01((p - filterUm * 0.9) / Math.max(0.4, p * 0.55));
            const s = 0.5 + 0.5 * vis * Math.tanh(Math.cos(((x - x0) / p) * Math.PI * 2) * 3.2);
            const m = box(x - (x0 + x1) * 0.5, y + 18.5, (x1 - x0) * 0.5, 12.5, Math.min(e, 0.5));
            v = Math.max(v, 0.14 + m * (0.20 + 0.62 * s));
          }
        }
      }
      if (x < -8 && x > -51 && y > 4 && y < 33) {
        const lx = -x;
        const bar1 = box(lx - 29, y - 11, 18, 2.4, Math.min(e, 0.45));
        const bar2 = box(lx - 35, y - 20, 12, 2.4, Math.min(e, 0.45));
        const bar3 = box(lx - 26, y - 27, 20, 2.0, Math.min(e, 0.45));
        const vert = box(lx - 15, y - 16, 2.4, 10, Math.min(e, 0.45));
        const via = smoothstep(2.8, 1.2, Math.abs(Math.hypot(lx - 43, y - 19) - 4.0));
        v = Math.max(v, 0.14 + 0.72 * Math.max(bar1, bar2, bar3, vert) + 0.65 * via);
      }
      if (x > 9 && x < 51 && y > 4 && y < 33) {
        const sx = x - 30, sy = y - 18.5, sr = Math.hypot(sx, sy);
        if (sr < 13.5 && sr > 1.2) {
          const ang = Math.atan2(sy, sx);
          const localPitch = (2 * Math.PI * sr) / 16;
          const vis = clamp01((localPitch - filterUm * 0.85) / Math.max(0.3, localPitch * 0.5));
          const spoke = 0.5 + 0.5 * vis * Math.tanh(Math.cos(ang * 16) * 3.5);
          const m = smoothstep(13.3, 12.4, sr) * smoothstep(1.2, 2.0, sr);
          v = Math.max(v, 0.14 + m * (0.18 + 0.64 * spoke));
        }
      }
    }
    return clamp01(v);
  }

  // 为原理档精确计算每个像素格的灰度值（格内 2×2 超采样积分，或单中心点采样）。
  function sampleWaferGrid(fovW, nx, ny, continuous) {
    const fovH = fovW / ASPECT;
    const dx = fovW / nx;
    const dy = fovH / ny;
    const values = new Float32Array(nx * ny);
    const sub = nx <= 48 ? (continuous ? 4 : 2) : 1;
    const filter = Math.min(dx * 0.35, 18);
    for (let r = 0; r < ny; r++) {
      const y0 = (r / ny - 0.5) * fovH;
      for (let c = 0; c < nx; c++) {
        const x0 = (c / nx - 0.5) * fovW;
        if (sub === 1) {
          values[r * nx + c] = sampleWafer(x0 + dx * 0.5, y0 + dy * 0.5, filter);
        } else {
          let acc = 0;
          const syCount = continuous ? 2 : sub;
          for (let sy = 0; sy < syCount; sy++) {
            const yy = y0 + ((sy + 0.5) / syCount) * dy;
            for (let sx = 0; sx < sub; sx++) {
              const xx = x0 + ((sx + 0.5) / sub) * dx;
              acc += sampleWafer(xx, yy, filter);
            }
          }
          values[r * nx + c] = acc / (sub * syCount);
        }
      }
    }
    return { nx, ny, fovW, fovH, values };
  }

  // 数码拉大：不重扫，直接把 100× 扫出的整张网格裁切中心 1/zoom 区域并用最近邻铺满。
  function digitalCropGrid(baseGrid, mag) {
    const { nx, ny, values } = baseGrid;
    const out = new Float32Array(nx * ny);
    const frac = BASE_MAG / mag;
    for (let r = 0; r < ny; r++) {
      const v = 0.5 + ((r + 0.5) / ny - 0.5) * frac;
      const sr = Math.max(0, Math.min(ny - 1, Math.floor(v * ny)));
      for (let c = 0; c < nx; c++) {
        const u = 0.5 + ((c + 0.5) / nx - 0.5) * frac;
        const sc = Math.max(0, Math.min(nx - 1, Math.floor(u * nx)));
        out[r * nx + c] = values[sr * nx + sc];
      }
    }
    return { nx, ny, fovW: (REF_WIDTH_MM * 1000) / mag, fovH: (REF_WIDTH_MM * 1000) / mag / ASPECT, values: out };
  }

  // ---------------------------------------------------------------------------
  // 微距模式连续靶标（1500 × 1000 nm）+ 真实二维高斯卷积 + 可选连续扫描展宽
  // ---------------------------------------------------------------------------
  const microBeads = [
    [230, 260, 128], [500, 240, 102], [755, 290, 118], [1030, 235, 92], [1275, 300, 134],
    [185, 560, 110], [415, 505, 86], [620, 500, 74], [835, 500, 96], [1075, 515, 112], [1315, 585, 98],
    [295, 795, 104], [565, 765, 116], [825, 785, 88], [1055, 790, 102], [1260, 820, 84],
    [518, 415, 42], [720, 425, 38], [945, 410, 46]
  ];

  function microValue(specimen, xNm, yNm, pitchNm) {
    const cx = MICRO_W_NM * 0.5;
    if (specimen === 'pair') {
      const halfSep = pitchNm * 0.5;
      const halfW = Math.max(13, Math.min(48, pitchNm * 0.18));
      const line1 = smoothstep(halfW + 7, halfW - 7, Math.abs(xNm - (cx - halfSep)));
      const line2 = smoothstep(halfW + 7, halfW - 7, Math.abs(xNm - (cx + halfSep)));
      const r1 = smoothstep(18, 8, Math.abs(xNm - (cx - halfSep - 290))) * 0.32;
      const r2 = smoothstep(18, 8, Math.abs(xNm - (cx + halfSep + 290))) * 0.32;
      const fadeY = smoothstep(28, 70, yNm) * smoothstep(MICRO_H_NM - 28, MICRO_H_NM - 70, yNm);
      return clamp01(0.13 + fadeY * (0.78 * Math.max(line1, line2) + Math.max(r1, r2)));
    }
    if (specimen === 'grating') {
      const phase = ((xNm - cx) / pitchNm) * Math.PI * 2;
      return clamp01(0.13 + 0.78 * smoothstep(-0.18, 0.18, Math.cos(phase)));
    }
    let v = 0.12;
    for (let i = 0; i < microBeads.length; i++) {
      const [bx, by, br] = microBeads[i];
      const d = Math.hypot(xNm - bx, yNm - by);
      if (d < br + 12) {
        const u = d / br;
        v = Math.max(v, 0.12 + smoothstep(1.06, 0.88, u) * (0.30 + 0.52 * Math.pow(clamp01(u), 2.1)));
      }
    }
    return clamp01(v);
  }

  function boxBlurH(src, dst, w, h, r) {
    if (r <= 0) { dst.set(src); return; }
    const inv = 1 / (2 * r + 1);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sum = src[row] * (r + 1);
      for (let i = 1; i <= r; i++) sum += src[row + Math.min(w - 1, i)];
      for (let x = 0; x < w; x++) {
        dst[row + x] = sum * inv;
        sum += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
      }
    }
  }

  function boxBlurV(src, dst, w, h, r) {
    if (r <= 0) { dst.set(src); return; }
    const inv = 1 / (2 * r + 1);
    for (let x = 0; x < w; x++) {
      let sum = src[x] * (r + 1);
      for (let i = 1; i <= r; i++) sum += src[Math.min(h - 1, i) * w + x];
      for (let y = 0; y < h; y++) {
        dst[y * w + x] = sum * inv;
        sum += src[Math.min(h - 1, y + r + 1) * w + x] - src[Math.max(0, y - r) * w + x];
      }
    }
  }

  function gaussRadii(sigmaPx, passes = 4) {
    if (sigmaPx < 0.4) return [];
    const wIdeal = Math.sqrt((12 * sigmaPx * sigmaPx) / passes + 1);
    let wl = Math.floor(wIdeal);
    if (wl % 2 === 0) wl--;
    const wu = wl + 2;
    const mIdeal = (12 * sigmaPx * sigmaPx - passes * wl * wl - 4 * passes * wl - 3 * passes) / (-4 * wl - 4);
    const m = Math.round(mIdeal);
    const out = [];
    for (let i = 0; i < passes; i++) out.push(((i < m ? wl : wu) - 1) >> 1);
    return out;
  }

  function convolve1DGaussian(src, sigmaPx) {
    const n = src.length;
    const dst = new Float32Array(n);
    if (sigmaPx < 0.25) { dst.set(src); return dst; }
    const rad = Math.min(n - 1, Math.ceil(sigmaPx * 3.5));
    const k = new Float32Array(2 * rad + 1);
    let sum = 0;
    const inv2 = 1 / (2 * sigmaPx * sigmaPx);
    for (let i = -rad; i <= rad; i++) {
      const w = Math.exp(-i * i * inv2);
      k[i + rad] = w;
      sum += w;
    }
    for (let i = 0; i < k.length; i++) k[i] /= sum;
    for (let x = 0; x < n; x++) {
      let acc = 0;
      for (let i = -rad; i <= rad; i++) {
        const idx = x + i < 0 ? 0 : x + i >= n ? n - 1 : x + i;
        acc += src[idx] * k[i + rad];
      }
      dst[x] = acc;
    }
    return dst;
  }

  function convolve1DBox(src, widthPx) {
    const n = src.length;
    const dst = new Float32Array(n);
    const r = Math.max(0, Math.round((widthPx - 1) * 0.5));
    if (r <= 0) { dst.set(src); return dst; }
    let sum = src[0] * (r + 1);
    for (let i = 1; i <= r; i++) sum += src[Math.min(n - 1, i)];
    const inv = 1 / (2 * r + 1);
    for (let x = 0; x < n; x++) {
      dst[x] = sum * inv;
      sum += src[Math.min(n - 1, x + r + 1)] - src[Math.max(0, x - r)];
    }
    return dst;
  }

  function buildMicroField(specimen, pitchNm, fwhmNm) {
    const w = MICRO_RES_X, h = MICRO_RES_Y;
    const truth = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const yNm = (y + 0.5) * MICRO_STEP_NM;
      for (let x = 0; x < w; x++) truth[y * w + x] = microValue(specimen, (x + 0.5) * MICRO_STEP_NM, yNm, pitchNm);
    }
    const blurred = new Float32Array(w * h);
    const tmp = new Float32Array(w * h);
    blurred.set(truth);
    const sigmaPx = (fwhmNm * FWHM_TO_SIGMA) / MICRO_STEP_NM;
    for (const r of gaussRadii(sigmaPx, 4)) {
      boxBlurH(blurred, tmp, w, h, r);
      boxBlurV(tmp, blurred, w, h, r);
    }
    return { w, h, truth, blurred, sigmaNm: fwhmNm * FWHM_TO_SIGMA, fwhmNm, specimen, pitchNm };
  }

  function sampleMicroGrid(field, pixelNm, continuous) {
    const { w, h, blurred } = field;
    const cols = Math.ceil(MICRO_W_NM / pixelNm);
    const rows = Math.ceil(MICRO_H_NM / pixelNm);
    const values = new Float32Array(cols * rows);
    const halfSpan = continuous ? pixelNm * 0.5 : 0;
    const taps = continuous ? Math.max(3, Math.min(17, Math.ceil(pixelNm / MICRO_STEP_NM))) : 1;
    const read = (xNm, yNm) => {
      const fx = Math.max(0, Math.min(w - 1.001, xNm / MICRO_STEP_NM - 0.5));
      const fy = Math.max(0, Math.min(h - 1.001, yNm / MICRO_STEP_NM - 0.5));
      const ix = Math.floor(fx), iy = Math.floor(fy), a = fx - ix, b = fy - iy, i0 = iy * w + ix;
      return (1 - b) * ((1 - a) * blurred[i0] + a * blurred[i0 + 1]) +
             b * ((1 - a) * blurred[i0 + w] + a * blurred[i0 + w + 1]);
    };
    for (let r = 0; r < rows; r++) {
      const yc = (r + 0.5) * pixelNm;
      for (let c = 0; c < cols; c++) {
        const xc = (c + 0.5) * pixelNm;
        if (!continuous) values[r * cols + c] = read(xc, yc);
        else {
          let acc = 0;
          for (let k = 0; k < taps; k++) acc += read(xc - halfSpan + ((k + 0.5) / taps) * (2 * halfSpan), yc);
          values[r * cols + c] = acc / taps;
        }
      }
    }
    return { cols, rows, pixelNm, values, continuous };
  }

  function microProfile(field, yNm, pixelNm, continuous) {
    const n = MICRO_RES_X;
    const raw = new Float32Array(n);
    for (let x = 0; x < n; x++) raw[x] = microValue(field.specimen, (x + 0.5) * MICRO_STEP_NM, yNm, field.pitchNm);
    const sigmaPx = (field.fwhmNm * FWHM_TO_SIGMA) / MICRO_STEP_NM;
    const conv = convolve1DGaussian(raw, sigmaPx);
    if (field.specimen === 'beads') {
      const iy = Math.max(0, Math.min(field.h - 1, Math.round(yNm / MICRO_STEP_NM - 0.5)));
      for (let x = 0; x < n; x++) conv[x] = field.blurred[iy * n + x];
    }
    const effective = continuous ? convolve1DBox(conv, pixelNm / MICRO_STEP_NM) : conv.slice();
    let visibility = null;
    if (field.specimen === 'pair') {
      const iCenter = Math.round(n * 0.5);
      const iPeak = Math.max(0, Math.min(n - 1, Math.round((MICRO_W_NM * 0.5 - field.pitchNm * 0.5) / MICRO_STEP_NM)));
      visibility = conv[iPeak] > 0.01 ? clamp01((conv[iPeak] - conv[iCenter]) / (conv[iPeak] - 0.13 + 1e-6)) : 0;
    } else if (field.specimen === 'grating') {
      let lo = 1, hi = 0;
      for (let x = 30; x < n - 30; x++) { if (conv[x] < lo) lo = conv[x]; if (conv[x] > hi) hi = conv[x]; }
      visibility = clamp01((hi - lo) / 0.78);
    }
    return { raw, conv, effective, visibility };
  }

  function samplingVerdict(fwhmNm, pixelNm, specimen, pitchNm, visibility) {
    const ratio = fwhmNm / pixelNm;
    const ratioText = ratio.toFixed(2) + ' 格';
    if (specimen === 'grating' && pitchNm < pixelNm * 2.02 && (visibility === null || visibility > 0.14)) {
      return { kind: 'alias', badge: '欠采样 · 混叠', ratio, ratioText, note: '像素间距超过半个光栅周期，束斑跨过细条纹，右图出现原本不存在的假粗纹。' };
    }
    if (specimen === 'pair' && visibility !== null && visibility < 0.16) {
      return ratio >= 2.2
        ? { kind: 'over', badge: '束斑抹平 · 过采样', ratio, ratioText, note: '双线谷底已在实线（束斑）阶段被填平；继续加密像素只增加耗时与剂量。' }
        : { kind: 'blur', badge: '受限于束斑', ratio, ratioText, note: '束斑直径接近或大于双线间距，即使像素无限密也无法分开两条线。' };
    }
    if (ratio < 0.9) return { kind: 'under', badge: '欠采样', ratio, ratioText, note: '采样格比束斑大，相邻落点跨度偏宽，细小特征容易被直接跳过。' };
    if (ratio <= 2.3) return { kind: 'good', badge: '适度采样', ratio, ratioText, note: '一个束斑跨约 1–2.3 个像素，能稳妥记录束斑分辨出的细节，兼顾耗时与剂量。' };
    return { kind: 'over', badge: '过采样', ratio, ratioText, note: '一个束斑横跨多个像素，相邻格反复测到同一片区域；画面更平滑，但无新细节且剂量上升。' };
  }

  return {
    REF_WIDTH_MM, ASPECT, BASE_MAG, BASE_MAX_CURRENT, BEAM_KV,
    WAFER_W_UM, WAFER_H_UM, MICRO_MAG, MICRO_W_NM, MICRO_H_NM,
    MICRO_RES_X, MICRO_RES_Y, MICRO_STEP_NM, FWHM_TO_SIGMA,
    FLYBACK_RATIO, WAVE_WINDOW_US, REAL_MACRO_CELL,
    tiers, gridList, pairFor, dwells, magStops, BASE_GRID, BASE_DWELL,
    waferBeads,
    magFromSlider, sliderFromMag, metrics, scopeDivMa,
    formatCurrentMa, formatDivLabel, formatAxisTickMa,
    niceScaleUm, formatLengthUm, formatTimeUs, formatTimeS, formatDose, formatSpeedMs,
    sampleWafer, sampleWaferGrid, digitalCropGrid,
    microValue, buildMicroField, sampleMicroGrid, microProfile, samplingVerdict
  };
})();
