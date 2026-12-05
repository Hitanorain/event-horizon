# COSMIC OBSERVATORY — 天体物理实时模拟

纯静态、零构建、基于原生 **WebGL2 + GLSL 300 es + WebAudio** 的电影级实时天体物理可视化模拟平台。

## 在线体验
- GitHub Pages：https://hitanorain.github.io/event-horizon/
- 黑洞视界直达：https://hitanorain.github.io/event-horizon/#blackhole
- 太阳系直达：https://hitanorain.github.io/event-horizon/#solarsystem
- 星座星图直达：https://hitanorain.github.io/event-horizon/#constellations
- 银河系直达：https://hitanorain.github.io/event-horizon/#galaxy
- 可观测宇宙直达：https://hitanorain.github.io/event-horizon/#universe

## 已上线场景

### 1. 黑洞视界（Event Horizon）
- 实时广义相对论零测地线光线追踪（Velocity Verlet 辛积分 + Kerr 参考系拖拽）
- 体积吸积盘双相位平流、开普勒差动旋转、相对论多普勒聚束（Doppler Beaming）与黑体辐射色谱
- 光子环（Photon Ring）、Blandford-Znajek 两极相对论喷流
- 参与真实引力透镜畸变的环绕系外行星、蓝巨星伴星与背景漩涡星系（支持一键对齐观测 Einstein Ring）
- 5 套天文/电影预设：`Gargantua`、`M87*`、`Cygnus X-1`、`Einstein Lens`、`Quasar 3C 273`

### 2. 太阳系（Solar System）
- 太阳（对流米粒组织、黑子本影/半影、耀斑亮带、色球针状体、宁静+爆发双生命周期 3D 磁环日珥火舌）
- 八大行星与 8 颗主要卫星（月球、伽利略四卫星、土卫二、土卫六、海卫一）
- 土星与天王星多环带半透明光环（含真实光环阴影与行星本体投影）
- 3D 实例化主小行星带与柯伊伯带
- **动态近轨表面模拟 LOD**：点击或放大任意天体即可平滑切入低轨视角，程序化实时渲染撞击坑、云层、海洋高光、夜半球城市灯火、大红斑、火山熔岩口等表面细节

### 3. 星座星图（Constellations · J2000 实测天球与 3D 景深）
- 基于真实 J2000 赤经/赤纬坐标与恒星视星等、光谱色温、真实光年距离，收录 16 座常见经典星座（猎户、北斗七星/大熊、北极星/小熊、仙后、大犬/天狼星、天琴/织女、天鹅/北十字、天鹰/牛郎、天蝎、人马/银心、金牛、狮子、双子、飞马、仙女、南十字）
- 支持一键展开 **3D 真实光年景深**，直观看到同一星座中不同恒星在三维空间中相隔数百乃至数千光年
- 天球赤道经纬网、黄道线、准确银道面与星座百科科普卡

### 4. 银河系（Milky Way）
- 115,000 颗 GPU 实时密度波自转恒星粒子（SBbc 棒旋结构：中央恒星棒、银心人马座 A* 核球、英仙/盾牌-半人马/船底-人马/矩尺-外臂四大主旋臂 + 猎户本地支臂）
- 体积旋臂发射星云（H-II 恒星诞生区）与双层暗色星际尘埃吸收带（侧视可见标志性暗尘埃裂带横贯银心）
- 银晕球状星团群与大、小麦哲伦伴星系（LMC / SMC）
- 太阳系精准定位脉冲环（距银心约 2.6 万光年）与 6 大银河地标一键飞抵视角，支持实时调节旋臂缠绕紧度、银棒强度、尘埃厚度与恒星粒子密度

### 5. 可观测宇宙（Observable Universe · 930 亿光年）
- **本星系群与邻近著名星系**：银河系、仙女座星系（M31）、三角座星系（M33）、涡状星系（M51）、草帽星系（M104）、风车星系（M101）、半人马座 A 及室女座巨椭圆星系 M87
- **拉尼亚凯亚超星系团（Laniakea）**：320 条三维动态发光引力流线，模拟星系群如支流汇向「巨引源（Great Attractor）」
- **十亿光年大尺度结构**：夏普力超星系团、英仙-双鱼超星系团、13.8 亿光年史隆长城与牧夫座巨洞（Boötes Void）
- **930 亿光年暗物质宇宙网（Cosmic Web）与 CMB 视界**：基于三维 Voronoi 纤维演化生成的 14 万+ 星系节点与暗物质细丝网络，外层包裹普朗克卫星风格的宇宙微波背景辐射（CMB）半透明视界球壳

## 离线单文件版本
运行以下命令即可将项目打包为可离线双击运行的单个 HTML 文件 `cosmic-observatory-standalone.html`：

```bash
node scripts/build-standalone.mjs
```

## 快捷键与交互
- 鼠标左/右键拖拽：360° 环绕旋转视角
- 按住鼠标滚轮中键拖拽（或 `Shift + 左键`）：自由平移画面视角
- 滚轮缩放：支持**跨尺度无缝跃迁**（太阳系 ⇄ 银河系 ⇄ 可观测宇宙；深入银河系银心人马座 A* 可直达黑洞事件视界）
- `W A S D` / 方向键：相机漫游
- `Space`：暂停 / 继续模拟
- `R`：重置视角
- `H`：隐藏全部 UI 进入纯净电影模式
