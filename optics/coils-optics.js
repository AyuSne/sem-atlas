'use strict';
// 三大线圈物理引擎（纯计算模块，无 DOM/Three 依赖）。
// 单位：mm、T（展示转 mT）、A、kV。光轴 +z 指向镜筒下游，12 点钟方向对应 (x = 0, y = -r)。
const coilsOptics = (() => {
  const REST = 510998.95, C = 299792458, TAU = Math.PI * 2;
  const RAYS = 12, KV = 15;
  const SCREEN_Z = 13.5, ENTRANCE_Z = -12.5;
  const OCT_SIGMA = 3.2, OCT_G0 = 0.0022;
  const STACK_ENTRANCE = -22, STACK_SAMPLE = 20;
  const STACK_LENS_Z = -12, STACK_STIG_Z = -1, STACK_SCAN_Z = 8;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  function curvature(kv = KV) {
    const v = kv * 1000;
    return -1e-3 * C / Math.sqrt(v * (v + 2 * REST));
  }

  // 完全椭圆积分 K(m)、E(m)（算术-几何平均法）
  function ellipticKE(m) {
    m = clamp(m, 0, 1 - 1e-12);
    let a = 1, b = Math.sqrt(1 - m), c = Math.sqrt(m);
    let sum = c * c * 0.5, pow = 1;
    for (let i = 0; i < 8; i++) {
      const an = 0.5 * (a + b), bn = Math.sqrt(a * b), cn = 0.5 * (a - b);
      pow *= 2;
      sum += pow * cn * cn * 0.5;
      a = an; b = bn;
      if (cn < 1e-11) break;
    }
    const K = Math.PI / (2 * a);
    return [K, K * (1 - sum)];
  }

  // 空芯 240 匝螺线管（与 LENS 铜绕组几何一致：r ∈ [4.32, 8.48], z ∈ [-3.6, 3.6]）
  // 用 4×6 = 24 个等权圆环（每环 10 匝）精确叠加毕奥–萨伐尔场并缓存为查找表。
  const AIR_NR = 61, AIR_NZ = 241, AIR_RMAX = 12, AIR_ZMAX = 15;
  let airTable = null;
  function buildAirTable() {
    const br = new Float32Array(AIR_NR * AIR_NZ);
    const bz = new Float32Array(AIR_NR * AIR_NZ);
    const loops = [];
    for (let ir = 0; ir < 4; ir++) {
      const a = 4.84 + ir * 1.04;
      for (let iz = 0; iz < 6; iz++) loops.push([a, -3.0 + iz * 1.2]);
    }
    const turnsPerLoop = 10;
    const pref = 2e-4 * turnsPerLoop; // μ₀ / (2π) in T·mm/A
    for (let ir = 0; ir < AIR_NR; ir++) {
      const r = ir * AIR_RMAX / (AIR_NR - 1);
      for (let iz = 0; iz < AIR_NZ; iz++) {
        const z = -AIR_ZMAX + iz * (2 * AIR_ZMAX) / (AIR_NZ - 1);
        let sBr = 0, sBz = 0;
        for (let k = 0; k < loops.length; k++) {
          const a = loops[k][0], dz = z - loops[k][1];
          if (r < 1e-4) {
            const d2 = a * a + dz * dz;
            sBz += pref * Math.PI * a * a / Math.pow(d2, 1.5);
          } else {
            const rp = a + r, rm = a - r;
            const alpha2 = Math.max(1e-6, rm * rm + dz * dz);
            const beta2 = rp * rp + dz * dz, beta = Math.sqrt(beta2);
            const m = 4 * a * r / beta2;
            const [K, E] = ellipticKE(m);
            sBz += pref / beta * (K + (a * a - r * r - dz * dz) / alpha2 * E);
            sBr += pref * dz / (r * beta) * (-K + (a * a + r * r + dz * dz) / alpha2 * E);
          }
        }
        const idx = ir * AIR_NZ + iz;
        br[idx] = sBr;
        bz[idx] = sBz;
      }
    }
    return { br, bz };
  }

  function sampleAir(r, z, out) {
    airTable ??= buildAirTable();
    const fr = clamp(r / AIR_RMAX * (AIR_NR - 1), 0, AIR_NR - 1.0001);
    const fz = clamp((z + AIR_ZMAX) / (2 * AIR_ZMAX) * (AIR_NZ - 1), 0, AIR_NZ - 1.0001);
    const ir = Math.floor(fr), iz = Math.floor(fz), a = fr - ir, b = fz - iz;
    const i00 = ir * AIR_NZ + iz, i10 = (ir + 1) * AIR_NZ + iz;
    const br = (1 - a) * ((1 - b) * airTable.br[i00] + b * airTable.br[i00 + 1]) +
      a * ((1 - b) * airTable.br[i10] + b * airTable.br[i10 + 1]);
    const bz = (1 - a) * ((1 - b) * airTable.bz[i00] + b * airTable.bz[i00 + 1]) +
      a * ((1 - b) * airTable.bz[i10] + b * airTable.bz[i10 + 1]);
    out[0] = br; out[1] = bz;
    return out;
  }

  // 空芯螺线管在 r-z 半平面的磁感线（供“拆掉极靴”时展示宽漏磁场）
  let airLinesCache = null;
  function airFieldPaths() {
    if (airLinesCache) return airLinesCache;
    const seeds = [0.45, 1.05, 1.85, 2.75, 3.6];
    const tmp = [0, 0], out = [];
    for (const r0 of seeds) {
      const pts = [[r0, 0]];
      let r = r0, z = 0;
      const h = 0.22;
      for (let i = 0; i < 160; i++) {
        sampleAir(Math.max(0.02, r), z, tmp);
        const mag = Math.hypot(tmp[0], tmp[1]);
        if (mag < 1e-7) break;
        const dr1 = tmp[0] / mag, dz1 = tmp[1] / mag;
        sampleAir(Math.max(0.02, r + dr1 * h * 0.5), z + dz1 * h * 0.5, tmp);
        const mag2 = Math.hypot(tmp[0], tmp[1]);
        if (mag2 < 1e-7) break;
        r += tmp[0] / mag2 * h;
        z += tmp[1] / mag2 * h;
        if (r > 13.5 || Math.abs(z) > 14.2) break;
        pts.push([r, z]);
        if (i > 6 && z <= 0) break;
      }
      // 镜像到 z < 0 形成闭合或对称磁感线
      const full = [];
      for (let i = pts.length - 1; i >= 1; i--) full.push([pts[i][0], -pts[i][1]]);
      for (let i = 0; i < pts.length; i++) full.push(pts[i]);
      out.push(full);
    }
    airLinesCache = out;
    return out;
  }

  // 1) 螺线管磁场：iron = true 用极靴 FEM 场（LENS），iron = false 用同绕组空芯场
  const tmpAir = [0, 0], tmpLens = [0, 0, 0];
  function solenoidField(x, y, z, current, iron = true, out = [0, 0, 0]) {
    if (!current) { out[0] = out[1] = out[2] = 0; return out; }
    if (iron && typeof optics !== 'undefined') {
      optics.fieldAt(x, y, z, tmpLens);
      out[0] = tmpLens[0] * current;
      out[1] = tmpLens[1] * current;
      out[2] = tmpLens[2] * current;
      return out;
    }
    const r = Math.hypot(x, y);
    sampleAir(r, z, tmpAir);
    const f = r > 1e-8 ? tmpAir[0] * current / r : 0;
    out[0] = x * f;
    out[1] = y * f;
    out[2] = tmpAir[1] * current;
    return out;
  }

  // 2) 鞍形扫描偏转磁场：复用 scanOptics 真实 40 匝毕奥–萨伐尔三维场
  function saddleField(x, y, z, ix, iy, out = [0, 0, 0]) {
    if (!ix && !iy) { out[0] = out[1] = out[2] = 0; return out; }
    return scanOptics.field(x, y, z, ix, iy, out);
  }

  // 3) 八极消像散器双四极场：
  //    A 组（45°/135°/225°/315° 极）：Bx = GA*y, By = GA*x → 沿 0°/90° 压拉
  //    B 组（0°/90°/180°/270° 极）：  Bx = GB*x, By = -GB*y → 沿 45°/135° 压拉
  //    含精确轴向边缘分量 Bz = g'(z)(GA*x*y + 0.5*GB*(x² - y²))。
  function octupoleField(x, y, z, ia, ib, out = [0, 0, 0]) {
    if (!ia && !ib) { out[0] = out[1] = out[2] = 0; return out; }
    const u = z / OCT_SIGMA;
    const g = Math.exp(-u * u);
    const gp = -2 * u / OCT_SIGMA * g;
    const ga = OCT_G0 * ia, gb = OCT_G0 * ib;
    out[0] = g * (ga * y + gb * x);
    out[1] = g * (ga * x - gb * y);
    out[2] = gp * (ga * x * y + 0.5 * gb * (x * x - y * y));
    return out;
  }

  // 入射 12 电子空心环（k = 0 在 12 点钟 (0, -r)，顺时针排布）
  function entranceRing(r0, shape = 'circle', ellipseAngleDeg = 45, aspect = 1.68) {
    const pts = [];
    const s = shape === 'ellipse' ? Math.sqrt(aspect) : 1;
    const a = ellipseAngleDeg * Math.PI / 180;
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let k = 0; k < RAYS; k++) {
      const th = -Math.PI / 2 + k * TAU / RAYS;
      const ux = Math.cos(th), uy = Math.sin(th);
      if (shape !== 'ellipse') {
        pts.push([r0 * ux, r0 * uy]);
      } else {
        // 先转到椭圆主轴系压拉，再转回世界系，保持 k = 0 仍在 12 点钟方位附近
        const px = ux * ca + uy * sa;
        const py = -ux * sa + uy * ca;
        const sx = px * s * r0, sy = py / s * r0;
        pts.push([sx * ca - sy * sa, sx * sa + sy * ca]);
      }
    }
    return pts;
  }

  // 四阶 RK4 积分单条电子轨迹（弧长/z 统一网格采样，便于任意 z 截面插值）
  function traceRay(x0, y0, zStart, zEnd, fieldFn, kv = KV, steps = 104, boreLimit = null, initialPhi = 0, charge = -1) {
    const k = -charge * curvature(kv);
    const h = (zEnd - zStart) / steps;
    const state = [x0, y0, zStart, 0, Math.sin(initialPhi), Math.cos(initialPhi)];
    const f = [0, 0, 0];
    const a = new Float64Array(6), b = new Float64Array(6), d = new Float64Array(6), e = new Float64Array(6);
    function slope(out, delta, sc) {
      const px = state[0] + sc * delta[0];
      const py = state[1] + sc * delta[1];
      const pz = state[2] + sc * delta[2];
      const u = state[3] + sc * delta[3];
      const v = state[4] + sc * delta[4];
      const w = state[5] + sc * delta[5];
      fieldFn(px, py, pz, f);
      const invW = 1 / Math.max(0.25, w);
      out[0] = u * invW;
      out[1] = v * invW;
      out[2] = 1;
      out[3] = k * (v * f[2] - w * f[1]) * invW;
      out[4] = k * (w * f[0] - u * f[2]) * invW;
      out[5] = k * (u * f[1] - v * f[0]) * invW;
    }
    const pts = new Float32Array((steps + 1) * 3);
    const vels = new Float32Array((steps + 1) * 3);
    let count = 0, clipped = false;
    for (let i = 0; i <= steps; i++) {
      const px = state[0], py = state[1], pz = state[2];
      pts[i * 3] = px; pts[i * 3 + 1] = py; pts[i * 3 + 2] = pz;
      const vm = Math.hypot(state[3], state[4], state[5]) || 1;
      vels[i * 3] = state[3] / vm; vels[i * 3 + 1] = state[4] / vm; vels[i * 3 + 2] = state[5] / vm;
      count = i + 1;
      if (boreLimit && boreLimit(px, py, pz)) { clipped = true; break; }
      if (i === steps) break;
      slope(a, state, 0);
      slope(b, a, h * 0.5);
      slope(d, b, h * 0.5);
      slope(e, d, h);
      for (let j = 0; j < 6; j++) state[j] += (a[j] + 2 * b[j] + 2 * d[j] + e[j]) * h / 6;
      // 保持速度单位模长（磁场不做功）
      const vn = Math.hypot(state[3], state[4], state[5]) || 1;
      state[3] /= vn; state[4] /= vn; state[5] /= vn;
    }
    return { pts, vels, count, steps, zStart, zEnd, clipped };
  }

  function traceBundle(ring, zStart, zEnd, fieldFn, kv = KV, steps = 104, boreLimit = null, initialPhi = 0, charge = -1) {
    return ring.map(([x, y]) => traceRay(x, y, zStart, zEnd, fieldFn, kv, steps, boreLimit, initialPhi, charge));
  }

  // 在给定 z 高度插值全部 12 根电子的位置、速度与所受洛伦兹力方向
  function sliceBundle(bundle, z, fieldFn, kv = KV) {
    const points = [], forces = [];
    const b = [0, 0, 0];
    const speed = C * Math.sqrt(1 - Math.pow(1 + kv * 1000 / REST, -2));
    const fScale = -1.602176634e-7 * speed; // pN when B in T
    for (let i = 0; i < bundle.length; i++) {
      const ray = bundle[i];
      const frac = clamp((z - ray.zStart) / (ray.zEnd - ray.zStart), 0, 1);
      const maxIdx = ray.count - 1;
      const fIdx = Math.min(maxIdx, frac * ray.steps);
      const lo = Math.floor(fIdx), hi = Math.min(maxIdx, lo + 1), t = fIdx - lo;
      const x = lerp(ray.pts[lo * 3], ray.pts[hi * 3], t);
      const y = lerp(ray.pts[lo * 3 + 1], ray.pts[hi * 3 + 1], t);
      const ux = lerp(ray.vels[lo * 3], ray.vels[hi * 3], t);
      const uy = lerp(ray.vels[lo * 3 + 1], ray.vels[hi * 3 + 1], t);
      const uz = lerp(ray.vels[lo * 3 + 2], ray.vels[hi * 3 + 2], t);
      fieldFn(x, y, z, b);
      const fx = fScale * (uy * b[2] - uz * b[1]);
      const fy = fScale * (uz * b[0] - ux * b[2]);
      const fz = fScale * (ux * b[1] - uy * b[0]);
      points.push([x, y]);
      forces.push([fx, fy, fz]);
    }
    return { points, forces, metrics: analyzeRing(points, bundle) };
  }

  // 计算截面束斑的几何指标（质心、长短半轴、圆度、12 点珠转角、半径缩放比）
  function analyzeRing(points, bundle) {
    const n = points.length;
    let cx = 0, cy = 0;
    for (let i = 0; i < n; i++) { cx += points[i][0]; cy += points[i][1]; }
    cx /= n; cy /= n;
    let sxx = 0, syy = 0, sxy = 0;
    for (let i = 0; i < n; i++) {
      const dx = points[i][0] - cx, dy = points[i][1] - cy;
      sxx += dx * dx; syy += dy * dy; sxy += dx * dy;
    }
    sxx /= n; syy /= n; sxy /= n;
    const tr = sxx + syy;
    const disc = Math.sqrt(Math.max(0, (sxx - syy) * (sxx - syy) + 4 * sxy * sxy));
    const l1 = Math.max(1e-9, 0.5 * (tr + disc));
    const l2 = Math.max(1e-9, 0.5 * (tr - disc));
    const rMajor = Math.sqrt(2 * l1);
    const rMinor = Math.sqrt(2 * l2);
    const angleRad = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    // 计算 12 点钟标记珠（k = 0）相对入口方位的旋转角
    const p0x = points[0][0] - cx, p0y = points[0][1] - cy;
    let initAngle = -Math.PI / 2, initR = 1;
    if (bundle) {
      let ix = 0, iy = 0;
      for (let i = 0; i < bundle.length; i++) { ix += bundle[i].pts[0]; iy += bundle[i].pts[1]; }
      ix /= bundle.length; iy /= bundle.length;
      initAngle = Math.atan2(bundle[0].pts[1] - iy, bundle[0].pts[0] - ix);
      let s0 = 0;
      for (let i = 0; i < bundle.length; i++) {
        const dx = bundle[i].pts[0] - ix, dy = bundle[i].pts[1] - iy;
        s0 += dx * dx + dy * dy;
      }
      initR = Math.sqrt(s0 / bundle.length);
    }
    let rot = Math.atan2(p0y, p0x) - initAngle;
    while (rot > Math.PI) rot -= TAU;
    while (rot < -Math.PI) rot += TAU;
    const rEff = Math.sqrt(rMajor * rMinor);
    return {
      cx, cy, rMajor, rMinor, rEff,
      roundness: rMinor / Math.max(1e-6, rMajor),
      angleDeg: angleRad * 180 / Math.PI,
      rotDeg: rot * 180 / Math.PI,
      shiftMm: Math.hypot(cx, cy),
      scaleRatio: rEff / Math.max(1e-5, initR)
    };
  }

  // 查找螺线管焦点（沿 z 找到束环最小均方根半径）
  function findFocus(bundle) {
    const steps = bundle[0].steps;
    let bestR = Infinity, bestZ = null;
    for (let i = 0; i <= steps; i++) {
      const z = bundle[0].pts[i * 3 + 2];
      if (z < 0) continue;
      let s = 0, valid = 0;
      for (let k = 0; k < bundle.length; k++) {
        if (i >= bundle[k].count) continue;
        const x = bundle[k].pts[i * 3], y = bundle[k].pts[i * 3 + 1];
        s += x * x + y * y;
        valid++;
      }
      if (!valid) continue;
      const r = Math.sqrt(s / valid);
      if (r < bestR) { bestR = r; bestZ = z; }
    }
    return bestR < 0.35 && bestZ < SCREEN_Z - 0.1 ? bestZ : null;
  }

  // 一阶电感/涡流响应：τ dI/dt + I = I_cmd(t)，连续跑 2 个周期求稳态波形
  function waveformResponse(kind, opts = {}) {
    const N = 160;
    const cmd = new Float32Array(N);
    const act = new Float32Array(N);
    let tauUs = 0.18, periodUs = 20, amp = 2.0, label = '', note = '', modeTag = '';

    if (kind === 'solenoid') {
      amp = opts.current ?? 2.0;
      const iron = opts.iron !== false;
      const ac = !!opts.sabotage;
      tauUs = iron ? 12000 : 120; // 12 ms (铁芯大电感) vs 0.12 ms (空芯)
      periodUs = 500; // 0.5 ms 高频测试周期
      if (!ac) {
        for (let i = 0; i < N; i++) cmd[i] = act[i] = amp;
        modeTag = iron ? '极稳直流 DC' : '直流 DC（空芯）';
        label = iron ? 'τ ≈ 12 ms（铁芯大电感）' : 'τ ≈ 0.12 ms（拆壳空芯）';
        note = iron ? '对好焦就稳住不动；包铁芯电感极大，本来也快不了。' : '拆掉铁壳后电感大降，但磁场散漏、聚焦大打折扣。';
      } else {
        for (let i = 0; i < N; i++) {
          const u = i / N;
          cmd[i] = u < 0.85 ? amp * (2 * u / 0.85 - 1) : amp * (1 - 2 * (u - 0.85) / 0.15);
        }
        const dt = periodUs / N;
        const alpha = 1 - Math.exp(-dt / tauUs);
        let y = 0;
        for (let pass = 0; pass < 4; pass++) {
          for (let i = 0; i < N; i++) { y += (cmd[i] - y) * alpha; if (pass === 3) act[i] = y; }
        }
        modeTag = '故意通高频锯齿波';
        label = iron ? 'τ = 12 ms ≫ 0.5 ms 周期' : 'τ = 0.12 ms';
        note = iron ? '铁芯大电感把高频锯齿波“碾平”成微弱抖动，完全跟不上扫描！' : '空芯电感小得多，波峰开始跟上，但仍无法兼顾极强聚焦。';
      }
    } else if (kind === 'saddle') {
      amp = opts.peak ?? 2.2;
      const iron = !!opts.sabotage;
      const manual = !!opts.manual;
      tauUs = iron ? 14.0 : 0.18;
      periodUs = 20;
      if (manual) {
        const ix = opts.ix ?? 2.0;
        for (let i = 0; i < N; i++) cmd[i] = act[i] = ix;
        modeTag = iron ? '手动直流（套铁壳）' : '手动定格电流';
        label = iron ? 'τ ≈ 14 µs（切步将严重拖尾）' : 'τ ≈ 0.18 µs（空芯快响应）';
        note = iron ? '静止直流看不出拖尾，切回「阶梯扫」就能看见铁芯拖后腿。' : '手动调正负电流，观察束斑整团平移、大小不变。';
      } else {
        const steps = 8, sweepFrac = 0.86;
        for (let i = 0; i < N; i++) {
          const u = i / N;
          if (u < sweepFrac) {
            const k = Math.min(steps - 1, Math.floor(u / sweepFrac * steps));
            cmd[i] = amp * (-1 + 2 * k / (steps - 1));
          } else {
            const f = (u - sweepFrac) / (1 - sweepFrac);
            cmd[i] = amp * (1 - 2 * f);
          }
        }
        const dt = periodUs / N;
        const alpha = 1 - Math.exp(-dt / tauUs);
        let y = -amp;
        for (let pass = 0; pass < 4; pass++) {
          for (let i = 0; i < N; i++) { y += (cmd[i] - y) * alpha; if (pass === 3) act[i] = y; }
        }
        let maxAct = 0;
        for (let i = 0; i < N; i++) maxAct = Math.max(maxAct, Math.abs(act[i]));
        const shrinkPct = Math.round((1 - maxAct / Math.max(1e-5, Math.abs(amp))) * 100);
        modeTag = iron ? '强行套实心铁壳' : '空芯高速阶梯波';
        label = iron ? 'τ = 14 µs · 扫幅缩水 ' + shrinkPct + '%' : 'τ = 0.18 µs · 紧贴每级台阶';
        note = iron ? '实心铁壳的电感与涡流把利落阶梯拉成软曲线，光束滞后且扫不开！' : '空芯无铁芯（或高频铁氧体）让阶梯瞬切，每秒可停顿百万次。';
      }
    } else {
      const ia = opts.ia ?? 0.65, ib = opts.fourPole ? 0 : (opts.ib ?? 0);
      for (let i = 0; i < N; i++) { cmd[i] = ia; act[i] = ib; }
      const g = Math.hypot(ia, ib);
      const phi = (0.5 * Math.atan2(ib, ia) * 180 / Math.PI + 180) % 180;
      modeTag = opts.fourPole ? '仅 A 组（4 极锁定）' : 'A + B 双路微调直流';
      label = g < 0.01 ? '零励磁' : '合成压拉角 ' + phi.toFixed(0) + '°';
      note = opts.fourPole
        ? '关掉 B 组只剩 4 极：压拉轴锁死在 0°/90°，斜椭圆永远捏不圆！'
        : '两组错开 45° 的 4 极叠加，不转线圈就能把压拉轴转到任意角度。';
    }
    return { cmd, act, N, tauUs, periodUs, amp, modeTag, label, note };
  }

  // 八极挑战预设（45° 为首题，确保关掉 B 组时直观看到 4 极无解）
  const CHALLENGES = [
    { angle: 45, aspect: 1.72, name: '45° 斜像散' },
    { angle: 120, aspect: 1.68, name: '120° 斜像散' },
    { angle: 28, aspect: 1.75, name: '28° 斜像散' },
    { angle: 152, aspect: 1.70, name: '152° 斜像散' },
    { angle: 72, aspect: 1.66, name: '72° 斜像散' }
  ];

  // 计算刚好中和指定斜椭圆所需的 (ia, ib) 参考值（用于镜筒串联与提示）
  function solveStigmaFor(angleDeg, aspect = 1.68, zStart = ENTRANCE_Z, zEnd = SCREEN_Z) {
    // 利用梯度与 2*angle 线性关系做 6 步快速数值精修，让出射圆度 > 99.5%
    const r0 = 1.2;
    const ring = entranceRing(r0, 'ellipse', angleDeg, aspect);
    const rad = angleDeg * Math.PI / 180;
    // 椭圆长轴在 angle，因此需沿 angle 方向压缩、沿 angle+90° 拉伸：
    // A组(ia>0)压缩 y(90°)/拉伸 x(0°)；B组(ib>0)压缩 45°/拉伸 135°
    // 压缩角 φ 满足 cos(2φ) = -ia/g, sin(2φ) = ib/g → ia = -g cos(2*angle), ib = +g sin(2*angle)
    let lo = 0, hi = 1.3;
    const evalG = (g) => {
      const ia = -g * Math.cos(2 * rad), ib = g * Math.sin(2 * rad);
      const bundle = traceBundle(ring, zStart, zEnd, (x, y, z, out) => octupoleField(x, y, z, ia, ib, out), KV, 64);
      const sl = sliceBundle(bundle, zEnd, (x, y, z, out) => octupoleField(x, y, z, ia, ib, out), KV);
      return sl.metrics.roundness;
    };
    // 黄金分割找最大圆度
    for (let it = 0; it < 14; it++) {
      const m1 = lo + (hi - lo) * 0.382, m2 = lo + (hi - lo) * 0.618;
      if (evalG(m1) < evalG(m2)) lo = m1; else hi = m2;
    }
    const gBest = 0.5 * (lo + hi);
    return { ia: -gBest * Math.cos(2 * rad), ib: gBest * Math.sin(2 * rad), g: gBest };
  }

  // 第三幕「镜筒串联」自动标定：
  // 真实 SEM 场景：物镜极靴存在轻微固有像散（35° 寄生四极分量），
  // ① 聚焦把粗束收细但呈明显拉丝椭圆 → ② 八极消像散抵消寄生像散，把焦斑捏成极尖正圆 → ③ 鞍形扫描扫出整幅清晰画面。
  const STACK_ERR_ANGLE = 35, STACK_ERR_G = 0.36;
  let stackCalib = null;
  function stackLensField(x, y, z, focusI, out) {
    const f1 = [0, 0, 0], f2 = [0, 0, 0];
    solenoidField(x, y, z - STACK_LENS_Z, focusI, true, f1);
    const rad = STACK_ERR_ANGLE * Math.PI / 180;
    const errScale = focusI ? STACK_ERR_G : 0;
    octupoleField(x, y, z - STACK_LENS_Z, -errScale * Math.cos(2 * rad), errScale * Math.sin(2 * rad), f2);
    out[0] = f1[0] + f2[0]; out[1] = f1[1] + f2[1]; out[2] = f1[2] + f2[2];
    return out;
  }

  function getStackCalibration() {
    if (stackCalib) return stackCalib;
    const testRing = entranceRing(1.18, 'circle');
    // 1. 标定无像散时的精确聚焦电流，使焦腰落在 z = STACK_SAMPLE
    const evalFocus = (I) => {
      const b = traceBundle(testRing, STACK_ENTRANCE, STACK_SAMPLE,
        (x, y, z, out) => solenoidField(x, y, z - STACK_LENS_Z, I, true, out), KV, 72);
      const sl = sliceBundle(b, STACK_SAMPLE, (x, y, z, out) => solenoidField(x, y, z - STACK_LENS_Z, I, true, out), KV);
      return sl.metrics.rEff;
    };
    let lo = 0.90, hi = 1.12;
    for (let it = 0; it < 12; it++) {
      const m1 = lo + (hi - lo) * 0.382, m2 = lo + (hi - lo) * 0.618;
      if (evalFocus(m1) > evalFocus(m2)) lo = m1; else hi = m2;
    }
    const focusI = 0.5 * (lo + hi);

    // 2. 在开启物镜（含寄生像散）下，快速精细搜索抵消像散的八极电流 (ia, ib)
    const f1 = [0, 0, 0], f2 = [0, 0, 0];
    const evalSpot = (ia, ib) => {
      const fn = (x, y, z, out) => {
        stackLensField(x, y, z, focusI, f1);
        octupoleField(x, y, z - STACK_STIG_Z, ia, ib, f2);
        out[0] = f1[0] + f2[0]; out[1] = f1[1] + f2[1]; out[2] = f1[2] + f2[2];
        return out;
      };
      const b = traceBundle(testRing, STACK_ENTRANCE, STACK_SAMPLE, fn, KV, 72);
      return sliceBundle(b, STACK_SAMPLE, fn, KV).metrics;
    };
    let bestIa = -0.02, bestIb = -0.75;
    let bestScore = (() => { const m = evalSpot(bestIa, bestIb); return m.rMajor + 0.08 * (1 - m.roundness); })();
    for (let step = 0.25; step >= 0.008; step *= 0.5) {
      let improved = true;
      while (improved) {
        improved = false;
        for (const [da, db] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
          const m = evalSpot(bestIa + da, bestIb + db);
          const score = m.rMajor + 0.08 * (1 - m.roundness);
          if (score < bestScore - 1e-5) { bestScore = score; bestIa += da; bestIb += db; improved = true; }
        }
      }
    }
    stackCalib = { focusI, stigA: bestIa, stigB: bestIb };
    return stackCalib;
  }

  function traceStack(opts = {}) {
    const cal = getStackCalibration();
    const focusOn = !!opts.focus;
    const stigOn = !!opts.stigma;
    const scanOn = !!opts.scan;
    const ix = scanOn ? (opts.ix ?? 0) : 0;
    const iy = scanOn ? (opts.iy ?? 0) : 0;
    const f1 = [0, 0, 0], f2 = [0, 0, 0], f3 = [0, 0, 0];
    const focusI = focusOn ? cal.focusI * (stigOn ? 1.0 : 0.94) : 0;
    const ia = stigOn ? cal.stigA : 0;
    const ib = stigOn ? cal.stigB : 0;
    const fieldFn = (x, y, z, out) => {
      stackLensField(x, y, z, focusI, f1);
      octupoleField(x, y, z - STACK_STIG_Z, ia, ib, f2);
      saddleField(x, y, z - STACK_SCAN_Z, ix, iy, f3);
      out[0] = f1[0] + f2[0] + f3[0];
      out[1] = f1[1] + f2[1] + f3[1];
      out[2] = f1[2] + f2[2] + f3[2];
      return out;
    };
    const ring = entranceRing(1.18, 'circle');
    const bundle = traceBundle(ring, STACK_ENTRANCE, STACK_SAMPLE, fieldFn, KV, 88);
    const sampleSlice = sliceBundle(bundle, STACK_SAMPLE, fieldFn, KV);
    return { bundle, sampleSlice, fieldFn, cal };
  }

  return {
    RAYS, KV, ENTRANCE_Z, SCREEN_Z, OCT_SIGMA, OCT_G0,
    STACK_ENTRANCE, STACK_SAMPLE, STACK_LENS_Z, STACK_STIG_Z, STACK_SCAN_Z,
    CHALLENGES,
    solenoidField, saddleField, octupoleField, airFieldPaths,
    entranceRing, traceBundle, sliceBundle, analyzeRing, findFocus,
    waveformResponse, solveStigmaFor, getStackCalibration, traceStack
  };
})();
