"""电场线与热发射代表射线。使用 mm、ns、V 和无量纲动量 p/(mc)。"""
import numpy as np
from scipy.ndimage import map_coordinates

from fields import electrodes, potential

C = 299.792458
REST = 510998.95
ENERGY = 8.617333262e-5 * 2800


class Gun:
    def __init__(self, cup, anode, step=.02):
        self.cup, self.anode, self.step = cup, anode, step
        self.r, self.z, self.anode_map, self.cup_map = potential(cup, anode, step)

    def gradient(self, x, z):
        grid = [np.abs(x)/self.step, (z+4)/self.step]
        gr, gz = (map_coordinates(v, grid, order=1, mode='nearest') for v in self.grad)
        return np.stack([gr*np.sign(x), gz])

    def inside(self, x, z):
        r = np.abs(x)
        return ((r < 8.45) & (z < 9.4) & (z > -3.99)
                & ~np.logical_or.reduce(electrodes(r, z, self.cup, self.anode)))

    def lines(self):
        if not self.anode and not self.grad[0].any():
            return []
        if self.anode:
            x = np.array([.12, .32, .55, .76, .97, 1.15, 1.45, 1.85, 2.3, 2.8, 3.35, 3.95, 4.65, 5.5])
            z = np.full_like(x, 5.16)
        else:
            z = np.linspace(-3.2, -.2, 7)
            x = np.r_[np.full_like(z, .195), [.18, .15, .1, .05]]
            z = np.r_[z, [-.1, -.04, .004, .02]]
        start = np.stack([x, z])

        def direction(p):
            g = self.gradient(*p)
            return -g/np.maximum(np.linalg.norm(g, axis=0), 1e-12)

        def march(step):
            pos = start.copy()
            active = np.ones(len(x), bool)
            traces = []
            for _ in range(460):
                traces.append(np.where(active, pos, np.nan))
                pos += step*direction(pos+step*.5*direction(pos))
                active &= self.inside(*pos) & (pos[0] >= 0)
                if not active.any():
                    break
            return traces

        return collect(march(-.028)[:0:-1] + march(.028), 151)

    def electrons(self):
        angle = np.deg2rad([0, 3, 6, 10, 14, 19, 24, 30, 37, 46, 58, 70])
        normal = np.stack([np.sin(angle), np.cos(angle)])
        pos = .182*normal
        pos[1] -= .18
        p = np.sqrt((1+ENERGY/REST)**2-1)*normal
        t = np.zeros_like(angle)
        alive = np.ones_like(t, bool)
        passed = np.zeros_like(t, bool)
        rays = []
        for _ in range(2400):
            rays.append(np.where(alive, np.vstack([pos, t]), np.nan))
            f = self.gradient(*pos)*(C/REST)
            dt = np.minimum(.007/(C*np.linalg.norm(p, axis=0)+1.e-9),
                            np.sqrt(.00065/(C*np.linalg.norm(f, axis=0)+1.e-9))) * alive
            p += .5*dt*f
            before = pos[1].copy()
            pos += C*dt*p/np.sqrt(1+(p*p).sum(axis=0))
            p += .5*dt*self.gradient(*pos)*(C/REST)
            t += dt
            alive &= self.inside(*pos)
            passed |= self.anode & alive & (before <= 5.9) & (pos[1] > 5.9) & (np.abs(pos[0]) < 1.05)
            if not alive.any():
                break
        return collect(rays, 101), int(passed.sum())

    def compute(self, bias):
        v = self.anode_map*15000-self.cup_map*bias
        self.grad = np.gradient(v, self.step)
        self.grad[0][0] = 0.
        rays, passed = self.electrons()
        return dict(lines=self.lines(), rays=rays, passed=passed,
                    profile=v[0, ::round(.1/self.step)].round(3).tolist())


def collect(traces, limit):
    paths = []
    for path in np.array(traces).transpose(2, 0, 1):
        path = path[np.isfinite(path[:, 0])]
        indices = np.linspace(0, len(path)-1, min(limit, len(path))).astype(int)
        paths.append(path[indices].round(7).tolist())
    return paths


def cases():
    result = {}
    for cup in [False, True]:
        for anode in [False, True]:
            gun = Gun(cup, anode)
            for bias in (range(0, 361, 30) if cup else [0]):
                key = f'{int(cup)}{int(anode)}-{bias}'
                result[key] = gun.compute(bias)
    return result
