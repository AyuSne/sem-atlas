'use strict';
// 八极消像散器纯物理模型（零 DOM/Three 依赖）。
// 坐标系：+z 沿电子束向下，沿束俯视 +x 向右、+y 向下、角度顺时针度量。
const octField = (() => {
  const TAU = Math.PI * 2;
  const POLE_R = 3.55; // 磁极内端面圆半径 (mm)
  const POLE_SOFT = 1.18; // 有限极面宽度的软化尺度 (mm)
  const SIGMA_Z = 2.65; // 沿轴高斯包络半宽 (mm)
  const G_SCALE = 11.5; // 标称四极梯度系数 (mT/mm per A)
  const Z_START = -8.5;
  const Z_END = 13.5;
  const SPEC_Z = 8.5; // 标准样品面高度 (mm)
  const ENTRANCE_R = 1.25; // 入射电子环半径 (mm)

  // 8 个磁极的方位角（k=0..7 依次为 0°, 45°, ..., 315°）
  // A 组：奇数索引 45°/135°/225°/315°（铜色，控制横竖 0°/90° 压拉）
  // B 组：偶数索引 0°/90°/180°/270°（靛蓝，控制斜向 45°/135° 压拉）
  const POLE_ANGLES = Array.from({ length: 8 }, (_, k) => k * Math.PI / 4);

  // 根据接线方式返回 8 个极的归一化磁荷强弱（>0 为 N 极发出磁感线，<0 为 S 极吸入）
  // wiring: 'quad' (双四极 A+B), 'dipole' (偶极平移), 'oct' (真八极 N-S×4)
  function poleStrengths(wiring, ia, ib, fourPole = false) {
    const out = new Array(8).fill(0);
    if (wiring === 'dipole') {
      // 上半(270°附近)为 N、下半(90°附近)为 S，产生沿 +y 均匀场 → 电子沿 +x 平移
      for (let k = 0; k < 8; k++) out[k] = -Math.sin(POLE_ANGLES[k]) * ia;
      return out;
    }
    if (wiring === 'oct') {
      // 8 极全部 N-S 交替 → 四重对称真八极场
      for (let k = 0; k < 8; k++) out[k] = (k % 2 ? -1 : 1) * ia;
      return out;
    }
    // 默认双四极消像散接线：
    // A 组(ia>0)：135°(k=3)、315°(k=7) 为 N，45°(k=1)、225°(k=5) 为 S → Bx=G*y, By=G*x
    // B 组(ib>0)：90°(k=2)、270°(k=6) 为 N，0°(k=0)、180°(k=4) 为 S → Bx=G*x, By=-G*y
    const effB = fourPole ? 0 : ib;
    for (let k = 0; k < 8; k++) {
      const idx = Math.floor(k / 2);
      const sign = idx % 2 === 1 ? 1 : -1;
      out[k] = (k % 2 === 1 ? ia : effB) * sign;
    }
    return out;
  }

  // 单个磁极在 (x, y) 处产生的二维横截面磁场（mT），用于单极叠加与磁场生成演化
  function singlePoleB(k, strength, x, y) {
    if (Math.abs(strength) < 1e-8) return [0, 0];
    const a = POLE_ANGLES[k];
    const px = POLE_R * Math.cos(a), py = POLE_R * Math.sin(a);
    const dx = x - px, dy = y - py;
    const d2 = dx * dx + dy * dy + POLE_SOFT * POLE_SOFT;
    const scale = 32 * strength / d2;
    return [dx * scale, dy * scale];
  }

  // 任意 8 极极性数组 poles[0..7] ∈ [-1, 1] 实时叠加的二维磁场（mT），用于「磁场生成」五步演化
  function customField(x, y, poles) {
    let bx = 0, by = 0;
    const parts = [];
    for (let k = 0; k < 8; k++) {
      const b = singlePoleB(k, poles[k] || 0, x, y);
      parts.push(b);
      bx += b[0]; by += b[1];
    }
    return { B: [bx, by, 0], mag: Math.hypot(bx, by), parts };
  }

  // 根据任意 8 极极性数组实时积分真实磁感线（支持 1 极喷泉 / 偶极穿心 / 两 N 对顶 / 四叶草闭合 / 任意自定义）
  function customFieldLines(poles, rMax = 3.25) {
    const activeN = [], activeS = [];
    for (let k = 0; k < 8; k++) {
      if ((poles[k] || 0) > 0.05) activeN.push(k);
      else if ((poles[k] || 0) < -0.05) activeS.push(k);
    }
    if (!activeN.length && !activeS.length) return [];

    const sTips = activeS.map(k => [POLE_R * Math.cos(POLE_ANGLES[k]), POLE_R * Math.sin(POLE_ANGLES[k])]);
    const nTips = activeN.map(k => [POLE_R * Math.cos(POLE_ANGLES[k]), POLE_R * Math.sin(POLE_ANGLES[k])]);
    const nearTip = (x, y, tips) => tips.some(([tx, ty]) => Math.hypot(x - tx, y - ty) < 0.72);

    function trace(x0, y0, dir, stopTips) {
      const pts = [[x0, y0]];
      let x = x0, y = y0;
      const ds = 0.085;
      for (let i = 0; i < 115; i++) {
        const { B, mag } = customField(x, y, poles);
        if (mag < 0.06) break;
        const ux = dir * B[0] / mag, uy = dir * B[1] / mag;
        // 中点法二阶积分，在零场鞍点附近弯曲更顺滑
        const mx = x + 0.5 * ds * ux, my = y + 0.5 * ds * uy;
        const mF = customField(mx, my, poles);
        const vx = mF.mag > 0.06 ? dir * mF.B[0] / mF.mag : ux;
        const vy = mF.mag > 0.06 ? dir * mF.B[1] / mF.mag : uy;
        x += ds * vx; y += ds * vy;
        pts.push([x, y]);
        if (Math.hypot(x, y) > rMax || nearTip(x, y, stopTips)) break;
      }
      return dir > 0 ? pts : pts.reverse();
    }

    const lines = [];
    const offsets = [-0.52, -0.35, -0.18, 0, 0.18, 0.35, 0.52];
    const seedFrom = (k, dir, stopTips) => {
      const a = POLE_ANGLES[k];
      const cx = Math.cos(a), sy = Math.sin(a);
      const tx = -sy, ty = cx;
      for (const off of offsets) {
        const x0 = 2.95 * cx + off * tx;
        const y0 = 2.95 * sy + off * ty;
        const pts = trace(x0, y0, dir, stopTips);
        if (pts.length >= 4) lines.push(pts);
      }
    };

    if (activeN.length) {
      for (const k of activeN) seedFrom(k, 1, sTips);
      for (const k of activeS) {
        const sx = POLE_R * Math.cos(POLE_ANGLES[k]), sy = POLE_R * Math.sin(POLE_ANGLES[k]);
        const hits = lines.filter(l => Math.hypot(l[l.length - 1][0] - sx, l[l.length - 1][1] - sy) < 0.95).length;
        if (hits < 3) seedFrom(k, -1, nTips);
      }
      // 5 极以上时（如 8 极全开）在孔径中圈补种子线，避免相邻 45° 极间短弧遮蔽内区四叶草形态
      if (activeN.length + activeS.length >= 5) {
        for (let q = 0; q < 12; q++) {
          const a = (q + 0.5) * TAU / 12;
          const x0 = 1.55 * Math.cos(a), y0 = 1.55 * Math.sin(a);
          const bwd = trace(x0, y0, -1, nTips);
          const fwd = trace(x0, y0, 1, sTips);
          const full = bwd.concat(fwd.slice(1));
          if (full.length >= 6) lines.push(full);
        }
      }
    } else {
      for (const k of activeS) seedFrom(k, -1, nTips);
    }
    return lines;
  }

  // 「磁场生成」五步演化预设（极角顺序 k=0..7 为 0°,45°,90°,135°,180°,225°,270°,315°）
  const GENESIS_STEPS = [
    {
      name: '1 · 单极喷泉',
      poles: [0, 0, 0, 0, 0, 0, 0, 1],
      probe: [0, 0],
      title: '步骤 1 · 单个电磁铁（右手定则定出 N 极）',
      body: '只给右上角 1 根绕线铁芯通电，四指顺铜线电流方向，大拇指指向内端面即形成 N 极。磁感线像喷泉一样向四周放射，此时圆心磁场不为零。'
    },
    {
      name: '2 · 偶极穿心',
      poles: [0, 0, 0, -1, 0, 0, 0, 1],
      probe: [0, 0],
      title: '步骤 2 · 对面放异号 S（偶极穿心 · 中心翻倍）',
      body: '在正对面通电放一个 S 极（磁力漏斗）。磁感线从右上 N 笔直穿过圆心冲进左下 S，两极磁场同向叠加，中心场强翻倍——这就是平移电子束的偶极场。'
    },
    {
      name: '3 · 两N对顶',
      poles: [0, 0, 0, 1, 0, 0, 0, 1],
      probe: [0, 0],
      title: '步骤 3 · 关键转折：对面改同号 N（迎面对撞出零点！）',
      body: '把对面翻成同号 N 极，两股磁感线在圆心迎面相撞、严格对消出中心零点（B = 0）！撞上的磁感线无处可去，被迫向左上与右下垂直弯折挤出——四叶草雏形诞生。'
    },
    {
      name: '4 · 四叶草闭合',
      poles: [0, -1, 0, 1, 0, -1, 0, 1],
      probe: [1.25, 0],
      title: '步骤 4 · 两侧补两 S 极（四叶草成型 + 近大远小推出 |B| ∝ r）',
      body: '在刚才磁感线被挤出的两侧补上两个 S 极，把弯折出的磁感线吸走并经外圈铁轭回磁，四叶草彻底闭合！拖动探针 P 切换「首尾相接」：圆心 4 矢量首尾归零，一偏轴就因近大远小破缺生出净场。'
    },
    {
      name: '5 · 空隙补 B 组',
      poles: [-1, -1, 1, 1, -1, -1, 1, 1],
      probe: [1.25, 0],
      title: '步骤 5 · 在 4 个空隙插入蓝色 B 组（八极双四极叠加）',
      body: '4 个铜色 A 极之间正好空出 4 个 45° 缝隙。插入第二套蓝色 4 极（同样是两 N 对顶 + 两 S 吸走）后，两朵四叶草叠加成一个旋转 22.5° 的新四叶草——任意点击 8 个极还可亲手拼场！'
    }
  ];

  // 解析二维/三维磁场（mT），保证中心与高阶对称性严格精确
  // 返回 [Bx, By, Bz] (mT)
  function fieldAt(x, y, z, wiring, ia, ib, fourPole = false) {
    const u = z / SIGMA_Z;
    const g = Math.exp(-u * u);
    const gp = -2 * u / SIGMA_Z * g;
    if (wiring === 'dipole') {
      const b0 = 14 * ia;
      return [0, g * b0, gp * b0 * y];
    }
    if (wiring === 'oct') {
      // 真八极场：Φ = C(x³y - xy³)，B = -∇Φ，|B| ∝ r³，4 重对称
      const c = 1.95 * ia;
      const bx = -c * (3 * x * x * y - y * y * y);
      const by = -c * (x * x * x - 3 * x * y * y);
      const bz = gp * c * (x * x * x * y - x * y * y * y);
      return [g * bx, g * by, bz];
    }
    const ga = G_SCALE * ia;
    const gb = G_SCALE * (fourPole ? 0 : ib);
    const bx = g * (ga * y + gb * x);
    const by = g * (ga * x - gb * y);
    const bz = gp * (ga * x * y + 0.5 * gb * (x * x - y * y));
    return [bx, by, bz];
  }

  // 在给定电子位置 (x, y, z) 处分解磁场与电子洛伦兹力（15 kV 沿 +z 入射）
  // 电子电荷 q = -e，v = (0, 0, vz)：F_x = +e*vz*By, F_y = -e*vz*Bx (单位 pN)
  function probeAt(x, y, wiring, ia, ib, fourPole = false, kv = 15) {
    const speed = 299792458 * Math.sqrt(1 - (1 + kv / 510.99895) ** -2);
    const kF = 1.602176634e-10 * speed; // mT -> pN: 1e-3 T * 1.602e-19 C * speed * 1e12 pN/N
    const B = fieldAt(x, y, 0, wiring, ia, ib, fourPole);
    const BA = wiring === 'quad' ? fieldAt(x, y, 0, 'quad', ia, 0, true) : [0, 0, 0];
    const BB = wiring === 'quad' && !fourPole ? fieldAt(x, y, 0, 'quad', 0, ib, false) : [0, 0, 0];
    const F = [kF * B[1], -kF * B[0], 0];
    const FA = [kF * BA[1], -kF * BA[0], 0];
    const FB = [kF * BB[1], -kF * BB[0], 0];
    const strengths = poleStrengths(wiring, ia, ib, fourPole);
    const poleBs = strengths.map((s, k) => singlePoleB(k, s, x, y));
    const r = Math.hypot(x, y);
    const Fr = r > 1e-6 ? (x * F[0] + y * F[1]) / r : 0;
    const Fphi = r > 1e-6 ? (-y * F[0] + x * F[1]) / r : 0;
    return { x, y, r, B, BA, BB, F, FA, FB, Fr, Fphi, strengths, poleBs };
  }

  // 双四极主轴与倍角关系（返回强度与压扁/拉伸轴角度，单位度，0..180）
  function axesOf(ia, ib, fourPole = false) {
    const eb = fourPole ? 0 : ib;
    const mag = Math.hypot(ia, eb);
    if (mag < 1e-6) return { mag: 0, squeezeDeg: 90, stretchDeg: 0, doubleDeg: 0 };
    // F_r ∝ ia*cos(2θ) - ib*sin(2θ)
    // 拉伸轴：cos(2θ) = ia/mag, sin(2θ) = -ib/mag
    // 压扁(聚焦)轴：cos(2θ) = -ia/mag, sin(2θ) = ib/mag
    const stretchRad = 0.5 * Math.atan2(-eb, ia);
    const squeezeRad = stretchRad + Math.PI / 2;
    const norm180 = a => ((a * 180 / Math.PI) % 180 + 180) % 180;
    const doubleDeg = ((Math.atan2(eb, ia) * 180 / Math.PI) % 360 + 360) % 360;
    return {
      mag,
      squeezeDeg: norm180(squeezeRad),
      stretchDeg: norm180(stretchRad),
      squeezeRad,
      stretchRad,
      doubleDeg
    };
  }

  // 独立八极（无物镜，仅演示 3 种接线对平行圆束的截形影响：平移 / 椭圆 / 四角星）
  function traceStandalone(wiring, ia, ib, fourPole = false, nRays = 32, kv = 15) {
    const voltage = kv * 1000, rest = 510998.95, c = 299792458;
    const kLor = 1e-6 * c / Math.sqrt(voltage * (voltage + 2 * rest)); // mT -> T (1e-3) * mm -> m (1e-3)
    const steps = 48, dz = (Z_END - Z_START) / steps;
    // 教学演示放大系数，使 0.7 A 励磁下出射变形清晰落在 ±2.4 mm 视窗内
    const scale = wiring === 'dipole' ? 0.52 : wiring === 'oct' ? 1.55 : 0.42;
    const rays = [];
    for (let j = 0; j < nRays; j++) {
      const th = -Math.PI / 2 + j * TAU / nRays;
      let x = ENTRANCE_R * Math.cos(th), y = ENTRANCE_R * Math.sin(th), vx = 0, vy = 0;
      const pts = [[x, y, Z_START]];
      for (let i = 0; i < steps; i++) {
        const z = Z_START + i * dz;
        const accel = (px, py, pz) => {
          const B = fieldAt(px, py, pz, wiring, ia, ib, fourPole);
          // 电子 F = -e(v×B): ax = +k*By, ay = -k*Bx
          return [kLor * scale * B[1], -kLor * scale * B[0]];
        };
        const [ax1, ay1] = accel(x, y, z);
        const [ax2, ay2] = accel(x + 0.5 * dz * vx, y + 0.5 * dz * vy, z + 0.5 * dz);
        const [ax3, ay3] = accel(x + 0.5 * dz * (vx + 0.5 * dz * ax1), y + 0.5 * dz * (vy + 0.5 * dz * ay1), z + 0.5 * dz);
        const [ax4, ay4] = accel(x + dz * (vx + 0.5 * dz * ax2), y + dz * (vy + 0.5 * dz * ay2), z + dz);
        x += dz * (vx + dz * (ax1 + ax2 + ax3) / 6);
        y += dz * (vy + dz * (ay1 + ay2 + ay3) / 6);
        vx += dz * (ax1 + 2 * ax2 + 2 * ax3 + ax4) / 6;
        vy += dz * (ay1 + 2 * ay2 + 2 * ay3 + ay4) / 6;
        pts.push([x, y, z + dz]);
      }
      rays.push({ angle: th, pts });
    }
    return { rays, steps, zStart: Z_START, zEnd: Z_END };
  }

  // 物镜聚焦 + 寄生像散 (errA, errB) + 八极消像散 (ia, ib) 的三维双焦线光学系统
  // 在主轴共转系中求解厚透镜 + 净四极场轨迹，清晰呈现两条正交焦线 f1、f2 与最小弥散圆。
  function columnModel(opts) {
    const {
      focus = 0, // 相对标称合焦的焦点微调（-2.8..+2.8 mm，正值让焦点更靠近物镜/欠焦）
      errA = 0, errB = 0, // 寄生像散矢量 (A)
      ia = 0, ib = 0, fourPole = false,
      wobble = 0 // 实时抖焦偏移 (mm)
    } = opts;
    const effB = fourPole ? 0 : ib;
    const netA = errA + ia;
    const netB = errB + effB;
    const netMag = Math.hypot(netA, netB);
    // 净像散主轴（axis1 聚焦更强、先成焦线 f1；axis2 聚焦更弱、后成焦线 f2）
    const ax = axesOf(netA, netB, false);
    const phi1 = netMag > 1e-6 ? ax.squeezeRad : Math.PI / 2;
    const phi2 = phi1 + Math.PI / 2;

    // 标称焦距 z0（从 z=0 透镜中心向下量）；focus>0 增强物镜励磁 → 焦面向上移（z 变小）
    const fMean = SPEC_Z - focus - wobble;
    // 像散引起两主轴屈光度劈裂：1/f1 = 1/fMean + ΔP, 1/f2 = 1/fMean - ΔP
    const splitP = 0.036 * netMag; // mm^-1 per A，netMag=0.8 时两焦线相距约 4.2 mm，3D 极其直观
    const p0 = 1 / Math.max(3.2, fMean);
    const p1 = p0 + splitP;
    const p2 = Math.max(0.035, p0 - splitP);
    const f1 = 1 / p1;
    const f2 = 1 / p2;
    // 最小弥散圆位置 zClc：使 |r1(z)| = |r2(z)| → (z - f1)/f1 = (f2 - z)/f2 → z = 2*f1*f2 / (f1 + f2) = 1/p0 = fMean
    const zClc = 2 * f1 * f2 / (f1 + f2);

    // 电子在厚透镜区 (z ∈ [-2.6, +2.6]) 平滑弯折，之后沿直线飞向焦线
    // 解析平滑轨迹确保 f1、f2、zClc 与采样光锥严格一致且 60fps 零抖动
    const THICK = 2.4;
    function profile(z, f) {
      if (z <= -THICK) return 1;
      if (z < THICK) {
        const t = (z + THICK) / (2 * THICK);
        const s = t * t * (3 - 2 * t); // C1 平滑弯折
        const exitVal = 1 - THICK / f;
        const exitSlope = -1 / f;
        // 三次 Hermite 插值衔接 (-THICK: val=1, slope=0) 到 (+THICK: val=exitVal, slope=exitSlope)
        const h = 2 * THICK;
        const h00 = 2 * t * t * t - 3 * t * t + 1;
        const h01 = -2 * t * t * t + 3 * t * t;
        const h11 = t * t * t - t * t;
        return h00 * 1 + h01 * exitVal + h11 * h * exitSlope;
      }
      return 1 - z / f;
    }

    // 给定截面 z，返回椭圆束斑两主轴半宽 (mm)、圆度、有效 RMS 半径与拉丝方向角
    // 加入极小衍射/球差底限 rMin=0.025 mm，保证完全合焦时有细腻针尖斑
    const R_MIN = 0.025;
    function spotAt(z) {
      const c1 = profile(z, f1);
      const c2 = profile(z, f2);
      const s1 = Math.hypot(ENTRANCE_R * c1, R_MIN); // 沿主轴 1 的半宽
      const s2 = Math.hypot(ENTRANCE_R * c2, R_MIN); // 沿主轴 2 的半宽
      const major = Math.max(s1, s2), minor = Math.min(s1, s2);
      const roundness = minor / Math.max(1e-6, major);
      const rms = Math.hypot(s1, s2) / Math.SQRT2;
      // 拉丝方向（长轴角度）：若 s1 > s2 则沿 phi1，否则沿 phi2
      const streakRad = s1 >= s2 ? phi1 : phi2;
      const streakDeg = ((streakRad * 180 / Math.PI) % 180 + 180) % 180;
      return { z, s1, s2, major, minor, roundness, rms, phi1, phi2, streakRad, streakDeg };
    }

    // 生成两套正交电子扇面（每套 7 条射线，用于 3D 双焦线光锥直观展示）
    function fanRays(axisAngle, f, count = 7) {
      const ca = Math.cos(axisAngle), sa = Math.sin(axisAngle);
      const steps = 44, dz = (Z_END - Z_START) / steps;
      const list = [];
      for (let j = 0; j < count; j++) {
        const frac = count === 1 ? 0 : (2 * j / (count - 1) - 1);
        const r0 = ENTRANCE_R * frac;
        const pts = [];
        for (let i = 0; i <= steps; i++) {
          const z = Z_START + i * dz;
          const r = r0 * profile(z, f);
          pts.push([r * ca, r * sa, z]);
        }
        list.push(pts);
      }
      return list;
    }

    // 生成圆环 12 根外包络射线（展现整束 3D 截面如何从圆→焦线1→弥散圆→焦线2）
    function ringRays(count = 12) {
      const c1 = Math.cos(phi1), s1 = Math.sin(phi1);
      const c2 = Math.cos(phi2), s2 = Math.sin(phi2);
      const steps = 44, dz = (Z_END - Z_START) / steps;
      const list = [];
      for (let j = 0; j < count; j++) {
        const th = j * TAU / count;
        const u1 = ENTRANCE_R * Math.cos(th), u2 = ENTRANCE_R * Math.sin(th);
        const pts = [];
        for (let i = 0; i <= steps; i++) {
          const z = Z_START + i * dz;
          const a = u1 * profile(z, f1), b = u2 * profile(z, f2);
          pts.push([a * c1 + b * c2, a * s1 + b * s2, z]);
        }
        list.push(pts);
      }
      return list;
    }

    return {
      netA, netB, netMag, phi1, phi2,
      squeezeDeg: ax.squeezeDeg, stretchDeg: ax.stretchDeg,
      f1, f2, zClc, fMean,
      astigDiffMm: Math.abs(f2 - f1),
      spotAt, fanRays, ringRays
    };
  }

  // 预设像散来源案例（用于 Tab 3 抵消演示与 Tab 4 真机盲调）
  const DEFECTS = [
    { id: 'oval', name: '极靴 0.6% 椭圆误差', desc: '加工微偏引入 35° 寄生四极场', errA: -0.26, errB: 0.72 },
    { id: 'carbon', name: '光阑边缘碳污染带电', desc: '单侧沉积碳斑产生 118° 寄生四极场', errA: 0.44, errB: -0.66 },
    { id: 'tilt', name: '45° 斜向寄生像散', desc: '经典斜像散：只留 4 极(关 B) 完全无解', errA: 0.0, errB: 0.78 },
    { id: 'diag', name: '152° 混合斜像散', desc: '需要 A 组与 B 组按特定比例配合归零', errA: -0.45, errB: -0.68 }
  ];

  // 在给定二维网格上生成四叶草/偶极/真八极磁感线（供 3D 与 2D 共用）
  function fieldLines2D(wiring, ia, ib, fourPole = false, rMax = 3.25) {
    const mag = wiring === 'quad' ? Math.hypot(ia, fourPole ? 0 : ib) : Math.abs(ia);
    if (mag < 0.02) return [];
    const lines = [];
    const trace = (x0, y0, dir) => {
      const pts = [[x0, y0]];
      let x = x0, y = y0;
      const ds = 0.09;
      for (let i = 0; i < 90; i++) {
        const B = fieldAt(x, y, 0, wiring, ia, ib, fourPole);
        const len = Math.hypot(B[0], B[1]);
        if (len < 1e-5) break;
        x += dir * ds * B[0] / len;
        y += dir * ds * B[1] / len;
        if (Math.hypot(x, y) > rMax) break;
        pts.push([x, y]);
      }
      return pts;
    };
    const join = (x0, y0) => {
      const bwd = trace(x0, y0, -1).reverse();
      const fwd = trace(x0, y0, 1).slice(1);
      return bwd.concat(fwd);
    };
    if (wiring === 'dipole') {
      for (const x0 of [-2.2, -1.35, -0.5, 0.5, 1.35, 2.2]) lines.push(join(x0, 0));
      return lines;
    }
    if (wiring === 'oct') {
      // 8 瓣对称流线，每瓣两条
      for (let q = 0; q < 8; q++) {
        const a = (q + 0.5) * Math.PI / 4;
        for (const r0 of [1.45, 2.25]) lines.push(join(r0 * Math.cos(a), r0 * Math.sin(a)));
      }
      return lines;
    }
    // 双四极：4 个象限各 3 条双曲线，顶点沿拉伸/压扁轴旋转
    const ax = axesOf(ia, ib, fourPole);
    const base = ax.stretchRad;
    for (let q = 0; q < 4; q++) {
      const a = base + q * Math.PI / 2;
      for (const r0 of [0.75, 1.45, 2.2]) lines.push(join(r0 * Math.cos(a), r0 * Math.sin(a)));
    }
    return lines;
  }

  return {
    POLE_R, POLE_ANGLES, Z_START, Z_END, SPEC_Z, ENTRANCE_R, DEFECTS, GENESIS_STEPS,
    poleStrengths, singlePoleB, customField, customFieldLines, fieldAt, probeAt, axesOf,
    traceStandalone, columnModel, fieldLines2D
  };
})();
