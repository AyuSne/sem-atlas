"""直接生成可独立使用的三维线圈磁场图。"""
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
from matplotlib import font_manager
from matplotlib.colors import LinearSegmentedColormap, LightSource

from fields import coil_field, flux_paths

ROOT = Path(__file__).resolve().parents[1]


def draw(current=5., interactive=False):
    if not interactive:
        plt.switch_backend("Agg")
    r, z = np.mgrid[0:22.01:.08, -22:22.01:.08]
    psi, _, _ = coil_field(r, z)
    curves = flux_paths(r, z, psi, [2.95, 3.16, 3.42, 3.68, 3.94, 4.2, 4.48, 4.68])
    field = current*coil_field(np.array([0.]), np.array([0.]))[2][0]*1000
    bg = "#09121d"
    fig = plt.figure(figsize=(12, 9), facecolor=bg)
    ax = fig.add_axes([0., -.07, 1., 1.12], projection="3d", facecolor=bg, computed_zorder=False)
    ax.set_proj_type('ortho')
    ax.view_init(elev=22, azim=-62)
    ax.set(xlim=(-18, 18), ylim=(-18, 18), zlim=(-14, 14))
    ax.set_box_aspect((36, 36, 28), zoom=1.26)
    ax.set_axis_off()
    camera = np.deg2rad(-62)
    colors = LinearSegmentedColormap.from_list('flux', ['#246279', '#3aafa5', '#a3ffe1'])
    for j, path in enumerate(curves if current else []):
        for theta in np.linspace(0, 2*np.pi, 12, endpoint=False):
            xyz = np.stack([path[:, 0]*np.cos(theta), path[:, 0]*np.sin(theta), -path[:, 1]])
            front = np.cos(theta-camera) > 0
            order = 4 if front else 1
            color = colors(.15+.8*j/len(curves))
            ax.plot(*xyz, color=color, lw=.78, alpha=.87 if front else .45, zorder=order)
            if j in (0, 3, 6):
                i = np.argmax(path[:, 0])
                u = np.sign(current)*(xyz[:, i+1]-xyz[:, i-1])
                ax.quiver(*xyz[:, i], *u, normalize=True, length=.98, color="#79efd1",
                          arrow_length_ratio=.46, linewidth=.9, zorder=order)
    a, b = np.meshgrid(np.linspace(0, 2*np.pi, 161), np.linspace(0, 2*np.pi, 17))
    for center in (np.arange(12)-5.5)*.68:
        radius = 5 + .31*np.cos(b)
        ax.plot_surface(radius*np.cos(a), radius*np.sin(a), center+.31*np.sin(b),
                        rstride=1, cstride=1, linewidth=0, color="#f69859",
                        lightsource=LightSource(azdeg=295, altdeg=45), zorder=2+center/10)
    available = {font.name for font in font_manager.fontManager.ttflist}
    faces = ['Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', 'SimHei', 'Arial Unicode MS']
    face = next((name for name in faces if name in available), None)
    title = '空芯线圈的三维磁场' if face else 'Magnetic field of a circular coil'
    turns = '12 匝' if face else '12 turns'
    caption = '毕奥–萨伐尔定律   ·   空芯圆线圈' if face else 'Biot–Savart   ·   air core'
    fig.text(.055, .926, title, fontfamily=face, color="#f3faff", size=22, weight='medium')
    fig.text(.055, .882, f'{turns}    /    R = 5 mm    /    I = {current:g} A', fontfamily=face, color="#9fafbe", size=13)
    fig.text(.055, .055, caption, fontfamily=face, color="#9fafbe", size=12)
    fig.text(.945, .055, f'B(0) = {field:.4f} mT', color="#81eed0", ha="right", size=14)
    fig.savefig(ROOT/"coil-3d.png", dpi=200, facecolor=bg)
    if interactive:
        plt.show()
    plt.close(fig)


if __name__ == "__main__":
    draw()
