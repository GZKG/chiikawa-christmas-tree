# Chiikawa 圣诞奇遇夜

一个可直接部署到 GitHub Pages 的 3D 交互式圣诞夜网页。场景由 Three.js 与 React Three Fiber 实时渲染，包含程序化建模的毛绒挂件、数千至万级粒子、极光、雪景、烟花与 Web Audio 实时合成的原创圣诞音乐。所有模型、纹理、音效和音乐均由代码生成，不依赖远程 CDN、图片、音频或受版权保护的角色素材。

## 体验亮点

- **冬夜 3D 场景**：六层翡翠色圣诞树、螺旋灯带、彩球、积雪、礼盒、月亮、极光、远山、雪松、雪地反光与星空调色。
- **万级粒子系统**：星空、飘雪、树体螺旋灯带、环绕光点、地面雪晶闪光、点击粒子爆发、星形烟花与许愿流星。
- **毛绒挂件**：程序化建模的白色团子小可爱、蓝色猫耳小八、黄色兔耳兔兔，具备毛绒 sheen、耳朵、腮红、眼睛高光、吊绳、蝴蝶结/围巾/胡萝卜挂饰等细节。
- **完整交互**：鼠标/触控拖动旋转、滚轮/双指缩放、点击挂件弹跳旋转并发光与显示台词气泡、点击树体/雪地/礼盒触发粒子、点击树顶星许愿。
- **原创音乐与音效**：Web Audio API 实时合成 16 小节音乐盒旋律、铃铛、雪橇铃、弦乐铺底、贝斯与混响；音效与音乐独立混音，页面隐藏时自动暂停。
- **沉浸式 HUD**：首屏玻璃拟态入口、圣诞倒计时、祝福卡片、星愿留言簿、点亮/愿望计数、响应式底部控制栏、音量面板与键盘快捷键。
- **稳定性与可访问性**：WebGL 2 不可用时优雅降级；尊重 `prefers-reduced-motion`；低端设备与低帧率自动降级；支持键盘操作、`aria` 状态和焦点样式。

## 技术栈

- React 19 + TypeScript + Vite 8
- Three.js + `@react-three/fiber` + `@react-three/drei`
- `postprocessing` / `@react-three/postprocessing`（Bloom、Vignette、Noise、ACES Tone Mapping）
- Web Audio API（零音频文件依赖）
- Playwright（桌面与移动端冒烟测试）

## 本地运行

环境要求：Node.js 20.19+ 或 22.12+（推荐 Node 22），npm 10+。

```bash
npm install
npm run dev
```

生产构建与本地预览：

```bash
npm run typecheck
npm run build
npm run preview
```

构建产物位于 `dist/`，可直接作为静态站点部署。

## 交互说明

| 操作 | 效果 |
| --- | --- |
| 鼠标拖动 / 单指拖动 | 旋转观察圣诞树 |
| 滚轮 / 双指捏合 | 缩放视角 |
| 点击挂件 | 弹跳、旋转、光晕、粒子爆发、可爱音效与台词气泡 |
| 点击树体 / 雪地 / 礼盒 | 粒子与铃铛反馈 |
| 点击树顶星 | 星形烟花并打开许愿窗口 |
| `←` / `→` | 左右旋转视角 |
| `↑` / `↓` | 调整俯仰视角 |
| `+` / `-` | 缩放视角 |
| `L` | 再次点亮圣诞树 |
| `W` | 打开许愿窗口 |
| `S` | 切换下雪 |
| `M` | 开关音乐 |
| `R` | 重置视角 |
| `Esc` | 关闭许愿窗口 / 音量面板 |

首次进入需点击「开启圣诞夜」，这是浏览器解锁 Web Audio 自动播放限制所必需的用户手势。底部「音量」按钮可分别调节音乐与音效音量；设置、计数和最近愿望会保存在 `localStorage`。

## GitHub Pages 部署

仓库已包含 [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)：

1. 将代码推送到 `main` 或 `master` 分支，或在 Actions 页面手动触发 `Deploy to GitHub Pages`。
2. 在仓库 **Settings → Pages → Build and deployment** 中将 Source 设为 **GitHub Actions**。
3. 工作流会执行 `npm ci`、`npm run build`，并将 `dist/` 上传部署。

`vite.config.ts` 使用 `base: './'`，因此构建后的脚本、样式、字体图标与 favicon 均使用相对路径，可直接运行在 `https://<user>.github.io/<repo>/` 项目子路径下。`public/.nojekyll` 也已保留。

## 自动化验证

```bash
npx playwright install chromium
npm run test:e2e
```

`npm run test:e2e` 会先自动执行生产构建，再启动 `vite preview` 进行测试。

测试覆盖：

- 桌面 1440×900：首屏进入、音频解锁与 `AudioContext` 状态、静音与音量、下雪切换、点亮圣诞树、键盘快捷键、许愿提交、视角重置、拖动/滚轮/方向键、挂件点击与台词气泡、树顶星点击、页面隐藏恢复。
- 移动 390×844：无横向溢出、控制栏与弹窗不越界、触控拖动与双指缩放、挂件/星星点击、移动端许愿流程。
- 降级路径：WebGL 2 不可用时的静态降级页，以及高画质在持续低帧率下的自动降档。

如系统缺少 Chromium 运行库，可执行 `npx playwright install --with-deps chromium`。测试默认使用软件 WebGL，在 CI 或无独立显卡机器上单次运行可能需要 2–3 分钟。

## 性能与降级策略

- **自动画质**：移动端、窄屏、低核心数或低内存设备默认使用低画质档（更少粒子、挂件与几何细分、更低 DPR）。
- **运行时降级**：高画质启动后若连续测得帧率低于约 32 FPS，会自动切换到低画质档。
- **DPR 上限**：高画质最高 1.75，低画质最高 1.5，避免高分屏过度渲染。
- **减少动态效果**：`prefers-reduced-motion: reduce` 下关闭自动旋转、镜头缓动、闪烁噪声与 CSS 循环动画，并降低粒子速度。
- **后台暂停**：页面隐藏时停止 Three.js 渲染循环并挂起 `AudioContext`，返回后恢复。
- **WebGL 降级**：检测 WebGL 2 失败或场景运行异常时展示静态插画降级页，保留倒计时、祝福和重新检测按钮。

## 工程结构

```text
src/
├── App.tsx                     页面状态、HUD、音频与场景事件桥接
├── audio/
│   └── ChristmasAudioEngine.ts 原创编曲、合成器、混响与音效
├── components/                 首屏入口、许愿弹窗、图标、WebGL 降级页、错误边界
├── data/content.ts             角色设定、挂件布局、祝福与愿望文案
├── hooks/                      倒计时、可见性、减少动态效果、WebGL/画质检测
├── scene/
│   ├── Atmosphere.tsx          天空、星空、极光、月亮、雪、雪地、远山、雪松
│   ├── ChristmasTree.tsx       树体几何、螺旋灯带、彩球、积雪、树顶星
│   ├── PlushOrnaments.tsx      三位角色程序化毛绒建模与交互
│   ├── GiftPile.tsx            树下礼盒
│   ├── ParticleEffects.tsx     粒子爆发、烟花、愿望流星
│   ├── CameraRig.tsx           OrbitControls 与镜头动画
│   ├── SceneCanvas.tsx         Canvas 配置与懒加载边界
│   └── SceneContent.tsx        灯光、后期与性能探测
├── utils/                      树体数学、随机数、存储
└── styles.css                  玻璃拟态 HUD、动画与响应式布局
```

## 已知限制

- 3D 场景需要支持 WebGL 2 的现代浏览器；极旧设备会进入静态降级页。
- 音乐与音效为纯 Web Audio 实时合成，音色取决于设备浏览器实现，不提供外部音频文件下载。
- 为遵守浏览器自动播放策略，未点击「开启圣诞夜」前不会主动播放声音。
- 挂件为原创程序化建模的「Chiikawa 风格」演绎，不包含任何官方贴图、模型或音频资源。

