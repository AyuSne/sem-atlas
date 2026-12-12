# SEM Atlas 资源与署名

项目自有程序与文档采用 [MIT 许可](LICENSE)。课程的外部资料链接指向各出版方，内容权利归原作者。图谱、电子光学演示和虚拟电镜是教学模型，成像实例中明确标为实测的图保留原始像素。

## 材料实测数据
Robert Musi、Kathrin Thiele、Susanne Michelic，*Multimodal SEM Dataset of Non-metallic Inclusions in Ti-ULC Steel: BSE Images and EDS Elemental Compositions*，1.0.0，Zenodo。适用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，[原始数据与许可](https://doi.org/10.5281/zenodo.20758431)，[研究方法](https://doi.org/10.1007/s00501-026-01752-3)。

- 公开测试集 `features_test_public.tar`，发布方 MD5 为 `c9739fb60285def11c159ad0050eb66c`。
- 选择 test_000528、test_000154、test_000399、test_000403、test_000355、test_000456，保留 16 位 BSE PNG，将文件名简化为编号。成分数据与标签按编号收录，显示时舍入并隐藏零项。页面另绘制 5 µm 标尺。讲解为课程作者所写。
- 选择仅为练习。标签源于作者人工判断。试题中出现过的图像无法再充当独立的算法盲测数据。

## 运行库
- [Three.js r160](https://threejs.org/) 随站点离线提供。许可文件在 `optics/vendor/THREE-LICENSE.txt`。
- [Lucide](https://lucide.dev/) 矢量路径选自 1.8.0。许可文件在 `art/LUCIDE-LICENSE.txt`。
- 源码树中的页面资源位于 `site/`。分发包直接以该目录下的内容为根目录。

## X 射线数据
能谱实验使用 [XrayDB 10.0](https://github.com/xraypy/XrayDB/tree/c03b455b1ad9e0e50b83b224ea7e2699cbb3d540) 的公共领域数据。从 xray_transitions 与 xray_levels 按元素和初始壳层连接，选取 Kα1、Kα2、Kβ1、Lα1、Lβ1、Mα 的线能量和吸收边能量，以 eV 为单位。图中的峰高、峰形和背景为教学参数。
