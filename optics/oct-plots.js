'use strict';
// 八极消像散实验室 2D 可视化组件：
// 1) 可拖动 (IA, IB) 倍角合成罗盘  2) 束斑截面图  3) 精确旋转各向异性 SEM 模拟图像（支持 90° 抖焦拉丝）
const octPlots = (() => {
  const F = octField;

  function surface(canvas) {
    const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
    const ratio = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    const g = canvas.getContext('2d');
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, w, h);
    g.font = '11px system-ui';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    return { g, w, h };
  }

  function arrow2(g, x0, y0, x1, y1, col, lw = 2, dash = [], alpha = 1) {
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
    if (len < 2) return;
    g.save(); g.globalAlpha = alpha; g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash);
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.setLineDash([]);
    const hl = Math.min(7, len * 0.42) / len;
    g.beginPath();
    g.moveTo(x1 - hl * (dx - dy * 0.5), y1 - hl * (dy + dx * 0.5));
    g.lineTo(x1, y1);
    g.lineTo(x1 - hl * (dx + dy * 0.5), y1 - hl * (dy - dx * 0.5));
    g.stroke(); g.restore();
  }

  // 1) (IA, IB) 双四极倍角合成罗盘（支持直接鼠标/触摸拖动；4 极模式锁死横轴）
  function compass(canvas, s, c) {
    const { g, w, h } = surface(canvas);
    const cx = w / 2, cy = h / 2, R = Math.min(cx, cy) - 24;
    const MAX_I = 1.15;
    const toPx = (ia, ib) => [cx + (ia / MAX_I) * R, cy - (ib / MAX_I) * R];

    // 同心刻度圆与坐标轴
    g.strokeStyle = c.line; g.lineWidth = 1;
    for (const frac of [0.5, 1]) {
      g.beginPath(); g.arc(cx, cy, R * frac, 0, Math.PI * 2); g.stroke();
    }
    // 45° 对角参考虚线
    g.save(); g.setLineDash([2, 3]); g.strokeStyle = c.soft; g.globalAlpha = 0.45;
    for (const ang of [0, Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4]) {
      g.beginPath();
      g.moveTo(cx - R * Math.cos(ang), cy + R * Math.sin(ang));
      g.lineTo(cx + R * Math.cos(ang), cy - R * Math.sin(ang));
      g.stroke();
    }
    g.restore();

    // 横轴 IA（铜色 A 组）与纵轴 IB（靛蓝 B 组）
    arrow2(g, cx - R, cy, cx + R, cy, c.gold, s.fourPole ? 2.6 : 1.4, [], s.fourPole ? 0.95 : 0.72);
    arrow2(g, cx, cy + R, cx, cy - R, c.blue, 1.4, s.fourPole ? [3, 3] : [], s.fourPole ? 0.25 : 0.72);
    g.font = '600 10.5px system-ui';
    g.fillStyle = c.gold; g.fillText('IA', cx + R - 11, cy + 12);
    g.fillStyle = c.blue; g.globalAlpha = s.fourPole ? 0.35 : 1;
    g.fillText('IB', cx + 14, cy - R + 10);
    g.globalAlpha = 1;

    // 外圈空间压扁角 φ 提示（罗盘转 90° ↔ 空间轴转 45°）
    g.font = '10px var(--mono), monospace'; g.fillStyle = c.soft;
    g.fillText('φ=90°', cx + R + 17, cy);
    g.fillText('φ=0°', cx - R - 15, cy);
    g.fillText('φ=45°', cx, cy - R - 10);
    g.fillText('φ=135°', cx, cy + R + 11);

    const hasErr = s.tab >= 4 && Math.hypot(s.errA, s.errB) > 0.02;
    if (hasErr) {
      // 寄生像散矢量 S_err（红橙）+ 抵消目标圈 -S_err（青绿虚圈）
      const [ex, ey] = toPx(s.errA, s.errB);
      const [tx, ty] = toPx(-s.errA, -s.errB);
      arrow2(g, cx, cy, ex, ey, c.red, 2.1, [4, 3], 0.88);
      g.fillStyle = c.red; g.font = '600 10.5px system-ui';
      const exOff = ex >= cx ? 26 : -26;
      g.fillText('寄生误差', ex + exOff, ey);
      g.save(); g.strokeStyle = c.green; g.lineWidth = 1.6; g.setLineDash([3, 3]);
      g.beginPath(); g.arc(tx, ty, 8.5, 0, Math.PI * 2); g.stroke();
      g.fillStyle = c.green; g.font = '600 10px system-ui';
      const txOff = tx >= cx ? 24 : -24;
      g.fillText('抵消点', tx + txOff, ty);
      g.restore();
    }

    // 当前八极补偿矢量：A 组水平分量 + B 组竖直分量 -> 合成矢量
    const effB = s.fourPole ? 0 : s.ib;
    const [ax, ay] = toPx(s.ia, 0);
    const [bx, by] = toPx(0, effB);
    const [px, py] = toPx(s.ia, effB);
    if (Math.abs(s.ia) > 0.02) arrow2(g, cx, cy, ax, ay, c.gold, 2, [], 0.85);
    if (Math.abs(effB) > 0.02) arrow2(g, cx, cy, bx, by, c.blue, 2, [], 0.85);
    if (Math.abs(s.ia) > 0.02 && Math.abs(effB) > 0.02) {
      g.save(); g.strokeStyle = c.soft; g.lineWidth = 1; g.setLineDash([2, 3]);
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(px, py); g.lineTo(bx, by); g.stroke(); g.restore();
    }
    if (Math.hypot(s.ia, effB) > 0.02) arrow2(g, cx, cy, px, py, c.green, 2.5, [], 1);

    // 若存在寄生误差，用细虚线画出当前残差（距目标圈的距离）
    if (hasErr) {
      const [tx, ty] = toPx(-s.errA, -s.errB);
      const dist = Math.hypot(s.errA + s.ia, s.errB + effB);
      if (dist > 0.03) {
        g.save(); g.strokeStyle = c.red; g.lineWidth = 1.3; g.setLineDash([2, 3]); g.globalAlpha = 0.7;
        g.beginPath(); g.moveTo(px, py); g.lineTo(tx, ty); g.stroke(); g.restore();
      }
    }

    // 4 极锁定提示
    if (s.fourPole) {
      g.fillStyle = c.gold; g.font = '600 10.5px system-ui';
      g.fillText('4 极锁定：仅可沿横轴调节 IA', cx, h - 9);
    }

    // 可拖动手柄圆点
    g.beginPath(); g.arc(px, py, 6.2, 0, Math.PI * 2);
    g.fillStyle = c.green; g.fill();
    g.strokeStyle = c.bg; g.lineWidth = 2; g.stroke();

    return { cx, cy, R, MAX_I };
  }

  // 2) 束斑截面图（支持独立追踪多边形或解析椭圆）
  function spotPlot(canvas, spot, c, standalone = null) {
    const { g, w, h } = surface(canvas);
    const cx = w / 2, cy = h / 2, lim = Math.min(cx, cy) - 10;
    const maxR = standalone ? 2.5 : Math.max(0.45, F.ENTRANCE_R * 1.15);
    const sc = lim / maxR;

    // 十字光轴与参考圆
    g.save(); g.strokeStyle = c.soft; g.lineWidth = 1; g.setLineDash([2, 3]); g.globalAlpha = 0.55;
    g.beginPath(); g.moveTo(cx - lim, cy); g.lineTo(cx + lim, cy); g.moveTo(cx, cy - lim); g.lineTo(cx, cy + lim); g.stroke();
    g.beginPath(); g.arc(cx, cy, F.ENTRANCE_R * sc, 0, Math.PI * 2); g.stroke();
    g.restore();

    if (standalone) {
      const pts = standalone.rays.map(r => r.pts[r.pts.length - 1]);
      g.save();
      g.beginPath();
      pts.forEach(([x, y], i) => i ? g.lineTo(cx + x * sc, cy + y * sc) : g.moveTo(cx + x * sc, cy + y * sc));
      g.closePath();
      g.fillStyle = c.gold; g.globalAlpha = 0.28; g.fill();
      g.globalAlpha = 1; g.strokeStyle = c.gold; g.lineWidth = 2; g.stroke();
      g.restore();
      return;
    }

    if (!spot) return;
    g.save();
    g.translate(cx, cy); g.rotate(spot.phi1);
    const rx = Math.max(2.2, spot.s1 * sc), ry = Math.max(2.2, spot.s2 * sc);
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    g.fillStyle = c.gold; g.globalAlpha = 0.34; g.fill();
    g.globalAlpha = 1; g.strokeStyle = c.gold; g.lineWidth = 2; g.stroke();
    g.restore();
  }

  // 3) 高速旋转各向异性 SEM 模拟样品图（金微球 + 多向光栅，清晰展现 90° 拉丝翻转与抖焦呼吸）
  let baseTex = null, bufA = null;
  function getSpecimen() {
    if (baseTex) return baseTex;
    const W = 280, H = 188;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    g.fillStyle = '#1d2228'; g.fillRect(0, 0, W, H);
    // 确定性伪随机金颗粒（大小错落、亮边缘高对比，最易肉眼分辨像散拉丝方向）
    let seed = 7919;
    const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) + 0.5) / 4294967296;
    for (let i = 0; i < 155; i++) {
      const x = 14 + rand() * (W - 28), y = 14 + rand() * (H - 28);
      const r = 1.8 + Math.pow(rand(), 2.6) * 14.5;
      const gr = g.createRadialGradient(x - r * 0.32, y - r * 0.34, 0, x, y, r);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.56, '#aeb7be');
      gr.addColorStop(0.88, '#384048');
      gr.addColorStop(1, '#e6edf2');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    // 右下角细星芒/十字标定靶（横/竖/45°/135° 四组细线，任意方向像散一目了然）
    g.save();
    const tx = W - 46, ty = H - 42;
    g.fillStyle = '#15191e'; g.beginPath(); g.arc(tx, ty, 30, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#e8eff4'; g.lineWidth = 1.6;
    for (let a = 0; a < 8; a++) {
      const ang = a * Math.PI / 8;
      g.beginPath();
      g.moveTo(tx + 5 * Math.cos(ang), ty + 5 * Math.sin(ang));
      g.lineTo(tx + 25 * Math.cos(ang), ty + 25 * Math.sin(ang));
      g.moveTo(tx - 5 * Math.cos(ang), ty - 5 * Math.sin(ang));
      g.lineTo(tx - 25 * Math.cos(ang), ty - 25 * Math.sin(ang));
      g.stroke();
    }
    g.restore();
    baseTex = cv;
    bufA = document.createElement('canvas'); bufA.width = W; bufA.height = H;
    return cv;
  }

  // 两遍可分离旋转高斯卷积（17 抽头 'lighter' 精确线性加权，大散焦下依然丝滑无重影）
  const KERNEL_OFF = Array.from({ length: 17 }, (_, i) => i - 8);
  const KERNEL_W = (() => {
    const raw = KERNEL_OFF.map(k => Math.exp(-0.5 * (k / 3.1) ** 2));
    const sum = raw.reduce((t, x) => t + x, 0);
    return raw.map(x => x / sum);
  })();

  function convolve1D(src, dst, dx, dy, sigmaPx) {
    const W = dst.width, H = dst.height, g = dst.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.fillStyle = '#1d2228';
    g.fillRect(0, 0, W, H);
    if (sigmaPx < 0.35) {
      g.drawImage(src, 0, 0, W, H);
      return;
    }
    g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    const step = Math.min(24, sigmaPx) * 0.28;
    for (let i = 0; i < KERNEL_OFF.length; i++) {
      const d = KERNEL_OFF[i] * step;
      g.globalAlpha = KERNEL_W[i];
      g.drawImage(src, dx * d, dy * d, W, H);
    }
    g.globalCompositeOperation = 'destination-over';
    g.globalAlpha = 1;
    g.fillStyle = '#1d2228';
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
  }

  function semImage(canvas, spot) {
    const tex = getSpecimen();
    const W = tex.width, H = tex.height;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    if (!spot) return;
    // 把物理束斑半宽 (0.025..1.25 mm) 映射到清晰可辨的像素模糊尺度 (0..20 px)
    const toPx = s => Math.max(0, (s - 0.026) * 24);
    const sig1 = toPx(spot.s1), sig2 = toPx(spot.s2);
    const c1 = Math.cos(spot.phi1), s1 = Math.sin(spot.phi1);
    const c2 = Math.cos(spot.phi2), s2 = Math.sin(spot.phi2);
    convolve1D(tex, bufA, c1, s1, sig1);
    convolve1D(bufA, canvas, c2, s2, sig2);
    // 叠加右下角微型比例尺（符合 DESIGN.md 灰度保真原则，独立于深浅色主题）
    const g = canvas.getContext('2d');
    g.fillStyle = 'rgba(10,16,22,0.68)'; g.fillRect(8, H - 22, 60, 15);
    g.strokeStyle = '#eef5f8'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(14, H - 12); g.lineTo(44, H - 12); g.stroke();
    g.fillStyle = '#eef5f8'; g.font = '600 9.5px ui-monospace,monospace';
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText('1 µm', 48, H - 14);
  }

  // 4) 孔径内 |B(x, y)| 场强热图（直观展示中心零场暗眼与 |B| ∝ r 同心渐变）
  let heatBuf = null;
  function fieldHeatmap(canvas, poles, px, py, c) {
    const { g, w, h } = surface(canvas);
    const cx = w / 2, cy = h / 2, R = Math.min(cx, cy) - 14;
    const R_PHYS = 3.25;
    const N = 84;
    heatBuf ??= document.createElement('canvas');
    if (heatBuf.width !== N || heatBuf.height !== N) { heatBuf.width = N; heatBuf.height = N; }
    const hg = heatBuf.getContext('2d');
    const img = hg.createImageData(N, N);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const ux = (i + 0.5) / N * 2 - 1, uy = (j + 0.5) / N * 2 - 1;
        const r = Math.hypot(ux, uy);
        const off = 4 * (j * N + i);
        if (r > 1) { img.data[off + 3] = 0; continue; }
        const mag = F.customField(ux * R_PHYS, uy * R_PHYS, poles).mag;
        const t = Math.min(1, Math.sqrt(mag / 26));
        // 深蓝(零场暗眼) -> 青绿 -> 亮金(强场)
        img.data[off] = Math.round(12 + 235 * Math.pow(t, 2.3));
        img.data[off + 1] = Math.round(24 + 195 * Math.pow(t, 1.1));
        img.data[off + 2] = Math.round(44 + 150 * t * (1 - 0.55 * t));
        img.data[off + 3] = 255;
      }
    }
    hg.putImageData(img, 0, 0);
    g.drawImage(heatBuf, cx - R, cy - R, 2 * R, 2 * R);
    g.strokeStyle = c.line; g.lineWidth = 1.2;
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
    // 十字光轴
    g.save(); g.strokeStyle = 'rgba(255,255,255,0.28)'; g.setLineDash([2, 3]);
    g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
    g.restore();
    // 外圈 8 极点（红=N，蓝=S，灰=关）
    for (let k = 0; k < 8; k++) {
      const a = F.POLE_ANGLES[k], x = cx + (R + 7) * Math.cos(a), y = cy + (R + 7) * Math.sin(a);
      const st = poles[k] || 0;
      g.beginPath(); g.arc(x, y, st ? 4.2 : 2.6, 0, Math.PI * 2);
      g.fillStyle = st > 0 ? c.red : st < 0 ? c.blue : c.soft;
      g.globalAlpha = st ? 0.95 : 0.4; g.fill(); g.globalAlpha = 1;
    }
    // 探针 P 位置点
    const sx = cx + (px / R_PHYS) * R, sy = cy + (py / R_PHYS) * R;
    g.beginPath(); g.arc(sx, sy, 3.8, 0, Math.PI * 2);
    g.fillStyle = '#ffffff'; g.fill();
    g.strokeStyle = '#0a141c'; g.lineWidth = 1.4; g.stroke();
  }

  return { compass, spotPlot, semImage, fieldHeatmap };
})();
