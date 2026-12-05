# COSMIC OBSERVATORY — 天体物理实时模拟

纯静态、零构建、基于原生 **WebGL2 + GLSL 300 es + WebAudio** 的电影级实时天体物理可视化模拟平台。

## 在线体验
- GitHub Pages：https://hitanorain.github.io/event-horizon/
- 黑洞视界直达：https://hitanorain.github.io/event-horizon/#blackhole
- 太阳系直达：https://hitanorain.github.io/event-horizon/#solarsystem
- 银河系直达：https://hitanorain.github.io/event-horizon/#galaxy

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

### 3. 银河系（Milky Way）
- 115,000 颗 GPU 实时密度波自转恒星粒子（SBbc 棒旋结构：中央恒星棒、银心人马座 A* 核球、英仙/盾牌-半人马/船底-人马/矩尺-外臂四大主旋臂 + 猎户本地支臂）
- 体积旋臂发射星云（H-II 恒星诞生区）与双层暗色星际尘埃吸收带（侧视可见标志性暗尘埃裂带横贯银心）
- 银晕球状星团群与大、小麦哲伦伴星系（LMC / SMC）
- 太阳系精准定位脉冲环（距银心约 2.6 万光年）与 6 大银河地标一键飞抵视角，支持实时调节旋臂缠绕紧度、银棒强度、尘埃厚度与恒星粒子密度

## 离线单文件版本
运行以下命令即可将项目打包为可离线双击运行的单个 HTML 文件 `cosmic-observatory-standalone.html`：

```bash
node scripts/build-standalone.mjs
```

## 快捷键
- 鼠标左/右键拖拽：360° 环绕旋转视角
- 滚轮：平滑缩放（太阳系中放大即可进入行星表面近轨模拟）
- `W A S D` / 方向键：相机漫游
- `Space`：暂停 / 继续模拟
- `R`：重置视角
- `H`：隐藏全部 UI 进入纯净电影模式
