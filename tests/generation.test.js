const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../generation.js');
const { palette, ids, byCode, systems } = require('../colors.js');
const { i18n } = require('../i18n.js');

function draft() {
    const source = { width: 2, height: 1 };
    const data = Uint8ClampedArray.from([250, 244, 200, 255, 255, 255, 213, 255]);
    return {
        source, data: { ...source, data }, history: [],
        w: 2, h: 1, name: 'draft', brand: 'MARD', allowed: ids,
        grid: D.regular(source, 2, 1), method: 'dominant', kind: 'pixel', limit: 0, clean: false,
    };
}

test('trim only empty outer strips, retaining holes and detached edge pixels', () => {
    const img = { width: 8, height: 6, data: new Uint8ClampedArray(8 * 6 * 4) };
    assert.equal(D.contentBounds(img), null);
    const alpha = (x, y, a) => img.data[4 * (8 * y + x) + 3] = a;
    alpha(0, 0, 99);
    alpha(3, 4, 100);
    assert.deepEqual(D.contentBounds(img), { x: 3, y: 4, w: 1, h: 1 });
    alpha(6, 1, 255);
    assert.deepEqual(D.contentBounds(img), { x: 3, y: 1, w: 4, h: 4 });
    alpha(0, 0, 255);
    alpha(7, 5, 255);
    assert.equal(D.contentBounds(img), null);
});

test('pixel resizing reuses the samples and changing method or source invalidates them', () => {
    const d = draft();
    const first = D.compute(d, palette);
    assert.deepEqual([...first.cells], [1, 2]);
    const sample = d.sample;
    d.w = 4;
    d.limit = 1;
    assert.deepEqual([...D.compute(d, palette).cells], [1, 1, 1, 1]);
    assert.equal(d.sample, sample);
    d.method = 'average';
    D.compute(d, palette);
    assert.notEqual(d.sample, sample);
    d.data = { ...d.source, data: new Uint8ClampedArray(8) };
    assert.deepEqual([...D.compute(d, palette).cells], [0, 0, 0, 0]);
    assert.deepEqual([...first.cells], [1, 2]);
});

test('photo resizing resamples the source and updates the saved grid', () => {
    const d = draft();
    d.grid = D.scan(d, 'photo');
    assert.equal(d.method, 'average');
    const first = D.compute(d, palette);
    d.w = 1;
    const second = D.compute(d, palette);
    assert.equal(second.config.grid.dx, 2);
    assert.equal(first.config.grid.dx, 1);
    d.w = 2001;
    assert.throws(() => D.compute(d, palette), /msg_grid_limit/);
});

test('draft follows the project except for explicit preview choices', () => {
    const d = draft();
    d.preview = D.compute(d, palette);
    const live = { name: 'current', brand: 'COCO', allowed: [2] };
    D.sync(d, live);
    assert.equal(d.name, live.name);
    assert.equal(d.brand, live.brand);
    assert.equal(d.preview, null);
    assert.deepEqual([...D.compute(d, palette).cells], [2, 2]);
    Object.assign(d, { fresh: true, name: 'upload', brandChanged: true, paletteChanged: true });
    D.sync(d, draft());
    assert.equal(d.name, 'upload');
    assert.equal(d.brand, 'COCO');
    assert.deepEqual(d.allowed, [2]);
});

test('manual grids reject empty and excessively fine pitches, history preserves output size', () => {
    const d = draft();
    for (const bad of [0, 0.0001, NaN, Infinity, 3]) assert.equal(D.manual(d.source, bad, 1, 0, 0), null);
    assert.deepEqual(D.manual(d.source, 1, 1, 0, 0), d.grid);
    for (let i = 0; i < 12; i++) {
        d.w = i + 1;
        D.remember(d);
    }
    assert.equal(d.history.length, 8);
    assert.equal(d.history[0].w, 5);
    assert.equal(d.history.at(-1).w, 12);
});

test('a color limit must be a whole number in the palette range', () => {
    for (const limit of [-1, NaN, 2.5, palette.length]) {
        assert.throws(() => D.compute({ ...draft(), limit }, palette), /invalidLimit/);
    }
    assert.equal(D.compute({ ...draft(), limit: ids.length }, palette).cells.length, 2);
});

test('default 58x58 prompt matches concise bead blueprint style and supports customizable parameters', () => {
    const t = i18n.t.bind(i18n);
    const d = { ...draft(), w: 58, h: 58, brand: 'MARD', allowed: ids, limit: 0 };
    const expected =
        '按附图绘制成一张可直接转为拼豆图纸的平面像素画。' +
        '严格使用 58 列 × 58 行等大正方格，一格一颗豆。输出前核对行列数，只允许将整图按整数倍最近邻放大。禁止添加黑色或深色描边、外轮廓线和画面边框，用相邻色块区分形状。' +
        '每格只能是完全透明或一种完全不透明的纯色。方格等大、无缝、边缘对齐。' +
        '单个主体完整居中，轮廓清晰。' +
        '所有实色格必须通过上下左右相连，禁止悬空碎片和只靠对角接触的部分。细小装饰并入主体或省略。' +
        '主体尽量铺满画布，不留整行或整列的透明空白。' +
        '尽量少用色，优先用 12 色以内完成，用成片色块表现明暗，优先保留关键特征的对比。' +
        '禁用抗锯齿、渐变、抖动、纹理、投影和透视。不要画网格线、色号、文字、水印、透明棋盘格、圆珠、孔洞或底板。';
    assert.equal(D.artPrompt(d, t), expected);

    // Custom subject, dimensions, color limit, and background options
    const custom = D.artPrompt(d, t, { w: 29, h: 23, subject: '  小水獭  ', colorLimit: 8 });
    assert.match(custom, /^请将「小水獭」绘制/);
    assert.match(custom, /29 列 × 23 行/);
    assert.match(custom, /优先用 8 色以内完成/);
    assert.equal(D.artPrompt({ ...d, w: 29, h: 23, limit: 8 }, t, '小水獭'), custom);

    const solid = D.artPrompt(d, t, { background: 'solid', margin: true, connected: true });
    assert.match(solid, /背景统一为一种简洁纯色，不留透明格/);
    assert.match(solid, /主体四周至少留一格背景边距/);
    assert.match(solid, /主体实色格必须通过上下左右相连/);

    const scene = D.artPrompt(d, t, { background: 'scene', colorLimit: 0 });
    assert.match(scene, /包含完整背景并铺满全部方格/);
    assert.match(scene, /保留主体与背景的清晰层次/);
    assert.doesNotMatch(scene, /透明边距/);
    assert.doesNotMatch(scene, /所有实色格必须通过上下左右相连/);
    assert.match(scene, /尽量少用色，用成片色块表现明暗/);

    assert.doesNotMatch(D.artPrompt(d, t, { connected: false }), /禁止悬空碎片/);
    assert.doesNotMatch(D.artPrompt(d, t, { margin: false }), /透明边距/);
    assert.doesNotMatch(D.artPrompt(d, t, { w: 4, h: 4, margin: true }), /透明边距/);
    assert.match(D.artPrompt(d, t, { colorLimit: 1 }), /单色剪影/);

    assert.throws(() => D.artPrompt(d, t, { colorLimit: 1.1 }), /invalidLimit/);
    assert.throws(() => D.artPrompt(d, t, { w: 0 }), /msg_grid_limit/);
    assert.throws(() => D.artPrompt(d, t, { background: 'invalid' }), /invalidBackground/);
    assert.throws(() => D.artPrompt({ ...d, allowed: [] }, t, { includePalette: true }), /invalidPalette/);
});

test('optional palette attachment disambiguates duplicate codes and all languages render cleanly', () => {
    const t = i18n.t.bind(i18n);
    const d = { ...draft(), w: 29, h: 23, brand: 'COCO', allowed: [1, 2, 8], limit: 2 };
    const withPalette = D.artPrompt(d, t, { subject: '小水獭', includePalette: true });
    assert.match(withPalette, /优先用 2 色以内完成/);
    assert.match(withPalette, /COCO.*3 个色号/);
    assert.match(withPalette, /E02=#FAF4C8 E01=#FFFFD5 E08=#FFDA45/);
    assert.equal(withPalette.match(/#[0-9A-F]{6}/g).length, 3);
    assert.equal(D.artPrompt(D.compute(d, palette), t, { subject: '小水獭', includePalette: true }), withPalette);
    assert.match(D.artPrompt({ ...d, limit: 9 }, t, { includePalette: true }), /优先用 3 色以内完成/);

    const allowed = ['R13', 'R18', 'R24'].map((id) => byCode.get(id));
    const manman = D.artPrompt({ ...draft(), brand: '漫漫', allowed }, t, { includePalette: true });
    assert.match(manman, /M-R13=#55514C S4\(MARD R18\)=#7FCD9D S4\(MARD R24\)=#F3C1C0/);
    const same = D.artPrompt({ ...draft(), allowed: [byCode.get('Q4'), byCode.get('R11')] }, t, { includePalette: true });
    assert.match(same, /Q4=#FFEBFA R11=#FFEBFA/);
    assert.match(same, /单色剪影/);

    for (const lang of Object.keys(i18n.languages)) {
        const translate = i18n.t.bind({ currentLang: lang });
        for (const background of ['transparent', 'solid', 'scene']) {
            const text = D.artPrompt({ ...draft(), w: 58, h: 58 }, translate, { background });
            assert.ok(text.includes(translate('promptNoBorder')));
            assert.doesNotMatch(text, /undefined|\{\w+\}/);
            assert.equal(text.match(/#[0-9A-F]{6}/g), null);
        }
        for (const brand of systems) {
            const text = D.artPrompt({ ...draft(), w: 58, h: 58, brand }, translate, { includePalette: true });
            assert.ok(text.includes(translate('promptNoBorder')));
            assert.doesNotMatch(text, /undefined|\{\w+\}/);
            assert.deepEqual(text.match(/#[0-9A-F]{6}/g), ids.map((i) => palette[i].hex));
        }
    }
});

test('perceptual strategy, pins, manual lock preservation and grid correction integrate with compute and sync', () => {
    const d = draft();
    d.strategy = 'perceptual';
    d.pins = [2];
    const first = D.compute(d, palette);
    assert.equal(first.config.strategy, 'perceptual');
    assert.deepEqual(first.config.pins, [2]);
    assert.equal(first.config.correct, false);

    // Syncing a narrower editor palette drops pins outside allowed.
    D.sync(d, { name: 'narrow', brand: 'MARD', allowed: [1] });
    assert.deepEqual(d.pins, []);

    // Manual locked edits survive same-size regeneration and report conflicts when incompatible.
    const base = draft();
    const initial = D.compute(base, palette);
    initial.cells[0] = 8;
    initial.locked[0] = 1;
    base.base = initial;
    base.limit = 2;
    const kept = D.compute(base, palette);
    assert.equal(kept.cells[0], 8);
    assert.equal(kept.locked[0], 1);

    base.allowed = [1, 2]; // locked color 8 is no longer allowed
    assert.throws(() => D.compute(base, palette), /lockedConflict/);
    base.keepLocks = false;
    const replaced = D.compute(base, palette);
    assert.equal(replaced.cells[0], 1);
    assert.equal(replaced.locked[0], 0);

    // Toggling local grid correction in pixel mode invalidates the cached sample.
    const corr = draft();
    D.compute(corr, palette);
    const cached = corr.sample;
    corr.correct = true;
    const updated = D.compute(corr, palette);
    assert.notEqual(corr.sample, cached);
    assert.equal(updated.config.correct, true);
});
