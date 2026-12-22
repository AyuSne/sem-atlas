'use strict';
// 八极线圈 · 消像散实验室（六页递进：磁场生成 / 四极拉压 / 双四极旋转 / 3D 双焦线 / 像散抵消 / 抖焦实操）。
(() => {
  const F = octField, P = octPlots;
  const TABS = ['磁场生成', '四极拉压', '双四极旋转', '3D 双焦线', '像散抵消', '抖焦实操'];
  const WIRINGS = [['quad', '四极拉压'], ['dipole', '偶极平移'], ['oct', '真八极(四角星)']];
  const PROBES = [['12点(压)', 0, -1.25], ['3点(拉)', 1.25, 0], ['圆心(0)', 0, 0], ['45°斜点', 0.9, 0.9]];
  const G_PROBES = [['圆心(0,0)', 0, 0], ['3点偏轴', 1.25, 0], ['45°偏轴', 0.95, 0.95]];
  const POLE_NAMES = ['B1 0°', 'A1 45°', 'B2 90°', 'A2 135°', 'B3 180°', 'A3 225°', 'B4 270°', 'A4 315°'];
  const VIEWS = [
    ['俯视', 0, Math.PI / 2 - 0.001],
    ['立体', 0.56, 0.34],
    ['侧视', 0, 0.04]
  ];

  const initial = {
    tab: 0, genesisIdx: 0, poles: F.GENESIS_STEPS[0].poles.slice(), joinB: true,
    wiring: 'quad', ia: 0.72, ib: 0, fourPole: false,
    showPoles: false, showA: true, showB: true,
    px: 0, py: 0,
    plane: F.SPEC_Z, focus: 0,
    defectIdx: 0, errA: F.DEFECTS[0].errA, errB: F.DEFECTS[0].errB,
    blind: false, wobble: false, wobblePhase: 0, autoSpin: false, spinPhase: 0,
    yaw: 0, pitch: Math.PI / 2 - 0.001, zoom: 1
  };
  const s = { ...initial };

  const lab = document.createElement('dialog');
  lab.id = 'octLab';
  lab.setAttribute('aria-label', '八极线圈与消像散实验室');
  const q = sel => lab.querySelector(sel);
  const btn = (act, label, v = 0, cls = '') =>
    '<button' + (cls ? ' class="' + cls + '"' : '') + ' data-act="' + act + '" data-v="' + v + '">' + label + '</button>';
  const slider = (k, label, min, max, step, unit = '') =>
    '<label><span>' + label + '<output></output></span><input type="range" aria-label="' + label + '" data-var="' + k + '" min="' + min + '" max="' + max + '" step="' + step + '" data-unit="' + unit + '"></label>';
  const row = (a, b) => '<div><span>' + a + '</span><strong>' + b + '</strong></div>';

  lab.innerHTML =
    '<div class="oc-head"><strong>八极消像散实验室</strong>' +
    '<div class="oc-tabs">' + TABS.map((t, i) => btn('tab', t, i)).join('') + '</div>' +
    '<div class="oc-tools">' + btn('reset', '复位') + btn('exit', '返回 ×') + '</div></div>' +
    '<div class="oc-body"><div class="oc-main">' +
    '<div class="oc-viewbar">' + VIEWS.map(([t], i) => btn('view', t, i)).join('') + btn('zoom', '−', -1) + btn('zoom', '＋', 1) + '</div>' +
    '<div class="oc-stage"><canvas aria-label="八极线圈三维模型、磁场线与双焦线光锥"></canvas></div>' +
    '<div class="oc-blind-box" hidden><div class="oc-blind-head"><strong>实时 SEM 监控画面</strong><span class="oc-wobble-tag"></span></div><canvas class="oc-blind-sem" aria-label="盲调挑战实时模拟图像"></canvas></div>' +
    '<div class="oc-trio" hidden>' +
      ['焦线 1 · 欠焦', '最小弥散圆', '焦线 2 · 过焦 (90°翻转)'].map((t, i) =>
        '<button class="oc-trio-card" data-act="jumpPlane" data-v="' + i + '"><b>' + t + '</b><div class="oc-trio-pair"><canvas class="oc-t-sem"></canvas><canvas class="oc-t-spot"></canvas></div><small></small></button>'
      ).join('') +
    '</div>' +
    '<div class="oc-bottom"><div class="oc-explain"></div><div class="oc-inset"><b></b><canvas></canvas></div></div>' +
    '</div><div class="oc-side"><div class="oc-controls"></div><div class="oc-compass-box" hidden><b>(IA, IB) 双四极倍角合成罗盘 · 拖动控制点</b><canvas aria-label="拖动调节 A 组和 B 组消像散电流"></canvas></div><div class="oc-read"></div><div class="oc-note"></div></div></div>';
  document.body.append(lab);

  const host = q('.oc-stage'), panel = q('.oc-side'), compassCanvas = q('.oc-compass-box canvas');
  let renderer = null, colors = null, frame = 0, needsData = true, viewData = null, compassGeo = null;
  let turn = null, prevTs = 0, compassDrag = false;

  function applyGenesis(idx) {
    const st = F.GENESIS_STEPS[idx] || F.GENESIS_STEPS[0];
    s.genesisIdx = idx;
    s.poles = st.poles.slice();
    s.px = st.probe[0]; s.py = st.probe[1];
  }

  function applyDefect(idx) {
    const def = F.DEFECTS[idx] || F.DEFECTS[0];
    s.defectIdx = idx; s.errA = def.errA; s.errB = def.errB;
  }

  function randomChallenge() {
    const deg = Math.round(15 + Math.random() * 150);
    const rad = deg * Math.PI / 180;
    const mag = 0.58 + Math.random() * 0.32;
    s.errA = +(mag * Math.cos(2 * rad)).toFixed(2);
    s.errB = +(mag * Math.sin(2 * rad)).toFixed(2);
    s.focus = +((Math.random() > 0.5 ? 1 : -1) * (0.7 + Math.random() * 1.1)).toFixed(2);
    s.ia = 0; s.ib = 0; s.fourPole = false; s.wobble = true;
    q('.oc-result')?.remove();
  }

  function buildControls() {
    let html = '';
    if (s.tab === 0) {
      html =
        '<div class="oc-lbl">五步演进：看四叶草场如何从单极长出来</div>' +
        '<div class="oc-steps">' + F.GENESIS_STEPS.map((st, i) => btn('genesis', st.name, i)).join('') + '</div>' +
        '<div class="oc-grp">' + btn('gNav', '← 上一步', -1) + btn('gNav', '下一步 →', 1, 'oc-accent') + '</div>' +
        '<div class="oc-lbl">亲手拼磁极（点击切换 关 / N / S，也可点 3D 磁极）</div>' +
        '<div class="oc-poles">' + POLE_NAMES.map((n, i) => btn('togglePole', n, i, 'oc-pole')).join('') + '</div>' +
        '<div class="oc-lbl">探针 P 矢量叠加（拖动图中白点 P 观察近大远小）</div>' +
        '<div class="oc-grp">' + G_PROBES.map(([t], i) => btn('gProbe', t, i)).join('') + '</div>' +
        '<div class="oc-grp">' + btn('joinB', s.joinB ? '首尾相接 (已开)' : '共起点展开') + btn('clearPoles', '全部清空') + '</div>';
    } else if (s.tab === 1) {
      html =
        '<div class="oc-grp">' + WIRINGS.map(([id, t]) => btn('wiring', t, id)).join('') + '</div>' +
        slider('ia', s.wiring === 'quad' ? 'A 组电流 IA' : '励磁电流 I', -1, 1, 0.02, ' A') +
        '<div class="oc-grp">' + btn('invert', '反转电流 ±') + btn('showPoles', '叠加单极贡献 Bk') + '</div>' +
        '<div class="oc-lbl">探针电子 P（也可在图上直接拖动）</div>' +
        '<div class="oc-grp">' + PROBES.map(([t], i) => btn('probe', t, i)).join('') + '</div>';
    } else if (s.tab === 2) {
      html =
        slider('ia', 'A 组电流 IA (横竖 0°/90°)', -1, 1, 0.02, ' A') +
        slider('ib', 'B 组电流 IB (斜向 45°/135°)', -1, 1, 0.02, ' A') +
        '<div class="oc-grp">' + btn('showA', 'A 组铜场') + btn('showB', 'B 组蓝场') + btn('fourPole', '只留 4 极(关B)', 0, 'oc-warn') + '</div>' +
        '<div class="oc-grp">' + btn('autoSpin', s.autoSpin ? '暂停旋转' : '▶ 自动旋转场方向') + btn('presetAngle', '45° 斜压拉', 45) + '</div>';
    } else if (s.tab === 3) {
      html =
        slider('plane', '观察截面高度 z', 4, 13, 0.05, ' mm') +
        '<div class="oc-grp">' + btn('jumpPlane', '焦线 1', 0) + btn('jumpPlane', '最小弥散圆', 1) + btn('jumpPlane', '焦线 2', 2) + '</div>' +
        slider('focus', '物镜调焦 Focus', -2.4, 2.4, 0.05, ' mm') +
        slider('ia', '八极补偿 IA (横竖)', -1, 1, 0.02, ' A') +
        slider('ib', '八极补偿 IB (斜向)', -1, 1, 0.02, ' A') +
        '<div class="oc-grp">' + btn('zeroAstig', '一键抵消像散') + btn('demoAstig', '恢复明显像散') + '</div>';
    } else if (s.tab === 4) {
      html =
        '<div class="oc-lbl">选择真实像散来源</div>' +
        '<div class="oc-grid2">' + F.DEFECTS.map((d, i) => btn('defect', d.name, i)).join('') + '</div>' +
        slider('ia', 'A 组补偿 IA', -1, 1, 0.02, ' A') +
        slider('ib', 'B 组补偿 IB', -1, 1, 0.02, ' A') +
        '<div class="oc-grp">' + btn('fourPole', '只留 4 极(关B)', 0, 'oc-warn') + btn('zeroAstig', '一键精准抵消') + '</div>';
    } else {
      html =
        '<div class="oc-grp">' + btn('blindMode', '教学辅助', 0) + btn('blindMode', '真机盲调挑战', 1) + '</div>' +
        '<div class="oc-grp">' + btn('wobble', s.wobble ? '⚡ 停止抖焦 Wobble' : '⚡ 开启抖焦检验 (Wobble)', 0, 'oc-accent') + '</div>' +
        slider('focus', '① 物镜调焦 Focus', -2.4, 2.4, 0.04, ' mm') +
        slider('ia', '② 消像散 Stig A', -1, 1, 0.02, ' A') +
        slider('ib', '③ 消像散 Stig B', -1, 1, 0.02, ' A') +
        '<div class="oc-grp">' +
          (s.blind ? btn('check', '检查合焦消像散', 0, 'oc-accent') + btn('nextTask', '换一道题') : btn('nextTask', '随机新像散') + btn('zeroAstig', '显示参考解')) +
        '</div>';
    }
    q('.oc-controls').innerHTML = html;

    const showCompass = s.tab === 2 || s.tab === 4 || (s.tab === 5 && !s.blind);
    q('.oc-compass-box').hidden = !showCompass;
    q('.oc-trio').hidden = s.tab !== 3;
    q('.oc-blind-box').hidden = !(s.tab === 5 && s.blind);
    host.hidden = s.tab === 5 && s.blind;
    q('.oc-viewbar').hidden = s.tab === 5 && s.blind;
    q('.oc-inset').hidden = s.tab === 3 || (s.tab === 5 && s.blind);
    lab.dataset.tab = String(s.tab);
    lab.classList.toggle('oc-is-blind', s.tab === 5 && s.blind);
  }

  function compute() {
    const wobbleMm = s.tab === 5 && s.wobble ? Math.sin(s.wobblePhase) * 1.45 : 0;
    const effB = s.fourPole ? 0 : s.ib;
    const out = { wobbleMm };
    if (s.tab === 0) {
      out.genesisLines = F.customFieldLines(s.poles, 3.25);
      out.genesisCenter = F.customField(0, 0, s.poles);
      out.genesisProbe = F.customField(s.px, s.py, s.poles);
    } else if (s.tab === 1) {
      out.probe = F.probeAt(s.px, s.py, s.wiring, s.ia, s.wiring === 'quad' ? effB : 0, s.fourPole);
      out.standalone = F.traceStandalone(s.wiring, s.ia, s.wiring === 'quad' ? effB : 0, s.fourPole, 32);
    } else if (s.tab === 2) {
      out.axes = F.axesOf(s.ia, effB, s.fourPole);
      out.standalone = F.traceStandalone('quad', s.ia, effB, s.fourPole, 32);
    } else {
      out.column = F.columnModel({
        focus: s.focus, errA: s.errA, errB: s.errB,
        ia: s.ia, ib: effB, fourPole: s.fourPole, wobble: wobbleMm
      });
      const zObs = s.tab === 3 ? s.plane : F.SPEC_Z;
      out.spot = out.column.spotAt(zObs);
    }
    return out;
  }

  function sync() {
    for (const b of lab.querySelectorAll('button')) {
      const a = b.dataset.act, v = b.dataset.v;
      if (a === 'tab') b.setAttribute('aria-pressed', s.tab === +v);
      else if (a === 'genesis') b.setAttribute('aria-pressed', s.genesisIdx === +v);
      else if (a === 'gNav') b.disabled = (+v < 0 && s.genesisIdx <= 0) || (+v > 0 && s.genesisIdx >= F.GENESIS_STEPS.length - 1);
      else if (a === 'togglePole') {
        const st = s.poles[+v] || 0;
        b.dataset.pol = st > 0 ? 'N' : st < 0 ? 'S' : '0';
        b.textContent = POLE_NAMES[+v].split(' ')[0] + ' ' + (st > 0 ? 'N' : st < 0 ? 'S' : '关');
      } else if (a === 'gProbe') {
        const [, px, py] = G_PROBES[+v];
        b.setAttribute('aria-pressed', Math.hypot(s.px - px, s.py - py) < 0.08);
      } else if (a === 'wiring') b.setAttribute('aria-pressed', s.wiring === v);
      else if (a === 'defect') b.setAttribute('aria-pressed', s.defectIdx === +v);
      else if (a === 'blindMode') b.setAttribute('aria-pressed', s.blind === (v === '1'));
      else if (a === 'probe') {
        const [, px, py] = PROBES[+v];
        b.setAttribute('aria-pressed', Math.hypot(s.px - px, s.py - py) < 0.08);
      } else if (['showPoles', 'showA', 'showB', 'fourPole', 'autoSpin', 'wobble', 'joinB'].includes(a)) {
        b.setAttribute('aria-pressed', Boolean(s[a]));
        if (a === 'autoSpin') b.textContent = s.autoSpin ? '暂停旋转' : '▶ 自动旋转场方向';
        if (a === 'wobble') b.textContent = s.wobble ? '⚡ 停止抖焦 Wobble' : '⚡ 开启抖焦检验 (Wobble)';
        if (a === 'joinB') b.textContent = s.joinB ? '首尾相接 (已开)' : '共起点展开';
      }
    }
    lab.querySelectorAll('input[data-var]').forEach(inp => {
      const k = inp.dataset.var;
      inp.disabled = k === 'ib' && s.fourPole;
      inp.value = s[k];
      inp.style.setProperty('--fill', 100 * (+inp.value - inp.min) / (inp.max - inp.min) + '%');
      const val = Number(s[k]).toFixed(2);
      const txt = val + inp.dataset.unit;
      inp.parentNode.querySelector('output').textContent = txt;
      inp.setAttribute('aria-valuetext', txt);
    });
  }

  function describe(d) {
    let title = '', body = '', sub = '', read = '', note = '', insetTitle = '下游束斑截面';
    if (s.tab === 0) {
      const nOn = s.poles.filter(v => v > 0).length, sOn = s.poles.filter(v => v < 0).length;
      const preset = s.genesisIdx >= 0 ? F.GENESIS_STEPS[s.genesisIdx] : null;
      if (preset) {
        title = preset.title; body = preset.body;
      } else if (nOn + sOn === 0) {
        title = '所有磁极已断电 · 孔径内磁场为零';
        body = '点击上方步骤按钮逐步点亮磁极，或直接点击任意 1 个磁极观察单极喷泉场。';
      } else {
        title = '自定义磁极拼装 · ' + nOn + ' 个 N 极 + ' + sOn + ' 个 S 极';
        body = d.genesisCenter.mag < 0.08
          ? '当前对称排布使中心磁场抵消归零（B = 0），右下角热图中央出现深色零场暗眼！把探针 P 拖离中心观察近大远小如何打破平衡。'
          : '当前排布在中心不对称，磁感线直接穿过中心（中心 |B| = ' + d.genesisCenter.mag.toFixed(1) + ' mT），热图中央呈亮色。试着在对面放同号极顶出零点！';
      }
      sub = '红箭头 = N 极推离贡献，蓝箭头 = S 极吸引贡献，青箭头 = 合成磁场 ΣB。直接点 3D 磁极或拖动白点 P。';
      read =
        row('通电磁极', nOn + ' N / ' + sOn + ' S（共 ' + (nOn + sOn) + ' 极）') +
        row('中心磁场 |B(0,0)|', d.genesisCenter.mag.toFixed(2) + ' mT') +
        row('探针 P · (x, y)', s.px.toFixed(2) + ', ' + s.py.toFixed(2) + ' mm') +
        row('P 点合场 |ΣB|', d.genesisProbe.mag.toFixed(2) + ' mT');
      note = '每个磁极按二维极面叠加模型实时求场与积分流线；外圈软铁环虚线示意磁通回流路径。';
      insetTitle = '|B| 场强热图（暗心 = 零场）';
    } else if (s.tab === 1) {
      const pr = d.probe, bM = Math.hypot(pr.B[0], pr.B[1]), fM = Math.hypot(pr.F[0], pr.F[1]);
      if (s.wiring === 'dipole') {
        title = '偶极接线 · 整束平移不改变圆度';
        body = '上下极一侧全 N、一侧全 S，中心产生均匀横向磁场。所有电子受力方向相同，整个圆束斑整体平移，与鞍形扫描线圈原理一致。';
      } else if (s.wiring === 'oct') {
        title = '真八极接线 (N–S×4) · 四角星变形，无法消椭圆像散';
        body = '8 个磁极全部交替极性时，场强按 r³ 增长并呈四重对称：4 个正向向里压、4 个斜角向外拉，把圆束斑捏成四角星，所以消像散器不会用这种接线。';
      } else {
        title = '四极接线 (N–S–N–S) · 中心为零、正交拉压';
        body = '12/6 点电子受向心压缩力（凸透镜），3/9 点受离心拉伸力（凹透镜），光轴中心对称抵消 B = 0。这就是把椭圆像散捏回正圆的物理基础。';
      }
      sub = '青色箭头为磁场 B，红色箭头为电子受力 F = −e(v×B)。拖动探针 P 或切换接线对比。';
      read =
        row('探针 P · (x, y)', pr.x.toFixed(2) + ', ' + pr.y.toFixed(2) + ' mm') +
        row('磁场 |B|', bM.toFixed(2) + ' mT') +
        row('径向力 Fr / 总力 |F|', pr.Fr.toFixed(3) + ' / ' + fM.toFixed(3) + ' pN') +
        row('中心受力', s.wiring === 'dipole' ? '与偏轴一致（整体平移）' : '严格为 0（光轴不跑偏）');
      note = '四极场满足 |B| ∝ r，真八极场满足 |B| ∝ r³。打开「叠加单极贡献」可查看各磁极矢量如何合成。';
      insetTitle = '下游出射束斑截面';
    } else if (s.tab === 2) {
      const ax = d.axes;
      title = s.fourPole ? '仅剩 4 极（关 B 组）· 压拉轴锁死在 0°/90°' : '双四极叠加 · 铁芯不动、磁场无级旋转';
      body = s.fourPole
        ? '只用铜色 A 组 4 极时，电流方向只能横竖压拉，罗盘句柄被锁在横轴上，永远无法对准 45° 等斜向像散。'
        : '铜色 A 组（0°/90°）与蓝色 B 组（45°/135°）构成正交基底。在罗盘里转过 2φ，8 个静止磁极上的 N/S 强弱流转，空间压拉轴平滑旋转 φ。';
      sub = '铜虚线 = A 组场，蓝虚线 = B 组场，青实线 = 合成四叶草场。';
      read =
        row('电流矢量角 2φ', ax.mag < 0.01 ? '零励磁' : ax.doubleDeg.toFixed(0) + '°') +
        row('空间压扁(聚焦)轴 φ', ax.mag < 0.01 ? '—' : ax.squeezeDeg.toFixed(1) + '°') +
        row('空间拉长(散焦)轴', ax.mag < 0.01 ? '—' : ax.stretchDeg.toFixed(1) + '°') +
        row('合成励磁强度', ax.mag.toFixed(2) + ' A');
      note = '因为四极场转 180° 完全重合，两组 4 极只需错开 45° 即可合成任意方向。';
      insetTitle = '合成束斑方向预览';
    } else if (s.tab === 3) {
      const col = d.column, sp = d.spot;
      title = col.astigDiffMm < 0.12 ? '两条焦线已合并 · 像散归零' : '3D 双焦线 · 欠焦与过焦呈 90° 正交拉丝';
      body = col.astigDiffMm < 0.12
        ? '强/弱两个主轴焦距完全重合，欠焦与过焦都不再出现 90° 拉丝，样品移到焦点即可获得针尖束斑。'
        : '橙色扇面先在焦线 1 聚焦，天蓝色扇面后在焦线 2 聚焦。点击下方三联图直接跳转对比：欠焦与过焦的拉丝方向正好相差 90°，中间只剩模糊的最小弥散圆。';
      sub = '橙色 = 强聚焦主轴扇面，天蓝色 = 弱聚焦主轴扇面；点击下方三联卡可直达对应截面。';
      read =
        row('焦线 1 / 焦线 2', col.f1.toFixed(2) + ' / ' + col.f2.toFixed(2) + ' mm') +
        row('两焦线间距 Δf', col.astigDiffMm.toFixed(2) + ' mm') +
        row('当前截面圆度', Math.round(sp.roundness * 100) + '%') +
        row('当前拉丝方向', sp.roundness > 0.94 ? '近似正圆' : sp.streakDeg.toFixed(0) + '°');
      note = '在共转主轴系中展示厚透镜与净四极场；实机磁透镜会叠加一个固定的拉莫尔整体旋转角。';
    } else if (s.tab === 4) {
      const col = d.column, sp = d.spot, def = F.DEFECTS[s.defectIdx] || F.DEFECTS[0];
      const done = col.netMag < 0.05;
      title = done ? '✓ 寄生像散已抵消 · 恢复轴对称聚焦' : def.name + ' · 矢量反相抵消';
      body = done
        ? '八极补偿矢量恰好落在寄生误差矢量正对面（S_err + S_A + S_B ≈ 0），净四极场归零，两条焦线合并，右侧 SEM 微球图像立刻变锐利。'
        : def.desc + '。在右侧罗盘把绿色手柄拖进虚线「抵消点」，或调节 A/B 电流使净四极场归零。';
      sub = '切换「只留 4 极(关B)」可直观验证：45° 斜像散仅靠横轴 IA 永远无法归零。';
      read =
        row('寄生误差 (eA, eB)', s.errA.toFixed(2) + ', ' + s.errB.toFixed(2) + ' A') +
        row('剩余像散 |ΔS|', col.netMag.toFixed(3) + ' A') +
        row('两焦线间距 Δf', col.astigDiffMm.toFixed(2) + ' mm') +
        row('样品面圆度', Math.round(sp.roundness * 100) + '%');
      note = '实机中污染带电和极靴微偏共同等效为一个固定角度的寄生四极场。';
      insetTitle = '实时 SEM 微球成像';
    } else {
      const col = d.column, sp = d.spot;
      title = s.blind ? '真机盲调 · 用「抖焦 Wobble」找 90° 翻转' : '实机调消像散两步法 · Focus ↔ Stig A/B';
      body = s.blind
        ? '已隐藏 3D 光锥与罗盘。① 先点亮抖焦并调 Focus，让画面在欠焦/过焦间对称摆动；② 调 Stig A 与 Stig B 直到 90° 拉丝扭动完全消失、变成纯粹的圆润散焦呼吸；③ 关闭抖焦并微调 Focus 到最锐利。'
        : '点开「抖焦检验」观察模拟 SEM 画面：存在像散时，微球会在两个垂直方向间交替拉丝；把像散抵消干净后，抖焦只剩下各向同性的整体虚实呼吸。';
      sub = s.wobble ? '⚡ 抖焦运行中：焦距正在 ±1.45 mm 周期摆动（Δf = ' + d.wobbleMm.toFixed(2) + ' mm）' : '点击「开启抖焦检验」即可复现真实 SEM 消像散手感。';
      read = s.blind
        ? row('当前模式', '盲调挑战（数值已隐藏）') + row('抖焦状态', s.wobble ? '运行中 · 观察 90° 扭动' : '已暂停')
        : row('剩余像散 |ΔS|', col.netMag.toFixed(3) + ' A') +
          row('焦点离样品面', (col.zClc - F.SPEC_Z).toFixed(2) + ' mm') +
          row('两焦线间距 Δf', col.astigDiffMm.toFixed(2) + ' mm') +
          row('样品面圆度', Math.round(sp.roundness * 100) + '%');
      note = '真实 SEM 经验：每次调完 Stig 后再微调一次 Focus，两个参数交替逼近最快合焦。';
      insetTitle = '实时 SEM 监控画面';
    }

    q('.oc-explain').innerHTML = '<strong>' + title + '</strong><p>' + body + '</p><small>' + sub + '</small>';
    q('.oc-read').innerHTML = read;
    q('.oc-note').textContent = note;
    q('.oc-inset b').textContent = insetTitle;
  }

  function renderPlots(d) {
    if (!q('.oc-compass-box').hidden) {
      compassGeo = P.compass(compassCanvas, s, colors);
    }
    const insetCanvas = q('.oc-inset canvas');
    if (!q('.oc-inset').hidden) {
      if (s.tab === 0) P.fieldHeatmap(insetCanvas, s.poles, s.px, s.py, colors);
      else if (s.tab <= 2) P.spotPlot(insetCanvas, null, colors, d.standalone);
      else P.semImage(insetCanvas, d.spot);
    }
    if (s.tab === 3) {
      const col = d.column;
      const zs = [col.f1, col.zClc, col.f2];
      q('.oc-trio').querySelectorAll('.oc-trio-card').forEach((card, i) => {
        const z = Math.max(3.5, Math.min(13.5, zs[i]));
        const sp = col.spotAt(z);
        P.semImage(card.querySelector('.oc-t-sem'), sp);
        P.spotPlot(card.querySelector('.oc-t-spot'), sp, colors);
        const active = Math.abs(s.plane - z) < 0.25;
        card.setAttribute('aria-pressed', String(active));
        card.querySelector('small').textContent = 'z=' + z.toFixed(1) + 'mm · 圆度 ' + Math.round(sp.roundness * 100) + '%';
      });
    }
    if (s.tab === 5 && s.blind) {
      P.semImage(q('.oc-blind-sem'), d.spot);
      q('.oc-wobble-tag').textContent = s.wobble
        ? '⚡ 抖焦中 · Focus 偏移 ' + (d.wobbleMm >= 0 ? '+' : '') + d.wobbleMm.toFixed(2) + ' mm'
        : '静止观察 · 精调 Focus 与 Stig';
    }
  }

  function request(change = true) {
    needsData ||= change;
    if (!frame && lab.open) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    if (!lab.open) return;
    const dt = prevTs ? Math.min(60, now - prevTs) : 16;
    prevTs = now;
    if (turn) {
      const t = motion.matches ? 1 : Math.min(1, (now - turn.t0) / 420);
      const e = t * t * (3 - 2 * t);
      s.yaw = turn.yaw + e * turn.dy; s.pitch = turn.pitch + e * turn.dp;
      if (t === 1) turn = null;
    }
    if (s.tab === 2 && s.autoSpin && !motion.matches) {
      s.spinPhase = (s.spinPhase + dt * 0.0014) % (Math.PI * 2);
      const r = Math.max(0.45, Math.min(0.95, Math.hypot(s.ia, s.fourPole ? 0 : s.ib) || 0.78));
      s.ia = +(r * Math.cos(s.spinPhase)).toFixed(2);
      if (!s.fourPole) s.ib = +(r * Math.sin(s.spinPhase)).toFixed(2);
      needsData = true;
    }
    if (s.tab === 5 && s.wobble && !motion.matches) {
      s.wobblePhase = (s.wobblePhase + dt * 0.0038) % (Math.PI * 2);
      needsData = true;
    }
    if (needsData) {
      viewData = compute();
      sync();
      describe(viewData);
      renderPlots(viewData);
      needsData = false;
    }
    if (!host.hidden) renderer(s, viewData, colors);
    if (turn || (s.tab === 2 && s.autoSpin && !motion.matches) || (s.tab === 5 && s.wobble && !motion.matches)) {
      request(false);
    }
  }

  function setView(i, instant = false) {
    const [, yaw, pitch] = VIEWS[i];
    if (instant || motion.matches) {
      s.yaw = yaw; s.pitch = pitch; turn = null;
    } else {
      turn = {
        t0: performance.now(), yaw: s.yaw, pitch: s.pitch,
        dy: Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw)), dp: pitch - s.pitch
      };
    }
  }

  function switchTab(t, instant = false) {
    s.tab = t; s.autoSpin = false; s.wobble = false; s.blind = false;
    s.zoom = 1;
    if (t === 0) {
      applyGenesis(0); s.joinB = true;
      setView(0, instant);
    } else if (t === 1) {
      s.wiring = 'quad'; s.ia = 0.72; s.ib = 0; s.fourPole = false; s.px = 0; s.py = -1.25;
      setView(0, instant);
    } else if (t === 2) {
      s.wiring = 'quad'; s.fourPole = false; s.ia = 0.52; s.ib = 0.56;
      setView(0, instant);
    } else if (t === 3) {
      s.wiring = 'quad'; s.fourPole = false; applyDefect(0);
      s.ia = 0; s.ib = 0; s.focus = 0; s.plane = F.SPEC_Z;
      setView(1, instant);
    } else if (t === 4) {
      s.wiring = 'quad'; s.fourPole = false; applyDefect(0);
      s.ia = 0; s.ib = 0; s.focus = 0;
      setView(1, instant);
    } else {
      s.wiring = 'quad'; s.fourPole = false; applyDefect(2);
      s.ia = 0; s.ib = 0; s.focus = 0.8; s.wobble = !motion.matches;
      setView(1, instant);
    }
    buildControls();
    panel.scrollTop = lab.scrollTop = 0;
  }

  function cyclePole(k) {
    const cur = s.poles[k] || 0;
    s.poles[k] = cur === 0 ? 1 : cur > 0 ? -1 : 0;
    s.genesisIdx = -1;
    request(true);
  }

  function updateCompassFromEvent(e) {
    if (!compassGeo) return;
    const rect = compassCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    const { cx, cy, R, MAX_I } = compassGeo;
    let ia = ((x - cx) / R) * MAX_I;
    let ib = s.fourPole ? 0 : -((y - cy) / R) * MAX_I;
    const mag = Math.hypot(ia, ib);
    if (mag > 1) { ia /= mag; ib /= mag; }
    s.ia = +Math.max(-1, Math.min(1, ia)).toFixed(2);
    if (!s.fourPole) s.ib = +Math.max(-1, Math.min(1, ib)).toFixed(2);
    s.autoSpin = false;
    q('.oc-result')?.remove();
    request(true);
  }
  compassCanvas.onpointerdown = e => {
    compassCanvas.setPointerCapture(e.pointerId);
    compassDrag = true;
    updateCompassFromEvent(e);
  };
  compassCanvas.onpointermove = e => { if (compassDrag) updateCompassFromEvent(e); };
  compassCanvas.onpointerup = compassCanvas.onpointercancel = () => { compassDrag = false; };

  lab.onclick = e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act, v = b.dataset.v;
    q('.oc-result')?.remove();
    if (a === 'exit') { lab.close(); return; }
    if (a === 'reset') { switchTab(s.tab, false); request(true); return; }
    if (a === 'tab') { switchTab(+v, false); request(true); return; }
    if (a === 'view') { setView(+v, false); request(false); return; }
    if (a === 'zoom') { s.zoom = Math.max(0.6, Math.min(2.6, s.zoom + (+v) * 0.16)); request(false); return; }
    if (a === 'genesis') { applyGenesis(+v); request(true); return; }
    if (a === 'gNav') {
      const next = Math.max(0, Math.min(F.GENESIS_STEPS.length - 1, (s.genesisIdx < 0 ? 0 : s.genesisIdx) + (+v)));
      applyGenesis(next); request(true); return;
    }
    if (a === 'togglePole') { cyclePole(+v); return; }
    if (a === 'clearPoles') { s.poles = new Array(8).fill(0); s.genesisIdx = -1; request(true); return; }
    if (a === 'gProbe') { const [, px, py] = G_PROBES[+v]; s.px = px; s.py = py; request(true); return; }
    if (a === 'wiring') { s.wiring = v; if (v !== 'quad') s.fourPole = false; buildControls(); request(true); return; }
    if (a === 'invert') { s.ia = +(-s.ia).toFixed(2); s.ib = +(-s.ib).toFixed(2); request(true); return; }
    if (a === 'probe') { const [, px, py] = PROBES[+v]; s.px = px; s.py = py; request(true); return; }
    if (a === 'presetAngle') {
      const rad = (+v) * Math.PI / 180;
      s.fourPole = false; s.autoSpin = false;
      s.ia = +(-0.78 * Math.cos(2 * rad)).toFixed(2);
      s.ib = +(0.78 * Math.sin(2 * rad)).toFixed(2);
      request(true); return;
    }
    if (a === 'jumpPlane' && viewData?.column) {
      const col = viewData.column;
      const z = [col.f1, col.zClc, col.f2][+v];
      s.plane = +Math.max(4, Math.min(13, z)).toFixed(2);
      request(true); return;
    }
    if (a === 'zeroAstig') {
      s.fourPole = false;
      s.ia = +(-s.errA).toFixed(2); s.ib = +(-s.errB).toFixed(2);
      if (s.tab === 5) s.focus = 0;
      request(true); return;
    }
    if (a === 'demoAstig') { s.ia = 0; s.ib = 0; request(true); return; }
    if (a === 'defect') { applyDefect(+v); s.ia = 0; s.ib = 0; request(true); return; }
    if (a === 'blindMode') {
      const next = v === '1';
      if (next !== s.blind) {
        s.blind = next;
        if (next) randomChallenge();
        buildControls();
      }
      request(true); return;
    }
    if (a === 'nextTask') { randomChallenge(); request(true); return; }
    if (a === 'check') {
      s.wobble = false;
      const col = F.columnModel({ focus: s.focus, errA: s.errA, errB: s.errB, ia: s.ia, ib: s.ib });
      const sp = col.spotAt(F.SPEC_Z);
      const ok = col.netMag <= 0.14 && Math.abs(col.zClc - F.SPEC_Z) <= 0.35;
      const msg = document.createElement('p');
      msg.className = 'oc-result' + (ok ? ' ok' : '');
      msg.setAttribute('role', 'status');
      msg.textContent = (ok ? '✓ 合焦消像散通过' : '还差一点，建议开启抖焦再微调') +
        ' · 圆度 ' + Math.round(sp.roundness * 100) + '% · 像散残差 ' + col.netMag.toFixed(2) + ' A · 离焦 ' + Math.abs(col.zClc - F.SPEC_Z).toFixed(2) + ' mm';
      q('.oc-controls').append(msg);
      request(true); return;
    }
    if (['showPoles', 'showA', 'showB', 'fourPole', 'autoSpin', 'wobble', 'joinB'].includes(a)) {
      s[a] = !s[a];
      if (a === 'autoSpin' && s.autoSpin) s.spinPhase = Math.atan2(s.ib, s.ia);
      request(true);
    }
  };

  lab.oninput = e => {
    const k = e.target.dataset.var;
    if (!k) return;
    s[k] = +e.target.value;
    if (k === 'ia' || k === 'ib') s.autoSpin = false;
    q('.oc-result')?.remove();
    request(true);
  };

  const resize = new ResizeObserver(() => request(true));
  lab.onclose = () => {
    if (lab.open) return;
    s.autoSpin = false; s.wobble = false; turn = null;
    cancelAnimationFrame(frame); frame = 0; prevTs = 0;
    resize.disconnect();
  };

  function open(startTab = 0) {
    const css = getComputedStyle(document.body), getC = k => css.getPropertyValue('--' + k).trim();
    const gold = getC('beam'), green = getC('field');
    const blue = state.light ? '#215bb7' : '#86baff';
    const red = state.light ? '#bc264d' : '#ff829a';
    colors = { gold, green, blue, red, ink: getC('text'), soft: getC('soft'), line: getC('line2'), bg: getC('ink') };
    switchTab(startTab, true);
    lab.showModal();
    renderer ??= octScene(
      host,
      (dx, dy, dz) => {
        turn = null;
        s.yaw -= dx * 0.009;
        s.pitch = Math.max(-1.55, Math.min(1.57, s.pitch + dy * 0.009));
        s.zoom = Math.max(0.6, Math.min(2.6, s.zoom + dz));
        request(false);
      },
      (px, py) => {
        s.px = +px.toFixed(2); s.py = +py.toFixed(2);
        request(true);
      },
      k => cyclePole(k)
    );
    resize.observe(host); resize.observe(panel);
    viewData = compute(); sync(); describe(viewData); renderPlots(viewData);
    request(true);
  }

  const trigger = document.getElementById('octDeep');
  if (trigger) trigger.onclick = () => open(0);
})();
