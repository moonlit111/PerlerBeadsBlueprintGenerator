const { test } = require('node:test');
const assert = require('node:assert/strict');
const { byCode, palette, ids } = require('../colors.js');
const P = require('../project.js');
const S = require('../simplify.js');
const D = require('../generation.js');
const [white, near, dark] = ['H2', 'T1', 'H7'].map(code => byCode.get(code));
function make(cells) {
    return P.create('test', cells.length, 1, ids, 'MARD', Uint16Array.from(cells));
}

test('global suggestions exclude transparent cells and protect distinct accents', () => {
    const p = make([white, white, white, white, near, 0, dark]);
    const rows = S.plan(p, palette, 3);
    assert.equal(rows.length, 2);
    assert.equal(rows.find(r => r.id === near).to, white);
    const next = P.editable(p);
    S.apply(next.cells, rows);
    assert.deepEqual([...next.cells], [white, white, white, white, white, 0, dark]);
    assert.equal(p.cells[4], near);
});

test('one protected occurrence preserves the entire shade, including across boards', () => {
    for (const protect of [
        p => p.locked[0] = 1,
        p => p.config = { pins: [near] },
        p => p.done = [0],
        p => p.doneColors = { 0: [near] },
    ]) {
        const p = make([near, white, near, white, white, white]);
        p.size = 2;
        protect(p);
        assert.equal(S.plan(p, palette, 2)[0].to, undefined);
    }
});

test('tiny patches use stable four-connected neighbors without removing the whole shade', () => {
    const p = make([near, near, white, white, near, white, white]);
    assert.equal(S.plan(p, palette, 1).length, 0);
    S.apply(p.cells, S.plan(p, palette, 1, true));
    assert.deepEqual([...p.cells], [near, near, white, white, white, white, white]);
});

test('all rare colors retain an anchor and never introduce an unused shade', () => {
    const p = make([white, near]);
    p.allowed = [near, dark];
    S.apply(p.cells, S.plan(p, palette, 3));
    assert.deepEqual([...p.cells], [near, near]);
});

test('generation is opt-in and reports exact reduction without modifying sampled pixels', () => {
    const source = { width: 5, height: 1 };
    const data = Uint8ClampedArray.from([white, white, white, white, near].flatMap(id => {
        const { r, g, b } = palette[id].rgb;
        return [r, g, b, 255];
    }));
    const d = { source, data: { ...source, data }, w: 5, h: 1, kind: 'photo', method: 'average',
        grid: D.regular(source, 5, 1), allowed: [white, near], limit: 0 };
    assert.equal(D.compute(d, palette).cells[4], near);
    d.simplify = 3;
    assert.equal(D.compute(d, palette).cells[4], white);
    assert.deepEqual(d.simplified, { removed: 1, count: 1 });
    d.pins = [near];
    assert.equal(D.compute(d, palette).cells[4], near);
});
