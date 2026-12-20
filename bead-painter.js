// Integer cell rasterizer shared by the offline page and the Node renderer.
// The parser validates all coordinates and charges the work budget before drawing.
const BeadPainter = (() => {
    const grid = typeof module === 'undefined' ? BeadGrid : require('./grid.js');

    function paint(w, h, layers) {
        if (!grid.valid(w, h)) throw Error('msg_grid_limit');
        const cells = new Uint16Array(w * h);
        const buf = new Uint16Array(cells.length);
        function span(y, l, r, ink) {
            if (l <= r) buf.fill(ink, y * w + l, y * w + r + 1);
        }
        function segment(a, b, ink) {
            grid.line(a, b, w, i => { buf[i] = ink; });
        }
        function polygon(xy, ink) {
            // Even/odd scanlines. Treat the upper endpoint of each edge as exclusive.
            const edges = [];
            let top = h, bottom = 0;
            for (let i = 0; i < xy.length; i += 2) {
                const j = (i + 2) % xy.length;
                const x = xy[i], y = xy[i + 1], u = xy[j], v = xy[j + 1];
                segment(y * w + x, v * w + u, ink);
                top = Math.min(top, y);
                bottom = Math.max(bottom, y);
                if (y !== v) edges.push({ x, y, v, slope: (u - x) / (v - y) });
            }
            const hits = [];
            for (let row = top; row < bottom; row++) {
                hits.length = 0;
                for (const e of edges) {
                    if ((e.y > row) !== (e.v > row)) hits.push(e.x + (row - e.y) * e.slope);
                }
                hits.sort((a,b) => a - b);
                for (let k = 0; k < hits.length; k += 2)
                    span(row, Math.ceil(hits[k]), Math.floor(hits[k + 1]), ink);
            }
        }
        function draw([op, ink, ...xy]) {
            const [l, t, r, b] = xy;
            switch (op) {
                case 'dots':
                case 'line':
                    for (let k = 0; k < xy.length; k += 2) {
                        const i = xy[k + 1] * w + xy[k];
                        if (op === 'line' && k) segment(xy[k - 1] * w + xy[k - 2], i, ink);
                        else buf[i] = ink;
                    }
                    break;
                case 'box':
                    for (let y = t; y <= b; y++) span(y, l, r, ink);
                    break;
                case 'oval': {
                    // Sample at cell centers, keeping both extreme rows for thin ovals.
                    const cx = (l + r) / 2, cy = (t + b) / 2;
                    for (let y = t; y <= b; y++) {
                        const dy = 2 * (y - cy) / (b - t + 1);
                        const dx = (r - l + 1) * Math.sqrt(1 - dy * dy) / 2;
                        const start = Math.abs(y - cy) <= 0.5 ? l : Math.min(Math.floor(cx), Math.ceil(cx - dx));
                        span(y, start, l + r - start, ink);
                    }
                    break;
                }
                case 'poly': polygon(xy, ink); break;
                default: throw Error('designFormat');
            }
        }

        for (const { ops, outline } of layers) {
            buf.fill(0);
            for (const op of ops) draw(op);
            // Outlines belong to the union of shapes, behind this layer only.
            for (let i = 0; i < buf.length; i++) {
                if (!buf[i]) continue;
                if (outline) {
                    for (const j of [i - 1, i + 1, i - w, i + w])
                        if (!buf[j]) cells[j] = outline;
                }
                cells[i] = buf[i];
            }
        }
        return cells;
    }
    return { paint };
})();
if (typeof module !== 'undefined') module.exports = BeadPainter;
