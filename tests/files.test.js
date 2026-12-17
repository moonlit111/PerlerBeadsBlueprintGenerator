const { test } = require('node:test');
const assert = require('node:assert/strict');
const C = require('../colors.js');
const F = require('../files.js');
const P = require('../project.js');
const G = require('../grid.js');

test('all stable color IDs round-trip across brands, including empty and manually locked cells', async () => {
    assert.equal(C.byCode.size, 291);
    const p = P.create('color chart', C.ids.length + 1, 1, C.ids, 'COCO');
    p.cells.set(C.ids, 1);
    p.locked[2] = 1;
    p.done.push(0, 1);
    const data = F.pack(p);
    assert.deepEqual(data.cells.slice(0, 3), [null, 'A1', 'A2']);
    assert.deepEqual(await F.unpack(JSON.parse(JSON.stringify(data))), p);
    for (const id of C.ids) {
        const { hex, rgb, group } = C.palette[id];
        assert.equal(parseInt(hex.slice(1), 16), (rgb.r << 16) | (rgb.g << 8) | rgb.b);
        assert.equal(group, C.getGroupBySystem(C.palette[id], 'MARD'));
        for (const brand of C.systems)
            assert.ok(C.code(id, brand).length);
    }
});

test('brand grouping uses original and padded IDs consistently and respects missing mappings', () => {
    const color = (id) => C.palette[C.byCode.get(id)];
    assert.equal(C.code(C.byCode.get('ZG1'), 'COCO'), 'GB1');
    assert.equal(C.getGroupBySystem(color('ZG1'), 'COCO'), 'GB');
    assert.equal(C.getGroupBySystem(color('A1'), 'COCO'), 'E');
    assert.equal(C.getGroupBySystem(color('P6'), '盼盼'), '数字151-200');
    assert.equal(C.code(C.byCode.get('R13'), '漫漫'), 'M-R13');
    assert.equal(C.getGroupBySystem(color('R13'), '漫漫'), null);
    assert.equal(C.normalizeColorId('ZG1'), 'ZG01');
    assert.equal(C.normalizeColorId('A12'), 'A12');
});

test('invalid project fields fail before decoding the embedded image', async () => {
    const p = F.pack(P.create('demo', 1, 1, [1]));
    for (const fields of [
        { version: 0 }, { name: null }, { w: 0 }, { size: 4 }, { locked: [2] },
        { brand: '?' }, { done: [1] }, { allowed: [] }, { cells: ['?'] },
        { source: 'broken' }, { config: {} }, { source: 'data:image/png;base64,AA', config: {} },
    ]) await assert.rejects(F.unpack({ ...p, ...fields }), /badProject/);
    await assert.rejects(F.unpack(null), /badProject/);
});

test('image side and area limits agree with the export canvas', () => {
    assert.ok(F.validImage(4000, 4000));
    assert.ok(F.validImage(8192, 1));
    for (const dims of [[0, 1], [0.5, 1], [8193, 1], [4001, 4000], [1, NaN]])
        assert.throws(() => F.canvas(...dims), /imageLimit/);
});

test('partial boards use the original row stride and independent cells', () => {
    const p = P.create('test', 7, 7, C.ids);
    p.cells.set(C.ids.slice(0, 49));
    const piece = G.part(p, G.boards(7, 7, 5)[3]);
    assert.deepEqual([...piece.cells], [41, 42, 48, 49]);
    piece.cells[0] = 0;
    assert.equal(p.cells[40], 41);
});

test('identification respects the available colors, ordering and result count', () => {
    const target = C.palette[2].rgb;
    const [best] = C.nearest(target, [3, 2, 1], 1);
    assert.deepEqual(best, { id: 2, distance: 0, similarity: 100 });
    assert.deepEqual(C.nearest(target, [1], 10).map(({ id }) => id), [1]);
});

test('partial board progress round-trips and older v1 files without new fields remain readable', async () => {
    const p = P.create('progress', 10, 5, [1, 2, 3]);
    p.size = 5;
    p.cells[0] = 1;
    p.cells[1] = 2;
    p.cells[5] = 1;
    const marked = P.mark(P.mark(p, 0, [1, 2], 1), 1, [1]);
    const packed = F.pack(marked);
    assert.deepEqual(packed.done, [1]);
    assert.deepEqual(packed.doneColors, { 0: ['A1'] });
    assert.deepEqual(await F.unpack(JSON.parse(JSON.stringify(packed))), marked);

    // Simulate a legacy v1 file created before doneColors existed.
    const legacy = JSON.parse(JSON.stringify(packed));
    delete legacy.doneColors;
    const restored = await F.unpack(legacy);
    assert.deepEqual(restored.done, [1]);
    assert.deepEqual(restored.doneColors, {});

    // Invalid doneColors payloads fail validation.
    for (const badDoneColors of [
        [],
        { 1: ['A1'] },           // board 1 is already in done
        { 0: ['A3'] },           // A3 is not used on board 0
        { 0: ['A1', 'A2'] },     // all colors on board 0 cannot be partial
        { 0: ['A1', 'A1'] },     // duplicate code
        { 0: [] },               // empty array
        { 9: ['A1'] },           // out of range board
        { '00': ['A1'] },        // non-canonical board key
    ]) await assert.rejects(F.unpack({ ...packed, doneColors: badDoneColors }), /badProject/);

    // Invalid generation config fields fail before decoding the embedded PNG.
    const baseCfg = {
        kind: 'pixel', method: 'dominant', limit: 2, clean: false,
        grid: { cols: 2, rows: 1, dx: 1, dy: 1, ox: 0, oy: 0 },
    };
    const withSource = { ...packed, source: 'data:image/png;base64,AA' };
    for (const badConfig of [
        { ...baseCfg, simplify: -1 },
        { ...baseCfg, strategy: 'lab' },
        { ...baseCfg, correct: 'yes' },
        { ...baseCfg, pins: ['A1', 'A2', 'A3'] }, // exceeds limit
        { ...baseCfg, pins: ['A1', 'A1'] },       // duplicate pin
        { ...baseCfg, pins: ['NOPE'] },           // unknown code
    ]) await assert.rejects(F.unpack({ ...withSource, config: badConfig }), /badProject/);
});
