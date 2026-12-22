'use strict';

// 3D 全景视口布局（与 aberrationLayout 保持一致：右侧悬浮监视列，左侧全画幅无框 3D 仪器）。
function samplingLayout(root, w, h) {
  const mobile = matchMedia('(max-width:760px)').matches;
  const stacked = mobile || w < 690 || h < 480;
  const monW = stacked ? Math.min(w - 24, 620) : Math.round(Math.max(296, Math.min(436, w * 0.405)));
  const width = stacked ? w : w - monW - 24;
  const top = mobile ? 26 : Math.min(68, h * 0.09);
  const bottom = h - (mobile ? 18 : stacked ? 285 : 114);
  root.classList.toggle('samp-stacked', stacked);
  root.style.setProperty('--samp-mon-w', monW + 'px');
  root.style.setProperty('--samp-center', (width * 0.5) + 'px');
  const scale = Math.max(1, Math.min((bottom - top) / 31.2, width / 23.5));
  return { width, top, bottom, scale, stacked, monW };
}

// 3D 扫描与采样场景：复用 scanOptics 真实毕奥–萨伐尔磁场与相对论轨迹。
// 物理坐标 (x, y, z) 对应 Three.js 场景 (x, -z, y)。
function createSamplingScene({ field, beam }, state) {
  const T = THREE;
  const { intervals, sample, entrance } = scanOptics;
  const O = samplingOptics;
  const y0 = -sample;
  const light = state.light;
  const colField = light ? 0x007d71 : 0x52ebd6;
  const colBeamA = light ? 0xd96909 : 0xffc273;
  const colBeamB = light ? 0x2f58aa : 0x8eb8ff;
  const colGridA = light ? 0xd06a10 : 0xffbb67;
  const colGridB = light ? 0x3b6bc4 : 0x8eb8ff;
  const colRef = light ? 0x556e84 : 0xa5bfd4;
  const colWarn = light ? 0xc4451c : 0xff8a65;

  function makeSegments(group, maxSegs, color, opacity, dashed = false) {
    const geo = new T.BufferGeometry();
    const coords = new T.BufferAttribute(new Float32Array(maxSegs * 6), 3).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position', coords);
    const mat = dashed
      ? new T.LineDashedMaterial({ color, transparent: true, opacity, dashSize: 0.28, gapSize: 0.22, depthWrite: false })
      : new T.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    const lines = new T.LineSegments(geo, mat);
    lines.frustumCulled = false;
    group.add(lines);
    let count = 0;
    return {
      mesh: lines,
      mat,
      reset() { count = 0; },
      add(ax, ay, az, bx, by, bz) {
        if (count + 2 > maxSegs * 2) return;
        coords.setXYZ(count++, ax, ay, az);
        coords.setXYZ(count++, bx, by, bz);
      },
      finish() {
        coords.needsUpdate = true;
        geo.setDrawRange(0, count);
        if (dashed && count > 0) lines.computeLineDistances();
      }
    };
  }

  // 柔和二维高斯束斑圆贴图（用于样品表面真实展示束斑尺寸）
  let spotTex;
  function getSpotTexture() {
    if (spotTex) return spotTex;
    const s = 128, c = document.createElement('canvas');
    c.width = c.height = s;
    const ctx = c.getContext('2d'), h = s * 0.5;
    const g = ctx.createRadialGradient(h, h, 0, h, h, h);
    g.addColorStop(0, 'rgba(255,248,220,1)');
    g.addColorStop(0.24, 'rgba(255,210,125,0.82)');
    g.addColorStop(0.5, 'rgba(255,170,65,0.34)');
    g.addColorStop(0.78, 'rgba(255,140,35,0.08)');
    g.addColorStop(1, 'rgba(255,140,35,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    // FWHM 细环（半径 0.42）
    ctx.strokeStyle = 'rgba(255,230,175,0.85)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(h, h, h * 0.44, 0, Math.PI * 2);
    ctx.stroke();
    spotTex = new T.CanvasTexture(c);
    return spotTex;
  }

  // 1) 静态虚线光轴
  const axis = makeSegments(beam, 30, light ? 0x3e536a : 0xdce7f5, 0.36);
  for (let i = 0; i < 30; i++) {
    const z0 = entrance + i * 0.9;
    axis.add(0, -z0, 0, 0, -z0 - 0.36, 0);
  }
  axis.finish();

  // 2) 倒四棱锥扫描包络（4 条真实弯曲角射线 + 4 个半透明渐变侧面）
  const coneSegs = 28;
  const coneGeo = new T.BufferGeometry();
  const conePos = new T.BufferAttribute(new Float32Array(4 * coneSegs * 6 * 3), 3).setUsage(T.DynamicDrawUsage);
  const coneCol = new T.BufferAttribute(new Float32Array(4 * coneSegs * 6 * 3), 3).setUsage(T.DynamicDrawUsage);
  coneGeo.setAttribute('position', conePos);
  coneGeo.setAttribute('color', coneCol);
  const coneMat = new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: light ? 0.14 : 0.16,
    side: T.DoubleSide, depthWrite: false
  });
  const coneMesh = new T.Mesh(coneGeo, coneMat);
  coneMesh.frustumCulled = false;
  beam.add(coneMesh);

  const coneEdges = makeSegments(beam, 4 * intervals, colField, light ? 0.55 : 0.58);
  const fovBorder = makeSegments(beam, 24, colField, 0.95);
  const refBorder = makeSegments(beam, 24, colRef, light ? 0.68 : 0.62, true);
  const refConeEdges = makeSegments(beam, 4 * intervals, colRef, light ? 0.52 : 0.44, true);
  const refConeGeo = new T.BufferGeometry();
  const refConePos = new T.BufferAttribute(new Float32Array(4 * coneSegs * 6 * 3), 3);
  refConeGeo.setAttribute('position', refConePos);
  const refConeMat = new T.MeshBasicMaterial({
    color: colRef, transparent: true, opacity: light ? 0.075 : 0.07,
    side: T.DoubleSide, depthWrite: false
  });
  const refConeMesh = new T.Mesh(refConeGeo, refConeMat);
  refConeMesh.frustumCulled = false;
  beam.add(refConeMesh);
  const cropBorder = makeSegments(beam, 24, colWarn, 0.95, true);

  // 3) 3D 样品台上的真实采样网格、当前行停顿珠串与已扫覆层
  const gridA = makeSegments(beam, 260, colGridA, light ? 0.62 : 0.56);
  const gridB = makeSegments(beam, 260, colGridB, light ? 0.58 : 0.54);
  const cellA = makeSegments(beam, 8, colBeamA, 1.0);
  const cellB = makeSegments(beam, 8, colBeamB, 0.95);
  const activeRowLine = makeSegments(beam, 16, colBeamA, 0.85, true);
  const maxBeads = 96;
  const rowBeadsMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.98, depthWrite: false });
  const rowBeads = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), rowBeadsMat, maxBeads);
  rowBeads.frustumCulled = false;
  rowBeads.renderOrder = 3;
  rowBeads.count = 0;
  beam.add(rowBeads);

  // 全视野停顿点阵（12×8 / 24×16 下标出每个像素落点，直观体现“样品上只有落点、没有画线”）
  const maxAllDots = 384;
  const allDotsMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: light ? 0.62 : 0.68, depthWrite: false });
  const allDots = new T.InstancedMesh(new T.SphereGeometry(1, 7, 5), allDotsMat, maxAllDots);
  allDots.frustumCulled = false;
  allDots.renderOrder = 2;
  allDots.count = 0;
  beam.add(allDots);

  // 当前停顿点的脉冲蓄力环（阶梯模式下随驻留进度扩散）
  const dwellRingGeo = new T.RingGeometry(0.68, 1.0, 32);
  dwellRingGeo.rotateX(-Math.PI / 2);
  const dwellRingMat = new T.MeshBasicMaterial({
    color: colBeamA, transparent: true, opacity: 0.85,
    side: T.DoubleSide, depthWrite: false, blending: light ? T.NormalBlending : T.AdditiveBlending
  });
  const dwellRing = new T.Mesh(dwellRingGeo, dwellRingMat);
  dwellRing.renderOrder = 4;
  dwellRing.visible = false;
  beam.add(dwellRing);

  // 线圈内壁电流辉光环（随峰值与瞬时电流明暗变化，直观呈现“电流变小 → 磁场变弱”）
  function makeCoilGlow(axis, color) {
    const { paths, turns } = scanOptics;
    const mat = new T.MeshBasicMaterial({
      color, transparent: true, opacity: 0.01,
      depthWrite: false, blending: light ? T.NormalBlending : T.AdditiveBlending
    });
    const meshes = [];
    for (let n = 0; n < paths.length; n++) {
      const local = n % turns;
      if (local !== 1 && local !== 5) continue;
      if (axis === 0 && n < turns && state.cut) continue;
      const pts = paths[n].map(([x, y, z]) => new T.Vector3(axis ? -y : x, -z, axis ? x : y));
      const curve = new T.CatmullRomCurve3(pts, true);
      const m = new T.Mesh(new T.TubeGeometry(curve, 84, light ? 0.16 : 0.21, 7, true), mat);
      m.scale.set(0.905, 1, 0.905);
      m.renderOrder = 1;
      beam.add(m);
      meshes.push(m);
    }
    return { mat, meshes };
  }
  const glowX = makeCoilGlow(0, light ? 0xd86200 : 0xff9b40);
  const glowY = makeCoilGlow(1, light ? 0x2e64c8 : 0x67a8ff);

  const sweptGeo = new T.BufferGeometry();
  const sweptPos = new T.BufferAttribute(new Float32Array(6 * 3), 3).setUsage(T.DynamicDrawUsage);
  sweptGeo.setAttribute('position', sweptPos);
  const sweptMat = new T.MeshBasicMaterial({
    color: colBeamA, transparent: true, opacity: light ? 0.14 : 0.12,
    side: T.DoubleSide, depthWrite: false
  });
  const sweptMesh = new T.Mesh(sweptGeo, sweptMat);
  sweptMesh.frustumCulled = false;
  beam.add(sweptMesh);

  // 4) 主束与对比虚影束（真实弯曲管 + 高斯束斑圆盘 + 亮点球）
  function makeBeamRig(color) {
    const tube = new T.CylinderGeometry(1, 1, 1, 8, intervals, true);
    const mat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, side: T.DoubleSide, depthWrite: false });
    const mesh = new T.Mesh(tube, mat);
    mesh.frustumCulled = false;
    beam.add(mesh);

    const discGeo = new T.PlaneGeometry(1, 1);
    discGeo.rotateX(-Math.PI / 2);
    const discMat = new T.MeshBasicMaterial({
      map: getSpotTexture(), color, transparent: true, opacity: 0.92,
      depthWrite: false, blending: light ? T.NormalBlending : T.AdditiveBlending
    });
    const disc = new T.Mesh(discGeo, discMat);
    disc.renderOrder = 3;
    beam.add(disc);

    const coreMat = new T.MeshBasicMaterial({ color: 0xfff5d4, transparent: true, opacity: 1 });
    const core = new T.Mesh(new T.SphereGeometry(0.11, 14, 10), coreMat);
    beam.add(core);

    const ray = new Float64Array(3 * (intervals + 1));
    return { tube, coords: tube.attributes.position, mat, mesh, disc, discMat, core, coreMat, ray };
  }
  const rigA = makeBeamRig(colBeamA);
  const rigB = makeBeamRig(colBeamB);

  // 5) 线圈孔内 3D 磁感线（按峰值电流分 4 档对称疏密：25 → 13 → 5 → 3 根）
  const seeds = [];
  for (let zi = -2; zi <= 2; zi++) {
    for (let di = -2; di <= 2; di++) {
      const manhattan = Math.abs(di) + Math.abs(zi);
      const minPeak = (di === 0 && Math.abs(zi) <= 1) ? 0
        : manhattan <= 1 ? 0.18
        : manhattan <= 2 ? 0.35
        : 0.68;
      seeds.push([di * 1.5, zi * 2.4, minPeak]);
    }
  }
  const maxSteps = 32;
  const fieldLines = makeSegments(field, 2 * maxSteps * seeds.length, colField, light ? 0.72 : 0.86);
  const fieldTips = new T.InstancedMesh(
    new T.ConeGeometry(0.115, 0.38, 8),
    new T.MeshBasicMaterial({ color: colField, transparent: true, opacity: light ? 0.82 : 0.94 }),
    seeds.length
  );
  fieldTips.frustumCulled = false;
  field.add(fieldTips);

  // 6) 缓存 5×5 双线性畸变映射表（保证 3D 束斑精准落在网格中心）
  const M = 5;
  function buildMap(iMax, iyMax) {
    const xs = new Float32Array(M * M);
    const ys = new Float32Array(M * M);
    for (let j = 0; j < M; j++) {
      const iy = (j / (M - 1) * 2 - 1) * iyMax;
      for (let i = 0; i < M; i++) {
        const ix = (i / (M - 1) * 2 - 1) * iMax;
        const p = scanOptics.trace(ix, iy, O.BEAM_KV);
        xs[j * M + i] = p.x;
        ys[j * M + i] = p.y;
      }
    }
    return { iMax, iyMax, xs, ys };
  }
  function evalMap(map, u, v, out) {
    const fx = Math.max(0, Math.min(1, u)) * (M - 1);
    const fy = Math.max(0, Math.min(1, v)) * (M - 1);
    const i = Math.min(M - 2, Math.floor(fx));
    const j = Math.min(M - 2, Math.floor(fy));
    const a = fx - i, b = fy - j, k = j * M + i;
    out[0] = (1 - b) * ((1 - a) * map.xs[k] + a * map.xs[k + 1]) + b * ((1 - a) * map.xs[k + M] + a * map.xs[k + M + 1]);
    out[1] = (1 - b) * ((1 - a) * map.ys[k] + a * map.ys[k + 1]) + b * ((1 - a) * map.ys[k + M] + a * map.ys[k + M + 1]);
    return out;
  }

  const refMap = buildMap(O.BASE_MAX_CURRENT, O.BASE_MAX_CURRENT / O.ASPECT);
  const p0 = [0, 0], p1 = [0, 0], p2 = [0, 0], p3 = [0, 0];
  function writeRect(seg, map, u0, v0, u1, v1, y, subdiv = 4) {
    for (let i = 0; i < subdiv; i++) {
      const a = i / subdiv, b = (i + 1) / subdiv;
      const ua = u0 + (u1 - u0) * a, ub = u0 + (u1 - u0) * b;
      const va = v0 + (v1 - v0) * a, vb = v0 + (v1 - v0) * b;
      evalMap(map, ua, v0, p0); evalMap(map, ub, v0, p1); seg.add(p0[0], y, p0[1], p1[0], y, p1[1]);
      evalMap(map, u1, va, p0); evalMap(map, u1, vb, p1); seg.add(p0[0], y, p0[1], p1[0], y, p1[1]);
      evalMap(map, ub, v1, p0); evalMap(map, ua, v1, p1); seg.add(p0[0], y, p0[1], p1[0], y, p1[1]);
      evalMap(map, u0, vb, p0); evalMap(map, u0, va, p1); seg.add(p0[0], y, p0[1], p1[0], y, p1[1]);
    }
  }
  refBorder.reset();
  writeRect(refBorder, refMap, 0, 0, 1, 1, y0 + 0.125, 4);
  refBorder.finish();

  const refCorners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const refRays = Array.from({ length: 4 }, () => new Float64Array(3 * (intervals + 1)));
  const refStart = Math.floor(intervals * 0.42);
  refConeEdges.reset();
  for (let c = 0; c < 4; c++) {
    const r = refRays[c];
    scanOptics.trace(refCorners[c][0] * O.BASE_MAX_CURRENT, refCorners[c][1] * (O.BASE_MAX_CURRENT / O.ASPECT), O.BEAM_KV, r);
    for (let i = refStart; i < intervals; i++) {
      refConeEdges.add(r[i * 3], -r[i * 3 + 2], r[i * 3 + 1], r[(i + 1) * 3], -r[(i + 1) * 3 + 2], r[(i + 1) * 3 + 1]);
    }
  }
  refConeEdges.finish();
  let rvi = 0;
  for (let c = 0; c < 4; c++) {
    const ra = refRays[c], rb = refRays[(c + 1) % 4];
    for (let s = 0; s < coneSegs; s++) {
      const i0 = Math.round(refStart + (s / coneSegs) * (intervals - refStart));
      const i1 = Math.round(refStart + ((s + 1) / coneSegs) * (intervals - refStart));
      refConePos.setXYZ(rvi++, ra[i0 * 3], -ra[i0 * 3 + 2], ra[i0 * 3 + 1]);
      refConePos.setXYZ(rvi++, rb[i0 * 3], -rb[i0 * 3 + 2], rb[i0 * 3 + 1]);
      refConePos.setXYZ(rvi++, rb[i1 * 3], -rb[i1 * 3 + 2], rb[i1 * 3 + 1]);
      refConePos.setXYZ(rvi++, ra[i0 * 3], -ra[i0 * 3 + 2], ra[i0 * 3 + 1]);
      refConePos.setXYZ(rvi++, rb[i1 * 3], -rb[i1 * 3 + 2], rb[i1 * 3 + 1]);
      refConePos.setXYZ(rvi++, ra[i1 * 3], -ra[i1 * 3 + 2], ra[i1 * 3 + 1]);
    }
  }
  refConePos.needsUpdate = true;

  const cornerRays = Array.from({ length: 4 }, () => new Float64Array(3 * (intervals + 1)));
  const cTop = new T.Color(colBeamA), cBot = new T.Color(colField);
  let curMap = null, mapKey = '', gridKey = '', fieldKey = '';

  function rebuildEnvelope(iMax, iyMax) {
    curMap = buildMap(iMax, iyMax);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    coneEdges.reset();
    for (let c = 0; c < 4; c++) {
      const r = cornerRays[c];
      scanOptics.trace(corners[c][0] * iMax, corners[c][1] * iyMax, O.BEAM_KV, r);
      const start = Math.floor(intervals * 0.42);
      for (let i = start; i < intervals; i++) {
        coneEdges.add(r[i * 3], -r[i * 3 + 2], r[i * 3 + 1], r[(i + 1) * 3], -r[(i + 1) * 3 + 2], r[(i + 1) * 3 + 1]);
      }
    }
    coneEdges.finish();

    // 4 个平滑锥面
    const startIdx = Math.floor(intervals * 0.42);
    let vi = 0;
    const put = (x, y, z, t) => {
      conePos.setXYZ(vi, x, y, z);
      const fade = 0.25 + 0.75 * t;
      coneCol.setXYZ(vi,
        (cTop.r * (1 - t) + cBot.r * t) * fade,
        (cTop.g * (1 - t) + cBot.g * t) * fade,
        (cTop.b * (1 - t) + cBot.b * t) * fade
      );
      vi++;
    };
    for (let c = 0; c < 4; c++) {
      const ra = cornerRays[c], rb = cornerRays[(c + 1) % 4];
      for (let s = 0; s < coneSegs; s++) {
        const t0 = s / coneSegs, t1 = (s + 1) / coneSegs;
        const i0 = Math.round(startIdx + t0 * (intervals - startIdx));
        const i1 = Math.round(startIdx + t1 * (intervals - startIdx));
        put(ra[i0 * 3], -ra[i0 * 3 + 2], ra[i0 * 3 + 1], t0);
        put(rb[i0 * 3], -rb[i0 * 3 + 2], rb[i0 * 3 + 1], t0);
        put(rb[i1 * 3], -rb[i1 * 3 + 2], rb[i1 * 3 + 1], t1);
        put(ra[i0 * 3], -ra[i0 * 3 + 2], ra[i0 * 3 + 1], t0);
        put(rb[i1 * 3], -rb[i1 * 3 + 2], rb[i1 * 3 + 1], t1);
        put(ra[i1 * 3], -ra[i1 * 3 + 2], ra[i1 * 3 + 1], t1);
      }
    }
    conePos.needsUpdate = true;
    coneCol.needsUpdate = true;

    fovBorder.reset();
    writeRect(fovBorder, curMap, 0, 0, 1, 1, y0 + 0.132, 4);
    fovBorder.finish();
  }

  function rebuildGridLines(seg, nx, ny, y) {
    seg.reset();
    // 过多线条时（例如 96×64）只抽隔 1 条以保持画面通透不发糊
    const stepX = nx > 48 ? 2 : 1;
    const stepY = ny > 32 ? 2 : 1;
    for (let c = stepX; c < nx; c += stepX) {
      const u = c / nx;
      for (let s = 0; s < 3; s++) {
        evalMap(curMap, u, s / 3, p0);
        evalMap(curMap, u, (s + 1) / 3, p1);
        seg.add(p0[0], y, p0[1], p1[0], y, p1[1]);
      }
    }
    for (let r = stepY; r < ny; r += stepY) {
      const v = r / ny;
      for (let s = 0; s < 3; s++) {
        evalMap(curMap, s / 3, v, p0);
        evalMap(curMap, (s + 1) / 3, v, p1);
        seg.add(p0[0], y, p0[1], p1[0], y, p1[1]);
      }
    }
    seg.finish();
  }

  function updateTube(rig, ix, iy, pp, opacity, spotDia, visible) {
    rig.mesh.visible = visible;
    rig.disc.visible = visible;
    rig.core.visible = visible && opacity > 0.5;
    if (!visible) return null;
    const spot = scanOptics.trace(ix, iy, O.BEAM_KV, rig.ray);
    const radius = Math.max(0.048, (opacity > 0.6 ? 1.05 : 0.72) / pp);
    const coords = rig.coords, ray = rig.ray;
    for (let i = 0; i <= intervals; i++) {
      for (let j = 0; j <= 8; j++) {
        const t = (j * Math.PI) / 4;
        coords.setXYZ(i * 9 + j, ray[i * 3] + radius * Math.sin(t), -ray[i * 3 + 2], ray[i * 3 + 1] + radius * Math.cos(t));
      }
    }
    coords.needsUpdate = true;
    rig.mat.opacity = opacity;
    rig.disc.position.set(spot.x, y0 + 0.145, spot.y);
    rig.disc.scale.setScalar(spotDia);
    rig.discMat.opacity = opacity * 0.9;
    rig.core.position.set(spot.x, y0 + 0.155, spot.y);
    return spot;
  }

  const centerB = [0, 0, 0], tmpB = [0, 0, 0];
  const vec = new T.Vector3(), pos = new T.Vector3(), up = new T.Vector3(0, 1, 0), scl = new T.Vector3(1, 1, 1);
  const mat4 = new T.Matrix4(), quat = new T.Quaternion(), tmpCol = new T.Color();
  const cBeadHit = new T.Color(light ? 0xffffff : 0xfff8dc);
  const cBeadDoneA = new T.Color(light ? 0xe06000 : 0xffb84d);
  const cBeadDoneB = new T.Color(light ? 0x2f58aa : 0x8eb8ff);
  const cBeadIdleA = new T.Color(light ? 0x2a7f96 : 0x6ec7d9);
  const cBeadIdleB = new T.Color(light ? 0x5c7eb8 : 0x7394cc);
  const cDotPastA = new T.Color(light ? 0xc46b24 : 0xd99b52);
  const cDotPastB = new T.Color(light ? 0x4569ad : 0x6e94d4);
  const cDotFuture = new T.Color(light ? 0x56788c : 0x516e80);

  function updateField(ix, iy, peakFrac) {
    scanOptics.field(0, 0, 0, ix, iy, centerB);
    const norm = Math.hypot(centerB[0], centerB[1], centerB[2]);
    fieldLines.reset();
    let heads = 0;
    const env = Math.max(0.08, Math.min(1, peakFrac));
    const inst = Math.min(1, Math.hypot(ix, iy) / O.BASE_MAX_CURRENT);
    const vis = 0.18 + 0.56 * Math.pow(env, 0.72) + 0.26 * Math.pow(inst, 0.65);
    const revealMul = field.userData.intensity ?? 1;
    fieldLines.mat.userData.fullOpacity = (light ? 0.78 : 0.90) * vis;
    fieldTips.material.userData.fullOpacity = (light ? 0.88 : 0.96) * vis;
    fieldLines.mat.opacity = fieldLines.mat.userData.fullOpacity * revealMul;
    fieldTips.material.opacity = fieldTips.material.userData.fullOpacity * revealMul;
    const tipScale = 0.52 + 0.68 * Math.pow(env, 0.65);
    scl.setScalar(tipScale);
    if (norm > 1e-9) {
      for (const [d, z0, minPeak] of seeds) {
        if (peakFrac < minPeak) continue;
        const wantTip = env < 0.35 ? true : (z0 === 0 || (Math.abs(d) > 2.4 && Math.abs(z0) <= 2.4));
        for (const sign of [1, -1]) {
          let x = (d * centerB[1]) / norm, y = (-d * centerB[0]) / norm, z = z0;
          for (let i = 0; i < maxSteps; i++) {
            scanOptics.field(x, y, z, ix, iy, tmpB);
            const len = Math.hypot(tmpB[0], tmpB[1], tmpB[2]);
            if (len < 1e-10) break;
            const half = (sign * 0.095) / len;
            scanOptics.field(x + half * tmpB[0], y + half * tmpB[1], z + half * tmpB[2], ix, iy, tmpB);
            const h = (sign * 0.19) / Math.max(1e-10, Math.hypot(tmpB[0], tmpB[1], tmpB[2]));
            const nx = x + h * tmpB[0], ny = y + h * tmpB[1], nz = z + h * tmpB[2];
            if (nx * nx + ny * ny > 28.5 || Math.abs(nz) > 9.5) break;
            fieldLines.add(x, -z, y, nx, -nz, ny);
            if (sign === 1 && i === 7 && wantTip && heads < seeds.length) {
              pos.set(x, -z, y);
              vec.set(tmpB[0], -tmpB[2], tmpB[1]).normalize();
              fieldTips.setMatrixAt(heads++, mat4.compose(pos, quat.setFromUnitVectors(up, vec), scl));
            }
            x = nx; y = ny; z = nz;
          }
        }
      }
    }
    fieldLines.finish();
    fieldTips.count = heads;
    fieldTips.instanceMatrix.needsUpdate = true;
  }

  return (frame, camera, w, h, pp) => {
    if (!frame) return;
    // 数码拉大模式下，3D 扫描锥锁定在 100× 视场，用橙红虚框标出被裁切的中心区。
    const scanMag = frame.digital ? O.BASE_MAG : frame.animMag;
    const iMax = O.BASE_MAX_CURRENT * (O.BASE_MAG / scanMag);
    const iyMax = iMax / O.ASPECT;

    const mk = iMax.toFixed(4);
    if (mk !== mapKey) {
      rebuildEnvelope(iMax, iyMax);
      mapKey = mk;
      gridKey = '';
    }

    const showRef = state.sampRef && scanMag > 106;
    refBorder.mesh.visible = showRef;
    refConeEdges.mesh.visible = showRef;
    refConeMesh.visible = showRef;
    cropBorder.mesh.visible = frame.digital && state.sampMag > 102;
    if (cropBorder.mesh.visible) {
      const f = O.BASE_MAG / frame.animMag;
      cropBorder.reset();
      writeRect(cropBorder, refMap, 0.5 - f * 0.5, 0.5 - f * 0.5, 0.5 + f * 0.5, 0.5 + f * 0.5, y0 + 0.148, 4);
      cropBorder.finish();
    }

    // 3D 样品面采样网格（原理档 1:1，真实档 64×64 宏分组）
    const isReal = frame.tier === 'real';
    const dAx = isReal ? frame.nxA / O.REAL_MACRO_CELL : frame.nxA;
    const dAy = isReal ? frame.nyA / O.REAL_MACRO_CELL : frame.nyA;
    const dBx = frame.compare ? (isReal ? frame.nxB / O.REAL_MACRO_CELL : frame.nxB) : 0;
    const dBy = frame.compare ? (isReal ? frame.nyB / O.REAL_MACRO_CELL : frame.nyB) : 0;
    const gk = `${dAx}x${dAy}|${dBx}x${dBy}|${frame.compare}`;
    if (gk !== gridKey) {
      rebuildGridLines(gridA, dAx, dAy, y0 + 0.13);
      if (frame.compare) rebuildGridLines(gridB, dBx, dBy, y0 + 0.128);
      gridKey = gk;
    }
    const cellScreenPx = (pp * (6.8 * O.BASE_MAG / scanMag)) / Math.max(1, dAx);
    const showGrid = state.sampGrid3d && cellScreenPx >= 1.8;
    gridA.mesh.visible = showGrid;
    gridB.mesh.visible = showGrid && frame.compare;
    gridA.mat.opacity = frame.compare ? (frame.focus === 'a' ? 0.68 : 0.24) : (light ? 0.62 : 0.55);
    gridB.mat.opacity = frame.focus === 'b' ? 0.68 : 0.24;

    // 已扫微亮覆层
    const focusP = frame.focus === 'b' && frame.compare ? frame.pB : frame.pA;
    if (focusP > 0.005) {
      evalMap(curMap, 0, 0, p0); evalMap(curMap, 1, 0, p1);
      evalMap(curMap, 1, focusP, p2); evalMap(curMap, 0, focusP, p3);
      const sy = y0 + 0.122;
      sweptPos.setXYZ(0, p0[0], sy, p0[1]); sweptPos.setXYZ(1, p1[0], sy, p1[1]); sweptPos.setXYZ(2, p2[0], sy, p2[1]);
      sweptPos.setXYZ(3, p0[0], sy, p0[1]); sweptPos.setXYZ(4, p2[0], sy, p2[1]); sweptPos.setXYZ(5, p3[0], sy, p3[1]);
      sweptPos.needsUpdate = true;
      sweptMat.color.setHex(frame.focus === 'b' && frame.compare ? colBeamB : colBeamA);
      sweptMesh.visible = true;
    } else {
      sweptMesh.visible = false;
    }

    // 高亮当前像素格（原理档 1:1，真实档高亮宏格或小光标）
    const drawActiveCell = (seg, u, v, nx, ny, vis, y) => {
      seg.mesh.visible = vis && (pp * (6.8 * O.BASE_MAG / scanMag)) / Math.max(1, nx) >= 1.2;
      if (!seg.mesh.visible) return;
      const c = Math.max(0, Math.min(nx - 1, Math.floor(u * nx)));
      const r = Math.max(0, Math.min(ny - 1, Math.floor(v * ny)));
      seg.reset();
      writeRect(seg, curMap, c / nx, r / ny, (c + 1) / nx, (r + 1) / ny, y, 1);
      seg.finish();
    };
    drawActiveCell(cellA, frame.uA, frame.vA, dAx, dAy, !frame.digital, y0 + 0.14);
    drawActiveCell(cellB, frame.uB, frame.vB, dBx || 1, dBy || 1, frame.compare && !frame.digital, y0 + 0.138);

    // 当前扫描行“停顿采样珠串”与全视野落点阵（切网格时端点不动、珠子瞬间加密）
    const focusB = frame.compare && frame.focus === 'b';
    const bNx = focusB ? dBx : dAx;
    const bNy = focusB ? dBy : dAy;
    const bU = focusB ? frame.uB : frame.uA;
    const bV = focusB ? frame.vB : frame.vA;
    const fovWorldW = 6.8 * (O.BASE_MAG / scanMag);
    const cellWorldW = fovWorldW / Math.max(1, bNx);
    const showBeads = state.sampGrid3d && !frame.digital && bNx > 0 && bNx <= maxBeads && (pp * cellWorldW) >= 2.6;
    activeRowLine.mesh.visible = showBeads;
    rowBeads.visible = showBeads;
    const aRow = Math.max(0, Math.min(Math.max(0, bNy - 1), Math.floor(bV * bNy)));
    const aCol = Math.max(0, Math.min(Math.max(0, bNx - 1), Math.floor(bU * bNx)));
    const baseR = Math.min(0.165, Math.max(0.038, (isReal ? 2.2 : 3.5) / pp), cellWorldW * 0.34);
    quat.identity();
    if (showBeads) {
      const rv = (aRow + 0.5) / bNy;
      const by = y0 + 0.148;
      activeRowLine.mat.color.setHex(focusB ? colBeamB : colBeamA);
      activeRowLine.reset();
      for (let s = 0; s < 6; s++) {
        evalMap(curMap, s / 6, rv, p0);
        evalMap(curMap, (s + 1) / 6, rv, p1);
        activeRowLine.add(p0[0], by, p0[1], p1[0], by, p1[1]);
      }
      activeRowLine.finish();
      const cDone = focusB ? cBeadDoneB : cBeadDoneA;
      const cIdle = focusB ? cBeadIdleB : cBeadIdleA;
      for (let c = 0; c < bNx; c++) {
        evalMap(curMap, (c + 0.5) / bNx, rv, p0);
        const hit = c === aCol;
        const r = hit ? baseR * 1.55 : (c < aCol ? baseR : baseR * 0.78);
        pos.set(p0[0], by + r * 0.55, p0[1]);
        scl.set(r, r * 0.72, r);
        rowBeads.setMatrixAt(c, mat4.compose(pos, quat, scl));
        tmpCol.copy(hit ? cBeadHit : (c < aCol ? cDone : cIdle));
        rowBeads.setColorAt(c, tmpCol);
      }
      rowBeads.count = bNx;
      rowBeads.instanceMatrix.needsUpdate = true;
      if (rowBeads.instanceColor) rowBeads.instanceColor.needsUpdate = true;
    }

    const totalDots = bNx * bNy;
    const showAllDots = !isReal && state.sampGrid3d && !frame.digital && totalDots > 0 && totalDots <= maxAllDots && (pp * cellWorldW) >= 4.2;
    allDots.visible = showAllDots;
    if (showAllDots) {
      const cPast = focusB ? cDotPastB : cDotPastA;
      const doneIdx = aRow * bNx + aCol;
      const dy = y0 + 0.142;
      let di = 0;
      for (let r = 0; r < bNy; r++) {
        if (r === aRow && showBeads) continue;
        const vv = (r + 0.5) / bNy;
        for (let c = 0; c < bNx; c++) {
          evalMap(curMap, (c + 0.5) / bNx, vv, p0);
          const past = r * bNx + c < doneIdx;
          const dr = past ? baseR * 0.44 : baseR * 0.30;
          pos.set(p0[0], dy + dr * 0.4, p0[1]);
          scl.set(dr, dr * 0.55, dr);
          allDots.setMatrixAt(di, mat4.compose(pos, quat, scl));
          allDots.setColorAt(di, past ? cPast : cDotFuture);
          di++;
        }
      }
      allDots.count = di;
      allDots.instanceMatrix.needsUpdate = true;
      if (allDots.instanceColor) allDots.instanceColor.needsUpdate = true;
    }

    // 恒定物理尺寸的束斑圆盘（在 3D 硅片坐标系下，切换网格与倍率时尺寸纹丝不动）
    const spotDia = isReal ? 0.16 : 0.42;
    const ixA = (frame.uA * 2 - 1) * iMax, iyA = (frame.vA * 2 - 1) * iyMax;
    const ixB = (frame.uB * 2 - 1) * iMax, iyB = (frame.vB * 2 - 1) * iyMax;
    const opA = frame.compare && frame.focus === 'b' ? 0.26 : 0.96;
    const opB = frame.focus === 'b' ? 0.96 : 0.26;
    const spotA = updateTube(rigA, ixA, iyA, pp, opA, spotDia, true);
    const spotB = updateTube(rigB, ixB, iyB, pp, opB, spotDia, frame.compare);

    // 当前停顿点脉冲蓄力环（仅阶梯模式脉动扩散，斜坡模式弱化为平滑细环）
    const activeSpot0 = focusB && spotB ? spotB : spotA;
    dwellRing.visible = !isReal && !frame.digital && !!activeSpot0;
    if (dwellRing.visible) {
      const df = Math.max(0, Math.min(1, frame.dwellFrac ?? 0.5));
      const hf = Math.max(0, Math.min(1, frame.hopFlash ?? 0));
      dwellRing.position.set(activeSpot0.x, y0 + 0.16, activeSpot0.y);
      dwellRingMat.color.setHex(focusB ? colBeamB : colBeamA);
      const ringR = frame.ramp
        ? Math.max(0.08, baseR * 1.9)
        : Math.max(0.11, Math.min(0.62, cellWorldW * (0.42 + df * 0.55 + hf * 0.35)));
      dwellRing.scale.setScalar(ringR);
      dwellRingMat.opacity = frame.ramp ? 0.34 : Math.max(0.28, (1 - df * 0.58) * 0.92 + hf * 0.18);
    }

    // 线圈孔内 3D 磁感线与线圈内壁电流辉光（跟随当前聚焦的主束与峰值电流）
    const peakFrac = iMax / O.BASE_MAX_CURRENT;
    const fix = focusB ? ixB : ixA;
    const fiy = focusB ? iyB : iyA;
    const gxOp = (light ? 0.28 : 0.44) * Math.pow(peakFrac, 0.85) + (light ? 0.12 : 0.20) * (Math.abs(fix) / O.BASE_MAX_CURRENT);
    const gyOp = (light ? 0.18 : 0.30) * Math.pow(peakFrac, 0.85) + (light ? 0.10 : 0.16) * (Math.abs(fiy) / (O.BASE_MAX_CURRENT / O.ASPECT));
    glowX.mat.opacity = Math.max(0.015, gxOp);
    glowY.mat.opacity = Math.max(0.012, gyOp);

    const fk = fix.toFixed(3) + '|' + fiy.toFixed(3) + '|' + peakFrac.toFixed(3) + '|' + Number(state.sampField3d);
    if (field.visible && fk !== fieldKey) {
      updateField(fix, fiy, peakFrac);
      fieldKey = fk;
    }

    // 投影聚焦束斑与当前扫描矩形四角（供 SVG 绘制实时脉冲连线与 FOV → 锁死显示器映射带）
    const activeSpot = focusB && spotB ? spotB : spotA;
    if (activeSpot && frame.onProject) {
      pos.set(activeSpot.x, y0 + 0.14, activeSpot.y).project(camera);
      const sx = (pos.x + 1) * w * 0.5;
      const sy = (1 - pos.y) * h * 0.5;
      const inView = pos.z >= -1 && pos.z <= 1 && sx > 0 && sx < w && sy > 0 && sy < h;
      const boxMap = frame.digital ? refMap : curMap;
      const f = frame.digital && state.sampMag > 102 ? O.BASE_MAG / frame.animMag : 1;
      const u0 = 0.5 - f * 0.5, u1 = 0.5 + f * 0.5;
      const uvs = [[u0, u0], [u1, u0], [u1, u1], [u0, u1]];
      const corners = [];
      let allOk = true;
      for (let i = 0; i < 4; i++) {
        evalMap(boxMap, uvs[i][0], uvs[i][1], p0);
        pos.set(p0[0], y0 + 0.136, p0[1]).project(camera);
        const cx = (pos.x + 1) * w * 0.5;
        const cy = (1 - pos.y) * h * 0.5;
        if (pos.z < -1 || pos.z > 1 || cx < 0 || cx > w || cy < 0 || cy > h) allOk = false;
        corners.push([cx, cy]);
      }
      frame.onProject(sx, sy, inView, allOk ? corners : null);
    }
  };
}
