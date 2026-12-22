'use strict';
// 三大线圈交互控制器：统筹三幕状态、2D 截面显微镜、驱动波形/电感滞后、八极调圆挑战、镜筒串联模拟成像与原理手册。
function createCoils(s, onChange, onPlayChange) {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  let playing = !motion.matches;
  let clock = 0, scanPhase = 0.28, stackPhase = 0.35;
  let version = 1;
  let snap = null;
  let stackTrail = [];
  let cachedTrio = null, cachedTrioKey = '';
  let cachedSolo = null, cachedSoloKey = '';
  let cachedStack = null, cachedStackKey = '';
  let projTrio = null;

  // 合成纳米颗粒样品（用于八极消像散挑战 & 镜筒串联实时 SEM 成像）
  const PARTICLES = [
    [0.20, 0.24, 0.072], [0.38, 0.20, 0.052], [0.54, 0.28, 0.088], [0.76, 0.22, 0.060],
    [0.26, 0.48, 0.095], [0.46, 0.50, 0.048], [0.64, 0.46, 0.078], [0.82, 0.52, 0.056],
    [0.18, 0.74, 0.058], [0.36, 0.76, 0.084], [0.58, 0.74, 0.064], [0.78, 0.76, 0.090],
    [0.48, 0.36, 0.040], [0.69, 0.62, 0.044], [0.30, 0.62, 0.042]
  ];

  // 高 DPI 画布尺寸同步
  function fitCanvas(cvs) {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.max(120, Math.round(cvs.clientWidth || 260));
    const h = Math.max(90, Math.round(cvs.clientHeight || 180));
    if (cvs.width !== Math.round(w * dpr) || cvs.height !== Math.round(h * dpr)) {
      cvs.width = Math.round(w * dpr);
      cvs.height = Math.round(h * dpr);
    }
    const ctx = cvs.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function themePal() {
    const lt = s.light;
    return {
      bg: lt ? '#f2f6fa' : '#0b141d',
      card: lt ? '#ffffff' : '#101b26',
      grid: lt ? 'rgba(42,68,92,0.13)' : 'rgba(155,186,214,0.14)',
      axis: lt ? 'rgba(42,68,92,0.34)' : 'rgba(165,196,224,0.34)',
      text: lt ? '#122636' : '#e8f1f8',
      sub: lt ? '#4b6376' : '#96a9bc',
      field: lt ? '#007a6e' : '#57e3cf',
      beam: lt ? '#b85600' : '#ffb85c',
      beamFill: lt ? 'rgba(184,86,0,0.14)' : 'rgba(255,184,92,0.16)',
      marker: lt ? '#d9480f' : '#fff4d2',
      force: lt ? '#c8374a' : '#ff6f84',
      copper: lt ? '#c45b18' : '#f2924c',
      enamel: lt ? '#2c62b8' : '#65a8f6',
      steel: lt ? '#677a8c' : '#5b6d80',
      cmd: lt ? '#2b63b8' : '#7eb6ff',
      warn: lt ? '#c4421a' : '#ff8459',
      ok: lt ? '#0b8457' : '#52e0a8',
      ghost: lt ? 'rgba(65,92,116,0.42)' : 'rgba(162,188,210,0.44)'
    };
  }

  function bump() { version++; }

  // 计算当前时刻的驱动波形与有效电流
  function currentSoloParams() {
    const coil = s.coilsCoil;
    const wf = coilsOptics.waveformResponse(coil, {
      current: s.coilsSolI,
      iron: s.coilsSolIron,
      sabotage: coil === 'solenoid' ? s.coilsSolAc : coil === 'saddle' ? s.coilsSadIron : false,
      peak: 2.35,
      manual: s.coilsSadManual,
      ix: s.coilsSadX,
      iy: s.coilsSadY,
      ia: s.coilsOctA,
      ib: s.coilsOctB,
      fourPole: s.coilsFourPole
    });

    const idx = Math.floor(((scanPhase % 1) + 1) % 1 * (wf.N - 1));
    let effSolI = s.coilsSolI;
    let effSadX = s.coilsSadX, effSadY = s.coilsSadY, cmdSadX = s.coilsSadX;
    if (coil === 'solenoid' && s.coilsSolAc) {
      effSolI = wf.act[idx];
    }
    if (coil === 'saddle' && !s.coilsSadManual) {
      effSadX = wf.act[idx];
      cmdSadX = wf.cmd[idx];
      effSadY = 0;
    }
    const octA = s.coilsOctA;
    const octB = s.coilsFourPole ? 0 : s.coilsOctB;
    return { wf, idx, effSolI, effSadX, effSadY, cmdSadX, octA, octB };
  }

  function buildSnapshot() {
    const act = s.coilsAct;
    const shape = s.coilsBeam;
    const chal = coilsOptics.CHALLENGES[s.coilsChalIdx % coilsOptics.CHALLENGES.length];
    const ellAngle = s.coilsChallenge ? chal.angle : 45;
    const ellAspect = s.coilsChallenge ? chal.aspect : 1.70;

    if (act === 'trio') {
      const rev = s.coilsReverse ? -1 : 1;
      const lvl = s.coilsDrive / 100;
      const trioSolI = 1.62 * lvl * rev;
      const trioSadX = 2.45 * lvl * rev;
      const trioOctA = 0.78 * lvl * rev;
      const trioOctB = 0;
      const key = [shape, s.coilsDrive, rev].join('/');
      if (key !== cachedTrioKey) {
        cachedTrioKey = key;
        const rSol = coilsOptics.entranceRing(1.06, shape, 45, 1.65);
        const fSol = (x, y, z, o) => coilsOptics.solenoidField(x, y, z, trioSolI, true, o);
        const bSol = coilsOptics.traceBundle(rSol, coilsOptics.ENTRANCE_Z, coilsOptics.SCREEN_Z, fSol, coilsOptics.KV, 84);
        const mSol = coilsOptics.sliceBundle(bSol, 5.5, fSol).metrics;
        const focusZ = coilsOptics.findFocus(bSol);

        const rSad = coilsOptics.entranceRing(1.16, shape, 45, 1.65);
        const fSad = (x, y, z, o) => coilsOptics.saddleField(x, y, z, trioSadX, 0, o);
        const bSad = coilsOptics.traceBundle(rSad, coilsOptics.ENTRANCE_Z, coilsOptics.SCREEN_Z, fSad, coilsOptics.KV, 84);
        const mSad = coilsOptics.sliceBundle(bSad, coilsOptics.SCREEN_Z, fSad).metrics;

        const rOct = coilsOptics.entranceRing(1.16, shape, 45, 1.65);
        const fOct = (x, y, z, o) => coilsOptics.octupoleField(x, y, z, trioOctA, trioOctB, o);
        const bOct = coilsOptics.traceBundle(rOct, coilsOptics.ENTRANCE_Z, coilsOptics.SCREEN_Z, fOct, coilsOptics.KV, 84);
        const mOct = coilsOptics.sliceBundle(bOct, coilsOptics.SCREEN_Z, fOct).metrics;

        cachedTrio = {
          solenoid: { ring: rSol, bundle: bSol, metrics: mSol, focusZ },
          saddle: { ring: rSad, bundle: bSad, metrics: mSad },
          octupole: { ring: rOct, bundle: bOct, metrics: mOct }
        };
        bump();
      }
      snap = {
        act, coil: s.coilsCoil, shell: s.coilsShell,
        showMarker: s.coilsMarker,
        trioSolI, trioSadX, trioOctA, trioOctB,
        trio: cachedTrio, version, clock,
        onProject: positionTrioLabels
      };
      return snap;
    }

    if (act === 'solo') {
      const p = currentSoloParams();
      const coil = s.coilsCoil;
      const inShape = s.coilsChallenge ? 'ellipse' : shape;
      const key = [
        coil, inShape, ellAngle, ellAspect, s.coilsSliceZ.toFixed(2), s.coilsSliceMode, s.coilsShowSlice,
        p.effSolI.toFixed(3), s.coilsSolIron, p.effSadX.toFixed(3), p.effSadY.toFixed(3),
        p.cmdSadX.toFixed(3), s.coilsSadIron, p.octA.toFixed(3), p.octB.toFixed(3), s.coilsFourPole,
        s.coilsShell, s.coilsMarker
      ].join('|');

      if (key !== cachedSoloKey) {
        cachedSoloKey = key;
        const r0 = coil === 'solenoid' ? 1.08 : 1.22;
        const ring = coilsOptics.entranceRing(r0, inShape, ellAngle, ellAspect);
        let fieldFn, boreLimit = null;
        if (coil === 'solenoid') {
          fieldFn = (x, y, z, o) => coilsOptics.solenoidField(x, y, z, p.effSolI, s.coilsSolIron, o);
          if (s.coilsSolIron) boreLimit = (x, y, z) => Math.abs(z) <= 5.5 && Math.hypot(x, y) >= 1.58;
        } else if (coil === 'saddle') {
          fieldFn = (x, y, z, o) => coilsOptics.saddleField(x, y, z, p.effSadX, p.effSadY, o);
        } else {
          fieldFn = (x, y, z, o) => coilsOptics.octupoleField(x, y, z, p.octA, p.octB, o);
        }
        const bundle = coilsOptics.traceBundle(ring, coilsOptics.ENTRANCE_Z, coilsOptics.SCREEN_Z, fieldFn, coilsOptics.KV, 96, boreLimit);
        const slice = coilsOptics.sliceBundle(bundle, s.coilsSliceZ, fieldFn);
        const exitSlice = coilsOptics.sliceBundle(bundle, coilsOptics.SCREEN_Z, fieldFn);
        const focusZ = coil === 'solenoid' ? coilsOptics.findFocus(bundle) : null;

        // 鞍形套铁壳时算出“理想指令落点”用于 3D 蓝虚圈对比
        let cmdCenter = null;
        if (coil === 'saddle' && !s.coilsSadManual && s.coilsSadIron) {
          const cmdPt = scanOptics.trace(p.cmdSadX, 0, coilsOptics.KV);
          const scaleD = coilsOptics.SCREEN_Z / scanOptics.sample;
          cmdCenter = [cmdPt.x * scaleD, cmdPt.y * scaleD];
        }

        cachedSolo = { ring, bundle, slice, exitSlice, focusZ, fieldFn, cmdCenter };
        bump();
      }

      snap = {
        act, coil, shell: s.coilsShell,
        solIron: s.coilsSolIron, sadIron: s.coilsSadIron, fourPole: s.coilsFourPole,
        effSolI: p.effSolI, effSadX: p.effSadX, effSadY: p.effSadY, cmdSadX: p.cmdSadX,
        octA: p.octA, octB: p.octB,
        sliceMode: s.coilsSliceMode, sliceZ: s.coilsSliceZ, showSlice: s.coilsShowSlice,
        showMarker: s.coilsMarker, wf: p.wf, wfIdx: p.idx,
        solo: cachedSolo, version, clock
      };
      return snap;
    }

    // 第三幕「镜筒串联」
    const rows = 8;
    const t = ((stackPhase % 1) + 1) % 1;
    const fRow = t * rows, row = Math.min(rows - 1, Math.floor(fRow)), u = fRow - row;
    const stackIx = s.coilsStackScan ? 2.55 * (u * 2 - 1) : 0;
    const stackIy = s.coilsStackScan ? 2.10 * ((row + 0.5) / rows * 2 - 1) : 0;
    const key = [s.coilsStackFocus, s.coilsStackStigma, s.coilsStackScan, stackIx.toFixed(2), stackIy.toFixed(2), s.coilsShell].join('|');
    if (key !== cachedStackKey) {
      cachedStackKey = key;
      const res = coilsOptics.traceStack({
        focus: s.coilsStackFocus, stigma: s.coilsStackStigma, scan: s.coilsStackScan,
        ix: stackIx, iy: stackIy
      });
      if (s.coilsStackScan) {
        const m = res.sampleSlice.metrics;
        if (t < 0.02 || stackTrail.length > 140) stackTrail = [];
        stackTrail.push([m.cx, m.cy]);
      } else {
        stackTrail = [];
      }
      cachedStack = res;
      bump();
    }

    snap = {
      act, coil: s.coilsCoil, shell: s.coilsShell, showMarker: s.coilsMarker,
      stackFocus: s.coilsStackFocus, stackStigma: s.coilsStackStigma, stackScan: s.coilsStackScan,
      stackIx, stackIy, stackCal: cachedStack.cal,
      stack: cachedStack, stackTrail, stackProgress: t,
      version, clock
    };
    return snap;
  }

  // ---------- 绘制右侧 2D 截面显微镜（XY 横切 / XZ 纵切） ----------
  function drawSlice() {
    const cvs = $('#coilsSliceCanvas');
    if (!cvs || s.coilsAct !== 'solo' || !snap?.solo) return;
    const { ctx, w, h } = fitCanvas(cvs);
    const pal = themePal();
    const coil = s.coilsCoil;
    const mode = s.coilsSliceMode;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    if (mode === 'xy') {
      const cx = w * 0.5, cy = h * 0.5;
      const R = Math.min(w, h) * 0.415;
      const rMaxMm = coil === 'solenoid' ? 3.2 : 4.2;
      const pxPerMm = R / rMaxMm;

      // 坐标轴与标尺圆
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1;
      for (const f of [0.38, 0.72, 1.0]) {
        ctx.beginPath(); ctx.arc(cx, cy, R * f, 0, TAU); ctx.stroke();
      }
      ctx.strokeStyle = pal.axis;
      ctx.beginPath();
      ctx.moveTo(cx - R * 1.06, cy); ctx.lineTo(cx + R * 1.06, cy);
      ctx.moveTo(cx, cy - R * 1.06); ctx.lineTo(cx, cy + R * 1.06);
      ctx.stroke();

      // 外圈线圈解剖图式（明确画出铜线 ⊙/⊗ 与磁极 N/S！）
      const drawDotCross = (x, y, isOut, col, r = 6.2) => {
        ctx.save();
        ctx.fillStyle = pal.card;
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke();
        if (isOut) {
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TAU); ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(x - 3.3, y - 3.3); ctx.lineTo(x + 3.3, y + 3.3);
          ctx.moveTo(x + 3.3, y - 3.3); ctx.lineTo(x - 3.3, y + 3.3);
          ctx.stroke();
        }
        ctx.restore();
      };

      const ringR = R * 1.08;
      if (coil === 'solenoid') {
        // 外软铁壳圈（装极靴时画灰铁环）
        if (s.coilsSolIron) {
          ctx.strokeStyle = pal.steel;
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(cx, cy, Math.min(w, h) * 0.475, 0, TAU); ctx.stroke();
        }
        // 铜线绕圈切向流动箭头
        const sgn = Math.sign(snap.effSolI);
        ctx.strokeStyle = pal.copper;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 4]);
        ctx.beginPath(); ctx.arc(cx, cy, ringR, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        if (sgn !== 0) {
          for (let k = 0; k < 4; k++) {
            const a = k * Math.PI / 2 + 0.4;
            const ax = cx + ringR * Math.cos(a), ay = cy + ringR * Math.sin(a);
            const tx = -Math.sin(a) * sgn, ty = Math.cos(a) * sgn;
            drawArrowHead(ctx, ax, ay, tx, ty, pal.copper, 5.5);
          }
        }
      } else if (coil === 'saddle') {
        if (s.coilsSadIron) {
          ctx.strokeStyle = pal.warn;
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(cx, cy, Math.min(w, h) * 0.475, 0, TAU); ctx.stroke();
        }
        // X 鞍形（左右两片铜线弧，上下直边形成 ⊗ / ⊙ 断面）
        const sx = Math.sign(snap.effSadX);
        const sy = Math.sign(snap.effSadY);
        for (const a of [-0.55, 0, 0.55]) {
          drawDotCross(cx + ringR * Math.cos(a), cy + ringR * Math.sin(a), sx < 0, pal.copper, 5.4);
          drawDotCross(cx - ringR * Math.cos(a), cy + ringR * Math.sin(a), sx >= 0, pal.copper, 5.4);
        }
        if (Math.abs(snap.effSadY) > 0.05) {
          for (const a of [Math.PI / 2 - 0.35, Math.PI / 2 + 0.35]) {
            drawDotCross(cx + ringR * Math.cos(a), cy + ringR * Math.sin(a), sy >= 0, pal.enamel, 5.0);
            drawDotCross(cx + ringR * Math.cos(a), cy - ringR * Math.sin(a), sy < 0, pal.enamel, 5.0);
          }
        }
      } else {
        // 八极：标出 A 组（45° 铜）与 B 组（0°/90° 靛蓝）及 N/S 极性
        for (let k = 0; k < 8; k++) {
          const ang = k * Math.PI / 4;
          const isA = k % 2 === 1;
          const disabled = !isA && s.coilsFourPole;
          const grpI = isA ? snap.octA : snap.octB;
          const px = cx + ringR * Math.cos(ang), py = cy + ringR * Math.sin(ang);
          ctx.save();
          ctx.globalAlpha = disabled ? 0.22 : 1;
          ctx.fillStyle = isA ? pal.copper : pal.enamel;
          ctx.beginPath(); ctx.arc(px, py, 6.8, 0, TAU); ctx.fill();
          if (!disabled && Math.abs(grpI) > 0.05) {
            const idxInGrp = Math.floor(k / 2);
            const isN = (idxInGrp % 2 === 1) ? grpI > 0 : grpI < 0;
            ctx.fillStyle = '#091119';
            ctx.font = '700 8.5px var(--mono)';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(isN ? 'N' : 'S', px, py + 0.5);
          }
          ctx.restore();
        }
      }

      // Layer 2: 截面磁场 B
      const z = s.coilsSliceZ;
      const bTmp = [0, 0, 0];
      if (coil === 'solenoid') {
        const bCenter = coilsOptics.solenoidField(0, 0, z, snap.effSolI, s.coilsSolIron, [0, 0, 0]);
        const bzAbs = Math.abs(bCenter[2]);
        const into = bCenter[2] >= 0; // +z 朝纸面里 → ⊗
        const maxBz = s.coilsSolIron ? 0.18 : 0.05;
        const frac = clamp(bzAbs / maxBz, 0, 1);
        // 轴向 Bz 点阵（⊗ 进纸面 / ⊙ 出纸面）
        if (bzAbs > 0.0005) {
          for (let gy = -2; gy <= 2; gy++) for (let gx = -2; gx <= 2; gx++) {
            const rx = gx * 0.95, ry = gy * 0.95;
            if (Math.hypot(rx, ry) > rMaxMm * 0.86) continue;
            const sx = cx + rx * pxPerMm, sy = cy + ry * pxPerMm;
            const rr = 2.6 + 3.6 * Math.sqrt(frac);
            ctx.strokeStyle = pal.field;
            ctx.fillStyle = pal.field;
            ctx.globalAlpha = 0.28 + 0.52 * frac;
            ctx.lineWidth = 1.25;
            ctx.beginPath(); ctx.arc(sx, sy, rr, 0, TAU); ctx.stroke();
            if (into) {
              const d = rr * 0.52;
              ctx.beginPath(); ctx.moveTo(sx - d, sy - d); ctx.lineTo(sx + d, sy + d);
              ctx.moveTo(sx + d, sy - d); ctx.lineTo(sx - d, sy + d); ctx.stroke();
            } else {
              ctx.beginPath(); ctx.arc(sx, sy, rr * 0.36, 0, TAU); ctx.fill();
            }
          }
          ctx.globalAlpha = 1;
        }
        // 入口/出口径向边缘场 Br 箭头（让初学者一眼看懂入口为何给电子施加切向力！）
        for (let k = 0; k < 8; k++) {
          const a = k * Math.PI / 4;
          const rx = 1.65 * Math.cos(a), ry = 1.65 * Math.sin(a);
          coilsOptics.solenoidField(rx, ry, z, snap.effSolI, s.coilsSolIron, bTmp);
          const br = Math.hypot(bTmp[0], bTmp[1]);
          if (br > 0.0025) {
            const len = clamp(br / 0.045, 0.25, 1) * 18;
            const ux = bTmp[0] / br, uy = bTmp[1] / br;
            const x0 = cx + rx * pxPerMm, y0 = cy + ry * pxPerMm;
            drawVector(ctx, x0, y0, x0 + ux * len, y0 + uy * len, pal.field, 0.78, 1.5);
          }
        }
      } else if (coil === 'saddle') {
        coilsOptics.saddleField(0, 0, z, snap.effSadX, snap.effSadY, bTmp);
        const bm = Math.hypot(bTmp[0], bTmp[1]);
        if (bm > 1e-5) {
          const ux = bTmp[0] / bm, uy = bTmp[1] / bm;
          const px = -uy, py = ux;
          const alpha = clamp(0.28 + bm / 0.008 * 0.65, 0.28, 0.9);
          for (let j = -3; j <= 3; j++) {
            const off = j * R * 0.26;
            const half = Math.sqrt(Math.max(0, R * R * 0.88 - off * off));
            if (half < 10) continue;
            const x0 = cx + px * off - ux * half, y0 = cy + py * off - uy * half;
            const x1 = cx + px * off + ux * half, y1 = cy + py * off + uy * half;
            drawVector(ctx, x0, y0, x1, y1, pal.field, alpha, 1.45);
          }
        }
      } else {
        // 八极四叶草双曲流线 + 矢量箭头（在屏面查看时仍保留淡色 z=0 极区磁场方向提示）
        const gMag = Math.hypot(snap.octA, snap.octB);
        if (gMag > 0.02) {
          const phi = 0.5 * Math.atan2(snap.octB, snap.octA);
          const gZ = Math.exp(-Math.pow(z / coilsOptics.OCT_SIGMA, 2));
          const fieldZ = gZ > 0.14 ? z : 0;
          const alpha = gZ > 0.14 ? clamp(0.26 + gMag * gZ * 0.72, 0.22, 0.9) : clamp(0.18 + gMag * 0.2, 0.18, 0.34);
          ctx.strokeStyle = pal.field;
          ctx.lineWidth = 1.35;
          ctx.globalAlpha = alpha;
          for (let q = 0; q < 4; q++) {
            const ang = phi + q * Math.PI / 2;
            for (const r0 of [0.95, 1.75, 2.55]) {
              const trace = (dir) => {
                const pts = [];
                let x = r0 * Math.cos(ang), y = r0 * Math.sin(ang);
                for (let i = 0; i < 36; i++) {
                  pts.push([x, y]);
                  coilsOptics.octupoleField(x, y, fieldZ, snap.octA, snap.octB, bTmp);
                  const bm = Math.hypot(bTmp[0], bTmp[1]);
                  if (bm < 1e-8) break;
                  x += bTmp[0] / bm * 0.18 * dir;
                  y += bTmp[1] / bm * 0.18 * dir;
                  if (Math.hypot(x, y) > rMaxMm * 0.96) break;
                }
                return pts;
              };
              const full = trace(-1).reverse().concat(trace(1).slice(1));
              if (full.length < 3) continue;
              ctx.beginPath();
              full.forEach((p, idx) => {
                const sx = cx + p[0] * pxPerMm, sy = cy + p[1] * pxPerMm;
                if (idx === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
              });
              ctx.stroke();
              const mid = Math.floor(full.length * 0.5);
              const p0 = full[Math.max(0, mid - 1)], p1 = full[Math.min(full.length - 1, mid + 1)];
              drawArrowHead(ctx, cx + full[mid][0] * pxPerMm, cy + full[mid][1] * pxPerMm, p1[0] - p0[0], p1[1] - p0[1], pal.field, 4.6);
            }
          }
          ctx.globalAlpha = 1;
        }
      }

      // Layer 3: 虚线入口对照 + 实线当前截面束斑
      const ent = snap.solo.ring;
      ctx.save();
      ctx.strokeStyle = pal.ghost;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ent.forEach((p, i) => {
        const sx = cx + p[0] * pxPerMm, sy = cy + p[1] * pxPerMm;
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      });
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      const cur = snap.solo.slice.points;
      const forces = snap.solo.slice.forces;
      ctx.save();
      ctx.fillStyle = pal.beamFill;
      ctx.strokeStyle = pal.beam;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      cur.forEach((p, i) => {
        const sx = cx + p[0] * pxPerMm, sy = cy + p[1] * pxPerMm;
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Layer 4: 电子环各点受力箭头 F（珊瑚红）+ 12 点钟白金标记珠
      let maxF = 0;
      for (const f of forces) maxF = Math.max(maxF, Math.hypot(f[0], f[1]));
      for (let k = 0; k < cur.length; k++) {
        const sx = cx + cur[k][0] * pxPerMm, sy = cy + cur[k][1] * pxPerMm;
        if (maxF > 1e-4 && k % (cur.length === 12 ? 1 : 1) === 0) {
          const fm = Math.hypot(forces[k][0], forces[k][1]);
          if (fm > maxF * 0.08 && (coil !== 'saddle' || k % 2 === 0)) {
            const len = clamp(fm / Math.max(maxF, 25), 0.25, 1) * 20;
            drawVector(ctx, sx, sy, sx + forces[k][0] / fm * len, sy + forces[k][1] / fm * len, pal.force, 0.92, 1.8);
          }
        }
        const isMark = k === 0 && s.coilsMarker;
        ctx.fillStyle = isMark ? pal.marker : pal.beam;
        ctx.beginPath();
        ctx.arc(sx, sy, isMark ? 4.4 : 2.3, 0, TAU);
        ctx.fill();
        if (isMark) {
          ctx.strokeStyle = pal.bg; ctx.lineWidth = 1.3; ctx.stroke();
        }
      }

      // 坐标轴字母
      ctx.fillStyle = pal.sub;
      ctx.font = '600 10px var(--mono)';
      ctx.textAlign = 'right'; ctx.fillText('+X', cx + R * 1.06, cy - 4);
      ctx.textAlign = 'left'; ctx.fillText('+Y', cx + 5, cy + R * 1.04);
    } else {
      // XZ 纵切剖面（直观展示极靴聚磁 & 整条束路从上到下变化）
      const padX = 18, padY = 14;
      const plotW = w - padX * 2, plotH = h - padY * 2;
      const xRange = 10.5, zMin = coilsOptics.ENTRANCE_Z, zMax = coilsOptics.SCREEN_Z;
      const toX = x => padX + (x + xRange) / (2 * xRange) * plotW;
      const toY = z => padY + (z - zMin) / (zMax - zMin) * plotH;

      // 光轴虚线
      ctx.strokeStyle = pal.axis;
      ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(toX(0), padY); ctx.lineTo(toX(0), h - padY); ctx.stroke();
      ctx.setLineDash([]);

      // 线圈侧壁示意（螺线管画出极靴与铜线截面；鞍形画出左右直边；八极画出左右磁极）
      if (coil === 'solenoid') {
        if (s.coilsSolIron) {
          ctx.fillStyle = s.light ? 'rgba(92,114,134,0.22)' : 'rgba(130,158,184,0.22)';
          ctx.strokeStyle = pal.steel; ctx.lineWidth = 1.3;
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(toX(side * 1.6), toY(-5.6));
            ctx.lineTo(toX(side * 10), toY(-5.6));
            ctx.lineTo(toX(side * 10), toY(5.6));
            ctx.lineTo(toX(side * 1.6), toY(5.6));
            ctx.lineTo(toX(side * 1.6), toY(1.25));
            ctx.lineTo(toX(side * 3.8), toY(2.4));
            ctx.lineTo(toX(side * 3.8), toY(4.0));
            ctx.lineTo(toX(side * 8.9), toY(4.0));
            ctx.lineTo(toX(side * 8.9), toY(-4.0));
            ctx.lineTo(toX(side * 3.8), toY(-4.0));
            ctx.lineTo(toX(side * 3.8), toY(-2.4));
            ctx.lineTo(toX(side * 1.6), toY(-1.25));
            ctx.closePath(); ctx.fill(); ctx.stroke();
          }
        }
        ctx.fillStyle = s.light ? 'rgba(196,91,24,0.22)' : 'rgba(242,146,76,0.24)';
        ctx.strokeStyle = pal.copper; ctx.lineWidth = 1.2;
        for (const side of [-1, 1]) {
          const x0 = toX(side * 4.3), x1 = toX(side * 8.5);
          ctx.fillRect(Math.min(x0, x1), toY(-3.6), Math.abs(x1 - x0), toY(3.6) - toY(-3.6));
          ctx.strokeRect(Math.min(x0, x1), toY(-3.6), Math.abs(x1 - x0), toY(3.6) - toY(-3.6));
        }
        const paths = coilsFieldLines(s.coilsSolIron).flat();
        ctx.strokeStyle = pal.field; ctx.lineWidth = 1.25;
        for (const side of [-1, 1]) {
          for (const { points: raw, outside } of paths) {
            ctx.globalAlpha = outside ? 0.12 : 0.72;
            ctx.beginPath();
            raw.forEach((p, idx) => {
              const sx = toX(side * p[0]), sy = toY(p[1]);
              if (idx === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
            });
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
      } else {
        const hw = coil === 'saddle' ? 6.5 : 3.25;
        const hz = coil === 'saddle' ? 5.2 : 3.3;
        ctx.fillStyle = s.light ? 'rgba(196,91,24,0.18)' : 'rgba(242,146,76,0.22)';
        ctx.strokeStyle = pal.copper; ctx.lineWidth = 1.2;
        for (const side of [-1, 1]) {
          const x0 = toX(side * hw), x1 = toX(side * (hw + 1.8));
          ctx.fillRect(Math.min(x0, x1), toY(-hz), Math.abs(x1 - x0), toY(hz) - toY(-hz));
          ctx.strokeRect(Math.min(x0, x1), toY(-hz), Math.abs(x1 - x0), toY(hz) - toY(-hz));
        }
      }

      // 轨迹投影到 XZ 平面
      const bundle = snap.solo.bundle;
      for (let k = 0; k < bundle.length; k++) {
        const ray = bundle[k];
        ctx.strokeStyle = k === 0 && s.coilsMarker ? pal.marker : pal.beam;
        ctx.lineWidth = k === 0 && s.coilsMarker ? 2.0 : 1.15;
        ctx.globalAlpha = k === 0 && s.coilsMarker ? 0.96 : 0.56;
        ctx.beginPath();
        for (let i = 0; i < ray.count; i++) {
          const sx = toX(ray.pts[i * 3]), sy = toY(ray.pts[i * 3 + 2]);
          if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 当前切面高度水平提示线
      const yCur = toY(s.coilsSliceZ);
      ctx.strokeStyle = pal.field;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(padX, yCur); ctx.lineTo(w - padX, yCur); ctx.stroke();
      ctx.setLineDash([]);
    }

    // 更新切面解读短句
    const cap = $('#coilsSliceCap');
    if (cap) {
      const z = s.coilsSliceZ;
      if (coil === 'solenoid') {
        if (!s.coilsSolIron) cap.textContent = '拆掉极靴：磁场松散外漏，电子只略微偏转';
        else if (Math.abs(snap.effSolI) < 0.08) cap.textContent = '零电流：无磁场，电子束原样直飞';
        else if (z < -1.8) cap.textContent = '① 入口区：径向场 Br 先推着电子绕轴旋转';
        else if (z <= 1.8) cap.textContent = '② 极靴窄缝：强轴向场 Bz 把转动的电子拉向圆心';
        else if (snap.solo.focusZ && Math.abs(z - snap.solo.focusZ) < 1.3) cap.textContent = '③ 焦点附近：整环电子拧聚成一个极细圆点';
        else cap.textContent = '③ 出口区：旋转刹住，电子带着向心速度一路汇焦';
      } else if (coil === 'saddle') {
        cap.textContent = Math.abs(snap.effSadX) + Math.abs(snap.effSadY) < 0.06
          ? '零电流：束斑停在光轴中心'
          : '横切磁场 B 与受力 F 恒成 90°：整团平移、大小不变';
      } else {
        cap.textContent = s.coilsFourPole
          ? '仅 A 组 4 极：压拉轴锁死在 0°/90°，无法旋转'
          : '四叶草鞍形场：一轴往里挤、垂直轴往外拉';
      }
    }
  }

  function drawArrowHead(ctx, x, y, dx, dy, color, size = 5) {
    const m = Math.hypot(dx, dy);
    if (m < 1e-6) return;
    const ux = dx / m, uy = dy / m;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + ux * size * 0.6, y + uy * size * 0.6);
    ctx.lineTo(x - ux * size * 0.7 - uy * size * 0.48, y - uy * size * 0.7 + ux * size * 0.48);
    ctx.lineTo(x - ux * size * 0.7 + uy * size * 0.48, y - uy * size * 0.7 - ux * size * 0.48);
    ctx.closePath();
    ctx.fill();
  }

  function drawVector(ctx, x0, y0, x1, y1, color, alpha = 0.9, width = 1.6) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    drawArrowHead(ctx, x1, y1, x1 - x0, y1 - y0, color, 4.8);
    ctx.restore();
  }

  // ---------- 合成 SEM 纳米微球图像（受实际束斑 (rMajor, rMinor, angle) 实时卷积） ----------
  function drawParticleSwatch(ctx, x0, y0, sizeW, sizeH, metrics, options = {}) {
    const { darkBg = true, staticOnly = false, scanProgress = 1 } = options;
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y0, sizeW, sizeH); ctx.clip();
    ctx.fillStyle = darkBg ? '#0a121a' : '#101b24';
    ctx.fillRect(x0, y0, sizeW, sizeH);

    // 扫描关闭（镜筒串联第 0 步）：整屏漆黑，只有中心一个微弱发光静态点
    if (staticOnly) {
      const cx = x0 + sizeW * 0.5, cy = y0 + sizeH * 0.5;
      const rx = clamp(metrics.rMajor * 24, 3.5, sizeW * 0.34);
      const ry = clamp(metrics.rMinor * 24, 3.5, sizeH * 0.34);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(metrics.angleDeg * Math.PI / 180);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(rx, ry) * 1.4);
      grad.addColorStop(0, 'rgba(255,212,135,0.95)');
      grad.addColorStop(0.55, 'rgba(255,172,78,0.45)');
      grad.addColorStop(1, 'rgba(255,172,78,0)');
      ctx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, Math.max(rx, ry) * 1.4, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(232,241,248,0.82)';
      ctx.font = '500 11px -apple-system,PingFang SC,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('光束静止在中心，无法拼图', x0 + sizeW * 0.5, y0 + sizeH - 12);
      ctx.restore();
      return;
    }

    // 束斑模糊核：长短半轴直接取物理束斑比例，带出真实拉丝/散焦效果
    const blurMaj = clamp(metrics.rMajor * 26, 0.8, 30);
    const blurMin = clamp(metrics.rMinor * 26, 0.8, 30);
    const ang = metrics.angleDeg * Math.PI / 180;
    const isSharp = blurMaj < 4.5 && metrics.roundness > 0.82;

    // 背景微弱基底纹理
    const bgG = ctx.createRadialGradient(x0 + sizeW * 0.5, y0 + sizeH * 0.5, 4, x0 + sizeW * 0.5, y0 + sizeH * 0.5, sizeW * 0.72);
    bgG.addColorStop(0, '#182634');
    bgG.addColorStop(1, '#0c151e');
    ctx.fillStyle = bgG;
    ctx.fillRect(x0, y0, sizeW, sizeH);

    // 逐颗渲染受椭圆束斑卷积后的微球（高斯近似：半径 ⊕ 束斑主轴）
    for (const [px, py, pr] of PARTICLES) {
      const cx = x0 + px * sizeW, cy = y0 + py * sizeH;
      const baseR = pr * Math.min(sizeW, sizeH);
      const effA = Math.hypot(baseR, blurMaj * 1.15);
      const effB = Math.hypot(baseR, blurMin * 1.15);
      const peak = clamp((baseR * baseR) / (effA * effB), 0.16, 1);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.scale(effA / Math.max(effA, effB), effB / Math.max(effA, effB));
      const rMax = Math.max(effA, effB);
      const g = ctx.createRadialGradient(-rMax * 0.18, -rMax * 0.18, rMax * 0.08, 0, 0, rMax);
      const hi = Math.round(165 + 88 * peak);
      const mid = Math.round(92 + 125 * peak);
      g.addColorStop(0, `rgba(${hi},${hi + 2},${Math.min(255, hi + 6)},${(0.45 + 0.55 * peak).toFixed(2)})`);
      g.addColorStop(isSharp ? 0.68 : 0.5, `rgba(${mid},${mid + 5},${mid + 12},${(0.32 + 0.58 * peak).toFixed(2)})`);
      g.addColorStop(isSharp ? 0.88 : 0.78, `rgba(210,224,238,${(0.18 * peak).toFixed(2)})`);
      g.addColorStop(1, 'rgba(20,34,48,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, rMax, 0, TAU); ctx.fill();
      ctx.restore();
    }

    // 逐行扫描前沿线（镜筒串联扫描中）
    if (scanProgress < 0.999) {
      const rows = 8;
      const row = Math.min(rows - 1, Math.floor(scanProgress * rows));
      const u = scanProgress * rows - row;
      const yRow = y0 + (row + 0.5) / rows * sizeH;
      const xCur = x0 + u * sizeW;
      // 尚未刷到的微弱暗幕（保留上一帧残影感）
      ctx.fillStyle = 'rgba(7,13,20,0.44)';
      ctx.fillRect(x0, yRow + sizeH / rows * 0.5, sizeW, sizeH);
      ctx.fillRect(xCur, yRow - sizeH / rows * 0.5, sizeW - (xCur - x0), sizeH / rows);
      // 亮点扫描头
      ctx.fillStyle = '#ffcb74';
      ctx.beginPath(); ctx.arc(xCur, yRow, 3.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,203,116,0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0, yRow); ctx.lineTo(xCur, yRow); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- 绘制底部波形/电感响应卡（及八极调圆挑战） ----------
  function drawWave() {
    const cvs = $('#coilsWaveCanvas');
    if (!cvs || s.coilsAct !== 'solo' || !snap?.wf) return;
    const { ctx, w, h } = fitCanvas(cvs);
    const pal = themePal();
    const coil = s.coilsCoil;
    const wf = snap.wf;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    // 八极「10 秒亲手消像散」挑战视图
    if (coil === 'octupole' && s.coilsChallenge) {
      const m = snap.solo.exitSlice.metrics;
      const pct = Math.round(m.roundness * 100);
      const solved = pct >= 96;
      const imgSize = Math.min(h - 14, Math.round(w * 0.48));
      drawParticleSwatch(ctx, 7, Math.round((h - imgSize) * 0.5), imgSize, imgSize, {
        rMajor: (m.rMajor - 0.85) * 0.42 + 0.08,
        rMinor: (m.rMinor - 0.85) * 0.42 + 0.08,
        angleDeg: m.angleDeg,
        roundness: m.roundness
      });
      ctx.strokeStyle = solved ? pal.ok : pal.axis;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(7.5, Math.round((h - imgSize) * 0.5) + 0.5, imgSize - 1, imgSize - 1);

      const rx = imgSize + 18, rw = w - rx - 8;
      ctx.fillStyle = pal.sub;
      ctx.font = '500 10.5px -apple-system,PingFang SC,sans-serif';
      ctx.textAlign = 'left';
      const chal = coilsOptics.CHALLENGES[s.coilsChalIdx % coilsOptics.CHALLENGES.length];
      ctx.fillText('目标：把 ' + chal.name + ' 捏圆', rx, 20);

      ctx.fillStyle = solved ? pal.ok : pal.beam;
      ctx.font = '700 26px var(--mono)';
      ctx.fillText(pct + '%', rx, 52);

      // 进度条
      const by = 62;
      ctx.fillStyle = pal.grid;
      ctx.fillRect(rx, by, rw, 6);
      ctx.fillStyle = solved ? pal.ok : pal.beam;
      ctx.fillRect(rx, by, rw * clamp(m.roundness, 0, 1), 6);

      ctx.fillStyle = solved ? pal.ok : s.coilsFourPole ? pal.warn : pal.sub;
      ctx.font = '500 10.5px -apple-system,PingFang SC,sans-serif';
      const tip = solved
        ? '✓ 颗粒已锐利正圆！'
        : s.coilsFourPole
          ? '仅 4 极锁死，救不回斜椭圆！'
          : '调 Stig X 与 Y 凑到 ≥96%';
      ctx.fillText(tip, rx, 86);
      return;
    }

    // 八极常规视图：双路 DC 柱 + 压拉角罗盘
    if (coil === 'octupole') {
      const midX = Math.round(w * 0.56);
      const drawBar = (y, label, val, col, disabled) => {
        ctx.save();
        ctx.globalAlpha = disabled ? 0.35 : 1;
        ctx.fillStyle = pal.sub;
        ctx.font = '500 11px -apple-system,PingFang SC,sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(label, 10, y - 5);
        ctx.fillStyle = col;
        ctx.font = '600 11px var(--mono)';
        ctx.textAlign = 'right';
        ctx.fillText(disabled ? '已关闭' : (val >= 0 ? '+' : '') + val.toFixed(2) + ' A', midX - 8, y - 5);
        const bx = 10, bw = midX - 18, zero = bx + bw * 0.5;
        ctx.fillStyle = pal.grid;
        ctx.fillRect(bx, y, bw, 8);
        ctx.fillStyle = pal.axis;
        ctx.fillRect(zero - 0.5, y - 2, 1, 12);
        const fillW = clamp(val / 1.2, -1, 1) * (bw * 0.5);
        ctx.fillStyle = col;
        ctx.fillRect(fillW >= 0 ? zero : zero + fillW, y, Math.abs(fillW), 8);
        ctx.restore();
      };
      drawBar(32, 'A 组 (0°/90° 铜)', snap.octA, pal.copper, false);
      drawBar(74, 'B 组 (45°/135° 蓝)', snap.octB, pal.enamel, s.coilsFourPole);

      // 右侧压拉轴角度罗盘
      const cx = midX + (w - midX) * 0.5, cy = h * 0.52, r = Math.min(w - midX, h) * 0.35;
      ctx.strokeStyle = pal.axis; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
      ctx.strokeStyle = pal.grid;
      ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke();
      const g = Math.hypot(snap.octA, snap.octB);
      if (g > 0.03) {
        // 拉伸轴与压缩轴正交标示
        const phi = 0.5 * Math.atan2(snap.octB, snap.octA);
        const pullA = phi, pushA = phi + Math.PI / 2;
        ctx.strokeStyle = pal.force; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - Math.cos(pullA) * r * 0.85, cy - Math.sin(pullA) * r * 0.85);
        ctx.lineTo(cx + Math.cos(pullA) * r * 0.85, cy + Math.sin(pullA) * r * 0.85);
        ctx.stroke();
        ctx.strokeStyle = pal.field; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - Math.cos(pushA) * r * 0.55, cy - Math.sin(pushA) * r * 0.55);
        ctx.lineTo(cx + Math.cos(pushA) * r * 0.55, cy + Math.sin(pushA) * r * 0.55);
        ctx.stroke();
      }
      ctx.fillStyle = s.coilsFourPole ? pal.warn : pal.sub;
      ctx.font = '600 9.5px var(--mono)';
      ctx.textAlign = 'center';
      ctx.fillText(s.coilsFourPole ? '轴锁死 0°' : '全向可转', cx, cy + r + 12);
      return;
    }

    // 螺线管 / 鞍形：示波器（虚线指令电流 vs 实线实际线圈电流）
    const padL = 28, padR = 10, padT = 16, padB = 18;
    const pw = w - padL - padR, ph = h - padT - padB;
    const maxA = coil === 'solenoid' ? 3.2 : 3.0;
    const toX = i => padL + i / (wf.N - 1) * pw;
    const toY = v => padT + (1 - (v + maxA) / (2 * maxA)) * ph;

    // 网格与零线
    ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT); ctx.lineTo(w - padR, padT);
    ctx.moveTo(padL, padT + ph); ctx.lineTo(w - padR, padT + ph);
    ctx.stroke();
    ctx.strokeStyle = pal.axis;
    ctx.beginPath(); ctx.moveTo(padL, toY(0)); ctx.lineTo(w - padR, toY(0)); ctx.stroke();

    // 破坏实验时淡红填充滞后差值面积
    const sabotageOn = (coil === 'solenoid' && s.coilsSolAc) || (coil === 'saddle' && s.coilsSadIron && !s.coilsSadManual);
    if (sabotageOn) {
      ctx.fillStyle = s.light ? 'rgba(196,66,26,0.14)' : 'rgba(255,132,89,0.18)';
      ctx.beginPath();
      for (let i = 0; i < wf.N; i++) {
        if (i === 0) ctx.moveTo(toX(i), toY(wf.cmd[i])); else ctx.lineTo(toX(i), toY(wf.cmd[i]));
      }
      for (let i = wf.N - 1; i >= 0; i--) ctx.lineTo(toX(i), toY(wf.act[i]));
      ctx.closePath();
      ctx.fill();
    }

    // 虚线指令波
    ctx.strokeStyle = pal.cmd;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    for (let i = 0; i < wf.N; i++) {
      if (i === 0) ctx.moveTo(toX(i), toY(wf.cmd[i])); else ctx.lineTo(toX(i), toY(wf.cmd[i]));
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // 实线实际电流
    ctx.strokeStyle = sabotageOn ? pal.warn : pal.copper;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    for (let i = 0; i < wf.N; i++) {
      if (i === 0) ctx.moveTo(toX(i), toY(wf.act[i])); else ctx.lineTo(toX(i), toY(wf.act[i]));
    }
    ctx.stroke();

    // 实时播放光标
    const cx = toX(snap.wfIdx);
    const cyAct = toY(wf.act[snap.wfIdx]);
    ctx.strokeStyle = pal.axis; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx, padT); ctx.lineTo(cx, padT + ph); ctx.stroke();
    ctx.fillStyle = sabotageOn ? pal.warn : pal.copper;
    ctx.beginPath(); ctx.arc(cx, cyAct, 3.6, 0, TAU); ctx.fill();

    // 坐标刻度与图例
    ctx.fillStyle = pal.sub;
    ctx.font = '500 9.5px var(--mono)';
    ctx.textAlign = 'right';
    ctx.fillText('+' + maxA.toFixed(0) + 'A', padL - 4, padT + 4);
    ctx.fillText('0', padL - 4, toY(0) + 3);
    ctx.fillText('-' + maxA.toFixed(0) + 'A', padL - 4, padT + ph + 3);

    ctx.textAlign = 'left';
    ctx.fillStyle = pal.cmd;
    ctx.fillText('--- 指令', padL + 2, h - 4);
    ctx.fillStyle = sabotageOn ? pal.warn : pal.copper;
    ctx.fillText('━ 实际电流', padL + 56, h - 4);
    ctx.textAlign = 'right';
    ctx.fillStyle = pal.sub;
    ctx.fillText(wf.periodUs >= 500 ? (wf.periodUs / 1000).toFixed(1) + ' ms' : wf.periodUs + ' µs/行', w - padR, h - 4);
  }

  // ---------- 第三幕「镜筒串联」右侧实时成像屏 ----------
  function drawStack() {
    const cvs = $('#coilsStackCanvas');
    if (!cvs || s.coilsAct !== 'stack' || !snap?.stack) return;
    const { ctx, w, h } = fitCanvas(cvs);
    const pal = themePal();
    const m = snap.stack.sampleSlice.metrics;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    drawParticleSwatch(ctx, 0, 0, w, h, m, {
      staticOnly: !s.coilsStackScan,
      scanProgress: snap.stackProgress
    });

    // 右上角内嵌：样品处实时束斑形状微窗
    const box = 54, bx = w - box - 8, by = 8;
    ctx.fillStyle = 'rgba(10,18,26,0.82)';
    ctx.strokeStyle = 'rgba(145,178,204,0.45)';
    ctx.lineWidth = 1;
    ctx.fillRect(bx, by, box, box);
    ctx.strokeRect(bx + 0.5, by + 0.5, box - 1, box - 1);
    const sx = bx + box * 0.5, sy = by + box * 0.5;
    const sc = (box * 0.37) / 1.25;
    const pts = snap.stack.sampleSlice.points;
    ctx.fillStyle = 'rgba(255,184,92,0.28)';
    ctx.strokeStyle = '#ffbe66';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    pts.forEach((p, i) => {
      const px = sx + (p[0] - m.cx) * sc, py = sy + (p[1] - m.cy) * sc;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(220,234,245,0.78)';
    ctx.font = '500 9px -apple-system,PingFang SC,sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('实时束斑', bx + 4, by + 11);
  }

  // ---------- 定位三台同框底部可点浮签 ----------
  function positionTrioLabels(proj) {
    projTrio = proj;
    const bar = $('#coilsTrioBar');
    if (!bar || s.coilsAct !== 'trio') return;
    const w = $('#stage').clientWidth;
    if (w < 760) {
      bar.classList.add('docked');
      for (const key of ['solenoid', 'saddle', 'octupole']) {
        const chip = bar.querySelector('[data-pick="' + key + '"]');
        if (chip) chip.style.left = '';
      }
      return;
    }
    bar.classList.remove('docked');
    for (const key of ['solenoid', 'saddle', 'octupole']) {
      const chip = bar.querySelector('[data-pick="' + key + '"]');
      if (chip && proj[key]) {
        const clampedX = clamp(proj[key].x, 96, w - 96);
        chip.style.left = clampedX.toFixed(1) + 'px';
      }
    }
  }

  // ---------- 刷新侧栏读数与按钮状态 ----------
  function syncUI() {
    if (s.mode !== 'coils') return;
    document.body.dataset.coilsAct = s.coilsAct;
    document.body.dataset.coilsCoil = s.coilsCoil;

    // 顶左三幕按钮
    $$('[data-coils-act]').forEach(b => pressed(b, b.dataset.coilsAct === s.coilsAct));
    // 三线圈选择
    $$('[data-coils-coil]').forEach(b => pressed(b, b.dataset.coilsCoil === s.coilsCoil));
    // 外观三态
    $$('[data-coils-shell]').forEach(b => pressed(b, b.dataset.coilsShell === s.coilsShell));
    // 入射束形状
    $$('[data-coils-beam]').forEach(b => pressed(b, b.dataset.coilsBeam === s.coilsBeam));
    // 切片方向
    $$('[data-coils-slice]').forEach(b => pressed(b, b.dataset.coilsSlice === s.coilsSliceMode));
    // 鞍形模式
    $$('[data-coils-sad]').forEach(b => pressed(b, (b.dataset.coilsSad === 'manual') === s.coilsSadManual));

    // 图层与破坏实验开关
    pressed($('#coilsFieldBtn'), s.field);
    pressed($('#coilsBeamBtn'), s.beam);
    pressed($('#coilsMarkerBtn'), s.coilsMarker);
    pressed($('#coilsSliceShowBtn'), s.coilsShowSlice);
    pressed($('#coilsNotesBtn'), s.notes);
    pressed($('#coilsRevBtn'), s.coilsReverse);
    pressed($('#coilsSolIronBtn'), s.coilsSolIron);
    pressed($('#coilsSolAcBtn'), s.coilsSolAc);
    pressed($('#coilsSadIronBtn'), s.coilsSadIron);
    pressed($('#coilsFourPoleBtn'), s.coilsFourPole);
    pressed($('#coilsChallengeBtn'), s.coilsChallenge);

    pressed($('#coilsStackFocusBtn'), s.coilsStackFocus);
    pressed($('#coilsStackStigBtn'), s.coilsStackStigma);
    pressed($('#coilsStackScanBtn'), s.coilsStackScan);

    // 控制项显隐（严格隐藏无关滑块）
    const isTrio = s.coilsAct === 'trio';
    const isSolo = s.coilsAct === 'solo';
    const isStack = s.coilsAct === 'stack';
    const showRange = (id, show) => { const el = $('#' + id)?.parentNode; if (el) el.hidden = !show; };
    showRange('coilsDrive', isTrio);
    showRange('coilsSolI', isSolo && s.coilsCoil === 'solenoid');
    showRange('coilsSadX', isSolo && s.coilsCoil === 'saddle' && s.coilsSadManual);
    showRange('coilsSadY', isSolo && s.coilsCoil === 'saddle' && s.coilsSadManual);
    showRange('coilsOctA', isSolo && s.coilsCoil === 'octupole');
    showRange('coilsOctB', isSolo && s.coilsCoil === 'octupole' && !s.coilsFourPole);

    $('#coilsSliceZ').value = s.coilsSliceZ;
    $('#coilsSliceZ').style.setProperty('--fill', ((s.coilsSliceZ - coilsOptics.ENTRANCE_Z) / (coilsOptics.SCREEN_Z - coilsOptics.ENTRANCE_Z) * 100).toFixed(1) + '%');
    $('#coilsSliceZOut').textContent = 'z = ' + (s.coilsSliceZ >= 0 ? '+' : '') + s.coilsSliceZ.toFixed(1) + ' mm';
    $('#coilsSliceZRow').hidden = s.coilsSliceMode !== 'xy';
    $('#coilsChallengeNext').hidden = !(isSolo && s.coilsCoil === 'octupole' && s.coilsChallenge);

    if (!snap) return;

    // 副标题随三幕动态提示
    const sub = $('#subtitle');
    if (sub) {
      sub.textContent = isTrio ? '三台同框 · 同一束电子环穿过三种绕法'
        : isStack ? '镜筒串联 · 聚焦 → 消像散 → 扫描合体成像'
        : s.coilsCoil === 'solenoid' ? '单台解剖 · 螺线管（聚光 / 物镜）'
        : s.coilsCoil === 'saddle' ? '单台解剖 · 鞍形线圈（扫描偏转）'
        : '单台解剖 · 八极线圈（消像散器）';
    }

    // 第一幕底部三枚浮签与侧栏速览读数
    if (isTrio && snap.trio) {
      const ms = snap.trio.solenoid.metrics;
      const md = snap.trio.saddle.metrics;
      const mo = snap.trio.octupole.metrics;
      const setChip = (k, detail) => {
        const el = $('#coilsTrioBar [data-pick="' + k + '"] small');
        if (el) el.textContent = detail;
      };
      setChip('solenoid', snap.trio.solenoid.focusZ
        ? '聚焦 z=' + snap.trio.solenoid.focusZ.toFixed(1) + 'mm · 旋 ' + (ms.rotDeg >= 0 ? '+' : '') + ms.rotDeg.toFixed(0) + '°'
        : '零励磁 · 直通');
      setChip('saddle', '整团平移 ' + md.shiftMm.toFixed(2) + ' mm · 圆度 ' + Math.round(md.roundness * 100) + '%');
      setChip('octupole', '圆度 ' + Math.round(mo.roundness * 100) + '% · 一侧压扁垂直拉长');
    }

    // 第二幕：波形卡片标题与读数区
    if (isSolo && snap.solo) {
      const m = snap.solo.exitSlice.metrics;
      const wf = snap.wf;
      $('#coilsWaveTitle').textContent = (s.coilsCoil === 'octupole' && s.coilsChallenge)
        ? '10 秒实战 · 亲手消像散'
        : '驱动电流与响应';
      $('#coilsWaveTag').textContent = (s.coilsCoil === 'octupole' && s.coilsChallenge)
        ? '圆度 ≥ 96% 通关'
        : wf.modeTag;
      $('#coilsWaveNote').textContent = (s.coilsCoil === 'octupole' && s.coilsChallenge)
        ? (s.coilsFourPole ? '试试打开「关 B 组」与关闭它的区别：4 极锁死在 0°/90°。' : 'A 组管横竖、B 组管斜向，两路配合把椭圆捏成正圆。')
        : wf.note;

      const r1k = $('#coilsR1K'), r1v = $('#coilsR1V');
      const r2k = $('#coilsR2K'), r2v = $('#coilsR2V');
      const r3k = $('#coilsR3K'), r3v = $('#coilsR3V');
      const note = $('#coilsReadNote');

      if (s.coilsCoil === 'solenoid') {
        const b0 = coilsOptics.solenoidField(0, 0, 0, snap.effSolI, s.coilsSolIron, [0, 0, 0]);
        const sm = snap.solo.slice.metrics;
        r1k.textContent = '中心轴向场 B₀';
        r1v.textContent = (b0[2] * 1000).toFixed(1) + ' mT';
        r2k.textContent = '焦点位置';
        r2v.textContent = snap.solo.focusZ ? 'z = ' + snap.solo.focusZ.toFixed(2) + ' mm' : (s.coilsSolIron ? '未在屏内汇焦' : '无极靴·极弱会聚');
        r3k.textContent = '切面 12点珠旋转';
        r3v.textContent = (sm.rotDeg >= 0 ? '+' : '') + sm.rotDeg.toFixed(0) + '°';
        note.textContent = s.coilsSolAc
          ? '给带铁壳的电磁透镜通高频锯齿波，大电感把电流压成微弱抖动——它天生只做极稳直流聚焦。'
          : !s.coilsSolIron
            ? '拆掉软铁壳与极靴，相同 240 匝铜线中心磁场暴跌约 4 倍，磁场外漏严重，几乎聚不上焦。'
            : '磁通主要沿软铁磁轭闭合，在极靴窄缝处集中。外侧淡线表示漏磁，拆下铁壳可对比。';
      } else if (s.coilsCoil === 'saddle') {
        const b0 = coilsOptics.saddleField(0, 0, 0, snap.effSadX, snap.effSadY, [0, 0, 0]);
        const bPerp = Math.hypot(b0[0], b0[1]) * 1000;
        r1k.textContent = '中心横向场 B⊥';
        r1v.textContent = bPerp.toFixed(2) + ' mT';
        r2k.textContent = '屏上整团平移';
        r2v.textContent = m.shiftMm.toFixed(2) + ' mm';
        r3k.textContent = '响应时间常数 τ';
        r3v.textContent = s.coilsSadIron ? '14 µs（滞后）' : '0.18 µs（空芯）';
        note.textContent = s.coilsSadIron
          ? '套上实心铁壳后，电感与涡流让实际光斑死死拖在蓝虚线指令后面，扫幅大缩水！'
          : '两片马鞍在左右内壁通反向电流，横切磁场把整束电子往 90° 侧面拐弯，大小不缩也不转。';
      } else {
        const g = Math.hypot(snap.octA, snap.octB);
        const phi = (0.5 * Math.atan2(snap.octB, snap.octA) * 180 / Math.PI + 180) % 180;
        r1k.textContent = '合成压拉角';
        r1v.textContent = g < 0.02 ? '未励磁' : phi.toFixed(0) + '°' + (s.coilsFourPole ? '（锁死）' : '');
        r2k.textContent = '出射束斑圆度';
        r2v.textContent = Math.round(m.roundness * 100) + '%';
        r3k.textContent = '可用极数';
        r3v.textContent = s.coilsFourPole ? '4 极（仅 A 组）' : '8 极（A+B 双 4 极）';
        note.textContent = s.coilsFourPole
          ? '只留 4 极时压拉方向锁死在横竖轴，切到「斜椭圆」怎么调都救不回 45° 像散。'
          : '两组错开 45° 的 4 极合成任意角度的四叶草场，像散光眼镜一样把椭圆束斑捏回正圆。';
      }
    }

    // 第三幕：镜筒串联诊断
    if (isStack && snap.stack) {
      const m = snap.stack.sampleSlice.metrics;
      $('#coilsStackSize').textContent = (m.rMajor * 2).toFixed(2) + ' × ' + (m.rMinor * 2).toFixed(2) + ' mm';
      $('#coilsStackRound').textContent = Math.round(m.roundness * 100) + '%';
      $('#coilsStackState').textContent = s.coilsStackScan ? '逐行扫描中' : '静止中心';
      const diag = $('#coilsStackDiag');
      if (!s.coilsStackScan) {
        diag.textContent = !s.coilsStackFocus
          ? '三组全关：样品上是一坨又粗又静止的大光斑，无法成像。试着从 ① 到 ③ 逐个打开！'
          : !s.coilsStackStigma
            ? '① 聚焦已开：光斑收细但因极靴寄生像散呈斜椭圆；且 ③ 扫描未开，仍停在中心。'
            : '① 聚焦 + ② 消像散已把束斑压成极尖正圆，最后打开 ③ 扫描就能刷出清晰画面！';
      } else if (!s.coilsStackFocus) {
        diag.textContent = '扫描已开但未聚焦：大号粗束斑把颗粒全糊成一片雾，打开 ① 聚焦压细光斑。';
      } else if (!s.coilsStackStigma) {
        diag.textContent = '细椭圆正在扫面：颗粒全朝 35° 方向拉丝发糊——这就是典型像散！打开 ② 消像散。';
      } else {
        diag.textContent = '✓ 三大线圈齐心协作：螺线管聚焦 + 八极捏圆 + 鞍形扫面，清晰锐利的 SEM 画面诞生！';
      }
    }
  }

  function update(dt) {
    if (playing && !motion.matches) {
      const sp = s.coilsSpeed;
      clock += dt * sp;
      if (s.coilsAct === 'solo' && ((s.coilsCoil === 'saddle' && !s.coilsSadManual) || (s.coilsCoil === 'solenoid' && s.coilsSolAc))) {
        scanPhase = (scanPhase + dt * 0.24 * sp) % 1;
      }
      if (s.coilsAct === 'stack' && s.coilsStackScan) {
        stackPhase = (stackPhase + dt * 0.14 * sp) % 1;
      }
    }
    buildSnapshot();
    if (s.coilsAct === 'solo') {
      drawSlice();
      drawWave();
    } else if (s.coilsAct === 'stack') {
      drawStack();
    }
    if (s.coilsAct === 'solo' && ((s.coilsCoil === 'saddle' && !s.coilsSadManual) || (s.coilsCoil === 'solenoid' && s.coilsSolAc))) {
      syncUI();
    }
    return snap;
  }

  function load() {
    cachedTrioKey = ''; cachedSoloKey = ''; cachedStackKey = '';
    buildSnapshot();
    syncUI();
    if (s.coilsAct === 'solo') { drawSlice(); drawWave(); }
    if (s.coilsAct === 'stack') drawStack();
  }

  function leave() {
    stackTrail = [];
  }

  function togglePlay() {
    playing = !playing;
    onPlayChange?.();
    onChange?.();
  }

  function stop() {
    playing = false;
    onPlayChange?.();
  }

  function request() {
    cachedTrioKey = ''; cachedSoloKey = ''; cachedStackKey = '';
    buildSnapshot();
    syncUI();
    if (s.coilsAct === 'solo') { drawSlice(); drawWave(); }
    if (s.coilsAct === 'stack') drawStack();
    onChange?.();
  }

  function pickCoil(coil) {
    s.coilsCoil = coil;
    s.coilsAct = 'solo';
    s.coilsChallenge = false;
    if (coil === 'solenoid') s.coilsSliceZ = 0;
    else if (coil === 'saddle') s.coilsSliceZ = 0;
    else s.coilsSliceZ = 0;
    request();
    return true;
  }

  // ---------- 绑定界面交互 ----------
  function bind(onFullRefresh) {
    $$('[data-coils-act]').forEach(btn => btn.onclick = () => {
      if (s.coilsAct === btn.dataset.coilsAct) return;
      s.coilsAct = btn.dataset.coilsAct;
      stackTrail = [];
      onFullRefresh(true);
    });
    $$('[data-coils-coil]').forEach(btn => btn.onclick = () => {
      if (s.coilsCoil === btn.dataset.coilsCoil) return;
      s.coilsCoil = btn.dataset.coilsCoil;
      s.coilsChallenge = false;
      onFullRefresh(false);
    });
    $$('[data-coils-shell]').forEach(btn => btn.onclick = () => {
      s.coilsShell = btn.dataset.coilsShell;
      onFullRefresh(false);
    });
    $$('[data-coils-beam]').forEach(btn => btn.onclick = () => {
      s.coilsBeam = btn.dataset.coilsBeam;
      if (s.coilsBeam === 'circle') s.coilsChallenge = false;
      onFullRefresh(false);
    });
    $$('[data-coils-slice]').forEach(btn => btn.onclick = () => {
      s.coilsSliceMode = btn.dataset.coilsSlice;
      onFullRefresh(false);
    });
    $$('[data-coils-sad]').forEach(btn => btn.onclick = () => {
      s.coilsSadManual = btn.dataset.coilsSad === 'manual';
      onFullRefresh(false);
    });
    $$('#coilsTrioBar [data-pick], #coilsCompareRows [data-pick]').forEach(btn => btn.onclick = () => {
      pickCoil(btn.dataset.pick);
      onFullRefresh(true);
    });

    // 切面高度滑条
    $('#coilsSliceZ').oninput = e => {
      s.coilsSliceZ = Number(e.target.value);
      request();
    };
    // 预设切面快跳按钮（入口 / 中心 / 样品屏）
    $$('[data-slice-z]').forEach(btn => btn.onclick = () => {
      s.coilsSliceMode = 'xy';
      s.coilsSliceZ = Number(btn.dataset.sliceZ);
      onFullRefresh(false);
    });

    // 反转电流（第一幕全局反转 / 第二幕螺线管直接取反）
    $('#coilsRevBtn').onclick = () => {
      s.coilsReverse = !s.coilsReverse;
      onFullRefresh(false);
    };
    $('#coilsSolRevBtn').onclick = () => {
      s.coilsSolI = -s.coilsSolI;
      onFullRefresh(false);
    };
    $('#coilsSolIronBtn').onclick = () => { s.coilsSolIron = !s.coilsSolIron; onFullRefresh(false); };
    $('#coilsSolAcBtn').onclick = () => { s.coilsSolAc = !s.coilsSolAc; onFullRefresh(false); };
    $('#coilsSadIronBtn').onclick = () => {
      s.coilsSadIron = !s.coilsSadIron;
      if (s.coilsSadIron) s.coilsSadManual = false;
      onFullRefresh(false);
    };
    $('#coilsFourPoleBtn').onclick = () => {
      s.coilsFourPole = !s.coilsFourPole;
      onFullRefresh(false);
    };
    $('#coilsChallengeBtn').onclick = () => {
      s.coilsChallenge = !s.coilsChallenge;
      if (s.coilsChallenge) {
        s.coilsBeam = 'ellipse';
        s.coilsOctA = 0;
        s.coilsOctB = 0;
        s.coilsSliceZ = coilsOptics.SCREEN_Z;
      }
      onFullRefresh(false);
    };
    $('#coilsChallengeNext').onclick = () => {
      s.coilsChalIdx = (s.coilsChalIdx + 1) % coilsOptics.CHALLENGES.length;
      s.coilsOctA = 0;
      s.coilsOctB = 0;
      onFullRefresh(false);
    };

    // 第三幕串联开关 + 一键逐步演示
    $('#coilsStackFocusBtn').onclick = () => { s.coilsStackFocus = !s.coilsStackFocus; onFullRefresh(false); };
    $('#coilsStackStigBtn').onclick = () => { s.coilsStackStigma = !s.coilsStackStigma; onFullRefresh(false); };
    $('#coilsStackScanBtn').onclick = () => { s.coilsStackScan = !s.coilsStackScan; stackTrail = []; onFullRefresh(false); };
    $('#coilsStackStepBtn').onclick = () => {
      if (!s.coilsStackFocus && !s.coilsStackStigma && !s.coilsStackScan) {
        s.coilsStackFocus = true;
      } else if (s.coilsStackFocus && !s.coilsStackStigma && !s.coilsStackScan) {
        s.coilsStackStigma = true;
      } else if (s.coilsStackFocus && s.coilsStackStigma && !s.coilsStackScan) {
        s.coilsStackScan = true;
      } else {
        s.coilsStackFocus = false; s.coilsStackStigma = false; s.coilsStackScan = false;
      }
      stackTrail = [];
      onFullRefresh(false);
    };

    // 图层开关
    $('#coilsFieldBtn').onclick = () => { s.field = !s.field; syncUI(); onChange?.(); };
    $('#coilsBeamBtn').onclick = () => { s.beam = !s.beam; syncUI(); onChange?.(); };
    $('#coilsMarkerBtn').onclick = () => { s.coilsMarker = !s.coilsMarker; onFullRefresh(false); };
    $('#coilsSliceShowBtn').onclick = () => { s.coilsShowSlice = !s.coilsShowSlice; onFullRefresh(false); };
    $('#coilsNotesBtn').onclick = () => { s.notes = !s.notes; syncUI(); onChange?.(); };

    // 在「三台同框」中点击任意一台 3D 模型直接钻入单台解剖（区分点击与拖动旋转）
    const cvs = $('#stage > canvas');
    let downPt = null;
    cvs.addEventListener('pointerdown', e => {
      if (s.mode === 'coils' && s.coilsAct === 'trio' && e.button === 0) downPt = [e.clientX, e.clientY];
      else downPt = null;
    });
    cvs.addEventListener('pointerup', e => {
      if (!downPt || s.mode !== 'coils' || s.coilsAct !== 'trio' || !projTrio) return;
      const dist = Math.hypot(e.clientX - downPt[0], e.clientY - downPt[1]);
      downPt = null;
      if (dist > 6) return;
      const rect = cvs.getBoundingClientRect();
      const x = e.clientX - rect.left;
      let best = null, bestD = 120;
      for (const k of ['solenoid', 'saddle', 'octupole']) {
        const d = Math.abs(x - projTrio[k].x);
        if (d < bestD) { bestD = d; best = k; }
      }
      if (best) {
        pickCoil(best);
        onFullRefresh(true);
      }
    });
  }

  function guide() {
    return `<h3>同一根铜线，凭什么绕出三种完全不同的本事？</h3>
    <p>扫描电镜镜筒里的三类核心线圈都只靠同一条物理定律——洛伦兹力 <strong>F = −e (v × B)</strong>。真正决定它们分工的，是<strong>绕法几何</strong>和<strong>通电方式</strong>。</p>
    <h4>1. 聚光镜 / 物镜：螺线管（轴向磁场 · 螺旋聚焦）</h4>
    <p>铜线像卷胶带一样整圈绕着电子束，外面包软铁磁轭并留出窄窄的<strong>极靴缝</strong>，把分散的磁场集中挤进缝里。入口处向内弯的边缘场先让电子转起来，窄缝里的强轴向场再把转动中的电子拉向圆心。反转电流只会让白金 12 点钟标记珠反着转，但焦点位置一毫米都不变。由于包着铁芯电感极大，只能通极稳直流电。</p>
    <h4>2. 扫描偏转：鞍形线圈（横向磁场 · 整团拐弯）</h4>
    <p>两片马鞍形绕组对扣贴在内壁，产生<strong>横着切过电子束</strong>的均匀磁场：前后向磁场把电子往左右甩，左右向磁场把电子往前后甩，整束电子大小不变、方向拐弯。因为每秒要按像素停顿几十万到数百万次，必须做成空心无铁芯或高频铁氧体——一旦强行套上实心铁壳，电感与涡流会把利落阶梯波拉成软曲线，光束根本扫不开。</p>
    <h4>3. 消像散器：八极线圈（四叶草场 · 捏圆束斑）</h4>
    <p>8 个小磁极实际是<strong>两组错开 45° 的 4 极</strong>（铜色 A 组管横竖压拉，蓝色 B 组管斜向压拉）。只留 4 极时压拉轴锁死在 0°/90°，永远救不回 45° 斜椭圆；两路微调直流叠加，不转线圈就能把压拉方向转到任意角度，把拉丝的椭圆焦斑捏回正圆。</p>
    <h4>模型说明</h4>
    <p>螺线管含极靴时采用轴对称 FEM 场表，拆壳后用同一 240 匝铜绕组的精确椭圆积分空芯毕奥–萨伐尔场；鞍形复用 40 匝三维毕奥–萨伐尔场；八极采用解析双四极场（含边缘轴向分量）。三幕所有 12 根电子轨迹均经四阶 RK4 相对论洛伦兹方程实时积分。</p>`;
  }

  return {
    get playing() { return playing; },
    get busy() { return playing && !motion.matches; },
    bind, load, leave, update, request, togglePlay, stop, syncUI, guide
  };
}
