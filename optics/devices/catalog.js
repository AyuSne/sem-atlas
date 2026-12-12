'use strict';
const equipmentGroups=[
 ['电子源','gun',[
  ['thermionic','热发射枪','Thermionic gun',14],
  ['cold','冷场发射枪','Cold field emission',15],
  ['schottky','肖特基枪','Schottky emitter',15]
 ]],
 ['电子透镜','lens',[
  ['loop','线圈绕组','Winding & field',17],
  ['round','透镜与旋转','Magnetic lens',18],
  ['einzel','静电透镜','Einzel lens',17],
  ['cascade','聚光镜组','Condenser system',19],
  ['pole','物镜结构','Objective lens',20],
  ['retarding','束流减速','Beam deceleration',57]
 ]],
 ['束流控制','scan',[
  ['stopper','多孔光阑','Aperture strip',19],
  ['axis','光轴对中','Beam alignment',24],
  ['raster','扫描偏转','Raster scan',25],
  ['rock','扫描支点','Beam pivot',25],
  ['blanker','束流消隐','Beam blanker',28]
 ]],
 ['像差校正','aberration',[
  ['stigmator','消像散器','Eight-pole stigmator',22],
  ['errors','六种像差','Probe aberrations',21],
  ['multipole','多极场','Multipole fields',23],
  ['hexapole','球差校正器','Hexapole corrector',23]
 ]],
 ['信号探测','ray',[
  ['scintillator','ET 探测器','Everhart–Thornley',33],
  ['annular','分段 BSE','Segmented BSE',34],
  ['ttl','镜筒内探测','Through-the-lens',33],
  ['wien','E × B 分离器','Wien filter',33],
  ['filter','能量过滤','Retarding grid',34],
  ['sdd','EDS 探头','Silicon drift detector',53],
  ['ebsd','EBSD 探头','Projection & diffraction',54],
  ['gaseous','气体放大','Gaseous SE detector',44]
 ]],
 ['测量标定','chart',[
  ['cup','法拉第杯','Faraday cup',28],
  ['knife','刀口测量','Knife-edge scan',55],
  ['standard','倍率标定','Pitch calibration',55]
 ]],
 ['机械真空','layers',[
  ['chamber','样品室','Specimen chamber',39],
  ['goniometer','五轴样品台','Goniometer stage',39],
  ['rotary','旋片泵','Rotary vane pump',37],
  ['turbo','分子泵','Turbomolecular pump',37],
  ['ionpump','离子泵','Ion pump',37],
  ['pressure','差分抽气','Differential pumping',38]
 ]],
 ['整机','cube',[
  ['instrument','完整镜筒','Electron column',9],
  ['assembly','整机装配','From wire to microscope',9],
  ['response','动态响应','Transient response',40],
  ['environment','环境干扰','Fields & vibration',51]
 ]]
];
const equipment=Object.fromEntries(equipmentGroups.flatMap(([category,icon,entries],group)=>entries.map(([id,title,en,lesson])=>[id,{id,category,icon,group,title,en,lesson}])));
const equipmentRoute=id=>'d-'+id;
const classicDevices={lens:'round',electron:'round',coil:'loop',gun:'thermionic',scan:'raster',aberration:'errors'};
