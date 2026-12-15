const { test } = require('node:test');
const assert = require('node:assert/strict');
const C = require('../colors.js');
const S = require('../supplies.js');
const { i18n } = require('../i18n.js');

test('needs distinguishes unknown stock from zero and rounds packs up', () => {
    assert.deepEqual(S.needs(25, null, 100), { missing: null, packs: null });
    assert.deepEqual(S.needs(25, undefined, 100), { missing: null, packs: null });
    assert.deepEqual(S.needs(25, 0, 100), { missing: 25, packs: 1 });
    assert.deepEqual(S.needs(100, 0, 100), { missing: 100, packs: 1 });
    assert.deepEqual(S.needs(101, 0, 100), { missing: 101, packs: 2 });
    assert.deepEqual(S.needs(50, 50, 100), { missing: 0, packs: 0 });
    assert.deepEqual(S.needs(50, 80, 100), { missing: 0, packs: 0 });
    for (const args of [
        [-1, 0, 100], [10, -1, 100], [10, 0, 0], [10, 1.5, 100],
        [10, 0, 1.5], [10, 10_000_000, 100], [NaN, 0, 100],
    ]) assert.throws(() => S.needs(...args), /invalidQuantity/);
});

test('read provides defaults, round-trips valid data and rejects malformed storage', () => {
    assert.deepEqual(S.read(null), { cards: [], stock: {}, pack: 100 });
    const valid = {
        cards: [{ name: '常用暖色', brand: 'COCO', colors: ['A1', 'A8'] }],
        stock: { MARD: { A1: 0, A8: 250 }, COCO: { A1: 10 } },
        pack: 500,
    };
    assert.deepEqual(S.read(JSON.stringify(valid)), valid);
    for (const bad of [
        '{', 'null', '[]',
        JSON.stringify({ ...valid, pack: 0 }),
        JSON.stringify({ ...valid, cards: [{ name: '  ', brand: 'MARD', colors: ['A1'] }] }),
        JSON.stringify({ ...valid, cards: [{ name: 'dup', brand: 'MARD', colors: ['A1', 'A1'] }] }),
        JSON.stringify({ ...valid, cards: [{ name: 'bad', brand: 'UNKNOWN', colors: ['A1'] }] }),
        JSON.stringify({ ...valid, cards: [{ name: 'bad', brand: 'MARD', colors: ['Z99'] }] }),
        JSON.stringify({ ...valid, stock: { UNKNOWN: { A1: 1 } } }),
        JSON.stringify({ ...valid, stock: { MARD: { A1: -5 } } }),
        JSON.stringify({ ...valid, stock: { MARD: { Z99: 5 } } }),
    ]) assert.throws(() => S.read(bad));
});

test('order lists only confirmed shortages with brand disambiguation', () => {
    const t = i18n.t.bind(i18n);
    const a1 = C.byCode.get('A1');
    const r13 = C.byCode.get('R13');
    const r18 = C.byCode.get('R18');
    const r24 = C.byCode.get('R24');
    const usage = [[a1, 120], [r13, 30], [r18, 50], [r24, 210]];
    const stock = { A1: 120, R18: 0, R24: 5 }; // R13 unknown, A1 sufficient
    assert.equal(
        S.order('漫漫', usage, stock, 100, t),
        '漫漫 · 每包颗数 100\nS4 (MARD R18) × 1 包\nS4 (MARD R24) × 3 包'
    );
    assert.equal(S.order('MARD', [[a1, 50]], { A1: 0 }, 100, t), 'MARD · 每包颗数 100\nA1 × 1 包');
    assert.equal(S.order('MARD', usage, { A1: 200, R18: 50, R24: 210 }, 100, t), '');
});
