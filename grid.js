// Image-space detection and discrete bead transforms. Independent of DOM and Canvas.
const BeadGrid = (() => {
    const valid = (w, h) => [w, h].every((n) => Number.isInteger(n) && n > 0 && n <= 2000) && w * h <= 100000;

    // Project color and alpha edges onto each axis. A good pitch puts strong
    // transitions at the same phase, even when neighbouring pixels are identical.
    function detect({ width: w, height: h, data }, chart = false) {
        const xs = new Float64Array(w),
            ys = new Float64Array(h);
        const vertical = new Uint32Array(w),
            horizontal = new Uint32Array(h);
        function edge(i, j) {
            const a = data[i + 3],
                b = data[j + 3];
            const d = Math.max(
                Math.abs(a - b),
                (Math.min(a, b) / 255) *
                    Math.max(
                        Math.abs(data[i] - data[j]),
                        Math.abs(data[i + 1] - data[j + 1]),
                        Math.abs(data[i + 2] - data[j + 2])
                    )
            );
            return d > 5 ? Math.sqrt(d - 5) : 0;
        }
        for (let y = 0, i = 0; y < h; y++)
            for (let x = 0; x < w; x++, i += 4) {
                const a = x && edge(i, i - 4),
                    b = y && edge(i, i - w * 4);
                xs[x] += a;
                ys[y] += b;
                if (chart) {
                    if (a) vertical[x]++;
                    if (b) horizontal[y]++;
                }
            }
        let overLimit;
        if (chart) {
            const a = fitLines(vertical, h),
                b = fitLines(horizontal, w);
            if (a && b && valid(a.count, b.count)) {
                const grid = { cols: a.count, rows: b.count, dx: a.pitch, dy: b.pitch, ox: a.start, oy: b.start };
                return { confidence: Math.round(95 * Math.min(a.ratio, b.ratio)), candidates: [grid] };
            }
            if (a && b) overLimit = { cols: a.count, rows: b.count };
        }
        const axes = [xs, ys].map(fitAxis);
        // Bilinear scaling spreads each edge across the whole cell. The slope
        // changes at cell centers, half a pitch away from the original edge.
        if (!chart && axes.some((a) => !a.length || a[0].score < 0.55)) {
            const bends = [new Float64Array(w), new Float64Array(h)];
            function bend(i, step) {
                let v = Math.abs(2 * data[i + 3] - data[i + 3 - step] - data[i + 3 + step]);
                for (let k = i; k < i + 3; k++) {
                    const a = data[k - step] * data[i + 3 - step],
                        b = data[k] * data[i + 3],
                        c = data[k + step] * data[i + 3 + step];
                    v = Math.max(v, Math.abs(a - 2 * b + c) / 255);
                }
                return v > 3 ? v - 3 : 0;
            }
            for (let y = 1; y < h - 1; y++)
                for (let x = 1; x < w - 1; x++) {
                    const i = 4 * (y * w + x);
                    bends[0][x] += bend(i, 4);
                    bends[1][y] += bend(i, 4 * w);
                }
            bends.forEach((profile, i) => {
                if (axes[i][0]?.score >= 0.55) return;
                const best = fitAxis(profile)[0];
                if (!best || best.pitch < 3 || best.score < 0.5) return;
                const p = best.pitch;
                let offset = (best.offset + 0.5 + p / 2) % p;
                if (Math.min(offset, p - offset) < 0.65) offset = 0;
                axes[i] = [{ pitch: p, offset, score: Math.min(0.86, best.score + 0.06) }];
            });
        }
        let [x, y] = axes.map((a) => a[0]);
        const small = valid(w, h) && Math.max(w, h) <= 256;
        // One-dimensional stripes carry no evidence about the other axis.
        const missing = !x || !y;
        x = x || (y && { ...y, offset: 0 }) || { pitch: 1, offset: 0, score: 0 };
        y = y || { ...x, offset: 0 };
        const confidence = missing ? 0 : Math.round(100 * Math.min(x.score, y.score));
        const candidates = [];
        function add(dx, dy, ox = 0, oy = 0, primary = false) {
            const cols = Math.floor((w - ox) / dx + 0.02),
                rows = Math.floor((h - oy) / dy + 0.02);
            if (!valid(cols, rows)) {
                if (primary && cols > 0 && rows > 0) overLimit ??= { cols, rows };
                return;
            }
            if (candidates.some((g) => g.cols === cols && g.rows === rows)) return;
            candidates.push({ cols, rows, dx, dy, ox, oy });
        }
        if (confidence >= 55 || (missing && (axes[0].length || axes[1].length)))
            add(x.pitch, y.pitch, x.offset, y.offset, confidence >= 55);
        // A fallback size must never inherit the score of a discarded pitch.
        const score = candidates.length && !overLimit ? confidence : 0;
        if (small) add(1, 1);
        if (!candidates.length) {
            const scale = Math.max(1, Math.max(w, h) / 64);
            add(w / Math.max(1, Math.round(w / scale)), h / Math.max(1, Math.round(h / scale)));
        }
        if (confidence >= 55) {
            for (const f of [2, 0.5])
                if (Math.min(x.pitch, y.pitch) * f >= 1) add(x.pitch * f, y.pitch * f, x.offset, y.offset);
        }
        if (!small && valid(w,h)) add(1, 1);
        return { confidence: score, candidates: candidates.slice(0, 3), overLimit };
    }

    // Chart grid lines span most of the picture, with gaps at intersections. Collapse
    // both sides of each line and fit the longest regularly spaced run.
    function fitLines(profile, span) {
        const points = [];
        const cutoff = Math.max(span * 0.32, Math.max(...profile) * 0.62);
        for (let i = 1; i < profile.length; i++) {
            if (profile[i] < cutoff) continue;
            const start = i;
            while (i + 1 < profile.length && profile[i + 1] >= cutoff && i - start < 4) i++;
            points.push((start + i) / 2);
        }
        if (points.length < 4 || points.length > 1500) return null;
        const votes = new Map();
        for (let j = 1; j < points.length; j++) {
            const step = Math.round(points[j] - points[j - 1]);
            if (step >= 5) votes.set(step, (votes.get(step) || 0) + 1);
        }
        let best = null;
        for (const [pitch] of [...votes].sort((a, b) => b[1] - a[1]).slice(0, 4)) {
            for (let i = 0; i < points.length - 3; i++) {
                const start = points[i];
                let hits = 1,
                    last = 0;
                for (let j = i + 1; j < points.length; j++) {
                    const diff = points[j] - start,
                        n = Math.round(diff / pitch);
                    if (n - last > 2) break;
                    if (n <= last || Math.abs(diff - n * pitch) > 1.55) continue;
                    hits++;
                    last = n;
                    const ratio = hits / (n + 1);
                    if (hits >= 4 && ratio >= 0.8 && (!best || hits > best.hits))
                        best = { hits, ratio, start, count: n, pitch: diff / n };
                }
            }
        }
        return best;
    }

    function fitAxis(profile) {
        const len = profile.length,
            max = Math.max(...profile);
        if (!max) return [];
        const points = [];
        let mass = 0;
        for (let i = 1; i < len; i++) {
            const weight = profile[i];
            if (weight > max * 0.018) {
                points.push([i, weight]);
                mass += weight;
            }
        }
        if (points.length < 2) return [];
        const tested = new Set(),
            ranked = [];
        function score(p) {
            if (p < 1.95 || p > len / 2 || tested.has(p)) return;
            tested.add(p);
            const step = (2 * Math.PI) / p;
            let re = 0,
                im = 0;
            for (const [at, weight] of points) {
                re += weight * Math.cos(at * step);
                im += weight * Math.sin(at * step);
            }
            const strength = Math.hypot(re, im) / mass;
            if (strength < 0.37) return;
            let offset = Math.atan2(im, re) / step;
            if (offset < 0) offset += p;
            if (Math.min(offset, p - offset) < 0.48) offset = 0;
            else offset = Math.round(offset * 100) / 100;
            const coverage = Math.min(1, points.length / 4);
            const quality = strength * coverage;
            ranked.push({ pitch: p, offset, score: quality, rank: quality + 0.035 * Math.log2(p) });
        }
        // Include native integer scaling and resizes that fit a whole number of cells.
        for (let p = 2; p <= Math.min(1024, len / 2); p++) score(p);
        for (let count = 3; count <= Math.min(600, len / 2); count++) score(len / count);
        return ranked.sort((a, b) => b.rank - a.rank);
    }

    function sample(image, grid, method) {
        const { data, width, height } = image;
        const { cols, rows, ox, oy, dx, dy } = grid;
        if (!valid(cols, rows) || ![ox, oy, dx, dy].every(Number.isFinite) || dx <= 0 || dy <= 0)
            throw Error('msg_invalid_grid');
        const pixels = new Int32Array(cols * rows).fill(-1);
        const counts = new Map(),
            inset = method === 'center' ? 0.26 : method === 'chart' ? 0.1 : 0;
        for (let y = 0; y < rows; y++)
            for (let x = 0; x < cols; x++) {
                const left = ox + dx * x,
                    top = oy + dy * y;
                const firstX = Math.max(0, Math.floor(left + dx * inset)),
                    firstY = Math.max(0, Math.floor(top + dy * inset));
                const endX = Math.min(width, Math.ceil(left + dx * (1 - inset))),
                    endY = Math.min(height, Math.ceil(top + dy * (1 - inset)));
                if (firstX >= endX || firstY >= endY) continue;
                const step = Math.max(1, Math.floor(Math.sqrt((endX - firstX) * (endY - firstY)) / 32));
                let red = 0,
                    green = 0,
                    blue = 0,
                    opaque = 0,
                    total = 0,
                    mode = -1,
                    best = 0;
                counts.clear();
                for (let v = firstY; v < endY; v += step)
                    for (let u = firstX; u < endX; u += step) {
                        const i = 4 * (v * width + u);
                        total++;
                        if (data[i + 3] < 100) continue;
                        opaque++;
                        const r = data[i],
                            g = data[i + 1],
                            b = data[i + 2];
                        red += r;
                        green += g;
                        blue += b;
                        if (method === 'average') continue;
                        const color = (r << 16) | (g << 8) | b,
                            n = (counts.get(color) || 0) + 1;
                        counts.set(color, n);
                        if (n > best) {
                            mode = color;
                            best = n;
                        }
                    }
                if (opaque && opaque >= total / 2)
                    pixels[y * cols + x] = best
                        ? mode
                        : (Math.round(red / opaque) << 16) |
                          (Math.round(green / opaque) << 8) |
                          Math.round(blue / opaque);
            }
        return pixels;
    }

    function resize(pixels, source, w, h) {
        if (!valid(w, h)) throw Error('msg_grid_limit');
        const { cols, rows } = source;
        if (w === cols && h === rows) return pixels;
        return Int32Array.from(
            { length: w * h },
            (_, i) =>
                pixels[
                    Math.floor(((Math.floor(i / w) + 0.5) * rows) / h) * cols +
                        Math.floor((((i % w) + 0.5) * cols) / w)
                ]
        );
    }

    // Index 0 is empty. Palette indices stay stable across brands and export.
    function match(pixels, palette, allowed, maxColors = 0, pins = []) {
        const result = new Uint16Array(pixels.length);
        function mapColors(ids) {
            // Keep the inner loop contiguous and preserve palette order for equal distances.
            const rgb = new Uint8Array(ids.length * 3);
            ids.forEach((id, i) => {
                const { r, g, b } = palette[id].rgb;
                rgb.set([r, g, b], i * 3);
            });
            const cache = new Map();
            for (let i = 0; i < pixels.length; i++) {
                const pixel = pixels[i];
                if (pixel < 0) continue;
                const cached = cache.get(pixel);
                if (cached !== undefined) {
                    result[i] = cached;
                    continue;
                }
                const r = pixel >> 16, g = (pixel >> 8) & 255, b = pixel & 255;
                let best = Infinity, winner = 0;
                for (let j = 0; j < rgb.length; j += 3) {
                    const dr = rgb[j] - r, dg = rgb[j + 1] - g, db = rgb[j + 2] - b;
                    const distance = dr * dr + dg * dg + db * db;
                    if (distance < best) {
                        best = distance;
                        winner = ids[j / 3];
                        if (!best) break;
                    }
                }
                result[i] = winner;
                cache.set(pixel, winner);
            }
        }
        const fixed = new Set(pins);
        if ((maxColors && fixed.size > maxColors) || pins.some((id) => !allowed.includes(id)))
            throw Error('invalidPins');
        mapColors(fixed.size ? [...fixed, ...allowed.filter((id) => !fixed.has(id))] : allowed);
        if (maxColors > 0 && maxColors < allowed.length) {
            const ranked = stats(result).map(([id]) => id).filter((id) => !fixed.has(id));
            if (ranked.length + fixed.size > maxColors) mapColors([...fixed, ...ranked.slice(0, maxColors - fixed.size)]);
        }
        return result;
    }

    function stats(cells) {
        const counts = new Map();
        for (const id of cells) if (id) counts.set(id, (counts.get(id) || 0) + 1);
        return [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    }

    function flood(cells, w, seeds, accept) {
        const seen = new Uint8Array(cells.length),
            queue = [];
        function add(i) {
            if (!seen[i] && accept(cells[i], i)) {
                seen[i] = 1;
                queue.push(i);
            }
        }
        seeds.forEach(add);
        for (let j = 0; j < queue.length; j++) {
            const i = queue[j];
            if (i % w) add(i - 1);
            if (i % w < w - 1) add(i + 1);
            if (i >= w) add(i - w);
            if (i + w < cells.length) add(i + w);
        }
        return queue;
    }

    function clearBorder(cells, w) {
        const border = [];
        for (let i = 0; i < cells.length; i++)
            if (i < w || i >= cells.length - w || i % w === 0 || i % w === w - 1) border.push(i);
        const counts = stats(border.map((i) => cells[i]));
        if (!counts.length || counts[0][1] < border.length * 0.3) return 0;
        const target = counts[0][0],
            area = flood(cells, w, border, (id) => id === target);
        for (const i of area) cells[i] = 0;
        return area.length;
    }

    function merge(cells, w, palette, threshold, locked) {
        const visited = new Uint8Array(cells.length);
        for (let i = 0; i < cells.length; i++) {
            const base = cells[i];
            if (!base || visited[i] || locked[i]) continue;
            const c = palette[base].rgb;
            const region = [i],
                counts = new Map();
            visited[i] = 1;
            function check(j) {
                if (!cells[j] || locked[j] || visited[j]) return;
                const d = palette[cells[j]].rgb;
                if ((d.r - c.r) ** 2 + (d.g - c.g) ** 2 + (d.b - c.b) ** 2 <= threshold ** 2) {
                    region.push(j);
                    visited[j] = 1;
                }
            }
            let winner = base;
            for (let n = 0; n < region.length; n++) {
                const k = region[n],
                    id = cells[k];
                counts.set(id, (counts.get(id) || 0) + 1);
                if (counts.get(id) > (counts.get(winner) || 0)) winner = id;
                if (k % w) check(k - 1);
                if (k % w < w - 1) check(k + 1);
                check(k - w);
                check(k + w);
            }
            for (const k of region) cells[k] = winner;
        }
    }

    function line(a, b, w, paint) {
        const x = a % w,
            y = Math.floor(a / w),
            dx = (b % w) - x,
            dy = Math.floor(b / w) - y;
        const n = Math.max(1, Math.abs(dx), Math.abs(dy));
        for (let i = 0; i <= n; i++) paint(Math.round(y + (dy * i) / n) * w + Math.round(x + (dx * i) / n));
    }

    function boards(w, h, size) {
        if (!valid(w, h) || !Number.isInteger(size) || size < 1) throw Error('msg_invalid_grid');
        const parts = [];
        for (let y = 0; y < h; y += size)
            for (let x = 0; x < w; x += size)
                parts.push({ x, y, w: Math.min(size, w - x), h: Math.min(size, h - y) });
        return parts;
    }

    // A read-only view for rendering and statistics. Its coordinates are global.
    function part({ name, brand, w: stride, cells }, { x, y, w, h }) {
        const region = new Uint16Array(w * h);
        for (let j = 0; j < h; j++) {
            const start = (j + y) * stride + x;
            region.set(cells.subarray(start, start + w), j * w);
        }
        return { name, brand, x, y, w, h, cells: region };
    }

    // A blob worker also works when the application is opened directly on file://.
    // Only the local detector functions form the script. Pixels travel as data.
    function detectorWorker() {
        const source = [
            'const valid = ' + valid.toString() + ';',
            fitLines.toString(), fitAxis.toString(), detect.toString(),
            'self.onmessage = ({data: {image, chart}}) => {',
            '    const result = detect(image, chart);',
            '    self.postMessage({image, result}, [image.data.buffer]);',
            '};',
        ].join('\n');
        const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
        try {
            return new Worker(url);
        } finally {
            URL.revokeObjectURL(url);
        }
    }
    return { valid, detect, detectorWorker, sample, resize, match, stats, flood, clearBorder, merge, line, boards, part };
})();
if (typeof module !== 'undefined') module.exports = BeadGrid;
