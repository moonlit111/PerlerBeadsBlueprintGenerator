const { test } = require('node:test');
const assert = require('node:assert/strict');
const G = require('../grid.js');
const I = require('../inspection.js');

test('connections use occupancy across colors, never cross row boundaries or fill holes', () => {
    const cells = Uint16Array.from([
        1, 2, 3, 0, 0, 7,
        2, 0, 1, 0, 0, 0,
        3, 4, 1, 0, 0, 0,
        0, 0, 0, 1, 2, 0,
    ]);
    const input = cells.slice();
    assert.deepEqual(I.inspect(cells, 6), {
        isolated: [5], diagonal: [14, 21], detached: [5, 21, 22], components: 3,
    });
    assert.deepEqual(cells, input);
    assert.deepEqual(I.inspect([0, 0, 1, 1, 0, 0], 3).isolated, [2, 3]);
    assert.deepEqual(I.inspect([1, 1, 0, 1, 1], 1).detached, [3, 4]);
});

test('mark only corner joins with no alternate path; handle empty, tiny, and large charts', () => {
    assert.deepEqual(I.inspect([0], 1), { isolated: [], diagonal: [], detached: [], components: 0 });
    assert.deepEqual(I.inspect([1], 1), { isolated: [0], diagonal: [], detached: [], components: 1 });
    assert.deepEqual(I.inspect([1, 0, 0, 1], 2).diagonal, [0, 3]);
    assert.deepEqual(I.inspect([1, 1, 1, 1, 0, 1, 1, 1, 0], 3).diagonal, []);
    assert.deepEqual(I.inspect(new Uint16Array(100_000).fill(1), 500),
        { isolated: [], diagonal: [], detached: [], components: 1 });
    assert.throws(() => I.inspect([1, 2, 3], 2), /msg_invalid_grid/);
});

function raster(width, height, pixel) {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const c = pixel(x, y);
            if (c >= 0) data.set([c >> 16, (c >> 8) & 255, c & 255, 255], 4 * (y * width + x));
        }
    }
    return { width, height, data };
}

test('regular pixel art with offsets, half-pixel rounding and transparent holes is unchanged', () => {
    for (const dx of [1, 2, 3, 5.5, 13]) {
        const g = { cols: 6, rows: 6, dx, dy: dx, ox: 2, oy: 1 };
        const src = raster(6 * dx + 2, 6 * dx + 1, (x, y) => {
            const col = Math.floor((x - 1.5) / dx), row = Math.floor((y - 0.5) / dx);
            if (col === 2 && row === 2) return -1;
            return (col + row) % 2 ? 0xffffff : 0;
        });
        for (const method of ['dominant', 'center', 'average']) {
            const result = I.sample(src, g, method, true);
            assert.equal(result.shifted, 0);
            assert.deepEqual(result.pixels, G.sample(src, g, method));
        }
    }
});

test('correct local drift in one row without disturbing the same grid line in another row', () => {
    const g = { cols: 4, rows: 2, dx: 10, dy: 10, ox: 0, oy: 0 };
    const src = raster(40, 20, (x, y) => {
        const inset = y < 10 ? 4 : 0;
        if (x < 10 + inset || x >= 20 - inset) return 0xffffff;
        return -1;
    });
    const report = I.sample(src, g, 'dominant');
    assert.deepEqual(report.pixels, G.sample(src, g, 'dominant'));
    assert.equal(report.pixels[1], 0xffffff);
    assert.equal(report.shifted, 3);
    assert.deepEqual([...report.drift], [1, 1, 1, 0, 0, 0, 0, 0]);
    for (const method of ['dominant', 'average', 'center']) {
        const fixed = I.sample(src, g, method, true);
        assert.deepEqual(fixed.drift, report.drift);
        assert.deepEqual([...fixed.pixels], [0xffffff, -1, 0xffffff, 0xffffff, 0xffffff, -1, 0xffffff, 0xffffff]);
    }
});

test('horizontal displacement is local to the affected column; ignore invisible RGB and diffuse gradients', () => {
    const g = { cols: 2, rows: 3, dx: 7, dy: 12, ox: 1, oy: 2 };
    const src = raster(15, 38, (x, y) => {
        const inset = x >= 8 ? 4 : 0;
        return y < 14 + inset || y >= 26 - inset ? 0x303030 : 0x70ff00;
    });
    const fixed = I.sample(src, g, 'average', true);
    assert.deepEqual([...fixed.drift], [0, 1, 0, 1, 0, 1]);
    assert.deepEqual([...fixed.pixels], [0x303030, 0x303030, 0x70ff00, 0x70ff00, 0x303030, 0x303030]);
    for (let i = 3; i < src.data.length; i += 4) src.data[i] = 0;
    assert.equal(I.sample(src, g, 'average').shifted, 0);
    const gradient = raster(15, 38, (x) => x * 16);
    assert.equal(I.sample(gradient, g, 'average').shifted, 0);
});
