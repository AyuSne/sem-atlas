## chamber 探头为什么看不见沟底？

样品室里，物镜下方的样品台托着样品，几种探头从不同方向接收信号。从沟底发往侧置能谱探头的 X 射线，途中可能被沟壁吸收。伸到样品附近的背散射电子衍射探头也可能挡住部分路径，让元素图一侧变暗。

沿沟底到能谱探头的连线观察，找出先挡住它的物体｜把同一条沟转过半圈，比较两侧沟壁的遮挡范围

探头位置固定时，沟壁越高，沟底被遮住的范围通常越大。元素图上的暗区可能只是到达探头的 X 射线少。低能二次电子还受收集电场牵引，沿直线判断遮挡会漏掉弯曲的轨迹。

[牛津仪器 · 表面起伏与 X 射线阴影](https://nano.oxinst.com/learning/view/article/sem-bex-mapping-on-unprepared-and-uncoated-samples-did-we-find-the-oldest-extraterrestrial-zircon) [牛津仪器 · 探头之间的遮挡](https://nano.oxinst.com/library/past-blogss/large-area-mapping-of-ebsd-samples) [JEOL · 侧置探头与收集电场](https://www.jeol.com/words/semterms/20121024.070858.php)

## goniometer 样品倾转时，哪一点能留在画面中央？

五轴样品台用 X、Y 平移，用 Z 升降，还能倾转和绕台面法线旋转。共心倾转时，画面中心的目标恰好落在倾转轴上，周围各点绕它转动。台移带着整个样品运动，束移则让扫描区域偏离物镜轴，样品台保持原位。

比较倾转轴上和正上方两个标记的运动轨迹｜让同一标记分别靠台移和束移回到中心，比较样品边缘相对镜筒的位置

假设标记一开始就在倾转轴正上方，高出 h。倾转角为 θ 时，标记横向移动的距离是 h sin θ 的绝对值。束移可以在有限范围内把标记移回画面中央，标记到机械倾转轴的距离仍然不变。

[JEOL · 五轴样品台](https://www.jeol.com/applications/pdf/sm/sem_atoz_all.pdf#page=5) [JEOL · 共心倾转](https://www.jeol.com/words/emterms/20121023.103757.php) [FEI · 束移与台移](https://aif.ncsu.edu/wp-content/uploads/sites/25/2021/12/Verios-manual.pdf#page=41)

## rotary 旋片泵怎样把气体送出泵腔？

圆筒里的转子偏向一侧，转子槽里的旋片沿筒壁滑动。相邻旋片围出的空间经过进气口时逐渐扩大，吸入气体。越过进气口后，这团气体被封在逐渐缩小的空间里，压强升高，最后推开排气阀。泵油帮助密封旋片周围的缝隙。

跟踪相邻旋片之间的一团气体，找出它与进气口分离的时刻｜比较转子两侧的间隙，判断哪一侧的气体正在受压

把封闭阶段的气体近似为温度不变、数量固定的理想气体，压强 p 与体积 V 的乘积保持不变。体积减半，压强就加倍。阀门开启后气体会流出，压缩中的温升也会影响实际压强。

[莱宝 · 油封旋片泵剖面](https://www.leybold.com/en-us/knowledge/vacuum-fundamentals/vacuum-generation/how-does-an-oil-sealed-rotary-displacement-pump-work) [莱宝 · 理想气体状态方程](https://www.leybold.com/content/dam/brands/leybold/downloads/gated/fundamentals-of-vacuum-technology-EN.pdf#page=11)

## turbo 涡轮分子泵怎样让分子更常飞向出口？

涡轮分子泵里，高速旋转的动叶和固定的静叶交替排列。气体分子撞上运动的叶面时获得动量，向排气端飞出的机会增加。静叶之间的通道把分子引向下一级。经过多级传递，分子到达排气端，再由前级泵带走。

追踪一颗分子碰撞动叶前后的飞行方向｜从入口到出口依次找出动叶和静叶，比较单次反弹与一群分子的净流向

对同一种气体，压缩比等于排气端分压除以入口分压。相同温度下，氢分子的平均热运动速率比氮分子高，同一台泵对氢的最大压缩比通常较低。最大压缩比对应净流量为零的情形，不能据此推算抽气用时。

[莱宝 · 动叶传递动量](https://www.leybold.com/en-uk/knowledge/vacuum-fundamentals/vacuum-generation/how-does-a-turbomolecular-pump-work) [莱宝 · 不同气体的压缩比](https://www.leybold.com/content/dam/brands/leybold/downloads/gated/fundamentals-of-vacuum-technology-EN.pdf#page=49) [JEOL · 电镜的前级泵](https://www.jeol.com/words/semterms/20250204.php)

## ionpump 离子泵把气体藏在哪里？

场发射电子枪附近常用溅射离子泵维持超高真空。泵的筒形阳极夹在两块阴极之间。磁场使电子沿螺旋路径运动，增加撞上稀薄气体并使它电离的机会。正离子受电场加速，撞击钛阴极，打出的钛原子在别处沉积成一层能吸附活性气体的新鲜薄膜。

沿同一个放电单元比较电子和正离子的运动路径｜从撞击点分别追踪溅出的钛原子和埋入阴极的气体粒子

氧等活性气体容易与钛膜结合，氩等惰性气体主要靠埋入材料而被捕获。普通二极式离子泵的阴极持续受到溅射，先前埋入的气体有机会重新释放，所以不同气体的抽速和稳定性会有差别。

[莱宝 · 溅射离子泵与气体捕获](https://www.leybold.com/en-us/knowledge/vacuum-fundamentals/vacuum-generation/how-do-ion-pumps-work) [JEOL · 场发射枪的真空系统](https://www.jeol.com/applications/pdf/sm/sem_atoz_all.pdf#page=6)

## pressure 镜筒相通，压强为什么还能不同？

低真空扫描电镜的样品室里可以留有少量气体，电子枪附近仍要保持高真空，以稳定发射。镜筒内的隔板留出让电子束通过的小孔，限制气体向上流动。各区的泵持续带走流入的分子，两侧便能维持压强差。

沿电子束方向观察每道小孔两侧的压强｜保持样品室压强和抽速相同，比较大小两种孔径下流向镜筒的气体量

流导表示气体通过小孔的难易程度。在分子流条件下，气体种类和温度相同，薄板小孔的流导与孔面积成正比。圆孔直径减半，流导约为原来的四分之一。各区压强还取决于抽速和其他气体来源。

[JEOL · 低真空电镜的差分抽气](https://www.jeol.com/words/semterms/20121024.034159.php) [莱宝 · 小孔流导与流动状态](https://www.leybold.com/content/dam/brands/leybold/downloads/gated/fundamentals-of-vacuum-technology-EN.pdf#page=18)

## instrument 镜筒怎样用一束电子逐点成像？

电子枪发出并加速电子，聚光镜改变束流在光阑处的宽度，光阑筛去外侧轨迹，物镜把通过的电子会聚成细小探针。扫描线圈使探针逐行扫过样品。每到一处，采集系统把探测器读数与扫描位置配对，写成对应像素的亮度。

从电子枪沿束路追到样品，找出哪些电子被光阑截住｜比较扫描行首和行尾的束路，把两个落点和对应像素连起来

显示宽度固定时，倍率等于显示宽度除以样品上的扫描宽度。扫描宽度减半，画面中的同一结构就放大一倍。若探针已经覆盖两个相邻细节，继续缩小扫描范围也可能只得到更大的模糊斑。

[JEOL · 镜筒与探针形成](https://www.jeol.com/applications/pdf/sm/sem_atoz_all.pdf#page=4) [JEOL · 探测与图像显示](https://www.jeol.com/applications/pdf/sm/sem_atoz_all.pdf#page=6) [JEOL · 扫描与倍率](https://www.jeol.com/applications/pdf/sm/sem_atoz_all.pdf#page=7)

## assembly 一根导线怎样成为电镜的一部分？

导线绕成线圈，各匝电流在轴上产生的磁场相互叠加。线圈外的软铁磁轭引导磁通，极靴之间的窄缝让磁场集中在束路附近。这样的磁透镜放在电子枪下方可以调节束流，放在样品上方可以完成最后的聚焦。

从一匝导线向外找出绕组、磁轭和极靴，沿磁路找到间隙｜沿整机追踪入射电子和探测信号，找出两条路径相接的地方

在束能和透镜几何固定的常用范围内，励磁电流增大，透镜的会聚作用通常增强，焦距缩短。焦点若越过样品表面，落在表面上的束斑会再次变宽。判断装配后各部件的作用，要同时看焦点和样品的位置。

[JEOL · 线圈与磁透镜](https://www.jeol.com/words/semterms/20121024.034959.php) [JEOL · 极靴与磁通](https://www.jeol.com/words/emterms/20121023.100857.php) [JEOL · 整机与透镜结构](https://www.jeol.com/applications/pdf/sm/sem_atoz_all.pdf#page=4)

## response 电流已经稳定，焦点为什么还会变？

线圈的电感使电流难以突变。磁通变化时，导电的铁芯里还会出现涡流，涡流产生的磁场阻碍这种变化。涡流衰减以后，铁芯的磁滞仍会让同一电流对应不同的磁场，具体取决于此前的磁化过程。励磁改变还会影响物镜发热量，使图像随温度变化缓慢漂移。

比较励磁变化后电流、磁场和焦点先后趋稳的过程｜从较大和较小的电流分别回到同一数值，比较最终焦点

把绕组简化为电感 L 与电阻 R 串联的电路，施加阶跃电压时，电流的时间常数为 τ = L/R。这个时间尺度只描述简化电路里的电流变化。实际驱动电路、铁芯涡流与温漂都会影响图像的稳定时间。

[MIT · 电感与电阻的阶跃响应](https://ocw.mit.edu/courses/8-02t-electricity-and-magnetism-spring-2005/dea24c7fadcc67ea21bea7ff6643b22d_presentati_w11d1.pdf#page=4) [埃因霍温理工大学 · 电子透镜的涡流与磁滞](https://pure.tue.nl/ws/files/2934922/711031.pdf) [JEOL · 物镜励磁与热漂移](https://www.jeolusa.com/Portals/2/jeolnews/JEOL%20NEWS%20July%202023%20Vol.%2058%20No.%201.pdf?ver=Ok3CLvkc_mdj-d99Qid7BA%3D%3D#page=50)

## environment 笔直的边缘为什么会出现波纹？

横向交变磁场能让电子束来回偏转，机械振动也能让样品相对镜筒来回移动。两者都会改变探针相对样品的落点。图像逐行采集，每行扫到同一条边缘时，扰动可能正处于不同阶段，直边就被记录成了波纹。

分别观察磁场扰动和机械振动下的同一条直边，比较束路与样品的位置｜固定扰动频率，改变每行耗时，数出相邻波峰相隔的行数

若每个扰动周期内采集了足够多的行，相邻波峰的行数约等于扰动周期除以每行总时间，后者包含回扫。行时间加倍，波峰间隔约减半。采样太慢可能把快摆动看成慢摆动，单凭波纹也很难分辨磁场和振动。

[JEOL · 杂散磁场与机械振动实拍](https://www.jeol.com/applications/pdf/sm/844_en.pdf#page=24) [eLife · 利用扫描行时间测振](https://elifesciences.org/articles/82891.pdf#page=13)
