'use strict';
// 三大线圈三维舞台渲染器：在 site/optics/ 顶层纯手写，沿用 instruments.build 棚灯光照材质。
// 支持三幕：trio（三台同框）、solo（单台解剖 + 玻璃切面）、stack（镜筒串联）。
function coilsLayout(root, w, h) {
  const act = document.body.dataset.coilsAct || 'trio';
  const compact = w < 760;
  const stacked = compact || (act !== 'trio' && w < 860);
  root.classList.toggle('coils-stacked', stacked);
  const hudW = act === 'trio' || stacked ? 0 : Math.min(312, Math.max(236, Math.round(w * 0.295)));
  const width = act === 'trio' || stacked ? w : Math.max(260, w - hudW - 18);
  const top = compact ? 52 : 64;
  const bottom = Math.max(top + 140, h - (compact ? 78 : 88));
  let extentW, extentH;
  if (act === 'trio') {
    extentW = 63.5;
    extentH = 31.5;
  } else if (act === 'stack') {
    extentW = 24.5;
    extentH = 46.5;
  } else {
    extentW = 26.5;
    extentH = 31.2;
  }
  const scale = Math.min(width * 0.90 / extentW, (bottom - top) * 0.94 / extentH);
  root.style.setProperty('--coils-hud-w', hudW + 'px');
  root.style.setProperty('--coils-center', (width * 0.5).toFixed(1) + 'px');
  return { width, top, bottom, scale, hudW, stacked };
}

function coilsFieldLines(iron) {
  return iron ? coilsIronLines : coilsOptics.airFieldPaths().map(points => [{ points }]);
}

function createCoilsScene(pane, s) {
  const T = THREE, TAU = Math.PI * 2;
  const B = instruments.build;
  const { solid, field, beam } = pane;
  const TRIO_X = { solenoid: -20.5, saddle: 0, octupole: 20.5 };
  const TRIO_SCALE = 0.80;

  // 通用半透明与动态材质池（随主题重建）
  let themeKey = '';
  let matCache = null;

  function colors() {
    const lt = s.light;
    return {
      field: lt ? 0x007a6e : 0x56e4d0,
      beam: lt ? 0xb85600 : 0xffb759,
      beamHi: lt ? 0xd9480f : 0xfff5d6,
      force: lt ? 0xc8374a : 0xff7082,
      ghost: lt ? 0x526a7b : 0x9ab0c4,
      slice: lt ? 0x007c70 : 0x5ee0ca,
      cmd: lt ? 0x2c63b8 : 0x7cb6ff,
      current: lt ? 0xffe082 : 0xfff2b0,
      screenBg: lt ? 0xe5edf3 : 0x101c28,
      screenRing: lt ? 0x99aebf : 0x2f4558,
      wafer: lt ? 0xdce6ee : 0x152633,
      grid: lt ? 0x7e96aa : 0x45627b,
      poleN: lt ? 0xd94848 : 0xff6f6f,
      poleS: lt ? 0x2c66c4 : 0x67a7ff
    };
  }

  function makeMats() {
    const c = colors();
    const xray = new T.MeshStandardMaterial({
      color: s.light ? 0x6f8498 : 0x9bb2c9,
      roughness: 0.35, metalness: 0.45,
      transparent: true, opacity: s.light ? 0.22 : 0.18, depthWrite: false
    });
    const dimPole = new T.MeshStandardMaterial({
      color: s.light ? 0x8ea0b2 : 0x3b4a5c,
      roughness: 0.6, metalness: 0.2,
      transparent: true, opacity: 0.16, depthWrite: false
    });
    const ghostCopper = new T.MeshBasicMaterial({
      color: 0xff974e, transparent: true, opacity: 0.11, depthWrite: false
    });
    const ironSabotage = new T.MeshStandardMaterial({
      color: s.light ? 0x5a6878 : 0x3a4757,
      roughness: 0.42, metalness: 0.65,
      transparent: true, opacity: 0.78
    });
    const eddyRim = new T.MeshBasicMaterial({
      color: s.light ? 0xc8551a : 0xff8b4d, transparent: true, opacity: 0.52
    });
    return { xray, dimPole, ghostCopper, ironSabotage, eddyRim };
  }

  function clearGroup(g) {
    g.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.isInstancedMesh) obj.dispose();
      if (obj.material && !obj.material.isShaderMaterial &&
          (!matCache || !Object.values(matCache).includes(obj.material))) {
        obj.material.dispose();
      }
    });
    g.clear();
  }

  function disposeMats() {
    if (!matCache) return;
    for (const m of Object.values(matCache)) m.dispose();
    matCache = null;
  }

  // ---------- 1. 螺线管（聚光镜 / 物镜）3D 硬件 ----------
  function buildSolenoidBody(parent, opts) {
    const { shell, iron, dim } = opts;
    const g = new T.Group();
    parent.add(g);
    const gap = shell === 'cut' ? 1.22 : 0;
    const showIron = iron && shell !== 'wire';
    const yokeMat = shell === 'xray' ? matCache.xray : 'steel';
    const darkMat = shell === 'xray' ? matCache.xray : 'dark';
    const brightMat = shell === 'xray' ? matCache.xray : 'bright';

    if (showIron) {
      B.ring(g, 8.92, 10, -4.09, 4.09, darkMat, gap, 0.09, yokeMat);
      for (const side of [1, -1]) {
        const profile = [
          [1.6, 1.28], [1.69, 1.22], [3.74, 2.33], [3.8, 2.42], [3.8, 4.10], [9.93, 4.10],
          [10, 4.17], [10, 5.42], [9.82, 5.6], [1.8, 5.6], [1.6, 5.4]
        ];
        B.lathe(g, profile.map(([r, h]) => [r, h * side]), yokeMat, gap, brightMat);
        if (shell === 'cut') {
          B.ring(g, 1.61, 3.48, side * 5.62 - 0.07, side * 5.62 + 0.07, 'dark', gap);
          B.ring(g, 1.76, 2.17, side * 5.72 - 0.05, side * 5.72 + 0.05, 'bright', gap);
          B.ring(g, 9.97, 10.036, side * 4.22 - 0.06, side * 4.22 + 0.06, 'bright', gap);
          B.ring(g, 3.98, 8.67, side * 3.83 - 0.16, side * 3.83 + 0.16, 'black', gap);
          B.bolts(g, 7.52, side * 5.6, gap, 7, 0.3);
        }
      }
    }

    // 铜绕组（拆铁壳 / 裸铜模式下完整绕圈，突出“像卷胶带一样绕电子束整圈缠绕”）
    const wireGap = showIron ? gap : 0;
    const copperKey = dim ? matCache.dimPole : 'copper';
    const wireKey = dim ? matCache.dimPole : 'wire';
    if (showIron && shell === 'cut') {
      B.ring(g, 4.29, 8.53, -3.66, 3.66, copperKey, wireGap, 0.055, 'black');
      for (let i = 0; i < 18; i++) {
        const h = 0.39 * (i - 8.5);
        B.loop(g, 4.32, h, 0.17, copperKey, wireGap);
        if (i === 0 || i === 17) B.loop(g, 8.45, h, 0.18, wireKey, wireGap);
      }
      // 剖面密排铜线端面
      const ends = new T.InstancedMesh(
        new T.CylinderGeometry(0.155, 0.155, 0.055, 14),
        new T.MeshStandardMaterial({ color: dim ? 0x5c6876 : 0xf69b5f, roughness: 0.4, metalness: 0.32 }),
        2 * 18 * 10
      );
      const m = new T.Matrix4(), v = new T.Vector3(), q = new T.Quaternion(), sc = new T.Vector3(1, 1, 1);
      let idx = 0;
      for (const side of [-1, 1]) {
        const t = gap * side;
        q.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(Math.cos(t), 0, -Math.sin(t)));
        for (let row = 0; row < 18; row++) for (let col = 0; col < 10; col++) {
          const r = 4.44 + 0.415 * col;
          v.set(r * Math.sin(t), 0.39 * (row - 8.5), r * Math.cos(t));
          m.compose(v, q, sc);
          ends.setMatrixAt(idx, m);
          ends.setColorAt(idx++, new T.Color().setScalar(0.66 + 0.32 * (col % 4) / 3));
        }
      }
      g.add(ends);
    } else {
      // 透壳或裸铜或拆铁壳：清晰多层同心铜圈
      const rows = shell === 'wire' || !iron ? 11 : 10;
      const radii = shell === 'wire' || !iron ? [4.6, 6.2, 7.8] : [4.6, 6.4, 8.1];
      for (let rIdx = 0; rIdx < radii.length; rIdx++) {
        for (let i = 0; i < rows; i++) {
          const h = (i - (rows - 1) / 2) * (6.8 / (rows - 1));
          B.loop(g, radii[rIdx], h, 0.22, rIdx === 0 ? wireKey : copperKey, 0);
        }
      }
    }
    return g;
  }

  // ---------- 2. 鞍形扫描偏转线圈 3D 硬件 ----------
  function buildSaddleBody(parent, opts) {
    const { shell, sabotageIron, dim } = opts;
    const g = new T.Group();
    parent.add(g);
    const { paths, turns, layers, radius } = scanOptics;
    const cut = shell === 'cut';
    const gap = cut ? 1.03 : 0;

    if (shell !== 'wire') {
      const ringMat = shell === 'xray' ? matCache.xray : 'steel';
      const brightMat = shell === 'xray' ? matCache.xray : 'bright';
      const darkMat = shell === 'xray' ? matCache.xray : 'dark';
      for (const h of [-5.6, 5.6]) {
        B.ring(g, 7.02, 8.06, h - 0.41, h + 0.41, ringMat, gap, 0.11, brightMat);
        if (cut) {
          B.ring(g, 8.05, 8.11, h - 0.09, h + 0.09, 'black', gap);
          B.bolts(g, 7.63, h + 0.4, gap, 6, 0.22);
        }
      }
      for (let i = 0; i < 4; i++) {
        const angle = Math.PI * (i + 0.5) / 2;
        if (cut && (i === 0 || i === 3)) continue;
        const bar = B.mesh(g, new T.BoxGeometry(0.54, 10.4, 1.24), darkMat);
        bar.rotation.y = angle;
        bar.position.set(6.8 * Math.sin(angle), 0, 6.8 * Math.cos(angle));
      }
    }

    // 强行套上的实心软铁壳（破坏实验：演示大电感与涡流滞后）
    if (sabotageIron && shell !== 'wire') {
      const ironGap = 1.05;
      B.ring(g, 7.45, 8.85, -5.2, 5.2, matCache.ironSabotage, ironGap, 0.12, 'steel');
      B.loop(g, 8.88, 3.2, 0.11, matCache.eddyRim, ironGap);
      B.loop(g, 8.88, 0, 0.11, matCache.eddyRim, ironGap);
      B.loop(g, 8.88, -3.2, 0.11, matCache.eddyRim, ironGap);
    }

    const copperKey = dim ? matCache.dimPole : 'copper';
    const enamelKey = dim ? matCache.dimPole : 'enamel';
    const turnStride = shell === 'wire' ? 2 : 1;
    for (let axis = 0; axis < 2; axis++) {
      for (let n = 0; n < paths.length; n++) {
        const local = n % turns;
        if (shell === 'wire' && local % turnStride !== 0 && local !== turns - 1) continue;
        const front = !axis && n < turns && cut;
        if (front && n !== 0 && n !== turns - 1) continue;
        const pts = paths[n].map(([x, y, z]) => new T.Vector3(axis ? -y : x, -z, axis ? x : y));
        const curve = new T.CatmullRomCurve3(pts, true);
        const wire = new T.TubeGeometry(curve, 84, shell === 'wire' ? 0.15 : 0.115, 8, true);
        const layerList = shell === 'wire' ? [2] : [0, 2, 4];
        for (const i of layerList) {
          if (front && i !== 2) continue;
          if (shell !== 'wire' && i > 0 && i < layers - 1 && local !== 0 && local !== turns - 1) continue;
          const m = B.mesh(g, wire, front ? matCache.ghostCopper : axis ? enamelKey : copperKey);
          const sc = 1 + (i - (layers - 1) / 2) * 0.24 / radius;
          m.scale.set(sc, 1, sc);
        }
      }
    }
    return g;
  }

  // ---------- 3. 八极消像散线圈 3D 硬件（纯手写，与电磁透镜同等工艺） ----------
  function buildOctupoleBody(parent, opts) {
    const { shell, fourPole, dim, ia = 0, ib = 0 } = opts;
    const g = new T.Group();
    parent.add(g);
    const R_IN = 7.45, R_OUT = 8.70, H = 3.35, TIP_R = 3.25;
    const gap = shell === 'cut' ? 0.92 : 0;

    // 外回磁轭环
    if (shell !== 'wire') {
      const yokeMat = shell === 'xray' ? matCache.xray : 'steel';
      const brightMat = shell === 'xray' ? matCache.xray : 'bright';
      const darkMat = shell === 'xray' ? matCache.xray : 'dark';
      B.ring(g, R_IN, R_OUT, -H, H, yokeMat, gap, 0.12, brightMat);
      for (const side of [-1, 1]) {
        B.ring(g, R_IN - 0.16, R_OUT + 0.18, side * H - 0.24, side * H + 0.24, darkMat, gap, 0.05, brightMat);
        if (shell === 'cut') {
          B.ring(g, R_OUT + 0.02, R_OUT + 0.09, side * (H - 0.55) - 0.06, side * (H - 0.55) + 0.06, 'bright', gap);
          B.bolts(g, (R_IN + R_OUT) * 0.5, side * (H + 0.24), gap, 6, 0.22);
        }
      }
    }

    // 8 个径向磁极（物理极角 θ，映射到 Three.js (x = r cos θ, y = 0, z = r sin θ)）
    // Group A (45°, 135°, 225°, 315°): 铜色；Group B (0°, 90°, 180°, 270°): 靛蓝漆包线
    const c = colors();
    const poleGeo = new T.CylinderGeometry(0.68, 0.88, R_IN - TIP_R - 0.35, 20);
    const tipGeo = new T.CylinderGeometry(0.92, 0.72, 0.42, 20);
    const capGeo = new T.CylinderGeometry(0.86, 0.86, 0.12, 20);
    const collarGeo = new T.CylinderGeometry(1.18, 1.18, 0.14, 24);
    const coilTurnGeo = new T.TorusGeometry(0.95, 0.145, 10, 28);
    coilTurnGeo.rotateX(Math.PI / 2);

    for (let k = 0; k < 8; k++) {
      const ang = k * Math.PI / 4; // 0°, 45°, 90°, ...
      const isGroupA = (k % 2) === 1; // 45°, 135°, 225°, 315°
      const disabled = (!isGroupA && fourPole) || dim;
      const poleGroup = new T.Group();
      // 让局部 +Y 沿径向朝外（从中心指向磁轭），使圆柱沿径向放置
      const dir = new T.Vector3(Math.cos(ang), 0, Math.sin(ang));
      poleGroup.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
      g.add(poleGroup);

      const coreMat = disabled ? matCache.dimPole : shell === 'xray' ? matCache.xray : 'steel';
      const tipMat = disabled ? matCache.dimPole : shell === 'xray' ? matCache.xray : 'bright';
      const darkMat = disabled ? matCache.dimPole : shell === 'xray' ? matCache.xray : 'dark';
      const wireMat = disabled ? matCache.dimPole : (isGroupA ? 'copper' : 'enamel');

      if (shell !== 'wire') {
        const stem = B.mesh(poleGroup, poleGeo, coreMat);
        stem.position.y = TIP_R + 0.35 + (R_IN - TIP_R - 0.35) * 0.5;
        const tip = B.mesh(poleGroup, tipGeo, tipMat);
        tip.position.y = TIP_R + 0.21;
        for (const ry of [TIP_R + 0.72, R_IN - 0.55]) {
          const col = B.mesh(poleGroup, collarGeo, darkMat);
          col.position.y = ry;
        }
        // 极面 N/S 轻微色环提示极性（仅当该组励磁明显且未禁用时亮起）
        const grpI = isGroupA ? ia : ib;
        if (!disabled && Math.abs(grpI) > 0.06) {
          // A组：45°/225°(k=1,5) 在 ia>0 时为 S(吸场)，135°/315°(k=3,7) 为 N(出场)
          // B组：0°/180°(k=0,4) 在 ib>0 时为 S(吸场)，90°/270°(k=2,6) 为 N(出场)
          const idxInGrp = Math.floor(k / 2);
          const isN = (idxInGrp % 2 === 1) ? grpI > 0 : grpI < 0;
          const cap = new T.Mesh(capGeo, new T.MeshBasicMaterial({
            color: isN ? c.poleN : c.poleS, transparent: true, opacity: Math.min(0.85, 0.28 + Math.abs(grpI) * 0.55)
          }));
          cap.position.y = TIP_R - 0.02;
          poleGroup.add(cap);
        }
      }

      // 每极 9 匝密绕铜/蓝线圈
      for (let j = 0; j < 9; j++) {
        const turn = B.mesh(poleGroup, coilTurnGeo, wireMat);
        turn.position.y = TIP_R + 0.96 + j * 0.295;
      }
    }
    return g;
  }

  // ---------- 通用底部荧光接收屏 ----------
  function buildScreen(parent, yPos, radius = 4.9) {
    const c = colors();
    const g = new T.Group();
    g.position.y = yPos;
    parent.add(g);
    B.ring(g, radius - 0.15, radius + 0.45, -0.45, 0.04, 'dark', 0, 0.06);
    B.ring(g, radius + 0.35, radius + 0.52, -0.18, 0.06, 'steel', 0, 0.04);
    const disk = new T.Mesh(
      new T.CylinderGeometry(radius, radius, 0.14, 72),
      new T.MeshStandardMaterial({ color: c.screenBg, roughness: 0.65, metalness: 0.25 })
    );
    disk.position.y = -0.07;
    g.add(disk);
    // 十字标尺 + 两个参考同心圆
    const pts = [];
    pts.push(-radius * 0.88, 0.02, 0, radius * 0.88, 0.02, 0);
    pts.push(0, 0.02, -radius * 0.88, 0, 0.02, radius * 0.88);
    for (const rr of [radius * 0.38, radius * 0.74]) {
      const segs = 48;
      for (let i = 0; i < segs; i++) {
        const a0 = i * TAU / segs, a1 = (i + 1) * TAU / segs;
        pts.push(rr * Math.cos(a0), 0.02, rr * Math.sin(a0), rr * Math.cos(a1), 0.02, rr * Math.sin(a1));
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    g.add(new T.LineSegments(geo, new T.LineBasicMaterial({ color: c.screenRing, transparent: true, opacity: 0.7 })));
    return g;
  }

  // ---------- 辅助：绘制箭头圆锥 ----------
  const coneGeo = new T.ConeGeometry(0.19, 0.62, 10);
  function addArrowCone(parent, pos, dir, color, opacity = 0.9, scale = 1) {
    const len = dir.length();
    if (len < 1e-6) return;
    const m = new T.Mesh(coneGeo, new T.MeshBasicMaterial({ color, transparent: true, opacity }));
    m.position.copy(pos);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().divideScalar(len));
    m.scale.setScalar(scale);
    parent.add(m);
  }

  // ---------- 磁场线渲染（螺线管 / 鞍形 / 八极） ----------
  function addSolenoidField(parent, offsetX, offsetY, sc, current, iron, dense) {
    if (Math.abs(current) < 0.05) return;
    const c = colors();
    const sgn = Math.sign(current);
    const strength = Math.min(1, Math.abs(current) / 2.2);
    const paths = coilsFieldLines(iron);
    const azCount = dense ? 8 : 4;
    const op = (s.light ? 0.56 : 0.48) * (0.35 + 0.65 * strength);
    const mat = new T.LineBasicMaterial({ color: c.field, transparent: true, opacity: op });
    for (let a = 0; a < azCount; a++) {
      const phi = a * TAU / azCount + 0.28;
      const cp = Math.cos(phi), sp = Math.sin(phi);
      for (let pIdx = 0; pIdx < paths.length; pIdx++) {
        if (!dense && iron && pIdx % 2 === 1) continue;
        const runs = paths[pIdx];
        if (runs.length > 1 && (a % 2 || pIdx % 2)) continue;
        for (const { points: raw, outside } of runs) {
          const arr = new Float32Array(raw.length * 3);
          for (let i = 0; i < raw.length; i++) {
            const r = raw[i][0], z = raw[i][1];
            arr[i * 3] = offsetX + r * cp * sc;
            arr[i * 3 + 1] = offsetY - z * sc;
            arr[i * 3 + 2] = r * sp * sc;
          }
          const geo = new T.BufferGeometry();
          geo.setAttribute('position', new T.BufferAttribute(arr, 3));
          const lineMat = mat.clone();
          if (outside) lineMat.opacity *= 0.18;
          parent.add(new T.Line(geo, lineMat));
          // 箭头放在中点，指示方向（反接电流会翻转！）
          if (runs.length === 1 && a % 2 === 0 && (pIdx === 1 || pIdx === paths.length - 1)) {
            const mid = Math.floor(raw.length * 0.5);
            const i0 = Math.max(0, mid - 1), i1 = Math.min(raw.length - 1, mid + 1);
            const p0 = new T.Vector3(offsetX + raw[i0][0] * cp * sc, offsetY - raw[i0][1] * sc, raw[i0][0] * sp * sc);
            const p1 = new T.Vector3(offsetX + raw[i1][0] * cp * sc, offsetY - raw[i1][1] * sc, raw[i1][0] * sp * sc);
            const d = p1.sub(p0).multiplyScalar(sgn);
            const pos = new T.Vector3(offsetX + raw[mid][0] * cp * sc, offsetY - raw[mid][1] * sc, raw[mid][0] * sp * sc);
            addArrowCone(parent, pos, d, c.field, Math.min(0.95, op + 0.3), sc * 0.9);
          }
        }
      }
    }
    mat.dispose();
  }

  function addSaddleField(parent, offsetX, offsetY, sc, ix, iy, dense) {
    const b0 = coilsOptics.saddleField(0, 0, 0, ix, iy, [0, 0, 0]);
    const mag = Math.hypot(b0[0], b0[1]);
    if (mag < 1e-5) return;
    const c = colors();
    const ux = b0[0] / mag, uy = b0[1] / mag; // 磁场在物理 XY 面的方向
    const px = -uy, py = ux; // 垂直于 B 的排布方向
    const strength = Math.min(1, mag / 0.006);
    const op = (s.light ? 0.68 : 0.58) * (0.35 + 0.65 * strength);
    const rows = dense ? [-3.0, -1.5, 0, 1.5, 3.0] : [-2.4, 0, 2.4];
    const cols = dense ? [-2.6, -1.3, 0, 1.3, 2.6] : [-2.0, 0, 2.0];
    const halfLen = 4.6;
    for (const z of rows) {
      for (const off of cols) {
        if (Math.abs(off) > 2.2 && Math.abs(z) > 2.2) continue;
        const pts = [];
        for (let k = -6; k <= 6; k++) {
          const t = k / 6 * halfLen;
          const x = ux * t + px * off;
          const y = uy * t + py * off;
          pts.push(offsetX + x * sc, offsetY - z * sc, y * sc);
        }
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
        parent.add(new T.Line(geo, new T.LineBasicMaterial({ color: c.field, transparent: true, opacity: op })));
        if (Math.abs(z) < 0.1 || (!dense && z === 0)) {
          const pos = new T.Vector3(offsetX + (px * off + ux * 1.4) * sc, offsetY - z * sc, (py * off + uy * 1.4) * sc);
          const dir = new T.Vector3(ux, 0, uy);
          addArrowCone(parent, pos, dir, c.field, Math.min(0.95, op + 0.25), sc * 0.92);
        }
      }
    }
  }

  function addOctupoleField(parent, offsetX, offsetY, sc, ia, ib, dense) {
    const gMag = Math.hypot(ia, ib);
    if (gMag < 0.03) return;
    const c = colors();
    const strength = Math.min(1, gMag / 0.75);
    const op = (s.light ? 0.68 : 0.58) * (0.38 + 0.62 * strength);
    const zLevels = dense ? [-1.5, 0, 1.5] : [0];
    const phi = 0.5 * Math.atan2(ib, ia); // 旋转角
    const b = [0, 0, 0];
    // 4 个象限的双曲四叶草流线（每个象限 2-3 条，精确积分 octupoleField）
    const rSeeds = dense ? [0.75, 1.45, 2.25] : [0.95, 1.95];
    for (const z of zLevels) {
      for (let q = 0; q < 4; q++) {
        // 每叶顶点沿 phi + q*π/2（在 A 组 ia>0 时，双曲线顶点在 0°, 90°, 180°, 270°）
        const ang = phi + q * Math.PI / 2;
        for (const r0 of rSeeds) {
          const traceHalf = (dirSign) => {
            const arr = [];
            let x = r0 * Math.cos(ang), y = r0 * Math.sin(ang);
            for (let i = 0; i < 40; i++) {
              arr.push([x, y]);
              coilsOptics.octupoleField(x, y, z, ia, ib, b);
              const bm = Math.hypot(b[0], b[1]);
              if (bm < 1e-7) break;
              const step = 0.16 * dirSign;
              x += b[0] / bm * step;
              y += b[1] / bm * step;
              if (Math.hypot(x, y) > 3.25) { arr.push([x, y]); break; }
            }
            return arr;
          };
          const back = traceHalf(-1).reverse();
          const fwd = traceHalf(1).slice(1);
          const full = back.concat(fwd);
          if (full.length < 3) continue;
          const posArr = new Float32Array(full.length * 3);
          for (let i = 0; i < full.length; i++) {
            posArr[i * 3] = offsetX + full[i][0] * sc;
            posArr[i * 3 + 1] = offsetY - z * sc;
            posArr[i * 3 + 2] = full[i][1] * sc;
          }
          const geo = new T.BufferGeometry();
          geo.setAttribute('position', new T.BufferAttribute(posArr, 3));
          parent.add(new T.Line(geo, new T.LineBasicMaterial({ color: c.field, transparent: true, opacity: op })));
          if (z === 0 && r0 === rSeeds[rSeeds.length - 1]) {
            const mid = Math.floor(full.length * 0.5);
            const p0 = full[Math.max(0, mid - 1)], p1 = full[Math.min(full.length - 1, mid + 1)];
            const pos = new T.Vector3(offsetX + full[mid][0] * sc, offsetY - z * sc, full[mid][1] * sc);
            const dir = new T.Vector3(p1[0] - p0[0], 0, p1[1] - p0[1]);
            addArrowCone(parent, pos, dir, c.field, Math.min(0.95, op + 0.25), sc * 0.85);
          }
        }
      }
    }
  }

  // ---------- 电子束环（12 条轨迹 + 12 点白金标记珠 + 屏上落点轮廓） ----------
  const beadGeo = new T.SphereGeometry(0.16, 12, 10);
  const markerBeadGeo = new T.SphereGeometry(0.24, 14, 12);
  let animTokens = []; // { bundle, offsetX, offsetY, sc, beads, markerBeads }
  let currentTokens = []; // 裸铜绕法模式下的电流流动光珠

  function addBeamBundle(parent, bundle, opts) {
    const { offsetX = 0, offsetY = 0, sc = 1, showMarker = true, screenZ, ghostRing, cmdCenter, stackTrail } = opts;
    const c = colors();
    const beamOp = s.light ? 0.66 : 0.54;

    // 12 条发光轨迹（k = 0 十二点钟轨迹加亮）
    for (let k = 0; k < bundle.length; k++) {
      const ray = bundle[k];
      const arr = new Float32Array(ray.count * 3);
      for (let i = 0; i < ray.count; i++) {
        arr[i * 3] = offsetX + ray.pts[i * 3] * sc;
        arr[i * 3 + 1] = offsetY - ray.pts[i * 3 + 2] * sc;
        arr[i * 3 + 2] = ray.pts[i * 3 + 1] * sc;
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(arr, 3));
      const isMark = k === 0 && showMarker;
      const mat = new T.LineBasicMaterial({
        color: isMark ? c.beamHi : c.beam,
        transparent: true,
        opacity: isMark ? 0.96 : beamOp
      });
      parent.add(new T.Line(geo, mat));
    }

    // 入口圆环轮廓（浅虚线/淡环提示“进来的样子”）
    const entPts = [];
    for (let k = 0; k <= bundle.length; k++) {
      const ray = bundle[k % bundle.length];
      entPts.push(offsetX + ray.pts[0] * sc, offsetY - ray.pts[2] * sc, ray.pts[1] * sc);
    }
    const entGeo = new T.BufferGeometry();
    entGeo.setAttribute('position', new T.Float32BufferAttribute(entPts, 3));
    parent.add(new T.Line(entGeo, new T.LineBasicMaterial({ color: c.beam, transparent: true, opacity: 0.55 })));

    // 底部荧光屏上的落点轮廓 + 虚线入口对照 + 12 点钟落点白金珠
    if (screenZ !== undefined) {
      const yScr = offsetY - screenZ * sc + 0.06;
      if (ghostRing) {
        const gPts = [];
        for (let k = 0; k <= ghostRing.length; k++) {
          const p = ghostRing[k % ghostRing.length];
          gPts.push(offsetX + p[0] * sc, yScr, p[1] * sc);
        }
        const gGeo = new T.BufferGeometry();
        gGeo.setAttribute('position', new T.Float32BufferAttribute(gPts, 3));
        const gLine = new T.Line(gGeo, new T.LineDashedMaterial({
          color: c.ghost, dashSize: 0.28 * sc, gapSize: 0.2 * sc, transparent: true, opacity: 0.58
        }));
        gLine.computeLineDistances();
        parent.add(gLine);
      }
      if (cmdCenter) {
        const cr = 1.15 * sc, cPts = [];
        for (let k = 0; k <= 24; k++) {
          const a = k * TAU / 24;
          cPts.push(offsetX + cmdCenter[0] * sc + cr * Math.cos(a), yScr + 0.01, cmdCenter[1] * sc + cr * Math.sin(a));
        }
        const cGeo = new T.BufferGeometry();
        cGeo.setAttribute('position', new T.Float32BufferAttribute(cPts, 3));
        const cLine = new T.Line(cGeo, new T.LineDashedMaterial({
          color: c.cmd, dashSize: 0.24 * sc, gapSize: 0.16 * sc, transparent: true, opacity: 0.85
        }));
        cLine.computeLineDistances();
        parent.add(cLine);
      }
      if (stackTrail && stackTrail.length >= 2) {
        const tPts = [];
        for (const pt of stackTrail) tPts.push(offsetX + pt[0] * sc, yScr + 0.01, pt[1] * sc);
        const tGeo = new T.BufferGeometry();
        tGeo.setAttribute('position', new T.Float32BufferAttribute(tPts, 3));
        parent.add(new T.Line(tGeo, new T.LineBasicMaterial({ color: c.beam, transparent: true, opacity: 0.42 })));
      }
      // 实际落点发光闭合轮廓
      const hitPts = [];
      for (let k = 0; k <= bundle.length; k++) {
        const ray = bundle[k % bundle.length];
        const li = ray.count - 1;
        hitPts.push(offsetX + ray.pts[li * 3] * sc, yScr + 0.02, ray.pts[li * 3 + 1] * sc);
      }
      const hitGeo = new T.BufferGeometry();
      hitGeo.setAttribute('position', new T.Float32BufferAttribute(hitPts, 3));
      parent.add(new T.Line(hitGeo, new T.LineBasicMaterial({ color: c.beam, transparent: true, opacity: 0.96 })));

      // 落点上的 12 点钟白金标记珠
      if (showMarker) {
        const r0 = bundle[0], li = r0.count - 1;
        const mHit = new T.Mesh(markerBeadGeo, new T.MeshBasicMaterial({ color: c.beamHi }));
        mHit.position.set(offsetX + r0.pts[li * 3] * sc, yScr + 0.06, r0.pts[li * 3 + 1] * sc);
        mHit.scale.setScalar(sc * 0.92);
        parent.add(mHit);
      }
    }

    // 沿轨迹流动的电子珠（2 波，每波 12 颗，k=0 为白金大珠）
    const waves = 2;
    const beads = [], markerBeads = [];
    const beadMat = new T.MeshBasicMaterial({ color: c.beam, transparent: true, opacity: 0.92 });
    const markMat = new T.MeshBasicMaterial({ color: c.beamHi, transparent: true, opacity: 1 });
    for (let w = 0; w < waves; w++) {
      for (let k = 0; k < bundle.length; k++) {
        const isM = k === 0 && showMarker;
        const mesh = new T.Mesh(isM ? markerBeadGeo : beadGeo, isM ? markMat.clone() : beadMat.clone());
        mesh.scale.setScalar(sc * (isM ? 0.95 : 0.78));
        parent.add(mesh);
        if (isM) markerBeads.push({ mesh, w, k });
        else beads.push({ mesh, w, k });
      }
    }
    beadMat.dispose(); markMat.dispose();
    animTokens.push({ bundle, offsetX, offsetY, sc, beads, markerBeads });
  }

  // ---------- 裸铜模式流动电流珠 ----------
  const curBeadGeo = new T.SphereGeometry(0.16, 10, 8);
  function addCurrentFlow(parent, kind, offsetX, offsetY, sc, signA, signB, fourPole) {
    const c = colors();
    const matA = new T.MeshBasicMaterial({ color: c.current, transparent: true, opacity: 0.95 });
    const matB = new T.MeshBasicMaterial({ color: 0xa7d8ff, transparent: true, opacity: 0.95 });
    if (kind === 'solenoid' && Math.abs(signA) > 0.04) {
      const dir = Math.sign(signA);
      const heights = [-2.4, 0, 2.4];
      for (const h of heights) {
        for (let i = 0; i < 6; i++) {
          const m = new T.Mesh(curBeadGeo, matA.clone());
          m.scale.setScalar(sc);
          parent.add(m);
          currentTokens.push({ type: 'ring', mesh: m, offsetX, offsetY: offsetY + h * sc, sc, r: 4.65 * sc, phase: i / 6, dir });
        }
      }
    } else if (kind === 'saddle') {
      const { paths, turns } = scanOptics;
      const sampleLoop = (axis, loopIdx, sign) => {
        if (Math.abs(sign) < 0.04) return;
        const pts = paths[loopIdx].map(([x, y, z]) => new T.Vector3(
          offsetX + (axis ? -y : x) * sc,
          offsetY - z * sc,
          (axis ? x : y) * sc
        ));
        for (let i = 0; i < 5; i++) {
          const m = new T.Mesh(curBeadGeo, (axis ? matB : matA).clone());
          m.scale.setScalar(sc * 0.92);
          parent.add(m);
          currentTokens.push({ type: 'path', mesh: m, pts, phase: i / 5, dir: Math.sign(sign) });
        }
      };
      sampleLoop(0, 0, signA);
      sampleLoop(0, turns, signA);
      sampleLoop(1, 0, signB);
      sampleLoop(1, turns, signB);
    } else if (kind === 'octupole') {
      for (let k = 0; k < 8; k++) {
        const isA = k % 2 === 1;
        if (!isA && fourPole) continue;
        const grpI = isA ? signA : signB;
        if (Math.abs(grpI) < 0.04) continue;
        const ang = k * Math.PI / 4;
        const idxInGrp = Math.floor(k / 2);
        const dir = ((idxInGrp % 2 === 1) ? 1 : -1) * Math.sign(grpI);
        const axis = new T.Vector3(Math.cos(ang), 0, Math.sin(ang));
        const u = new T.Vector3(-Math.sin(ang), 0, Math.cos(ang));
        const v = new T.Vector3(0, 1, 0);
        const rPole = 5.4 * sc, rLoop = 1.05 * sc;
        const cx = offsetX + axis.x * rPole, cz = axis.z * rPole;
        for (let j = 0; j < 2; j++) {
          const m = new T.Mesh(curBeadGeo, (isA ? matA : matB).clone());
          m.scale.setScalar(sc * 0.85);
          parent.add(m);
          currentTokens.push({ type: 'pole', mesh: m, cx, cy: offsetY, cz, u, v, rLoop, phase: j * 0.5, dir });
        }
      }
    }
    matA.dispose(); matB.dispose();
  }

  // ---------- 单台解剖：3D 半透明可拖动玻璃切面 ----------
  function addSlicePlane(parent, sliceMode, sliceZ, sliceData, showMarker) {
    const c = colors();
    if (sliceMode === 'xy') {
      const y = -sliceZ;
      const disk = new T.Mesh(
        new T.CircleGeometry(7.2, 64),
        new T.MeshBasicMaterial({ color: c.slice, transparent: true, opacity: s.light ? 0.09 : 0.11, side: T.DoubleSide, depthWrite: false })
      );
      disk.rotation.x = -Math.PI / 2;
      disk.position.y = y;
      parent.add(disk);
      // 切面外边框
      const rimPts = [];
      for (let i = 0; i <= 64; i++) {
        const a = i * TAU / 64;
        rimPts.push(7.2 * Math.cos(a), y, 7.2 * Math.sin(a));
      }
      const rGeo = new T.BufferGeometry();
      rGeo.setAttribute('position', new T.Float32BufferAttribute(rimPts, 3));
      parent.add(new T.Line(rGeo, new T.LineBasicMaterial({ color: c.slice, transparent: true, opacity: 0.62 })));
      // 切面上的当前电子束截面环 + 12 点钟标记珠
      if (sliceData && sliceData.points.length) {
        const pPts = [];
        for (let k = 0; k <= sliceData.points.length; k++) {
          const pt = sliceData.points[k % sliceData.points.length];
          pPts.push(pt[0], y + 0.03, pt[1]);
        }
        const pGeo = new T.BufferGeometry();
        pGeo.setAttribute('position', new T.Float32BufferAttribute(pPts, 3));
        parent.add(new T.Line(pGeo, new T.LineBasicMaterial({ color: c.beamHi, transparent: true, opacity: 0.96 })));
        if (showMarker) {
          const p0 = sliceData.points[0];
          const m = new T.Mesh(markerBeadGeo, new T.MeshBasicMaterial({ color: c.beamHi }));
          m.position.set(p0[0], y + 0.05, p0[1]);
          parent.add(m);
        }
      }
    } else {
      // XZ 纵切平面（y_phys = 0 → Three.js z = 0）
      const plane = new T.Mesh(
        new T.PlaneGeometry(18.5, 25.5),
        new T.MeshBasicMaterial({ color: c.slice, transparent: true, opacity: s.light ? 0.08 : 0.10, side: T.DoubleSide, depthWrite: false })
      );
      plane.position.set(0, -0.5, 0);
      parent.add(plane);
      const border = [
        -9.25, 12.25, 0, 9.25, 12.25, 0,
        9.25, -13.25, 0, -9.25, -13.25, 0, -9.25, 12.25, 0
      ];
      const bGeo = new T.BufferGeometry();
      bGeo.setAttribute('position', new T.Float32BufferAttribute(border, 3));
      parent.add(new T.Line(bGeo, new T.LineBasicMaterial({ color: c.slice, transparent: true, opacity: 0.56 })));
    }
  }

  let bodyKey = '', dynKey = '', clock = 0;

  function update(snap, camera, w, h, pp) {
    if (!snap) return;
    const tKey = String(s.light);
    if (themeKey !== tKey) {
      disposeMats();
      matCache = makeMats();
      themeKey = tKey;
      bodyKey = '';
      dynKey = '';
    }

    const nextBodyKey = [
      snap.act, snap.coil, snap.shell, snap.solIron, snap.sadIron, snap.fourPole,
      snap.stackFocus, snap.stackStigma, snap.stackScan,
      snap.octA > 0.06 ? 1 : snap.octA < -0.06 ? -1 : 0,
      snap.octB > 0.06 ? 1 : snap.octB < -0.06 ? -1 : 0
    ].join('|');

    if (nextBodyKey !== bodyKey) {
      bodyKey = nextBodyKey;
      clearGroup(solid);
      if (snap.act === 'trio') {
        const g1 = buildSolenoidBody(solid, { shell: snap.shell, iron: true, dim: false });
        g1.position.set(TRIO_X.solenoid, 0, 0); g1.scale.setScalar(TRIO_SCALE);
        buildScreen(solid, -coilsOptics.SCREEN_Z * TRIO_SCALE, 4.5 * TRIO_SCALE).position.x = TRIO_X.solenoid;

        const g2 = buildSaddleBody(solid, { shell: snap.shell, sabotageIron: false, dim: false });
        g2.position.set(TRIO_X.saddle, 0, 0); g2.scale.setScalar(TRIO_SCALE);
        buildScreen(solid, -coilsOptics.SCREEN_Z * TRIO_SCALE, 4.5 * TRIO_SCALE).position.x = TRIO_X.saddle;

        const g3 = buildOctupoleBody(solid, { shell: snap.shell, fourPole: false, dim: false, ia: snap.trioOctA, ib: snap.trioOctB });
        g3.position.set(TRIO_X.octupole, 0, 0); g3.scale.setScalar(TRIO_SCALE);
        buildScreen(solid, -coilsOptics.SCREEN_Z * TRIO_SCALE, 4.5 * TRIO_SCALE).position.x = TRIO_X.octupole;
      } else if (snap.act === 'solo') {
        if (snap.coil === 'solenoid') buildSolenoidBody(solid, { shell: snap.shell, iron: snap.solIron, dim: false });
        else if (snap.coil === 'saddle') buildSaddleBody(solid, { shell: snap.shell, sabotageIron: snap.sadIron, dim: false });
        else buildOctupoleBody(solid, { shell: snap.shell, fourPole: snap.fourPole, dim: false, ia: snap.octA, ib: snap.octB });
        buildScreen(solid, -coilsOptics.SCREEN_Z, 5.2);
      } else {
        // 第三幕「镜筒串联」：从上到下 物镜螺线管 → 八极消像散 → 鞍形扫描 → 样品台
        const gLens = buildSolenoidBody(solid, { shell: snap.shell === 'wire' ? 'wire' : 'cut', iron: true, dim: !snap.stackFocus });
        gLens.position.set(0, -coilsOptics.STACK_LENS_Z, 0); gLens.scale.setScalar(0.66);

        const gStig = buildOctupoleBody(solid, {
          shell: snap.shell === 'wire' ? 'wire' : 'cut', fourPole: false, dim: !snap.stackStigma,
          ia: snap.stackStigma ? snap.stackCal.stigA : 0, ib: snap.stackStigma ? snap.stackCal.stigB : 0
        });
        gStig.position.set(0, -coilsOptics.STACK_STIG_Z, 0); gStig.scale.setScalar(0.64);

        const gScan = buildSaddleBody(solid, { shell: snap.shell === 'wire' ? 'wire' : 'cut', sabotageIron: false, dim: !snap.stackScan });
        gScan.position.set(0, -coilsOptics.STACK_SCAN_Z, 0); gScan.scale.setScalar(0.60);

        buildScreen(solid, -coilsOptics.STACK_SAMPLE, 5.8);
      }
    }

    if (snap.version !== dynKey) {
      dynKey = snap.version;
      clearGroup(field);
      clearGroup(beam);
      animTokens = [];
      currentTokens = [];

      if (snap.act === 'trio') {
        addSolenoidField(field, TRIO_X.solenoid, 0, TRIO_SCALE, snap.trioSolI, true, false);
        addSaddleField(field, TRIO_X.saddle, 0, TRIO_SCALE, snap.trioSadX, 0, false);
        addOctupoleField(field, TRIO_X.octupole, 0, TRIO_SCALE, snap.trioOctA, snap.trioOctB, false);

        addBeamBundle(beam, snap.trio.solenoid.bundle, {
          offsetX: TRIO_X.solenoid, sc: TRIO_SCALE, showMarker: snap.showMarker,
          screenZ: coilsOptics.SCREEN_Z, ghostRing: snap.trio.solenoid.ring
        });
        addBeamBundle(beam, snap.trio.saddle.bundle, {
          offsetX: TRIO_X.saddle, sc: TRIO_SCALE, showMarker: snap.showMarker,
          screenZ: coilsOptics.SCREEN_Z, ghostRing: snap.trio.saddle.ring
        });
        addBeamBundle(beam, snap.trio.octupole.bundle, {
          offsetX: TRIO_X.octupole, sc: TRIO_SCALE, showMarker: snap.showMarker,
          screenZ: coilsOptics.SCREEN_Z, ghostRing: snap.trio.octupole.ring
        });

        if (snap.shell === 'wire') {
          addCurrentFlow(beam, 'solenoid', TRIO_X.solenoid, 0, TRIO_SCALE, snap.trioSolI, 0, false);
          addCurrentFlow(beam, 'saddle', TRIO_X.saddle, 0, TRIO_SCALE, snap.trioSadX, 0, false);
          addCurrentFlow(beam, 'octupole', TRIO_X.octupole, 0, TRIO_SCALE, snap.trioOctA, snap.trioOctB, false);
        }
      } else if (snap.act === 'solo') {
        if (snap.coil === 'solenoid') addSolenoidField(field, 0, 0, 1, snap.effSolI, snap.solIron, true);
        else if (snap.coil === 'saddle') addSaddleField(field, 0, 0, 1, snap.effSadX, snap.effSadY, true);
        else addOctupoleField(field, 0, 0, 1, snap.octA, snap.octB, true);

        addBeamBundle(beam, snap.solo.bundle, {
          showMarker: snap.showMarker, screenZ: coilsOptics.SCREEN_Z,
          ghostRing: snap.solo.ring, cmdCenter: snap.solo.cmdCenter
        });
        if (snap.showSlice) addSlicePlane(beam, snap.sliceMode, snap.sliceZ, snap.solo.slice, snap.showMarker);
        if (snap.shell === 'wire') {
          if (snap.coil === 'solenoid') addCurrentFlow(beam, 'solenoid', 0, 0, 1, snap.effSolI, 0, false);
          else if (snap.coil === 'saddle') addCurrentFlow(beam, 'saddle', 0, 0, 1, snap.effSadX, snap.effSadY, false);
          else addCurrentFlow(beam, 'octupole', 0, 0, 1, snap.octA, snap.octB, snap.fourPole);
        }
      } else {
        if (snap.stackFocus) addSolenoidField(field, 0, -coilsOptics.STACK_LENS_Z, 0.66, snap.stackCal.focusI, true, false);
        if (snap.stackStigma) addOctupoleField(field, 0, -coilsOptics.STACK_STIG_Z, 0.64, snap.stackCal.stigA, snap.stackCal.stigB, false);
        if (snap.stackScan) addSaddleField(field, 0, -coilsOptics.STACK_SCAN_Z, 0.60, snap.stackIx, snap.stackIy, false);
        addBeamBundle(beam, snap.stack.bundle, {
          showMarker: snap.showMarker, screenZ: coilsOptics.STACK_SAMPLE,
          ghostRing: null, stackTrail: snap.stackTrail
        });
      }
    }

    // 推进电子珠与电流珠动画
    clock = snap.clock;
    for (const tok of animTokens) {
      const { bundle, offsetX, offsetY, sc, beads, markerBeads } = tok;
      const place = (entry) => {
        const ray = bundle[entry.k];
        const u = (clock * 0.62 + entry.w * 0.5) % 1;
        const maxI = ray.count - 1;
        const fi = u * maxI, lo = Math.floor(fi), hi = Math.min(maxI, lo + 1), t = fi - lo;
        const x = ray.pts[lo * 3] + (ray.pts[hi * 3] - ray.pts[lo * 3]) * t;
        const y = ray.pts[lo * 3 + 1] + (ray.pts[hi * 3 + 1] - ray.pts[lo * 3 + 1]) * t;
        const z = ray.pts[lo * 3 + 2] + (ray.pts[hi * 3 + 2] - ray.pts[lo * 3 + 2]) * t;
        entry.mesh.position.set(offsetX + x * sc, offsetY - z * sc, y * sc);
      };
      for (const e of beads) place(e);
      for (const e of markerBeads) place(e);
    }

    for (const tok of currentTokens) {
      const u = ((clock * 0.45 * tok.dir + tok.phase) % 1 + 1) % 1;
      if (tok.type === 'ring') {
        const a = u * TAU;
        tok.mesh.position.set(tok.offsetX + tok.r * Math.cos(a), tok.offsetY, tok.r * Math.sin(a));
      } else if (tok.type === 'path') {
        const n = tok.pts.length, fi = u * n, lo = Math.floor(fi) % n, hi = (lo + 1) % n, t = fi - Math.floor(fi);
        tok.mesh.position.lerpVectors(tok.pts[lo], tok.pts[hi], t);
      } else {
        const a = u * TAU;
        const ca = Math.cos(a), sa = Math.sin(a);
        tok.mesh.position.set(
          tok.cx + (tok.u.x * ca + tok.v.x * sa) * tok.rLoop,
          tok.cy + (tok.u.y * ca + tok.v.y * sa) * tok.rLoop,
          tok.cz + (tok.u.z * ca + tok.v.z * sa) * tok.rLoop
        );
      }
    }

    // 把三台同框的屏幕投影坐标回传给控制器，用于定位底部浮签与点击钻入单台
    if (snap.act === 'trio' && snap.onProject) {
      const proj = {};
      const tv = new T.Vector3();
      for (const key of ['solenoid', 'saddle', 'octupole']) {
        tv.set(TRIO_X[key], -coilsOptics.SCREEN_Z * TRIO_SCALE - 1.4, 0).project(camera);
        proj[key] = { x: (tv.x + 1) * w * 0.5, y: (1 - tv.y) * h * 0.5 };
      }
      snap.onProject(proj);
    }
  }

  return update;
}
