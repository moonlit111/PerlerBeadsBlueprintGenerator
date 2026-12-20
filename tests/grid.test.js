const { test } = require('node:test');
const assert = require('node:assert/strict');
const G = require('../grid.js');

function raster(cols, rows, dx, dy, ox = 0, oy = 0) {
    const width = cols * dx + ox,
        height = rows * dy + oy;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = oy; y < height; y++)
        for (let x = ox; x < width; x++) {
            const u = Math.floor((x - ox) / dx),
                v = Math.floor((y - oy) / dy);
            if (u === 2 && v === 2) continue;
            data.set([(u * 21) % 256, (v * 23) % 256, (u * v) % 256, 255], 4 * (y * width + x));
        }
    return { width, height, data };
}
for (const [cols, rows, dx, dy, ox, oy] of [
    [16, 16, 2, 2, 0, 0],
    [32, 32, 5, 5, 0, 0],
    [64, 64, 8, 8, 0, 0],
    [33, 19, 7, 4, 3, 2],
]) {
    test('pixel grid ' + cols + ' × ' + rows + ' at ' + dx + ' × ' + dy, () => {
        const src = raster(cols, rows, dx, dy, ox, oy);
        const {
            confidence,
            candidates: [grid],
        } = G.detect(src);
        assert.ok(confidence >= 90);
        assert.deepEqual(grid, { cols, rows, dx, dy, ox, oy });
        const pixels = G.sample(src, grid, 'dominant');
        assert.equal(pixels[cols * 2 + 2], -1);
        assert.equal(pixels[0], 0);
        assert.equal(pixels[cols + 1], 0x151701);
        assert.equal(G.resize(pixels, grid, 6, 8).length, 48);
    });
}
test('a grid above 100,000 cells cannot lend its high confidence to a smaller fallback', () => {
    const result = G.detect(raster(320, 320, 2, 2));
    assert.deepEqual(result.overLimit, {cols:320, rows:320});
    assert.equal(result.confidence, 0);
    assert.ok(result.candidates.length && result.candidates.every(g => G.valid(g.cols, g.rows)));
    const native = G.detect(raster(300, 300, 1, 1));
    assert.ok(native.candidates.some(g => g.cols === 300 && g.rows === 300));
});
test('flat and one-axis images need review', () => {
    const src = raster(15, 1, 12, 120);
    const result = G.detect(src);
    assert.equal(result.confidence, 0);
    assert.equal(result.candidates[0].cols, 15);
    src.data.fill(0);
    assert.equal(G.detect(src).confidence, 0);
});
test('chart ignores outside margins and center marks', () => {
    const width = 165,
        height = 132,
        data = new Uint8ClampedArray(width * height * 4).fill(255);
    for (let y = 12; y <= 112; y++)
        for (let x = 20; x <= 140; x++) {
            if ((x - 20) % 10 === 0 || (y - 12) % 10 === 0 || (x % 10 === 5 && y % 10 === 7))
                data.set([0, 0, 0, 255], (y * width + x) * 4);
        }
    const src = { width, height, data };
    const grid = G.detect(src, true).candidates[0];
    assert.equal(grid.cols, 12);
    assert.equal(grid.rows, 10);
    assert.ok(G.sample(src, grid, 'chart').every((n) => n === 0xffffff));
});
test('border cleanup preserves the enclosed color', () => {
    const cells = Uint16Array.from([1, 1, 1, 1, 1, 1, 2, 2, 2, 1, 1, 2, 1, 2, 1, 1, 2, 2, 2, 1, 1, 1, 1, 1, 1]);
    assert.equal(G.clearBorder(cells, 5), 16);
    assert.equal(cells[12], 1);
    assert.deepEqual(G.stats(cells), [
        [2, 8],
        [1, 1],
    ]);
});
test('a merge respects manual cells, and a color cap preserves transparency', () => {
    const palette = [null, { rgb: { r: 1, g: 2, b: 3 } }, { rgb: { r: 2, g: 2, b: 3 } }];
    const cells = Uint16Array.from([1, 2, 1, 1, 2]);
    G.merge(cells, 5, palette, 20, Uint8Array.from([0, 0, 0, 0, 1]));
    assert.deepEqual([...cells], [1, 1, 1, 1, 2]);
    assert.deepEqual([...G.match([0x010203, 0x020203, 0x010203, -1], palette, [1, 2], 1)], [1, 1, 1, 0]);
});
test('limits apply before allocation and board partition includes partial edges', () => {
    assert.ok(G.valid(2000, 50));
    for (const dims of [
        [0, 2],
        [2.5, 1],
        [1, Infinity],
        [2001, 1],
        [2000, 51],
    ])
        assert.equal(G.valid(...dims), false);
    assert.throws(() => G.resize([0], { cols: 1, rows: 1 }, 1000, 1000));
    assert.throws(() => G.boards(29, 29, 0));
    const parts = G.boards(45, 30, 29);
    assert.equal(parts.length, 4);
    assert.equal(
        parts.reduce((sum, b) => sum + b.w * b.h, 0),
        1350
    );
    assert.deepEqual(parts.at(-1), { x: 29, y: 29, w: 16, h: 1 });
});
test('a fast brush drag covers a continuous line and fill stops at row boundaries', () => {
    const touched = new Set();
    G.line(0, 9, 10, (i) => touched.add(i));
    assert.equal(touched.size, 10);
    assert.deepEqual(
        G.flood([0, 0, 1, 1, 0, 0], 3, [2], (id) => id === 1),
        [2]
    );
});

test('bilinear edges reveal the original centers at fractional scale', () => {
    const width = 204,
        height = 170,
        step = 8.5,
        data = new Uint8ClampedArray(width * height * 4);
    function wave(pos) {
        const z = (pos + 0.5) / step - 0.5;
        return 255 * Math.abs(z - 2 * Math.round(z / 2));
    }
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) data.set([wave(x), wave(y), 64, 255], (width * y + x) * 4);
    const result = G.detect({ width, height, data });
    assert.ok(result.confidence >= 55);
    assert.deepEqual(result.candidates[0], { cols: 24, rows: 20, dx: step, dy: step, ox: 0, oy: 0 });
});

test('matching keeps the first allowed color on ties and the most frequent colors under a cap', () => {
    const palette = [null, 1, 3, 5].map((r) => r && { rgb: { r, g: 0, b: 0 } });
    const pixels = Int32Array.from([2, 2, 1, 3, 5, 5, -1], (n) => n << 16);
    assert.deepEqual([...G.match(pixels, palette, [2, 1, 3])], [2, 2, 1, 2, 3, 3, 0]);
    assert.deepEqual([...G.match(pixels, palette, [2, 1, 3], 2)], [2, 2, 2, 2, 3, 3, 0]);
});

test('offset sampling clips empty cells and preserves transparent regions', () => {
    const data = Uint8ClampedArray.from([0, 0, 0, 0, 255, 0, 0, 255]);
    const grid = { cols: 4, rows: 1, dx: 1, dy: 1, ox: -1, oy: 0 };
    for (const method of ['average', 'center', 'dominant', 'chart']) {
        assert.deepEqual([...G.sample({ data, width: 2, height: 1 }, grid, method)], [-1, -1, 0xff0000, -1]);
    }
});
