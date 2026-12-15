const { test } = require('node:test');
const assert = require('node:assert/strict');
const C = require('../colors.js');
const G = require('../grid.js');
const M = require('../matching.js');

const rgb = (hex) => parseInt(hex.slice(1), 16);

test('perceptual matching returns exact palette colors, keeps transparency and scores ΔE00', () => {
    const ids = ['A1', 'B8', 'F4', 'H7'].map((code) => C.byCode.get(code));
    const pixels = Int32Array.from([-1, ...ids.map((id) => rgb(C.palette[id].hex)), -1]);
    const cells = M.match(pixels, C.palette, C.ids);
    assert.deepEqual([...cells], [0, ...ids, 0]);
    const stats = M.compare(pixels, cells, C.palette);
    assert.ok(stats.mean < 1e-6 && stats.max < 1e-6);
    assert.deepEqual(M.compare(Int32Array.from([-1, 0xff0000]), Uint16Array.from([0, 0]), C.palette), {
        mean: 0,
        max: 0,
    });
});

test('perceptual color reduction preserves a distinct small accent over near-duplicate shades', () => {
    const allowed = ['H1', 'H2', 'B8'].map((code) => C.byCode.get(code));
    const [h1, h2, b8] = allowed;
    const pixels = Int32Array.from([
        ...Array(40).fill(rgb(C.palette[h1].hex)),
        ...Array(35).fill(rgb(C.palette[h2].hex)),
        ...Array(5).fill(rgb(C.palette[b8].hex)),
    ]);
    const classic = G.match(pixels, C.palette, allowed, 2);
    const perceptual = M.match(pixels, C.palette, allowed, 2);
    assert.equal(classic.includes(b8), false);
    assert.equal(perceptual.includes(b8), true);
    assert.ok(M.compare(pixels, perceptual, C.palette).max < M.compare(pixels, classic, C.palette).max);
});

test('pinned colors reserve slots, win equal-RGB ties and validate inputs in both matchers', () => {
    const q4 = C.byCode.get('Q4');
    const r11 = C.byCode.get('R11');
    const b8 = C.byCode.get('B8');
    const a1 = C.byCode.get('A1');
    const a2 = C.byCode.get('A2');
    assert.equal(C.palette[q4].hex, C.palette[r11].hex);

    const tie = Int32Array.from([rgb(C.palette[q4].hex)]);
    for (const matcher of [G, M]) {
        assert.deepEqual([...matcher.match(tie, C.palette, [q4, r11])], [q4]);
        assert.deepEqual([...matcher.match(tie, C.palette, [q4, r11], 0, [r11])], [r11]);
    }

    const pixels = Int32Array.from([
        ...Array(20).fill(rgb(C.palette[a1].hex)),
        ...Array(15).fill(rgb(C.palette[a2].hex)),
        rgb(C.palette[b8].hex),
    ]);
    for (const matcher of [G, M]) {
        const pinned = matcher.match(pixels, C.palette, [a1, a2, b8], 2, [b8]);
        assert.equal(pinned[pinned.length - 1], b8);
        assert.equal(G.stats(pinned).length, 2);
        // An unused pinned color reserves a slot without forcing itself onto unrelated cells.
        const unusedPin = matcher.match(Int32Array.from([rgb(C.palette[a1].hex)]), C.palette, [a1, a2, b8], 2, [b8]);
        assert.deepEqual([...unusedPin], [a1]);
        assert.throws(() => matcher.match(pixels, C.palette, [a1, a2, b8], 1, [a1, b8]), /invalidPins/);
        assert.throws(() => matcher.match(pixels, C.palette, [a1, a2], 2, [b8]), /invalidPins/);
    }

    assert.throws(() => M.match(tie, C.palette, []), /invalidPalette/);
    assert.throws(() => M.match(tie, C.palette, [999]), /invalidPalette/);
    assert.throws(() => M.match(tie, C.palette, [a1], -1), /invalidLimit/);
    assert.throws(() => M.match(tie, C.palette, [a1], C.palette.length), /invalidLimit/);
});
