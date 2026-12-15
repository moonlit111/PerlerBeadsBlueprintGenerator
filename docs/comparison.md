# 拼豆图纸工坊与开源生成器对比

调研日期为 2026 年 12 月 15 日。初版对照的是引入新配色与巡检前的本地工作区；文末四项改进现已落地到当前工作区，下表已补充新算法「感知配色」的同条件实测结果。

**初版调研确认的优先项（限色小色块变色、导入检查、单板按色拼制和个人库存采购）现已全部接入。** 用同一套色卡测试小橘猫时，不限色的结果与 Pindo 逐格相同；限到 12 色后，经典 RGB 会把部分叶片变成淡紫色，新增的「感知配色」则把叶片保留为绿色 `B6`，且 ΔE00 大于 20 的格子从 31 格降到 2 格。

![同一张小橘猫的三种配色。中图的部分嫩叶变为淡紫，右图仍为绿色。](palette-comparison.png)

## 取样和证据

在 GitHub 用[拼豆](https://github.com/search?q=%E6%8B%BC%E8%B1%86+stars%3A%3E10&type=repositories&s=stars&o=desc)、[Perler](https://github.com/search?q=perler+stars%3A%3E10&type=repositories&s=stars&o=desc)、[fuse bead](https://github.com/search?q=%22fuse+bead%22+stars%3A%3E10&type=repositories&s=stars&o=desc)、Hama beads、pindou、アイロンビーズ等词检索，补查 README 与派生项目。选出搜索结果中能将图像转成手工拼豆图纸且超过 100 Star 的五个项目，排除分拣硬件、单独的色卡库和 3D 打印浮雕。另看两款编辑器和一个专门处理 AI 像素画的工具。

星数和默认分支提交由 GitHub API 在调研当日读取，星数会变化。功能以公开默认分支源码和作者说明为准，线上专业版可能有差异。下表的版本链接固定到当日提交。Issue 只用来识别实际需求。配色实验单独运行公开的匹配与限色函数，未逐款测试全部界面，也没有进行实物测色。

| 项目 | Star | 核对版本 | 主要差异及对本项目的意义 |
| --- | ---: | --- | --- |
| [Zippland/perler-beads](https://github.com/Zippland/perler-beads) | 1,118 | [2efee73](https://github.com/Zippland/perler-beads/tree/2efee730f73dd4eb472ebde443a022d11f98bc21) | 五套国内色号和我们接近。能排除成稿中的颜色并重配，单独导入导出色板，专注模式可按区域标记完成。我们在编辑页改变可用颜色时保留已有格子，适合保住手工改动，但可能留下缺料色。 |
| [LunarXuan/Pindo](https://github.com/LunarXuan/Pindo) | 509 | [511a43b](https://github.com/LunarXuan/Pindo/tree/511a43b4977ba98aa705608bc084afaef32dfc8e) | 八套品牌入口，含 Perler、Hama、Artkal S。限色会保护暗部、亮部和醒目色，截图识别会降低中央文字干扰。我们提供候选尺寸、框选格距和起点校正，适合校准原始像素画。 |
| [liangdabiao/perler-beads-ai](https://github.com/liangdabiao/perler-beads-ai) | 361 | [8e961bb](https://github.com/liangdabiao/perler-beads-ai/tree/8e961bb8de1727a0ba91598c478eea7b0ac57b33) | 作者说明基于 Zippland 开发。支持上传图片、输入提示词、在应用内调用即梦并回填预览。我们只在本地生成与选色绑定的文本，可自行选择绘图工具，需要自行导入结果。 |
| [zwhy149/bead-grid-studio](https://github.com/zwhy149/bead-grid-studio) | 222 | [62b4d9b](https://github.com/zwhy149/bead-grid-studio/tree/62b4d9b3f36874e9e9c89364ecc6cc02679ab88d) | 逐色记录进度、合并低用量颜色、复制采购清单，并提供便携 HTML、CLI 和色卡格式。我们有按板完成、逐行高亮、单板 CSV 和分页打印，缺少板内逐色完成状态。 |
| [atonasting/fuse-bead-tool](https://github.com/atonasting/fuse-bead-tool) | 113 | [8665b5c](https://github.com/atonasting/fuse-bead-tool/tree/8665b5c40732dc4a28c5fae49f9e346515cbf15b) | 早在 2020 年已有分块、单色显示及换色记录导入导出。我们可以恢复整份工程，跨作品复用换色规则仍要手工操作。 |

## 从选色到摆豆

### 选色决定能用哪些豆，库存决定够不够

本项目的 [colors.js](../colors.js) 用 291 个 MARD 色号保存格子，COCO、漫漫、盼盼、咪小窝按映射显示。换品牌保留格子和 HEX。可用颜色约束下次生成和调色板，已经画上的颜色会保留。选中画笔、图纸已用色、用户拥有的色号是三类数据。新提示词只读取第三类。

[Zippland 的色板与重配逻辑](https://github.com/Zippland/perler-beads/blob/2efee730f73dd4eb472ebde443a022d11f98bc21/src/app/page.tsx#L1179-L1259)支持在成稿中排除指定颜色，[色板导出](https://github.com/Zippland/perler-beads/blob/2efee730f73dd4eb472ebde443a022d11f98bc21/src/app/page.tsx#L1699-L1748)单独保存 HEX 清单。若我们只按 HEX 导出，Q4 和 R11 会失去区分。建议沿用工程的稳定色号，另存色卡版本和显示品牌。

在逐项对齐 [Zippland 色表](https://github.com/Zippland/perler-beads/blob/2efee730f73dd4eb472ebde443a022d11f98bc21/src/app/colorSystemMapping.json)与 [Pindo 的 MARD 色表](https://github.com/LunarXuan/Pindo/blob/511a43b4977ba98aa705608bc084afaef32dfc8e/lib/data/palettes/mard.json)时，将 A01 与 A1 视为同一色号。291 个色号中，281 个 HEX 三方相同，以下 10 个与本地有差异。Pindo 的数据标有同一类映射来源，两者一致不能证明实物颜色。

| 色号 | 本项目 | 两个对照项目 | 色号 | 本项目 | 两个对照项目 |
| --- | --- | --- | --- | --- | --- |
| D10 | `#361B51` | `#361851` | P19 | `#FFE0E9` | `#FFFEEC` |
| G8 | `#753B32` | `#753832` | R6 | `#23B891` | `#238891` |
| G17 | `#7B524B` | `#78524B` | R11 | `#FFEBFA` | `#FFEBFB` |
| M15 | `#757D7B` | `#757D78` | ZG4 | `#96B69F` | `#96869F` |
| P14 | `#3376B0` | `#337680` | ZG5 | `#849DC6` | `#8490A6` |

还有三处值得特别核对。

- 本地 Q4 和 R11 都是 `#FFEBFA`。同时勾选时清单保留两个色号，计为一种实色。纯像素无法区分两者，配色距离相同时本项目取可用列表中靠前的色号。
- 漫漫 S4 同时对应 R18 和 R24，两个 HEX 不同。提示词会给同时出现的 S4 加 MARD 标记。R13 缺映射时继续显示 M-R13。
- 盼盼 P5 至 P8 在本地的映射含斜线，例如 P6 显示 157/70，Zippland 仅列 157。复制时沿用本地显示。这次没有修改基础色卡。

库存方面，[Pindou-Studio（46 Star）的匹配模块](https://github.com/Aswellle/Pindou-Studio/blob/91b909a6da845f119594ad376da6cb310c80156c/src/services/beads/inventoryMatch.js)区分未知库存、数量不足和规格不兼容。[Jett-Wu（69 Star）](https://github.com/Jett-Wu/Perler_Beads_Generator/tree/aa360a1d50f9dd3d87a30354960f3f718bd412a4)提供图层、临摹和按包估算，[导出代码](https://github.com/Jett-Wu/Perler_Beads_Generator/blob/aa360a1d50f9dd3d87a30354960f3f718bd412a4/src/exporters.ts#L55-L92)还支持分层用量表和 PDF。我们可以先利用已有的整图和本板统计，把未勾选却已使用的色号单独列出。没有登记余量时，只提示待核对。

### 同色卡实测

为隔离色表差异，三个算法都按本项目顺序使用同一组 291 个 RGB 值。只执行颜色匹配，排除裁剪、去背景、抖动、自动调色和后处理。统计原始像素和匹配结果的 CIEDE2000 色差（ΔE00），数值越小代表按这一指标越接近。它只衡量数字颜色，无法代替对成品和图案辨识度的判断。

**实验一，输入色不在色卡上时。** R、G、B 各取 0、16、32 至 240，再加 255，共 17³ = 4,913 个样本，不限色。P95 取色差升序第 4,668 项。Zippland 的说明仍提及 RGB，但所查版本的匹配函数已经使用 Oklab。

| 直接调用的匹配函数 | 与经典 RGB 选中不同色号的样本 | 平均 ΔE00 | P95 |
| --- | ---: | ---: | ---: |
| [本项目经典 RGB](../grid.js)，RGB 欧氏距离 | 0 | 7.13 | 15.46 |
| [Zippland findClosestPaletteColor](https://github.com/Zippland/perler-beads/blob/2efee730f73dd4eb472ebde443a022d11f98bc21/src/utils/pixelation.ts#L90-L124)，Oklab | 1,991 | 6.33 | 12.66 |
| [Pindo matchColors](https://github.com/LunarXuan/Pindo/blob/511a43b4977ba98aa705608bc084afaef32dfc8e/lib/engine/color-matcher.ts#L230-L324)，Oklab 初筛后用 CIEDE2000 排序 | 2,235 | 5.60 | 10.45 |
| [本项目感知配色](../matching.js)，Lab 加权初筛后用 CIEDE2000 排序 | 2,235 | 5.60 | 10.46 |

这里用 Pindo 的 CIEDE2000 函数统一计分，与它的优化目标一致。样本在 RGB 立方体上均匀分布，真实照片的颜色分布通常更集中。表中数值不能直接换算为成品正确率。

**实验二，原图已经接近色卡时。** 在 Chrome 里调用 [studioCat()](../art.js)，按 44 × 40 原生尺寸用主导色采样，排除透明格，剩余 950 个格子、20 种 RGB。我们按用量取最常见的 N 色，再做 RGB 重配。Pindo 先调用 matchColors，再以 buildUsageMap 和 [limitPaletteWithKeyColors](https://github.com/LunarXuan/Pindo/blob/511a43b4977ba98aa705608bc084afaef32dfc8e/lib/engine/palette-limit.ts#L12-L158)保留关键色并合并其余近色，最后用缩小后的色表再匹配原始像素。两边都保留相同的空格。表中的差异格数比较两者得到的 MARD 色号。

| 上限 | 与经典 RGB 差异格数（Pindo / 感知） | 平均 ΔE00（经典 / Pindo / 感知） | 最大 ΔE00（经典 / Pindo / 感知） |
| --- | ---: | ---: | ---: |
| 不限 | 0 / 0 | 0.05 / 0.05 / 0.05 | 4.74 / 4.74 / 4.74 |
| 6 色 | 311 / 255 | 5.49 / 6.70 / 4.07 | 61.30 / 42.20 / 33.47 |
| 8 色 | 126 / 114 | 3.00 / 3.30 / 2.47 | 43.34 / 33.47 / 33.47 |
| 12 色 | 82 / 64 | 1.45 / 1.41 / 1.15 | 43.34 / 33.47 / 33.47 |
| 16 色 | 35 / 18 | 0.41 / 0.62 / 0.32 | 25.17 / 22.47 / 22.47 |

12 色时，叶片 `#64DE8C` 在经典 RGB 落到 D1 淡紫，在 Pindo 落到 B8 绿色，在新增的感知配色中直接保留为原绿 B6。按 ΔE00 大于 20 统计，经典 RGB 有 31 格，Pindo 和感知配色均为 2 格；且在 6、8、12、16 色下，感知配色的平均 ΔE00 均低于经典 RGB 和 Pindo。目前默认保留经典 RGB 以兼容既有习惯，并可在图纸生成页直接切换到感知配色、固定关键色或并排对比差异格。

### 从 AI 像素画到可以拼的图案

[perler-beads-ai 的弹窗](https://github.com/liangdabiao/perler-beads-ai/blob/8e961bb8de1727a0ba91598c478eea7b0ac57b33/src/components/AIOptimizeModal.tsx#L5-L43)默认指定卡通风格和白底，可用自定义文本覆盖。[请求端](https://github.com/liangdabiao/perler-beads-ai/blob/8e961bb8de1727a0ba91598c478eea7b0ac57b33/src/utils/aiOptimize.ts#L140-L159)提交图片与提示词，未见自动附加用户勾选的色号和网格尺寸。它减少了应用之间的切换，同时增加外部服务依赖，[一条用户反馈](https://github.com/liangdabiao/perler-beads-ai/issues/7)记录了调用被拒绝的情况。

[Perfect Pixel（2,426 Star）](https://github.com/theamusing/perfectPixel/tree/72096de5cf1bff9102687c4f89af6f62c4273a86)是邻近领域的工具。作者展示了即使写明格数，生成模型仍可能画出大小不一的像素，并用频域估计和局部边缘校正恢复网格。本项目的 [detect 和 fitAxis](../grid.js) 对每个轴估计统一格距和起点，可以处理整张等比放大或有偏移的原图。局部扭曲时，校好左侧未必能对齐右侧。[Pindo 的截图采样](https://github.com/LunarXuan/Pindo/blob/511a43b4977ba98aa705608bc084afaef32dfc8e/lib/engine/pattern-recognition.ts#L307-L467)还会给格子内部靠外的位置更大权重，降低中央印刷文字的干扰。两种问题需要不同的测试样图。

本次新增的「复制 AI 提示词」同时出现在新建图纸和图纸设置中。下文是勾选 6 个色号、限用 5 色时实际生成的示例。透明背景能直接转成空格，保留实色白豆。四向连通针对需要熨成单件的挂饰。若要做多枚独立小图案，可在粘贴后删除这一条。上面的小橘猫仅用于配色实验，图中的悬浮装饰未做连通性处理。

```text
请将「抱着草莓的小水獭」画成一张可直接转为拼豆图纸的平面像素画。只输出一张透明背景的 PNG。
按 29 列 × 29 行逐格绘制，一格一颗豆。若能运行代码，请直接按色表索引绘制像素矩阵。每格只能是完全透明或一种完全不透明的纯色。方格等大、无缝、边缘对齐。仅可用最近邻插值等比放大整数倍。
单个主体完整居中，轮廓清晰。所有实色格必须通过上下左右相连，禁止悬空碎片和只靠对角接触的部分。细小装饰并入主体或省略。 四周至少留一格透明边距。
只能从下表选色，严格使用所列 HEX，最多 5 种实色，透明不计。尽量少用色。缺色时用表内最接近的颜色替代，描边和高光也不例外。 用成片色块表现明暗，优先保留关键特征的对比。
禁用抗锯齿、渐变、抖动、纹理、投影和透视。不要画网格线、色号、文字、水印、透明棋盘格、圆珠、孔洞或底板。
MARD 可用色表（6 个色号，色号=HEX）
A13=#FFC365 B8=#1C9C4F F4=#FC283C F11=#5A2121 G19=#E07935 H21=#FFFBE1
输出前逐格检查 29 × 29 的尺寸、透明背景、连通性及最多 5 色的限制。修正所有表外颜色后再输出。
```

提示词中保留完整可用清单，选色上限取用户设置和不同 HEX 数量中的较小值。否则按列表顺序截断可能只剩下同一色系。没有限色且色卡较大时，额外建议先尝试 12 色以内。这是减少材料种类的设计选择，未通过多模型生图实验确定最优值。全选时清单较长，遇到输入长度限制可只勾选计划使用的几个色系。单色时改为剪影，小于 5 格的窄边不强制留边。

复制过程中不会发送画布、文件名或工程内容。提示词无法强制绘图模型逐格执行。导入结果时，先核对实际网格与透明格，再检查色卡和限色，最后检查是否存在孤立格。新图片按已应用工程初始化，尚未应用的草稿设置需要重新确认。操作见[使用说明](../README.md#让-ai-按手里的拼豆画图)。

### 真正动手时，按板跟踪和按颜色跟踪各有用途

[Zippland 的专注页](https://github.com/Zippland/perler-beads/blob/2efee730f73dd4eb472ebde443a022d11f98bc21/src/app/focus/page.tsx#L264-L345)记录选区和颜色的完成量。[Bead Grid Studio 的拼制逻辑](https://github.com/zwhy149/bead-grid-studio/blob/62b4d9b3f36874e9e9c89364ecc6cc02679ab88d/src/app.js#L1220-L1309)可以逐色推进，用户曾提出[把采购清单复制给商家](https://github.com/zwhy149/bead-grid-studio/issues/17)，其[当前实现](https://github.com/zwhy149/bead-grid-studio/blob/62b4d9b3f36874e9e9c89364ecc6cc02679ab88d/src/app.js#L1187-L1207)已支持复制。早期的 [fuse-bead-tool](https://github.com/atonasting/fuse-bead-tool/blob/8665b5c40732dc4a28c5fae49f9e346515cbf15b/index.html#L573-L623)还能单独保存和恢复换色规则。

我们的 [工程历史](../project.js) 会保留未受影响的已完成板，且手工锁定状态本身的变化不会清除完成标记。配合[按板打印](../render.js)和本板 CSV，适合多板逐块施工。局限在于用户拼完第一板的棕色、尚未完成整板时，无法单独保存这个进度。可以先加「本板此色已完成」，再考虑逐格打勾。

## 改进落实情况

| 顺序 | 改进项 | 落地实现与验证 |
| --- | --- | --- |
| 1 | 限色前固定关键色、感知色差匹配与对比预览 | 已新增 [matching.js](../matching.js) 与 [review.js](../review.js)，支持经典 RGB 与感知配色切换、固定关键色、手工锁定冲突检测、ΔE00 对比弹窗及差异格逐格定位，应用后可撤销。覆盖于 `tests/matching.test.js`、`tests/generation.test.js`、`tests/browser.cjs`。 |
| 2 | 导入检查（孤立格、对角连接、分离区域、局部网格错位）与局部校正 | 已新增 [inspection.js](../inspection.js) 与 [review.js](../review.js)，支持在编辑页和生成页逐格定位问题（成品与原图采样坐标分离），像素画模式支持开启局部网格校正。覆盖于 `tests/inspection.test.js`、`tests/browser.cjs`。 |
| 3 | 「本板此色已完成」与「下一色」接入工程 | 已在 [project.js](../project.js)、[files.js](../files.js) 与拼制面板接入 `doneColors`。同色跨板进度独立，单格修改只失效受影响底板的对应颜色；旧版 v1 工程文件可无损读取。覆盖于 `tests/project.test.js`、`tests/files.test.js`、`tests/browser.cjs`。 |
| 4 | 可复用的个人色卡、缺料统计与采购清单复制 | 已新增 [supplies.js](../supplies.js)，个人色卡和分品牌库存独立存于本机 `localStorage`（不随 `.beads.json` 导出）；区分未知库存与 0 库存，按每包颗数向上取整并支持复制采购清单。覆盖于 `tests/supplies.test.js`、`tests/browser.cjs`。 |
