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

test('a prompt uses allowed brand codes, output dimensions and limit, independent of drawn cells', () => {
    const t = i18n.t.bind(i18n);
    const d = { ...draft(), w: 29, h: 23, brand: 'COCO', allowed: [1, 2, 8], limit: 2 };
    const text = D.artPrompt(d, t, '  小水獭  ');
    assert.match(text, /「小水獭」/);
    assert.match(text, /29 列 × 23 行/);
    assert.match(text, /最多 2 种实色/);
    assert.match(text, /COCO.*3 个色号/);
    assert.match(text, /E02=#FAF4C8 E01=#FFFFD5 E08=#FFDA45/);
    assert.equal(text.match(/#[0-9A-F]{6}/g).length, 3);
    assert.equal(D.artPrompt(D.compute(d, palette), t, '小水獭'), text);
    assert.match(D.artPrompt({ ...d, limit: 9 }, t), /最多 3 种实色/);
    assert.match(D.artPrompt({ ...d, limit: 1 }, t), /单色剪影/);
    assert.doesNotMatch(D.artPrompt({ ...d, h: 1 }, t), /透明边距/);
    assert.throws(() => D.artPrompt({ ...d, limit: 1.1 }, t), /invalidLimit/);
    assert.throws(() => D.artPrompt({ ...d, w: 0 }, t), /msg_grid_limit/);
    assert.throws(() => D.artPrompt({ ...d, allowed: [] }, t), /invalidPalette/);
});

test('prompts disambiguate duplicate codes and keep every selected ID even with the same HEX', () => {
    const t = i18n.t.bind(i18n);
    const allowed = ['R13', 'R18', 'R24'].map((id) => byCode.get(id));
    const manman = D.artPrompt({ ...draft(), brand: '漫漫', allowed }, t);
    assert.match(manman, /M-R13=#55514C S4\(MARD R18\)=#7FCD9D S4\(MARD R24\)=#F3C1C0/);
    const same = D.artPrompt({ ...draft(), allowed: [byCode.get('Q4'), byCode.get('R11')] }, t);
    assert.match(same, /Q4=#FFEBFA R11=#FFEBFA/);
    assert.match(same, /最多 1 种实色/);
    for (const lang of Object.keys(i18n.languages)) {
        const translate = i18n.t.bind({ currentLang: lang });
        for (const brand of systems) {
            const text = D.artPrompt({ ...draft(), brand }, translate);
            assert.ok(text.includes(translate('promptPlaceholder')));
            assert.ok(text.includes(translate('promptSimple')));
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
