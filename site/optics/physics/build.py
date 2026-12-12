"""生成浏览器离线使用的物理数据。"""
import json
from pathlib import Path

import numpy as np

from fields import COIL_CENTERS, coil_field, flux_paths, lens
from gun import cases

ROOT = Path(__file__).resolve().parents[1]


def export(name, dataset):
    payload = json.dumps(dataset, separators=(',', ':'), allow_nan=False)
    (ROOT/'data'/f'{name}.js').write_text(f'const {name.upper()} = {payload};\n', encoding='utf-8')


def magnetic_lens():
    r, z, psi, br, bz = lens(.05)
    paths = flux_paths(r, z, psi, [.19, .25, .31, .38, .46, .6, .92, 1.26, 1.62, 2.06, 2.6, 3.2, 3.9, 4.65])
    export('lens', dict(paths=[line.round(4).tolist() for line in paths],
                        br=br[:164:2, 140:741:2].round(9).tolist(),
                        bz=bz[:164:2, 140:741:2].round(9).tolist()))


def air_coil():
    r, z = np.mgrid[0:22.01:.08, -22:22.01:.08]
    psi, _, bz = coil_field(r, z)
    seeds = [2.95, 3.16, 3.42, 3.68, 3.94, 4.2, 4.48, 4.68]
    paths = flux_paths(r, z, psi, seeds)
    # 同半径的单匝磁通分布只相差轴向平移。
    single_psi, _, _ = coil_field(r, z, centers=[0.])
    single_paths = flux_paths(r, z, single_psi, seeds)
    axis = z[0, 150:401]
    turns = []
    for center in COIL_CENTERS:
        _, _, field = coil_field(np.zeros_like(axis), axis, centers=[center])
        turns.append(dict(z=round(float(center), 2), profile=field.round(12).tolist()))
    export('coil', dict(paths=[line.round(4).tolist() for line in paths],
                        profile=bz[0, 150:401].round(10).tolist(),
                        singlePaths=[line.round(4).tolist() for line in single_paths],
                        turns=turns))


if __name__ == '__main__':
    magnetic_lens()
    air_coil()
    export('gun', cases())
