---
name: bead-art
description: 用拼豆图纸工坊的固定网格和指定 MARD 色卡绘制或修正像素画，生成可编辑的 .beads.json、原尺寸 PNG 和预览。用于按底板格数创作拼豆图案、将参考图重绘为指定格数或修正绘图 JSON。
---

# 固定网格拼豆绘制

在拼豆图纸工坊仓库中使用。下列相对路径均从仓库根目录计算。渲染需要 Node.js 22 或更高版本。

1. 优先读取用户从「精确绘制」下载的 target.json。没有规格时参考 examples/target.json，按用户的画布、余白、主体尺寸、限色和色卡生成工作副本。色号及 HEX 取自 colors.js 的 BeadColors（Node 中 require('./colors.js')）。用 MARD 原始色号，brand 只影响显示。occupied 为 null 时允许主体大小随构图调整。用户明确的规格不可为通过检查而更改。
2. 若有参考图，先观察轮廓、比例及辨识度最高的细节。在实际格数下安排主体，预留外轮廓和 margin 空格。先大色块，再五官、高光和局部单格修正。connected 为 true 时让装饰与主体上下或左右相连。
3. 将指令写入独立的 design.json。查看 examples/strawberry-bunny.json 作为图层示例。运行下列命令可按实际规格读取当前绘制规则（将 target.json 换成实际路径）。

```sh
node -e "const d=require('./bead-design.js'),{i18n}=require('./i18n.js');console.log(d.prompt(require('./target.json'),'',i18n.t.bind(i18n)))"
```

4. 用空的工作目录作为输出，避免覆盖既有作品。执行以下命令。退出码非零时按报错修改绘图数据，不能把之前留下的文件当作本次结果。

```sh
node skills/bead-art/scripts/render.cjs target.json design.json output
```

5. 打开 output/preview.png 检查主体辨识度、边缘、留白和色块衔接，必要时修正并重绘。只有 output/native.png 代表原生网格。交付 design.json、规格、可编辑工程和预览，说明画布格数、主体外接尺寸、用色数、豆数和连通块。用户在「工程文件」中打开 result.beads.json 即可保留空格与原始色号。
