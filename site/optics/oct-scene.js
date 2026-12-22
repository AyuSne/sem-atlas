'use strict';
// 八极消像散实验室 3D 舞台（Three.js 实体 + 2D Canvas 高清矢量/场线/光锥叠加）。
function octScene(host, orbit, onProbeDrag, onPoleClick) {
  const T = THREE, F = octField, B = instruments.build;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  const overlay = host.querySelector('canvas'), ctx = overlay.getContext('2d');
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 220);
  const scene = new T.Scene(), body = new T.Group();
  host.prepend(renderer.domElement);
  scene.add(body);

  const shared = new Set(['copper', 'wire', 'bright', 'steel', 'dark', 'gold', 'enamel'].map(B.material));
  const dimMat = new T.MeshBasicMaterial({ color: 0x6b8093, transparent: true, opacity: 0.24, depthWrite: false });
  const capMats = Array.from({ length: 8 }, () => new T.MeshBasicMaterial({ color: 0xff6b84, transparent: true, opacity: 0, depthWrite: false, visible: false }));

  let key = '', w = 0, h = 0, c, s, d, k = 1, labels = [], drag = null, probeScreen = null;
  // 物理 (x, y, z) -> Three.js (x, -z, y)：+z 向下，俯视时 +x 向右、+y 向下
  const to3 = ([x, y, z]) => new T.Vector3(x, -z, y);
  function proj(pt) {
    const v = to3(pt).project(camera);
    return [(1 + v.x) * w / 2, (1 - v.y) * h / 2];
  }
  function line(pts, color, width = 1.4, dash = [], alpha = 1) {
    if (pts.length < 2) return;
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash);
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = proj(pts[i]);
      i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
    }
    ctx.stroke(); ctx.restore();
  }
  function dot(pt, color, r = 4.2, ring = true) {
    const p = proj(pt);
    ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    if (ring) { ctx.strokeStyle = c.bg; ctx.lineWidth = 1.4; ctx.stroke(); }
  }
  function tag(pt, str, color, dx = 0, dy = -14, font = '600 12px system-ui', alpha = 1) {
    if (!str) return;
    ctx.save(); ctx.globalAlpha = alpha; ctx.font = font;
    let [x, y] = proj(pt);
    const half = ctx.measureText(str).width / 2 + 3;
    x = Math.max(half + 2, Math.min(w - half - 2, x + dx));
    y = Math.max(12, Math.min(h - 12, y + dy));
    const y0 = y;
    for (let j = 1; j < 10 && labels.some(([u, v, r]) => Math.abs(x - u) < r + half && Math.abs(y - v) < 15); j++) {
      y = Math.max(12, Math.min(h - 12, y0 + Math.ceil(j / 2) * 16 * (j % 2 ? 1 : -1)));
    }
    labels.push([x, y, half]);
    ctx.strokeStyle = c.bg; ctx.lineWidth = 3.8; ctx.strokeText(str, x, y);
    ctx.fillStyle = color; ctx.fillText(str, x, y);
    ctx.restore();
  }
  function arrow(p, vec, color, name = '', len = 2.2, dash = [], alpha = 1) {
    const m = Math.hypot(vec[0], vec[1], vec[2] || 0);
    if (m < 1e-9 || len < 0.05) return;
    const q = [p[0] + vec[0] / m * len, p[1] + vec[1] / m * len, p[2] + (vec[2] || 0) / m * len];
    const a = proj(p), b = proj(q), dx = b[0] - a[0], dy = b[1] - a[1], r = Math.hypot(dx, dy);
    if (r < 3.5) return;
    const bold = alpha >= 0.88 && Boolean(name);
    line([p, q], color, bold ? 2.5 : 1.6, dash, alpha);
    const hl = Math.min(bold ? 7.5 : 5.5, r * 0.42) / r;
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = bold ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.moveTo(b[0] - hl * (dx - dy * 0.48), b[1] - hl * (dy + dx * 0.48));
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(b[0] - hl * (dx + dy * 0.48), b[1] - hl * (dy - dx * 0.48));
    ctx.stroke(); ctx.restore();
    if (name) tag(q, name, color, 13 * dx / r, 13 * dy / r, (bold ? '600 12px' : '500 11px') + ' system-ui', alpha);
  }
  function ringPts(r, z, n = 64) {
    return Array.from({ length: n + 1 }, (_, i) => [r * Math.cos(i * Math.PI * 2 / n), r * Math.sin(i * Math.PI * 2 / n), z]);
  }

  function build() {
    const cut = s.tab >= 3 ? 1 : 0;
    const activeKey = s.tab === 0 ? s.poles.map(v => Math.sign(v || 0)).join('') : '';
    const next = [cut, s.fourPole ? 1 : 0, s.wiring, s.tab === 0 ? 1 : 0, activeKey].join('/');
    if (next === key) return;
    key = next;
    body.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material && !shared.has(o.material) && o.material !== dimMat && !capMats.includes(o.material)) o.material.dispose();
    });
    body.clear();

    const R_IN = 6.9, R_OUT = 8.0, H = 2.05, TIP_R = 3.45;
    const gap = cut ? 1.05 : 0;
    B.ring(body, R_IN, R_OUT, -H, H, 'steel', gap, 0.1, 'bright');
    for (const side of [-1, 1]) {
      B.ring(body, R_IN - 0.12, R_OUT + 0.14, side * H - 0.18, side * H + 0.18, 'dark', gap, 0.04, 'bright');
      B.bolts(body, (R_IN + R_OUT) * 0.5, side * (H + 0.18), gap, 8, 0.2);
    }

    const poleGeo = new T.CylinderGeometry(0.56, 0.72, R_IN - TIP_R - 0.3, 18);
    const tipGeo = new T.CylinderGeometry(0.76, 0.60, 0.36, 18);
    const capGeo = new T.CylinderGeometry(0.72, 0.72, 0.14, 18);
    const turnGeo = new T.TorusGeometry(0.78, 0.12, 8, 24);
    turnGeo.rotateX(Math.PI / 2);

    for (let i = 0; i < 8; i++) {
      const ang = F.POLE_ANGLES[i];
      if (cut && (i === 1 || i === 2)) continue;
      const isA = i % 2 === 1;
      const disabled = s.tab === 0 ? !s.poles[i] : (s.wiring === 'quad' && !isA && s.fourPole);
      const pg = new T.Group();
      pg.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(Math.cos(ang), 0, Math.sin(ang)));
      body.add(pg);
      const wireMat = disabled ? dimMat : (s.tab > 0 && s.wiring === 'dipole') ? 'copper' : (isA ? 'copper' : 'enamel');
      const stem = B.mesh(pg, poleGeo, disabled ? dimMat : 'steel');
      stem.position.y = TIP_R + 0.3 + (R_IN - TIP_R - 0.3) * 0.5;
      const tip = B.mesh(pg, tipGeo, disabled ? dimMat : 'bright');
      tip.position.y = TIP_R + 0.18;
      const cap = new T.Mesh(capGeo, capMats[i]);
      cap.position.y = TIP_R - 0.04;
      pg.add(cap);
      for (let t = 0; t < 7; t++) {
        const turn = B.mesh(pg, turnGeo, wireMat);
        turn.position.y = TIP_R + 0.76 + t * 0.31;
      }
    }
  }

  function updatePoles(strengths) {
    const colN = new T.Color(c.red), colS = new T.Color(c.blue);
    for (let i = 0; i < 8; i++) {
      const st = strengths[i] || 0;
      const abs = Math.abs(st);
      capMats[i].visible = abs > 0.03;
      capMats[i].color.copy(st >= 0 ? colN : colS);
      capMats[i].opacity = abs > 0.03 ? Math.min(0.92, 0.28 + abs * 0.62) : 0;
    }
  }

  function drawFieldLines2D(lines, color, width = 1.25, dash = [], alpha = 0.82) {
    for (const pts of lines) line(pts.map(([x, y]) => [x, y, 0]), color, width, dash, alpha);
  }

  function drawPoleLabels(strengths) {
    for (let i = 0; i < 8; i++) {
      const ang = F.POLE_ANGLES[i];
      const r = 8.75;
      const st = strengths[i] || 0;
      const isA = i % 2 === 1;
      const disabled = s.tab === 0 ? Math.abs(st) < 0.05 : (s.wiring === 'quad' && !isA && s.fourPole);
      const pol = Math.abs(st) > 0.05 ? (st > 0 ? ' N' : ' S') : (s.tab === 0 ? ' 关' : '');
      const prefix = s.tab === 0 || s.wiring === 'quad' ? (isA ? 'A' : 'B') : String(i + 1);
      const col = disabled ? c.soft : Math.abs(st) > 0.05 ? (st > 0 ? c.red : c.blue) : (isA ? c.gold : c.blue);
      tag([r * Math.cos(ang), r * Math.sin(ang), 0], prefix + pol, col, 0, 0, '600 11px system-ui', disabled ? 0.45 : 0.95);
    }
  }

  // Tab 0 · 磁场生成：从单极喷泉 -> 偶极穿心 -> 两N对顶撞出零点 -> 两S闭合四叶草 -> 8极任意拼
  function drawGenesis() {
    const poles = s.poles;
    updatePoles(poles);
    drawPoleLabels(poles);

    // 1) 实时单极叠加磁感线 + 中点方向箭头（直观看到流向：N 喷出 -> 中心对撞/拐弯 -> S 吸入）
    const lines = d.genesisLines || [];
    for (const pts of lines) {
      line(pts.map(([x, y]) => [x, y, 0]), c.green, 1.45, [], 0.84);
      const mid = Math.floor(pts.length * 0.46);
      if (mid > 0 && mid < pts.length - 1) {
        const a = proj([pts[mid - 1][0], pts[mid - 1][1], 0]);
        const b = proj([pts[mid + 1][0], pts[mid + 1][1], 0]);
        const dx = b[0] - a[0], dy = b[1] - a[1], r = Math.hypot(dx, dy);
        if (r > 2) {
          const hl = 5 / r;
          ctx.save(); ctx.strokeStyle = c.green; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.92;
          ctx.beginPath();
          ctx.moveTo(b[0] - hl * (dx - dy * 0.55), b[1] - hl * (dy + dx * 0.55));
          ctx.lineTo(b[0], b[1]);
          ctx.lineTo(b[0] - hl * (dx + dy * 0.55), b[1] - hl * (dy - dx * 0.55));
          ctx.stroke(); ctx.restore();
        }
      }
    }

    // 2) 外铁轭回磁示意（同时有 N 与 S 极时，在软铁环内画淡虚弧连接 S -> N）
    const nIdx = [], sIdx = [];
    for (let i = 0; i < 8; i++) { if (poles[i] > 0.05) nIdx.push(i); else if (poles[i] < -0.05) sIdx.push(i); }
    if (nIdx.length && sIdx.length) {
      for (const si of sIdx) {
        for (const ni of nIdx) {
          let diff = (ni - si + 8) % 8;
          if (diff === 2 || diff === 6 || (nIdx.length === 1 && sIdx.length === 1)) {
            const a0 = F.POLE_ANGLES[si], step = diff <= 4 ? (diff * Math.PI / 4) : -((8 - diff) * Math.PI / 4);
            const arc = Array.from({ length: 17 }, (_, j) => {
              const a = a0 + step * j / 16;
              return [7.45 * Math.cos(a), 7.45 * Math.sin(a), 0];
            });
            line(arc, c.green, 1.3, [4, 4], 0.36);
          }
        }
      }
    }

    // 3) 若只有 1 个极通电（步骤 1），标出绕组电流 ⊙/⊗ 与右手定则提示
    const activeCount = nIdx.length + sIdx.length;
    if (activeCount === 1) {
      const k = nIdx.length ? nIdx[0] : sIdx[0];
      const ang = F.POLE_ANGLES[k], cx = Math.cos(ang), sy = Math.sin(ang), tx = -sy, ty = cx;
      const isN = poles[k] > 0;
      const flank = 1.18, rMid = 5.1;
      tag([rMid * cx + flank * tx, rMid * sy + flank * ty, 0], isN ? '⊙ I' : '⊗ I', c.gold, 0, 0, '700 11.5px system-ui');
      tag([rMid * cx - flank * tx, rMid * sy - flank * ty, 0], isN ? '⊗ I' : '⊙ I', c.gold, 0, 0, '700 11.5px system-ui');
      arrow([5.8 * cx, 5.8 * sy, 0], isN ? [-cx, -sy, 0] : [cx, sy, 0], isN ? c.red : c.blue, isN ? '右手大拇指 → N' : '右手大拇指 → S', 2.0, [], 0.96);
    }

    // 4) 若两 N 对顶（步骤 3）或对称零点，标记中心零场暗眼
    const cField = F.customField(0, 0, poles);
    if (activeCount >= 2 && cField.mag < 0.08) {
      const o = proj([0, 0, 0]);
      ctx.save(); ctx.strokeStyle = c.ink; ctx.lineWidth = 1.4; ctx.setLineDash([2, 2]); ctx.globalAlpha = 0.72;
      ctx.beginPath(); ctx.arc(o[0], o[1], 10, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      if (Math.hypot(s.px, s.py) > 0.35) tag([0, 0, 0], '零场中心 B=0', c.ink, 0, -16, '600 11px system-ui', 0.9);
    }

    // 5) 探针 P：共起点 / 首尾相接 展示各磁极磁场 Bk 如何拼出总场 ΣB
    const gf = d.genesisProbe;
    const P3 = [s.px, s.py, 0];
    probeScreen = proj(P3);
    const maxComp = Math.max(4, gf.mag, ...gf.parts.map(v => Math.hypot(v[0], v[1])));
    const vScale = 2.05 / maxComp;
    if (s.joinB) {
      let cx = s.px, cy = s.py;
      for (let i = 0; i < 8; i++) {
        const bk = gf.parts[i], m = Math.hypot(bk[0], bk[1]);
        if (m < 0.05) continue;
        const dx = bk[0] * vScale, dy = bk[1] * vScale;
        const lbl = (poles[i] > 0 ? 'N' : 'S') + (i % 2 ? 'A' : 'B');
        arrow([cx, cy, 0], [dx, dy, 0], poles[i] > 0 ? c.red : c.blue, lbl, Math.hypot(dx, dy), [4, 3], 0.92);
        cx += dx; cy += dy;
      }
      if (gf.mag < 0.08 && activeCount >= 2) {
        tag(P3, '✓ 首尾闭合 · ΣB = 0', c.green, 0, -18, '700 12px system-ui');
      } else if (gf.mag >= 0.08) {
        arrow(P3, gf.B, c.green, 'ΣB', gf.mag * vScale, [], 1);
      }
    } else {
      for (let i = 0; i < 8; i++) {
        const bk = gf.parts[i], m = Math.hypot(bk[0], bk[1]);
        if (m < 0.05) continue;
        const lbl = activeCount <= 4 ? (poles[i] > 0 ? 'N极贡献' : 'S极贡献') : '';
        arrow(P3, [bk[0], bk[1], 0], poles[i] > 0 ? c.red : c.blue, lbl, m * vScale, [3, 3], 0.78);
      }
      if (gf.mag >= 0.08) arrow(P3, gf.B, c.green, '合场 ΣB', gf.mag * vScale, [], 1);
      else if (activeCount >= 2) tag(P3, '抵消归零 · ΣB = 0', c.green, 0, -18, '700 12px system-ui');
    }
    dot(P3, c.ink, 5.2);
    tag(P3, 'P', c.ink, 14, 12, '700 12px system-ui');
  }

  function drawQuadForce() {
    const { wiring, ia, ib, fourPole } = s;
    const effB = wiring === 'quad' ? (fourPole ? 0 : ib) : 0;
    const strengths = F.poleStrengths(wiring, ia, effB, fourPole);
    updatePoles(strengths);
    drawPoleLabels(strengths);
    drawFieldLines2D(F.fieldLines2D(wiring, ia, effB, fourPole, 3.25), c.green, 1.3, [], 0.72);
    // 入射正圆环参考
    line(ringPts(F.ENTRANCE_R, 0), c.soft, 1.1, [3, 4], 0.55);

    // 电子环关键点受力：四极/偶极画 12/3/6/9 点，真八极加画 4 个斜角点展示 4 重星形拉压
    const clockAngles = wiring === 'oct'
      ? [0, 45, 90, 135, 180, 225, 270, 315]
      : [-90, 0, 90, 180];
    const rRing = F.ENTRANCE_R;
    const probe = d.probe;
    for (const deg of clockAngles) {
      const rad = deg * Math.PI / 180;
      const px = rRing * Math.cos(rad), py = rRing * Math.sin(rad);
      if (Math.hypot(px - probe.x, py - probe.y) < 0.35) continue;
      const pr = F.probeAt(px, py, wiring, ia, effB, fourPole);
      const bMag = Math.hypot(pr.B[0], pr.B[1]);
      const fMag = Math.hypot(pr.F[0], pr.F[1]);
      const p3 = [px, py, 0];
      if (bMag > 0.1) arrow(p3, pr.B, c.green, '', Math.min(1.5, 0.55 + bMag * 0.05), [], 0.72);
      if (fMag > 0.002) {
        const lbl = wiring === 'dipole' ? (deg === 0 ? '平移 F' : '') : pr.Fr < -0.002 ? '压' : pr.Fr > 0.002 ? '拉' : '';
        arrow(p3, pr.F, c.red, lbl, Math.min(1.85, 0.68 + fMag * 2.2), [], 0.96);
      }
      dot(p3, c.gold, 3.6);
    }
    // 中心点标记（四极与真八极中心严格为零，偶极中心同向推）
    const p0 = F.probeAt(0, 0, wiring, ia, effB, fourPole);
    if (wiring === 'dipole' && Math.hypot(p0.F[0], p0.F[1]) > 0.002) {
      arrow([0, 0, 0], p0.F, c.red, '轴心也平移', 1.4, [], 0.95);
    } else if (Math.abs(ia) > 0.05) {
      dot([0, 0, 0], c.ink, 3.2);
      tag([0, 0, 0], '中心 B=0, F=0', c.ink, 0, -14, '600 11px system-ui', 0.9);
    }

    // 可拖动探针电子 P（可选叠加单极贡献 B_k）
    const P3 = [probe.x, probe.y, 0];
    probeScreen = proj(P3);
    if (s.showPoles) {
      for (let i = 0; i < 8; i++) {
        const bk = probe.poleBs[i];
        const m = Math.hypot(bk[0], bk[1]);
        if (m < 0.05) continue;
        arrow(P3, [bk[0], bk[1], 0], probe.strengths[i] > 0 ? c.red : c.blue, '', Math.min(1.8, 0.35 + m * 0.12), [3, 3], 0.55);
      }
    }
    const pbMag = Math.hypot(probe.B[0], probe.B[1]);
    const pfMag = Math.hypot(probe.F[0], probe.F[1]);
    if (pbMag > 0.05) arrow(P3, probe.B, c.green, 'B', Math.min(2.1, 0.7 + pbMag * 0.06), [], 1);
    if (pfMag > 0.002) arrow(P3, probe.F, c.red, 'F', Math.min(2.3, 0.8 + pfMag * 2.4), [], 1);
    dot(P3, c.ink, 5.2);
    tag(P3, 'P', c.ink, 14, -12, '700 12px system-ui');

    // 下游出射截面（旋转到立体视角即可清楚看到 3D 束包络变形）
    if (s.pitch < 1.25 && d.standalone) {
      const rays = d.standalone.rays;
      for (let j = 0; j < rays.length; j += 2) line(rays[j].pts, c.gold, 1.15, [], 0.52);
      const endPts = rays.map(r => r.pts[r.pts.length - 1]);
      endPts.push(endPts[0]);
      line(endPts, c.gold, 2.2, [], 0.95);
    }
  }

  function drawDualRotate() {
    const { ia, ib, fourPole } = s;
    const effB = fourPole ? 0 : ib;
    const strengths = F.poleStrengths('quad', ia, effB, fourPole);
    updatePoles(strengths);
    drawPoleLabels(strengths);
    // 同屏叠加 A 组场（铜虚线）+ B 组场（蓝虚线）-> 合成四叶草场（青实线）
    if (s.showA && Math.abs(ia) > 0.03) {
      drawFieldLines2D(F.fieldLines2D('quad', ia, 0, true, 3.2), c.gold, 1.2, [4, 4], 0.58);
    }
    if (s.showB && !fourPole && Math.abs(effB) > 0.03) {
      drawFieldLines2D(F.fieldLines2D('quad', 0, effB, false, 3.2), c.blue, 1.2, [4, 4], 0.58);
    }
    drawFieldLines2D(F.fieldLines2D('quad', ia, effB, fourPole, 3.25), c.green, 1.7, [], 0.92);

    // 画出旋转后的压扁（聚焦）主轴与拉伸（散焦）主轴
    const ax = F.axesOf(ia, effB, fourPole);
    if (ax.mag > 0.03) {
      const cs = Math.cos(ax.squeezeRad), ss = Math.sin(ax.squeezeRad);
      const ct = Math.cos(ax.stretchRad), st = Math.sin(ax.stretchRad);
      const L1 = 2.95;
      line([[-cs * L1, -ss * L1, 0], [cs * L1, ss * L1, 0]], c.green, 1.4, [4, 3], 0.72);
      line([[-ct * L1, -st * L1, 0], [ct * L1, st * L1, 0]], c.red, 1.4, [4, 3], 0.72);
      // 一对向里捏的青箭头 + 一对往外扯的红箭头
      arrow([cs * 2.55, ss * 2.55, 0], [-cs, -ss, 0], c.green, '压扁', 1.15, [], 0.98);
      arrow([-cs * 2.55, -ss * 2.55, 0], [cs, ss, 0], c.green, '', 1.15, [], 0.98);
      arrow([ct * 1.45, st * 1.45, 0], [ct, st, 0], c.red, '拉长', 1.15, [], 0.98);
      arrow([-ct * 1.45, -st * 1.45, 0], [-ct, -st, 0], c.red, '', 1.15, [], 0.98);
    }
    // 叠加束斑形变预览（参考圆 + 压拉椭圆）
    line(ringPts(F.ENTRANCE_R, 0), c.soft, 1.1, [3, 4], 0.55);
    if (d.standalone) {
      const endPts = d.standalone.rays.map(r => {
        const pt = r.pts[r.pts.length - 1];
        return [pt[0], pt[1], s.pitch > 1.2 ? 0 : pt[2]];
      });
      endPts.push(endPts[0]);
      line(endPts, c.gold, 2.3, [], 0.96);
    }
  }

  function drawColumn() {
    const col = d.column;
    const effB = s.fourPole ? 0 : s.ib;
    const strengths = F.poleStrengths('quad', s.ia, effB, s.fourPole);
    updatePoles(strengths);
    // 光轴
    line([[0, 0, F.Z_START], [0, 0, F.Z_END]], c.soft, 1, [4, 5], 0.65);

    // Tab 4 像散来源示意：在孔径边缘画寄生误差提示（椭圆误差环或带电碳污染斑）
    if (s.tab === 4 && Math.hypot(s.errA, s.errB) > 0.03) {
      const defect = F.DEFECTS[s.defectIdx] || F.DEFECTS[0];
      const errAx = F.axesOf(s.errA, s.errB, false);
      const a0 = errAx.stretchRad;
      if (defect.id === 'carbon') {
        const px = 3.25 * Math.cos(a0), py = 3.25 * Math.sin(a0);
        dot([px, py, -1.6], c.red, 6.5);
        tag([px, py, -1.6], '带电污染斑', c.red, 36, -8, '600 11px system-ui');
      } else {
        const ovalPts = Array.from({ length: 65 }, (_, i) => {
          const th = i * Math.PI * 2 / 64;
          const dr = 1 + 0.14 * Math.cos(2 * (th - a0));
          return [3.25 * dr * Math.cos(th), 3.25 * dr * Math.sin(th), -1.8];
        });
        line(ovalPts, c.red, 1.8, [4, 3], 0.8);
        tag([3.3 * Math.cos(a0), 3.3 * Math.sin(a0), -1.8], '极靴微椭圆', c.red, 32, -8, '600 11px system-ui');
      }
    }

    // 外包络淡金射线（12 根）
    const ring = col.ringRays(12);
    for (const pts of ring) line(pts, c.soft, 0.9, [], 0.25);

    // 两套正交电子扇面：橙色 = 强聚焦轴（先在 f1 交叉），天蓝色 = 弱聚焦轴（后在 f2 交叉）
    const fan1 = col.fanRays(col.phi1, col.f1, 7);
    const fan2 = col.fanRays(col.phi2, col.f2, 7);
    for (const pts of fan2) line(pts, c.blue, 1.55, [], 0.85);
    for (const pts of fan1) line(pts, c.gold, 1.75, [], 0.92);

    // 画出焦线 1、最小弥散圆、焦线 2
    const merged = col.astigDiffMm < 0.12;
    if (merged) {
      const z0 = Math.min(F.Z_END, Math.max(2.6, col.zClc));
      dot([0, 0, z0], c.green, 5.5);
      tag([0, 0, z0], '✓ 两焦线合一 · 针尖合焦', c.green, 62, 0, '700 12px system-ui');
    } else {
      const drawFocalLine = (z, axisRad, halfLen, color, label, dx) => {
        if (z < 2.6 || z > F.Z_END) return;
        const ca = Math.cos(axisRad), sa = Math.sin(axisRad);
        const Lh = Math.max(0.28, halfLen);
        line([[-ca * Lh, -sa * Lh, z], [ca * Lh, sa * Lh, z]], color, 3.2, [], 1);
        dot([0, 0, z], color, 3.6);
        tag([ca * Lh, sa * Lh, z], label, color, dx, 0, '600 11.5px system-ui');
      };
      // 在 f1 处：主轴 1 收为 0，束斑变成沿主轴 2(phi2) 延伸的细线
      const sp1 = col.spotAt(col.f1), sp2 = col.spotAt(col.f2), spC = col.spotAt(col.zClc);
      drawFocalLine(col.f1, col.phi2, sp1.s2, c.gold, '焦线 1 (' + col.f1.toFixed(1) + ' mm)', -58);
      drawFocalLine(col.f2, col.phi1, sp2.s1, c.blue, '焦线 2 (' + col.f2.toFixed(1) + ' mm)', 58);
      if (col.zClc >= 2.6 && col.zClc <= F.Z_END) {
        line(ringPts(spC.rms, col.zClc, 40), c.green, 1.8, [3, 3], 0.92);
        tag([spC.rms, 0, col.zClc], '最小弥散圆', c.green, 42, -2, '600 11px system-ui');
      }
    }

    // 当前观察/样品平面 + 平面上的实时椭圆束斑
    const zObs = s.tab === 3 ? s.plane : F.SPEC_Z;
    const sp = col.spotAt(zObs);
    const platePts = ringPts(2.8, zObs, 64).map(proj);
    ctx.save();
    ctx.beginPath(); platePts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    ctx.fillStyle = c.green; ctx.globalAlpha = 0.11; ctx.fill();
    ctx.globalAlpha = 0.65; ctx.strokeStyle = c.green; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.restore();
    // 椭圆束斑轮廓
    const c1 = Math.cos(sp.phi1), s1 = Math.sin(sp.phi1), c2 = Math.cos(sp.phi2), s2 = Math.sin(sp.phi2);
    const ell = Array.from({ length: 49 }, (_, i) => {
      const th = i * Math.PI * 2 / 48;
      const a = sp.s1 * Math.cos(th), b = sp.s2 * Math.sin(th);
      return [a * c1 + b * c2, a * s1 + b * s2, zObs];
    });
    const ell2 = ell.map(proj);
    ctx.save();
    ctx.beginPath(); ell2.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    ctx.fillStyle = c.gold; ctx.globalAlpha = 0.38; ctx.fill();
    ctx.globalAlpha = 1; ctx.strokeStyle = c.gold; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.restore();
    tag([2.85, 0, zObs], s.tab === 3 ? '观察截面' : '样品面', c.green, 28, 0, '600 11.5px system-ui');
  }

  function draw(state, data, colors) {
    s = state; d = data; c = colors; labels = []; probeScreen = null;
    w = host.clientWidth; h = host.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(2, devicePixelRatio || 1);
    if (overlay.width !== Math.round(w * ratio) || overlay.height !== Math.round(h * ratio)) {
      overlay.width = Math.round(w * ratio); overlay.height = Math.round(h * ratio);
      renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    }
    build();
    // 渲染 WebGL 前先同步 8 个极帽 N/S 状态，确保切换步进首帧即准确无残留
    const preStrengths = s.tab === 0
      ? s.poles
      : F.poleStrengths(s.tab === 1 ? s.wiring : 'quad', s.ia, s.fourPole ? 0 : (s.tab === 1 && s.wiring !== 'quad' ? 0 : s.ib), s.fourPole);
    updatePoles(preStrengths);
    const isColumn = s.tab >= 3;
    const aim = isColumn ? new T.Vector3(0, -4.2, 0) : new T.Vector3(0, 0, 0);
    const spanX = isColumn ? 19 : 20.5;
    const spanY = isColumn ? 23.5 : 20.5;
    k = s.zoom * Math.min((w - 30) / spanX, (h - 32) / spanY);
    camera.left = -w / 2 / k; camera.right = -camera.left;
    camera.top = h / 2 / k; camera.bottom = -camera.top;
    camera.position.set(
      Math.sin(s.yaw) * Math.cos(s.pitch),
      Math.sin(s.pitch),
      Math.cos(s.yaw) * Math.cos(s.pitch)
    ).multiplyScalar(90).add(aim);
    // 俯视极点时固定 camera.up 朝 -Z（即物理 -y = 12 点钟朝上！）
    if (s.pitch > 1.38) camera.up.set(0, 0, -1);
    else camera.up.set(0, 1, 0);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';

    if (s.tab === 0) drawGenesis();
    else if (s.tab === 1) drawQuadForce();
    else if (s.tab === 2) drawDualRotate();
    else drawColumn();

    // 左下角微型 xyz 坐标指示
    const orig = proj([0, 0, 0]);
    for (let j = 0; j < 3; j++) {
      const tip = proj([j === 0 ? 24 / k : 0, j === 1 ? 24 / k : 0, j === 2 ? 24 / k : 0]);
      const dx = tip[0] - orig[0], dy = tip[1] - orig[1];
      const ox = 34, oy = h - 42;
      ctx.strokeStyle = [c.red, c.green, c.blue][j];
      ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + dx, oy + dy); ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle; ctx.font = '600 11px system-ui';
      ctx.fillText('xyz'[j], Math.max(10, ox + dx * 1.28), Math.min(h - 9, oy + dy * 1.28));
    }
  }

  function local(e) {
    const r = overlay.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  function screenToXY(pt) {
    // 将屏幕点击反投到物理 z=0 平面（仅在俯视/近俯视拖动探针 P 时使用）
    const nx = (pt[0] / w) * 2 - 1, ny = 1 - (pt[1] / h) * 2;
    const rc = new T.Raycaster();
    rc.setFromCamera({ x: nx, y: ny }, camera);
    const plane = new T.Plane(new T.Vector3(0, 1, 0), 0); // Three.js y=0 <-> 物理 z=0
    const hit = new T.Vector3();
    if (!rc.ray.intersectPlane(plane, hit)) return null;
    const r = Math.hypot(hit.x, hit.z);
    const lim = 2.6;
    const scale = r > lim ? lim / r : 1;
    return [hit.x * scale, hit.z * scale];
  }

  overlay.onpointerdown = e => {
    overlay.setPointerCapture(e.pointerId);
    const p = local(e);
    const hitProbe = (s?.tab === 0 || s?.tab === 1) && probeScreen && Math.hypot(p[0] - probeScreen[0], p[1] - probeScreen[1]) < 22;
    drag = { p, start: p, probe: hitProbe };
  };
  overlay.onpointermove = e => {
    if (!drag) return;
    const p = local(e);
    if (drag.probe) {
      const xy = screenToXY(p);
      if (xy) onProbeDrag(xy[0], xy[1]);
    } else {
      orbit(p[0] - drag.p[0], p[1] - drag.p[1], 0);
    }
    drag.p = p;
  };
  overlay.onpointerup = e => {
    const p = local(e);
    const isClick = drag && !drag.probe && Math.hypot(p[0] - drag.start[0], p[1] - drag.start[1]) < 5;
    drag = null;
    if (isClick && s?.tab === 0 && onPoleClick) {
      let best = -1, bestD = 30;
      for (let i = 0; i < 8; i++) {
        const a = F.POLE_ANGLES[i];
        const sc = proj([5.2 * Math.cos(a), 5.2 * Math.sin(a), 0]);
        const dist = Math.hypot(p[0] - sc[0], p[1] - sc[1]);
        if (dist < bestD) { bestD = dist; best = i; }
      }
      if (best >= 0) onPoleClick(best);
    }
  };
  overlay.onpointercancel = () => { drag = null; };
  overlay.onwheel = e => { e.preventDefault(); orbit(0, 0, -Math.sign(e.deltaY) * 0.12); };
  return draw;
}
