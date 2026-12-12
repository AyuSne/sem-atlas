"""轴对称有限差分场求解。几何用 mm，磁场用 T，电势用 V。"""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from scipy.special import ellipk, ellipe
from contourpy import contour_generator

MU = 4e-4 * np.pi  # T mm/A
COIL_CENTERS = (np.arange(12)-5.5)*.68


def solve(fixed, values, rhs, stencils):
    ids = np.arange(fixed.size).reshape(fixed.shape)
    rows, cols, weights = [], [], []
    diagonal = np.zeros_like(rhs)
    for direction, coeff in stencils:
        valid = ~fixed
        dr, dz = direction
        if dr:
            valid[-1 if dr > 0 else 0, :] = False
        if dz:
            valid[:, -1 if dz > 0 else 0] = False
        diagonal[valid] += coeff[valid]
        rows.append(ids[valid])
        cols.append(ids[valid] + dr * fixed.shape[1] + dz)
        weights.append(-coeff[valid])
    diagonal[fixed] = 1.
    rows.append(ids.ravel())
    cols.append(ids.ravel())
    weights.append(diagonal.ravel())
    mat = coo_matrix((np.concatenate(weights), (np.concatenate(rows), np.concatenate(cols)))).tocsr()
    b = np.where(fixed, values, rhs).ravel()
    x = spsolve(mat, b)
    assert np.isfinite(x).all() and np.abs(mat @ x - b).max() < 1e-6
    return x.reshape(fixed.shape)


def lens(step=.1):
    """求 Ψ=rAφ，通量为 2πΨ。线圈内等效均匀环向电流，按 1 A 归一。"""
    r, z = np.mgrid[0:22+step/2:step, -22:22+step/2:step]
    edge = (r < step/2) | (r > 22-step/2) | (abs(z) > 22-step/2)
    coil = np.clip(.5+(2.-abs(r-6.4))/step, 0, 1) * np.clip(.5+(3.6-abs(z))/step, 0, 1)
    current = coil * (240 / (coil.sum()*step**2))

    def permeability(radius, height):
        # 统一栅格边界上的材料判定，保持上下极靴镜像对称。
        h = np.round(abs(height), 8)
        radius = np.round(radius, 8)
        steel = (radius >= 1.6) & (radius <= 10) & (h <= 5.6) & (
            (radius >= 8.9) | (h >= 4.1) | ((radius <= 3.8) & (h >= np.round(1.2 + .54*(radius-1.6), 8))))
        return np.where(steel, 800., 1.)

    stencil = []
    for dr, dz in [(1, 0), (-1, 0), (0, 1), (0, -1)]:
        rad, height = r + dr*step/2, z + dz*step/2
        stencil.append(((dr, dz), 1/(np.maximum(rad, .001)*permeability(rad, height))))
    psi = solve(edge, 0., MU*current*step**2, stencil)
    bz = np.gradient(psi, step, axis=0) / np.maximum(r, .001)
    bz[0] = 2*psi[1]/step**2
    br = -np.gradient(psi, step, axis=1) / np.maximum(r, .001)
    return r, z, psi, br, bz


def coil_field(r, z, centers=COIL_CENTERS):
    """逐匝叠加指定轴向位置的圆环，返回 1 A 下的 Ψ、Br、Bz。"""
    radius = 5.
    s = np.maximum(r, 1e-6)
    psi, br, bz = (np.zeros_like(s) for _ in range(3))
    for center in centers:
        h = z - center
        d = (radius+s)**2 + h**2
        delta = np.maximum((radius-s)**2 + h**2, 1e-10)
        m = np.minimum(4*radius*s/d, 1-1e-12)
        k, e = ellipk(m), ellipe(m)
        q = MU/(2*np.pi*np.sqrt(d))
        br += q*h/s * ((radius**2+s**2+h**2)*e/delta-k)
        bz += q * (k+(radius**2-s**2-h**2)*e/delta)
        psi += q*d*((1-m/2)*k-e)
    return psi, np.where(r == 0, 0., br), bz


def flux_paths(r, z, psi, seeds):
    """沿磁通函数等值线取样，统一方向为内侧向 +z。"""
    gen = contour_generator(x=z[0], y=r[:, 0], z=psi)
    values = np.interp(seeds, r[:, 0], psi[:, z.shape[1]//2])
    paths = []
    for level in values:
        path = max(gen.lines(level), key=len)
        i = np.argmin(path[:, 1] + abs(path[:, 0]))
        if path[(i+1) % len(path), 0] < path[i-1, 0]:
            path = path[::-1]
        distance = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
        samples = np.linspace(0, distance[-1], 201)
        paths.append(np.column_stack([np.interp(samples, distance, col) for col in path.T[::-1]]))
    return paths


def electrodes(r, z, cup, anode):
    tip = (r**2 + np.maximum(z+.18, 0)**2 <= .18**2)
    wehnelt = cup & (r <= 3.6) & (z >= -3.4) & (z <= .78) & (
        (r >= 3.15) | ((r >= .85) & (z >= .42)))
    plate = anode & (r >= 1.05) & (r <= 4.4) & (z >= 5.2) & (z <= 5.9)
    return tip, wehnelt, plate


def potential(cup, anode, step=.04):
    """外边界取零法向导数。阴极为零电势参考，返回阳极与杯极的单位电势响应。"""
    r, z = np.mgrid[0:9+step/2:step, -4:12+step/2:step]
    tip, grid, plate = electrodes(np.round(r, 7), np.round(z, 7), cup, anode)
    mask = tip | grid | plate
    one = np.ones_like(r)
    stencil = [((0, 1), one), ((0, -1), one),
               ((1, 0), np.where(r == 0, 4., 1+.5*step/np.maximum(r, step))),
               ((-1, 0), 1-.5*step/np.maximum(r, step))]
    responses = [solve(mask, e, np.zeros_like(r), stencil) if e.any() else np.zeros_like(r)
                 for e in [plate, grid]]
    return r, z, *responses
