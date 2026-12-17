// Each row contains simplified Chinese, English, traditional Chinese, Japanese,
// and an optional Hong Kong override. Keep the same placeholders across languages.
const messages = {
    app_title: ["拼豆图纸工坊", "Bead Studio", "拼豆圖紙工坊", "アイロンビーズ図案作成"],
    btn_confirm: ["确认", "Confirm", "確認", "確認"],
    btn_cancel: ["取消", "Cancel", "取消", "キャンセル"],
    tab_generation: ["图纸生成", "Generator", "圖紙生成", "図案生成"],
    tab_editing: ["图纸编辑", "Editor", "圖紙編輯", "図案編集"],
    tab_identify: ["颜色识别", "Identifier", "顏色識別", "色識別"],
    label_language: ["选择语言", "Language", "選擇語言", "言語"],
    btn_rotate_left: ["左旋转", "Rotate Left", "向左旋轉", "左回転"],
    btn_rotate_right: ["右旋转", "Rotate Right", "向右旋轉", "右回転"],
    btn_crop: ["裁剪", "Crop", "裁剪", "トリミング"],
    btn_contrast: ["对比度", "Contrast", "對比度", "コントラスト"],
    btn_resize: ["缩放", "Resize", "縮放", "拡大縮小"],
    label_target_width: ["目标宽度 (px)", "Target Width (px)", "目標寬度 (px)", "幅 (px)"],
    label_target_height: ["目标高度 (px)", "Target Height (px)", "目標高度 (px)", "高さ (px)"],
    algo_smooth: ["平滑 (Bilinear)", "Smooth (Bilinear)", "平滑 (Bilinear)", "滑らか (Bilinear)"],
    label_contrast: ["对比度", "Contrast", "對比度", "コントラスト"],
    section_grid_settings: ["网格设置", "Grid Settings", "網格設定", "グリッド設定"],
    label_grid_select_size: ["框选网格大小 (NxN)", "Selection Grid Size (NxN)", "框選網格大小 (NxN)", "選択グリッドサイズ (NxN)"],
    btn_select_grid: ["框选网格", "Select Grid", "框選網格", "グリッド選択"],
    label_detect_method: ["识别方式", "Detection Method", "識別方式", "識別方法"],
    method_dominant: ["主导颜色", "Dominant Color", "主導顏色", "ドミナントカラー"],
    method_average: ["平均颜色", "Average Color", "平均顏色", "平均色"],
    label_merge_threshold: ["颜色合并阈值", "Merge Threshold", "顏色合併閾值", "色統合しきい値"],
    btn_show_original: ["显示原图", "Show Original", "顯示原圖", "元画像を表示"],
    btn_show_blueprint: ["显示图纸", "Show Blueprint", "顯示圖紙", "図案を表示"],
    btn_gen_and_edit: ["生成并编辑", "Apply & edit", "生成並編輯", "生成して編集"],
    tab_all_colors: ["全部颜色", "All Colors", "全部顏色", "全色"],
    msg_no_used_colors: ["暂无使用的颜色", "No colors used yet", "暫無使用的顏色", "使用色なし"],
    msg_click_to_identify: ["点击画布任意位置识别颜色", "Click canvas to identify color", "點擊畫布任意位置識別顏色", "キャンバスをクリックして色を識別"],
    btn_upload: ["上传图片", "Upload Image", "上傳圖片", "画像アップロード"],
    btn_select_colors: ["选择颜色", "Select Colors", "選擇顏色", "色選択"],
    promptTrigger: ["AI 转写提示词", "AI Pixel Prompt", "AI 轉寫提示詞", "AI ドット絵指示"],
    copyPrompt: ["复制提示词", "Copy prompt", "複製提示詞", "指示をコピー"],
    promptReset: ["恢复默认", "Reset", "恢復預設", "リセット"],
    promptTitle: ["AI 转写像素画提示词", "AI pixel art prompt", "AI 轉寫像素畫提示詞", "AI ドット絵変換の指示"],
    promptSizeLabel: ["图片大小（格数）", "Grid size (cells)", "圖片大小（格數）", "サイズ（マス数）"],
    promptCurrentSize: ["当前 {w}×{h}", "Current {w}×{h}", "目前 {w}×{h}", "現在 {w}×{h}"],
    promptBgLabel: ["背景设置", "Background", "背景設定", "背景設定"],
    promptBgOptTransparent: ["透明背景", "Transparent", "透明背景", "透明背景"],
    promptBgOptSolid: ["纯色背景", "Solid", "純色背景", "単色背景"],
    promptBgOptScene: ["保留背景", "Keep scene", "保留背景", "背景あり"],
    promptColorLimitLabel: ["颜色数上限（0 = 不限）", "Max colors (0 = any)", "顏色數上限（0 = 不限）", "色数上限（0 = 制限なし）"],
    promptUnlimited: ["不限", "Any", "不限", "無制限"],
    promptOptConnected: ["主体连通（防断豆）", "Connected pieces (no floating beads)", "主體連通（防斷豆）", "パーツを連結（孤立防止）"],
    promptOptMargin: ["四周留一格边距", "1-cell outer margin", "四周留一格邊距", "四辺に1マス余白"],
    promptOptPalette: ["附带当前色号表", "Include current palette HEX list", "附帶目前色號表", "現在の色表（HEX）を添付"],
    promptInput: ["主体描述（可选）", "Subject (optional)", "主體描述（選填）", "題材（任意）"],
    promptExample: ["留空默认按附图绘制，例如：抱着草莓的小水獭", "Leave blank to redraw an attached image, e.g. otter with strawberry", "留空預設按附圖繪製，例如：抱著草莓的小水獺", "空欄なら添付画像を参照（例：いちごを持つカワウソ）"],
    promptInfo: ["{brand} · {count} 个色号", "{brand} · {count} codes", "{brand} · {count} 個色號", "{brand} · 色番号 {count} 件"],
    promptCopiedInfo: ["{w} × {h}", "{w} × {h}", "{w} × {h}", "{w} × {h}"],
    promptManual: ["无法自动复制，请手动复制下方文字。", "Automatic copy failed. Copy the text below manually.", "無法自動複製，請手動複製下方文字。", "自動コピーできません。下の文章を手動でコピーしてください。"],
    promptHelp: [
        "复制文字后粘贴到绘图 AI 并附上参考图。生成完成后，用「识别像素画」导入并核对格数和颜色。",
        "Copy the prompt into your image AI along with your reference image, then import the result via Pixel art to inspect the grid and colors.",
        "複製文字後貼到繪圖 AI 並附上參考圖。生成完成後，用「識別像素畫」匯入並核對格數和顏色。",
        "文章を画像生成 AI に貼り付けて参考画像を添えてください。生成後は「ドット絵」から読み込んでマス数と色を確認できます。"
    ],
    promptOpenRef: [
        "按附图绘制成一张可直接转为拼豆图纸的平面像素画。",
        "Redraw the attached image as flat pixel art ready to convert into a fuse bead pattern.",
        "按附圖繪製成一張可直接轉為拼豆圖紙的平面像素畫。",
        "添付画像をアイロンビーズ図案にそのまま変換できる平面ドット絵として描いてください。"
    ],
    promptOpenSubject: [
        "请将「{subject}」绘制成一张可直接转为拼豆图纸的平面像素画。",
        "Draw “{subject}” as flat pixel art ready to convert into a fuse bead pattern.",
        "請將「{subject}」繪製成一張可直接轉為拼豆圖紙的平面像素畫。",
        "「{subject}」をアイロンビーズ図案にそのまま変換できる平面ドット絵として描いてください。"
    ],
    usePromptSize: ["套用提示词尺寸 {w}×{h}", "Use prompt size {w}×{h}", "套用提示詞尺寸 {w}×{h}", "指定サイズ {w}×{h} を適用"],
    promptNoBorder: [
        "禁止添加黑色描边或黑色边框。",
        "Do not add black outlines or black borders.",
        "禁止添加黑色描邊或黑色邊框。",
        "黒い縁取りや黒い外枠は付けないでください。"
    ],
    promptGrid: [
        "严格按 {w} 列 × {h} 行逐格绘制，一格一颗豆。可适度等比缩放和裁剪画面以适配网格，保留主体关键特征。输出前核对行列数，不得增减。",
        "Use exactly {w} columns × {h} rows, one bead per cell. You may scale the artwork proportionally and crop it moderately to fit the grid while preserving key features. Verify both counts before output without adding or removing rows or columns.",
        "嚴格按 {w} 欄 × {h} 列逐格繪製，一格一顆豆。可適度等比縮放和裁剪畫面以適配網格，保留主體關鍵特徵。輸出前核對欄列數，不得增減。",
        "横 {w} 列 × 縦 {h} 行を厳守し、1マスをビーズ1粒とします。主な特徴を保ちながら、縦横比を維持した拡大縮小や適度なトリミングで構図を調整できます。出力前に列数と行数が指定どおりか確認してください。"
    ],
    promptBgTransparent: [
        "每格只能是完全透明或一种完全不透明的纯色。方格等大、无缝、边缘对齐。",
        "Each cell must be either fully transparent or one completely opaque solid color. Cells must be equal-sized, seamless, and edge-aligned.",
        "每格只能是完全透明或一種完全不透明的純色。方格等大、無縫、邊緣對齊。",
        "各マスは完全な透明か、完全に不透明な単色のみにします。マスは均等な大きさで、隙間なく端を揃えます。"
    ],
    promptBgSolid: [
        "画面铺满完全不透明的纯色方格，背景统一为一种简洁纯色，不留透明格。方格等大、无缝、边缘对齐。",
        "Fill the entire grid with completely opaque solid-color cells using one clean uniform background color and no transparent cells. Cells must be equal-sized, seamless, and edge-aligned.",
        "畫面鋪滿完全不透明的純色方格，背景統一為一種簡潔純色，不留透明格。方格等大、無縫、邊緣對齊。",
        "画面全体を完全に不透明な単色マスで埋め、背景は1色のシンプルな単色に統一し透明マスを残しません。マスは均等な大きさで、隙間なく端を揃えます。"
    ],
    promptBgScene: [
        "包含完整背景并铺满全部方格，每格只能是一种完全不透明的纯色，不留透明格。方格等大、无缝、边缘对齐。",
        "Include the full background filling every cell, with each cell being one completely opaque solid color and no transparent cells. Cells must be equal-sized, seamless, and edge-aligned.",
        "包含完整背景並鋪滿全部方格，每格只能是一種完全不透明的純色，不留透明格。方格等大、無縫、邊緣對齊。",
        "背景も含めて全マスを埋め、各マスは完全に不透明な単色のみとし透明マスを残しません。マスは均等な大きさで、隙間なく端を揃えます。"
    ],
    promptSubjectCenter: [
        "单个主体完整居中，轮廓清晰。",
        "Center one complete subject with a clear silhouette.",
        "單個主體完整置中，輪廓清晰。",
        "輪郭の明確な単一のモチーフを中央に収めます。"
    ],
    promptSubjectCenterSolid: [
        "单个主体完整居中，轮廓清晰，与背景形成明显对比。",
        "Center one complete subject with a clear silhouette that contrasts clearly against the solid background.",
        "單個主體完整置中，輪廓清晰，與背景形成明顯對比。",
        "輪郭の明確な単一のモチーフを中央に収め、単色背景と明確なコントラストをつけます。"
    ],
    promptSceneComp: [
        "保留主体与背景的清晰层次，主体突出，轮廓清晰，背景简化为大块纯色，避免杂乱噪点和零散孤立像素。",
        "Keep clear separation between the subject and background with a crisp silhouette, simplifying the background into large solid color blocks without clutter or stray pixels.",
        "保留主體與背景的清晰層次，主體突出，輪廓清晰，背景簡化為大塊純色，避免雜亂噪點和零散孤立像素。",
        "主役と背景の階層を明確にし、輪郭をはっきりさせ、背景は大きな単色面に簡略化してノイズや孤立ピクセルを避けます。"
    ],
    promptConnected: [
        "所有实色格必须通过上下左右相连，禁止悬空碎片和只靠对角接触的部分。细小装饰并入主体或省略。",
        "All opaque cells must connect orthogonally (up, down, left, right), with no floating fragments or diagonal-only joins. Merge tiny details into the subject or omit them.",
        "所有實色格必須透過上下左右相連，禁止懸空碎片和只靠對角接觸的部分。細小裝飾併入主體或省略。",
        "すべての不透明マスは上下左右で連結させ、浮いた破片や斜めのみの接続を禁止します。細かい装飾は本体に統合するか省略します。"
    ],
    promptConnectedSolid: [
        "主体实色格必须通过上下左右相连，禁止悬空碎片和只靠对角接触的部分。细小装饰并入主体或省略。",
        "All subject cells must connect orthogonally (up, down, left, right), with no floating fragments or diagonal-only joins. Merge tiny details into the subject or omit them.",
        "主體實色格必須透過上下左右相連，禁止懸空碎片和只靠對角接觸的部分。細小裝飾併入主體或省略。",
        "モチーフのマスは上下左右で連結させ、浮いた破片や斜めのみの接続を禁止します。細かい装飾は本体に統合するか省略します。"
    ],
    promptMargin: [
        "四周至少留一格透明边距。",
        "Leave at least one transparent cell of margin on all four sides.",
        "四周至少留一格透明邊距。",
        "四辺に最低1マスの透明な余白を残します。"
    ],
    promptMarginSolid: [
        "主体四周至少留一格背景边距。",
        "Leave at least one cell of background margin around all four sides of the subject.",
        "主體四周至少留一格背景邊距。",
        "モチーフの周囲に最低1マスの背景余白を残します。"
    ],
    promptSilhouette: [
        "只画单色剪影，靠外形辨认。",
        "Draw a recognizable single-color silhouette.",
        "只畫單色剪影，靠外形辨認。",
        "形だけで判別できる単色のシルエットにします。"
    ],
    promptColorCap: [
        "尽量少用色，优先用 {max} 色以内完成，用成片色块表现明暗，优先保留关键特征的对比。",
        "Use as few colors as possible, aiming for {max} colors or fewer, using solid color blocks for shading while preserving contrast in key features.",
        "盡量少用色，優先用 {max} 色以內完成，用成片色塊表現明暗，優先保留關鍵特徵的對比。",
        "できるだけ少ない色数で、優先的に {max} 色以内で仕上げ、まとまった色面で明暗を表し、重要な特徴のコントラストを優先します。"
    ],
    promptColorFree: [
        "尽量少用色，用成片色块表现明暗，优先保留关键特征的对比。",
        "Use as few colors as possible, using solid color blocks for shading while preserving contrast in key features.",
        "盡量少用色，用成片色塊表現明暗，優先保留關鍵特徵的對比。",
        "できるだけ少ない色数で、まとまった色面で明暗を表し、重要な特徴のコントラストを優先します。"
    ],
    promptAvoid: [
        "禁用抗锯齿、渐变、抖动、纹理、投影和透视。不要画网格线、色号、文字、水印、透明棋盘格、圆珠、孔洞或底板。",
        "No anti-aliasing, gradients, dithering, textures, cast shadows, or perspective. Do not draw grid lines, color codes, text, watermarks, transparency checkerboards, round beads, bead holes, or pegboards.",
        "禁用抗鋸齒、漸層、抖色、紋理、投影和透視。不要畫網格線、色號、文字、浮水印、透明棋盤格、圓珠、孔洞或底板。",
        "アンチエイリアス、グラデーション、ディザ、質感、落ち影、遠近法は禁止です。罫線、色番号、文字、透かし、市松模様、丸いビーズ、ビーズの穴、プレートは描きません。"
    ],
    promptPaletteStrict: [
        "只能从下表选色，严格使用所列 HEX。缺色时用表内最接近的颜色替代，描边和高光也不例外。",
        "Use only the exact HEX colors listed below. Replace any missing color with the closest listed option, including outlines and highlights.",
        "只能從下表選色，嚴格使用所列 HEX。缺色時用表內最接近的顏色替代，描邊和高光也不例外。",
        "下記の HEX 値のみを厳密に使用してください。足りない色は輪郭やハイライトを含め表の中で最も近い色に置き換えます。"
    ],
    promptPalette: ["{brand} 可用色表（{count} 个色号，色号=HEX）", "{brand} palette ({count} codes, code=HEX)", "{brand} 可用色表（{count} 個色號，色號=HEX）", "{brand} 使用可能色（{count} 件、色番号=HEX）"],
    tool_pan: ["拖动", "Pan", "拖動", "パン"],
    tool_brush: ["画笔", "Brush", "畫筆", "ブラシ"],
    tool_bucket: ["油漆桶", "Bucket", "油漆桶", "バケツ"],
    tool_replace: ["替换同色", "Replace", "替換同色", "同色置換"],
    tool_eraser: ["橡皮擦", "Eraser", "橡皮擦", "消しゴム", "擦膠"],
    tool_eyedropper: ["吸管", "Pick", "吸管", "スポイト"],
    tool_remove_bg: ["移除背景", "Remove BG", "移除背景", "背景削除"],
    tool_undo: ["撤销", "Undo", "復原", "元に戻す"],
    tool_redo: ["重做", "Redo", "重做", "やり直し"],
    tool_export: ["导出图纸", "Export", "匯出圖紙", "書き出し"],
    tool_clear: ["清空画布", "Clear", "清空畫布", "全消去"],
    pixel_mode_title: ["识别像素画", "Pixel art", "識別像素畫", "ドット絵"],
    photo_mode_title: ["照片转图纸", "From photo", "照片轉圖紙", "写真から作成"],
    local_file_note: ["图片在本地浏览器处理", "Images are processed in your browser", "圖片在本機瀏覽器處理", "画像はブラウザー内で処理されます"],
    pixel_detect_button: ["扫描像素网格", "Scan Pixel Grid", "掃描像素網格", "グリッドをスキャン"],
    pixel_output_cols: ["输出列数", "Output columns", "輸出列數", "出力列数"],
    pixel_output_rows: ["输出行数", "Output rows", "輸出行數", "出力行数"],
    btn_apply_grid: ["应用网格参数", "Apply Grid Settings", "套用網格參數", "グリッド設定を適用"],
    msg_pixel_detected: ["检测到约 {cols} × {rows} 格，格距 {pitchX} × {pitchY} 像素，置信度 {confidence}%", "Detected about {cols} × {rows} cells, pitch {pitchX} × {pitchY}px, confidence {confidence}%", "偵測到約 {cols} × {rows} 格，格距 {pitchX} × {pitchY} 像素，信心度 {confidence}%", "約 {cols} × {rows} セル、間隔 {pitchX} × {pitchY}px、信頼度 {confidence}%"],
    msg_pixel_detect_low: ["未找到稳定放大网格。已提供建议尺寸，可手动调整后应用。", "No stable enlarged grid found. A suggested size is ready for review.", "未找到穩定放大網格。已提供建議尺寸，可手動調整後套用。", "安定した拡大グリッドを検出できませんでした。推奨サイズを確認してください。"],
    msg_confirm_grid_change: ["重新生成网格会替换当前图纸。可以用撤销恢复，是否继续？", "Applying a new grid replaces the current pattern. You can undo it. Continue?", "重新生成網格會取代目前圖紙。可以用復原還原，是否繼續？", "グリッドを再生成すると現在の図案が置き換わります。元に戻せます。続行しますか？"],
    msg_grid_limit: ["网格最多支持单边 2,000 格，且总格数不超过 100,000。", "Grid limit is 2,000 cells per side and 100,000 cells total.", "網格最多支援單邊 2,000 格，且總格數不超過 100,000。", "グリッドは片辺 2,000 マス、合計 100,000 マスまでです。"],
    msg_invalid_grid: ["请输入有效的网格尺寸。", "Enter valid grid dimensions.", "請輸入有效的網格尺寸。", "有効なグリッドサイズを入力してください。"],
    info_color_count: ["颜色数", "Colors", "顏色數", "色数"],
    modal_select_colors_title: ["选择拥有的颜色", "Select Owned Colors", "選擇擁有的顏色", "所持色を選択"],
    label_color_system: ["色号系统", "System", "色號系統", "色番号システム"],
    text_selected: ["已选", "Selected", "已選", "選択済み"],
    btn_select_all: ["全选", "Select All", "全選", "すべて選択"],
    btn_deselect_all: ["取消全选", "Deselect All", "取消全選", "選択解除"],
    btn_group_select_all: ["本组全选", "Select Group", "本組全選", "グループ全選択"],
    btn_group_deselect_all: ["本组全不选", "Deselect Group", "本組全不選", "グループ選択解除"],
    modal_export_title: ["下载图纸设置", "Download Settings", "下載圖紙設定", "ダウンロード設定"],
    label_show_grid: ["显示网格线", "Show Grid Lines", "顯示網格線", "グリッド線を表示"],
    boardSettings: ["图纸显示", "Pattern display", "圖紙顯示", "図案の表示"],
    boardMode: ["显示模式", "View mode", "顯示模式", "表示モード"],
    boardClear: ["清晰图纸", "Clear pattern", "清晰圖紙", "見やすい図案"],
    boardPreview: ["原色预览", "Color preview", "原色預覽", "色のプレビュー"],
    boardBuild: ["拼豆模式", "Build mode", "拼豆模式", "制作モード"],
    boardPaper: ["底板颜色", "Board color", "底板顏色", "ボードの色"],
    boardAuto: ["智能适配", "Automatic contrast", "智能適配", "自動調整"],
    boardTheme: ["跟随主题", "Match theme", "跟隨主題", "テーマに合わせる"],
    boardLight: ["雾白", "Off-white", "霧白", "オフホワイト"],
    boardBlue: ["灰蓝", "Blue-gray", "灰藍", "ブルーグレー"],
    boardGray: ["中性灰", "Neutral gray", "中性灰", "グレー"],
    boardDark: ["石墨灰", "Graphite", "石墨灰", "グラファイト"],
    boardCustom: ["自定义颜色", "Custom color", "自訂顏色", "カスタムカラー"],
    boardHint: ["清晰图纸会自动增强轮廓和网格。显示设置不影响导出。", "Clear pattern enhances edges and grid lines. Display settings do not affect exports.", "清晰圖紙會自動增強輪廓和網格。顯示設定不影響匯出。", "見やすい図案では輪郭とグリッドを強調します。表示設定は出力に影響しません。"],
    label_line_interval: ["线条间隔", "Line Interval", "線條間隔", "線の間隔"],
    label_line_color: ["线条颜色", "Line Color", "線條顏色", "線の色"],
    label_show_coords: ["显示坐标", "Show Coordinates", "顯示座標", "座標を表示", "顯示坐標"],
    label_coord_interval: ["坐标分度", "Coord Interval", "座標分度", "座標間隔"],
    label_hide_codes: ["隐藏色号", "Hide Color Codes", "隱藏色號", "色番号を隠す"],
    label_include_stats: ["包含统计", "Include Statistics", "包含統計", "統計を含める"],
    btn_copy_clipboard: ["复制到剪贴板", "Copy to Clipboard", "複製到剪貼簿", "クリップボードにコピー"],
    msg_bg_removed: ["已移除 {count} 个背景格子", "Removed {count} background cells", "已移除 {count} 個背景格子", "{count} 個の背景マスを削除しました", "已移除 {count} 個背景格仔"],
    msg_bg_not_found: ["未找到可移除的背景区域", "No removable background area found", "未找到可移除的背景區域", "削除可能な背景エリアが見つかりません", "搵唔到可以移除嘅背景區域"],
    msg_clipboard_unsupported: ["当前浏览器不支持复制图片到剪贴板", "Clipboard copy not supported in this browser", "當前瀏覽器不支持複製圖片到剪貼簿", "お使いのブラウザは画像のクリップボードコピーをサポートしていません", "目前嘅瀏覽器唔支援複製圖片到剪貼簿"],
    msg_copied: ["已复制到剪贴板", "Copied to clipboard", "已複製到剪貼簿", "クリップボードにコピーしました"],
    msg_copy_failed: ["复制失败，请检查权限", "Copy failed, please check permissions", "複製失敗，請檢查權限", "コピーに失敗しました。権限を確認してください"],
    msg_confirm_clear: ["确定要清空画布吗？", "Are you sure you want to clear the canvas?", "確定要清空畫布嗎？", "キャンバスをクリアしてもよろしいですか？"],
    msg_no_match_color: ["没有找到匹配的颜色", "No matching color found", "沒有找到匹配的顏色", "一致する色が見つかりません", "搵唔到匹配嘅顏色"],
    msg_invalid_size: ["请输入有效的宽高", "Please enter valid dimensions", "請輸入有效的寬高", "有効なサイズを入力してください", "請輸入有效嘅長闊"],
    msg_analyze_failed: ["图片分析失败", "Image analysis failed", "圖片分析失敗", "画像分析に失敗しました"],
    skins: ["界面风格", "Themes", "介面風格", "テーマ"],
    'sv-spring': ["春日花谷", "Spring Meadow", "春日花谷", "春の花の谷"],
    'sv-beach': ["鹈鹕海湾", "Pelican Bay", "鵜鶘海灣", "ペリカン湾"],
    'sv-autumn': ["枫叶丰收", "Autumn Harvest", "楓葉豐收", "紅葉の収穫祭"],
    'sv-winter': ["冬日雪谷", "Snowy Valley", "冬日雪谷", "冬の雪谷"],
    'sv-mines': ["晶洞矿井", "Crystal Mines", "晶洞礦井", "水晶の鉱山"],
    'sv-island': ["姜岛火山", "Ginger Volcano", "薑島火山", "ジンジャー火山"],
    dayNight: ["切换昼夜", "Toggle day and night", "切換晝夜", "昼夜を切り替え"],
    showLeft: ["展开左栏", "Show left panel", "展開左欄", "左パネルを開く"],
    showRight: ["展开右栏", "Show right panel", "展開右欄", "右パネルを開く"],
    hideLeft: ["收起左栏", "Hide left panel", "收合左欄", "左パネルを閉じる"],
    hideRight: ["收起右栏", "Hide right panel", "收合右欄", "右パネルを閉じる"],
    boardTotal: ["本板用量", "This board", "本板用量", "このボード"],
    demo: ["示例图纸", "Sample", "範例圖紙", "見本"],
    gridCount: ["框选 N × N 格", "Select N × N cells", "框選 N × N 格", "N × N マスを選択"],
    build: ["拼制模式", "Build", "拼製模式", "制作"],
    box: ["工具箱", "Tools", "工具箱", "ツール"],
    project: ["工程文件", "Project", "專案檔案", "プロジェクト"],
    save: ["保存工程", "Save project", "儲存專案", "保存"],
    open: ["打开工程", "Open project", "開啟專案", "開く"],
    sample: ["发芽小橘猫", "Sprout Kitty", "發芽小橘貓", "芽吹きねこ"],
    start: ["新建图纸", "New pattern", "新增圖紙", "新しい図案"],
    reset: ["打开示例", "Open sample", "開啟範例", "サンプルを開く"],
    dropHint: ["点击上传或拖入图片", "Choose or drop an image", "點選上傳或拖入圖片", "画像を選択またはドロップ"],
    blank: ["空白画布", "Blank canvas", "空白畫布", "白紙から作成"],
    source: ["图片来源", "Source", "圖片來源", "元の画像"],
    pixel: ["像素画", "Pixels", "像素畫", "ドット絵"],
    photo: ["照片", "Photo", "照片", "写真"],
    chart: ["截图", "Chart", "截圖", "図案"],
    pitchX: ["横向格距 (px)", "X pitch (px)", "橫向格距 (px)", "横幅 (px)"],
    pitchY: ["纵向格距 (px)", "Y pitch (px)", "縱向格距 (px)", "縦幅 (px)"],
    shiftX: ["横向偏移", "Offset X", "橫向偏移", "横ずれ"],
    shiftY: ["纵向偏移", "Offset Y", "縱向偏移", "縦ずれ"],
    lock: ["锁定比例", "Lock ratio", "鎖定比例", "比率を固定"],
    boardSize: ["底板边长", "Board size", "底板邊長", "ボードの辺"],
    boards: ["底板数", "Boards", "底板數", "ボード数"],
    prev: ["上一板", "Previous board", "上一板", "前のボード"],
    next: ["下一板", "Next board", "下一板", "次のボード"],
    row: ["高亮行 (0 关)", "Row (0 off)", "標記行 (0 關)", "強調行 (0 オフ)"],
    done: ["标记完成", "Mark done", "標記完成", "完成にする"],
    undone: ["取消完成", "Reopen", "取消完成", "未完了にする"],
    buildHint: ["按左上到右下的顺序拼制。点选色块高亮当前色，再点取消。", "Work from top left. Tap a swatch to isolate that color. Tap again to clear.", "從左上往右下拼製。點選色塊標示同色，再點取消。", "左上から順に作ります。色を選ぶと強調、もう一度で解除。"],
    rename: ["重命名", "Rename", "重新命名", "名前の変更"],
    code: ["显示色号", "Show codes", "顯示色號", "色番号"],
    beads: ["拼豆效果", "Bead view", "拼豆效果", "ビーズ表示"],
    expand: ["专注模式", "Focus mode", "專注模式", "集中表示"],
    plus: ["放大", "Zoom in", "放大", "拡大"],
    minus: ["缩小", "Zoom out", "縮小", "縮小"],
    fit: ["适应画布", "Fit to view", "符合畫布", "画面に合わせる"],
    target: ["图纸设置", "Pattern settings", "圖紙設定", "図案設定"],
    native: ["原尺寸", "Native", "原尺寸", "原寸"],
    center: ["中心取色", "Center", "中心取色", "中央"],
    limit: ["限色 (0 不限)", "Colors (0 all)", "限色 (0 不限)", "色数 (0 全色)"],
    outer: ["去除外部背景", "Clear border", "去除外部背景", "外側の背景を消す"],
    preview: ["预览图纸", "Preview", "預覽圖紙", "プレビュー"],
    cancelDraft: ["放弃预览", "Discard preview", "放棄預覽", "プレビューを破棄"],
    palette: ["调色板", "Palette", "調色盤", "パレット"],
    current: ["当前颜色", "Current color", "目前顏色", "選択中の色"],
    used: ["已用颜色", "In use", "已用顏色", "使用色"],
    materials: ["用量清单", "Materials", "用量清單", "材料一覧"],
    details: ["详情", "Details", "詳情", "詳細"],
    total: ["拼豆总数", "Beads", "拼豆總數", "ビーズ数"],
    mirror: ["水平翻转", "Flip", "水平翻轉", "左右反転"],
    merge: ["合并近色", "Merge", "合併近色", "色を統合"],
    saved: ["已保存", "Saved", "已儲存", "保存済み"],
    saving: ["保存中", "Saving", "儲存中", "保存中"],
    noSave: ["未自动保存", "Not saved", "未自動儲存", "未保存"],
    badProject: ["工程格式无效，原图纸已保留", "Invalid project. Current pattern kept.", "專案格式無效，原圖紙已保留", "無効なファイルです。現在の図案を保持します。"],
    imageLimit: ["图片每边最多 8192 像素，总计最多 1600 万像素", "Image limit is 8192 px per side, 16 MP total", "圖片每邊最多 8192 像素，共 1600 萬像素", "画像は各辺 8192 px、計 1600 万画素まで"],
    usePrint: ["图纸太大，请用分板打印或关闭色号", "Use board printing or hide codes for large grids", "圖紙太大，請分板列印或關閉色號", "分割印刷または色番号を非表示にしてください"],
    manyPages: ["一次最多打印 100 板，请增加底板尺寸或打印当前板", "Max 100 boards. Increase board size or print this board.", "一次最多列印 100 板，請增大底板或列印目前板", "100 枚まで。サイズを増やすか現在のボードを印刷してください"],
    printBoards: ["分板打印 / PDF", "Print boards / PDF", "分板列印 / PDF", "分割印刷 / PDF"],
    thisBoard: ["打印当前板", "Print this board", "列印這一板", "このボードを印刷"],
    replaceProject: ["这会替换当前工程并重置撤销记录。建议先保存工程文件。", "This replaces your project and resets undo. Save a copy first.", "將取代目前專案並清除復原記錄。建議先儲存。", "現在の作品と履歴が置き換わります。先に保存してください。"],
    keepEdits: ["仅合并相邻的近似色，跳过手工修改的格子。", "Merge similar neighbors, preserving hand edits.", "只合併相鄰近似色，保留手動修改。", "手描き部分を残し、隣接する近似色をまとめます。"],
    verify: ["请核对截图网格与色号", "Check chart alignment and codes", "請核對截圖網格與色號", "罫線と色番号を確認"],
    drawBox: ["拖动框选区域", "Drag to select", "拖曳框選區域", "ドラッグで選択"],
    manual: ["手动网格", "Manual grid", "手動網格", "手動調整"],
    original: ["原图", "Original", "原圖", "元画像"],
    empty: ["空格", "Empty", "空格", "空白"],
    previewOnly: ["预览中，确认后替换图纸", "Preview only. Apply to replace the pattern.", "預覽中，確認後取代圖紙", "適用すると図案を置き換えます"],
    codeZoom: ["放大画布后显示色号", "Zoom in to see codes", "放大後顯示色號", "拡大すると色番号を表示"],
    invalidPalette: ["请至少选择一种颜色", "Select at least one color", "請至少選擇一種顏色", "1色以上選択してください"],
    saveFailed: ["工程保存失败，请重试", "Could not save project. Try again.", "專案儲存失敗，請重試", "保存できませんでした。再試行してください。"],
    exportFailed: ["导出失败，请重试", "Could not export. Try again.", "匯出失敗，請重試", "出力できませんでした。再試行してください。"],
    searchColor: ["搜索色号或 HEX", "Search code or HEX", "搜尋色號或 HEX", "色番号または HEX で検索"],
    canvas: ["拼豆图纸", "Bead pattern", "拼豆圖紙", "ビーズ図案"],
    invalidLimit: ["限色数量须为 0 到 {max} 的整数", "Enter a whole number from 0 to {max}", "限色數量須為 0 到 {max} 的整數", "0 から {max} までの整数を入力してください"],
    rgb: ["经典 RGB", "Classic RGB", "經典 RGB", "標準 RGB"],
    perceptual: ["感知配色", "Perceptual", "感知配色", "知覚色差"],
    compareColors: ["对比配色", "Compare", "比較配色", "配色を比較"],
    colorError: ["平均 {mean} · 最大 {max}", "Mean {mean} · Max {max}", "平均 {mean} · 最大 {max}", "平均 {mean} · 最大 {max}"],
    compareHelp: ["色差 ΔE00 越小，越接近采样色。只统计双方都有颜色的格子。点方案切换预览，差异按 RGB → 感知配色显示。", "Lower ΔE00 means closer to the sampled color. Only cells with a sample and a bead are scored. Pick a preview. Changes read RGB → perceptual.", "色差 ΔE00 越小，越接近取樣色。只統計雙方都有顏色的格子。點選方案切換預覽，差異按 RGB → 感知配色顯示。", "ΔE00 が小さいほど元の色に近くなります。元と結果の両方に色があるマスを集計。配色を選んでプレビューできます。差分は RGB → 知覚色差の順です。"],
    differences: ["差异格", "Changed cells", "差異格", "差のあるマス"],
    pins: ["固定关键色", "Pin colors", "固定關鍵色", "色を固定"],
    pinHelp: ["选中的色号会预留限色名额，缺少对应像素时不会强行上色。取消勾选可用颜色时也会解除对应固定。", "Pinned colors reserve slots in the limit. They only appear where matched. Removing a color from the palette unpins it.", "選取的色號會預留限色名額，沒有對應像素時不會強制上色。取消可用顏色也會解除固定。", "固定色は色数枠を使います。該当する色がなければ使われません。パレットから外すと固定も解除されます。"],
    invalidPins: ["固定色多于限色名额，请减少固定色或提高上限。", "Reduce pinned colors or raise the color limit.", "固定色多於限色名額，請減少固定色或提高上限。", "固定色を減らすか、色数の上限を増やしてください。"],
    preserveLocks: ["保留手工修改", "Keep manual edits", "保留手動修改", "手動編集を保持"],
    locksWarning: ["原图或尺寸已变，重新生成将覆盖手工修改。", "Source or size changed. Regeneration will replace manual edits.", "原圖或尺寸已變，重新產生將覆蓋手動修改。", "元画像かサイズが変わったため、手動編集は上書きされます。"],
    lockedConflict: ["手工用色超出色卡或限色名额。请调整选色、提高上限，或取消保留手工修改。", "Edited colors exceed the palette or limit. Adjust colors, raise the limit, or turn off Keep manual edits.", "手動用色超出色卡或限色名額。請調整選色、提高上限，或取消保留手動修改。", "手動編集の色がパレット外か色数超過です。選択色や上限を変えるか、手動編集の保持を解除してください。"],
    inspect: ["检查图纸", "Inspect", "檢查圖紙", "図案を確認"],
    inspectHelp: ["按上下左右判断连接。点下方项目逐格定位。多个独立图案可以忽略分离提示。", "Connections use shared edges. Pick a group to locate cells. Separate pieces can be intentional.", "以上下左右判斷連接。點選下方項目逐格定位。多個獨立圖案可忽略分離提示。", "上下左右でつながりを判定します。項目を選んで該当マスへ移動。別々の作品なら分離は問題ありません。"],
    components: ["共 {count} 个连通区域", "Connected regions · {count}", "共 {count} 個連通區域", "つながった領域 · {count}"],
    isolated: ["孤立格", "Isolated beads", "孤立格", "孤立したマス"],
    diagonal: ["仅对角连接", "Corner-only joins", "僅對角連接", "斜めのみで接続"],
    detached: ["主图以外的格子", "Outside largest piece", "主圖以外的格子", "最大領域外のマス"],
    drift: ["疑似错位格", "Possible grid drift", "疑似錯位格", "ずれの候補"],
    driftHelp: ["错位按原图网格定位。可在左侧开启局部校正后再预览。校正只调整采样位置。", "Drift markers use the source grid. Enable local correction to adjust sampling without changing the original.", "錯位按原圖網格定位。可在左側開啟局部校正後再預覽。校正只調整取樣位置。", "ずれは元画像のグリッドで表示します。局所補正で元画像を変えずに採色位置を調整できます。"],
    correctGrid: ["局部网格校正", "Local grid correction", "局部網格校正", "グリッドの局所補正"],
    prevMark: ["上一格", "Previous cell", "上一格", "前のマス"],
    nextMark: ["下一格", "Next cell", "下一格", "次のマス"],
    boardColor: ["本板颜色", "Board colors", "本板顏色", "このボードの色"],
    finishColor: ["本板此色已完成", "Finish this color", "本板此色已完成", "この色を完了"],
    colorDone: ["此色已完成", "Color complete", "此色已完成", "完了した色"],
    undoColor: ["取消此色完成", "Reopen this color", "取消此色完成", "この色を未完了にする"],
    nextColor: ["下一色", "Next color", "下一色", "次の色"],
    myCards: ["个人色卡", "My palettes", "個人色卡", "マイパレット"],
    stockTitle: ["库存与采购", "Supplies", "庫存與採購", "在庫と購入"],
    cardName: ["色卡名称", "Palette name", "色卡名稱", "パレット名"],
    saveCard: ["保存色卡", "Save palette", "儲存色卡", "保存"],
    useCard: ["使用", "Use", "使用", "使用"],
    deleteCard: ["删除", "Delete", "刪除", "削除"],
    deleteCheck: ["确定删除色卡「{name}」？", "Delete palette “{name}”?", "確定刪除色卡「{name}」？", "「{name}」を削除しますか？"],
    uniqueCard: ["请填写未使用的色卡名称。", "Enter a new, unique palette name.", "請填寫未使用的色卡名稱。", "未使用の名前を入力してください。"],
    cardHelp: ["将当前品牌与勾选色号保存在本机。使用色卡会替换可用色号，保留已画好的豆子。", "Save this brand and selection locally. Applying a palette keeps existing beads.", "將目前品牌與勾選色號儲存在本機。使用色卡會取代可用色號，保留已畫好的豆子。", "ブランドと選択色をこの端末に保存。適用しても既存のビーズは変わりません。"],
    wholePattern: ["整张图纸用量", "Entire pattern", "整張圖紙用量", "図案全体の使用量"],
    stockHelp: ["库存按品牌自动保存在本机。留空表示未知，0 表示没有。采购只列已确认的缺料，拼制不会自动扣库存。", "Stock saves locally by brand. Blank means unknown, 0 means none. Only known shortages are ordered. Progress does not deduct stock.", "庫存按品牌自動儲存在本機。留空表示未知，0 表示沒有。採購只列已確認的缺料，拼製不會自動扣庫存。", "在庫はブランド別に端末に保存。空欄は不明、0 は在庫なしです。判明した不足分だけを注文し、進捗で在庫は減りません。"],
    packSize: ["每包颗数", "Beads per pack", "每包顆數", "1袋の個数"],
    packCount: ["{packs} 包", "{packs} pack(s)", "{packs} 包", "{packs} 袋"],
    required: ["用量", "Need", "用量", "必要数"],
    inStock: ["库存", "Stock", "庫存", "在庫"],
    shortage: ["缺料", "Short", "缺料", "不足"],
    packs: ["包数", "Packs", "包數", "袋数"],
    unknown: ["未知", "N/A", "未知", "不明"],
    stockSummary: ["需购 {total} 包 · 另有 {unknown} 色库存未知", "Buy {total} packs · {unknown} colors with unknown stock", "需購 {total} 包 · 另有 {unknown} 色庫存未知", "購入数 {total} 袋 · 在庫不明 {unknown} 色"],
    invalidQuantity: ["请输入整数。库存可为 0，每包至少 1 颗，最多 9,999,999 颗。", "Use whole numbers up to 9,999,999. Stock can be 0. Packs must contain at least 1 bead.", "請輸入整數。庫存可為 0，每包至少 1 顆，最多 9,999,999 顆。", "9,999,999 以下の整数で、在庫は 0 以上、1袋の個数は 1 以上です。"],
    copyOrder: ["复制采购清单", "Copy order", "複製採購清單", "注文リストをコピー"],
    suppliesError: ["无法读写本机色卡和库存，请检查浏览器存储设置。", "Cannot access palettes or stock. Check browser storage settings.", "無法讀寫本機色卡和庫存，請檢查瀏覽器儲存設定。", "パレットと在庫にアクセスできません。ブラウザの保存設定を確認してください。"],
};
const languages = {
    'zh-CN': '简体中文',
    en: 'English',
    'zh-TW': '繁體中文（臺灣）',
    'zh-HK': '繁體中文（香港）',
    ja: '日本語',
};
const translations = { 'zh-CN': {}, en: {}, 'zh-TW': {}, 'zh-HK': {}, ja: {} };
for (const [key, [cn, en, tw, ja, hk = tw]] of Object.entries(messages)) {
    translations['zh-CN'][key] = cn;
    translations.en[key] = en;
    translations['zh-TW'][key] = tw;
    translations['zh-HK'][key] = hk;
    translations.ja[key] = ja;
}

function preference(key, value) {
    try {
        if (value !== undefined) localStorage.setItem(key, value);
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

const i18n = {
    languages,
    currentLang: 'zh-CN',
    t(key, params = {}) {
        const text = translations[this.currentLang][key] || key;
        return text.replace(/\{(\w+)\}/g, (_, name) => params[name] ?? '');
    },
    setLanguage(lang) {
        if (Object.hasOwn(languages, lang)) this.currentLang = lang;
        preference('app_language', this.currentLang);
        document.documentElement.lang = this.currentLang;
        document.title = this.t('app_title');
        document.querySelectorAll('[data-i18n]').forEach((el) => {
            const label = this.t(el.dataset.i18n);
            // Preserve the SVG and other child elements when translating a button.
            const node = [...el.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
            if (node) node.textContent = label;
            else el.append(label);
        });
        document.querySelectorAll('[data-i18n-title]').forEach((el) => {
            el.title = this.t(el.dataset.i18nTitle);
            el.setAttribute('aria-label', el.title);
        });
        document.querySelectorAll('[data-i18n-label]').forEach((el) => {
            el.setAttribute('aria-label', this.t(el.dataset.i18nLabel));
        });
    },
};
if (typeof module !== 'undefined') module.exports = { translations, i18n };
