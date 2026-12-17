// Perceptual matching uses the same stable palette indices and -1 transparent samples as BeadGrid.
const BeadMatching = (() => {
    const linear = Float64Array.from({ length: 256 }, (_, n) => {
        const s = n / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    const f = (v) => v > (6 / 29) ** 3 ? Math.cbrt(v) : (841 / 108) * v + 4 / 29;
    function lab(pixel) {
        const r = linear[pixel >> 16], g = linear[(pixel >> 8) & 255], b = linear[pixel & 255];
        const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
        const y = f(0.2126729 * r + 0.7151522 * g + 0.0721750 * b);
        const z = f((0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883);
        const a = 500 * (x - y), blue = 200 * (y - z);
        return { l: 116 * y - 16, a, b: blue, c: Math.sqrt(a * a + blue * blue) };
    }

    // CIEDE2000 under reference conditions (kL = kC = kH = 1).
    // G. Sharma, W. Wu & E. Dalal, doi:10.1002/col.20070, equations 1–22.
    const rad = Math.PI / 180;
    const square = (x) => x * x;
    function chromaWeight(c) {
        const c7 = square(c * c * c) * c;
        return Math.sqrt(c7 / (c7 + 25 ** 7));
    }
    function hue(a, b) {
        const angle = Math.atan2(b, a) / rad;
        return angle < 0 ? 360 + angle : angle;
    }
    function deltaE(x, y) {
        const adjust = 1.5 - 0.5 * chromaWeight((x.c + y.c) / 2);
        const ax = adjust * x.a, ay = adjust * y.a;
        const cx = Math.sqrt(ax * ax + x.b * x.b), cy = Math.sqrt(ay * ay + y.b * y.b);
        const hx = hue(ax, x.b), hy = hue(ay, y.b);
        let dh = hy - hx, h = (hx + hy) / 2;
        if (cx * cy === 0) {
            h = hx + hy;
            dh = 0;
        } else if (Math.abs(dh) > 180) {
            dh += dh > 0 ? -360 : 360;
            h += h < 180 ? 180 : -180;
        }
        const c = (cx + cy) / 2, l2 = square((x.l + y.l) / 2 - 50);
        const t = 1 - 0.17 * Math.cos((h - 30) * rad) + 0.24 * Math.cos(2 * h * rad)
            + 0.32 * Math.cos((3 * h + 6) * rad) - 0.20 * Math.cos((4 * h - 63) * rad);
        const rotation = -2 * chromaWeight(c) * Math.sin(60 * rad * Math.exp(-square((h - 275) / 25)));
        const dl = (y.l - x.l) / (1 + 0.015 * l2 / Math.sqrt(20 + l2));
        const dc = (cy - cx) / (1 + 0.045 * c);
        const hueTerm = 2 * Math.sqrt(cx * cy) * Math.sin(dh * rad / 2) / (1 + 0.015 * c * t);
        return Math.sqrt(dl * dl + dc * dc + hueTerm * hueTerm + rotation * dc * hueTerm);
    }

    function paletteLab({ rgb: { r, g, b } }) {
        return lab((r << 16) | (g << 8) | b);
    }

    // Shortlist candidates with lightness, chroma and hue weights, then rank by ΔE00.
    // One lookup table per pass also avoids recalculating repeated colors in pixel art.
    function mapPixels(pixels, cells, labs, ids) {
        const cache = new Map();
        const n = Math.min(ids.length, 6);
        const candidates = new Uint16Array(n), scores = new Float64Array(n);
        for (let i = 0; i < pixels.length; i++) {
            const pixel = pixels[i];
            if (pixel < 0) continue;
            const hit = cache.get(pixel);
            if (hit !== undefined) {
                cells[i] = hit;
                continue;
            }
            const x = lab(pixel);
            let count = 0;
            for (let j = 0; j < ids.length; j++) {
                const y = labs[ids[j]];
                const c = (x.c + y.c) / 2;
                const dl = (x.l - y.l) / (1 + 0.015 * Math.abs((x.l + y.l) / 2 - 50));
                const dc = x.c - y.c;
                const dh2 = square(x.a - y.a) + square(x.b - y.b) - dc * dc;
                const score = dl * dl + square(dc / (1 + 0.045 * c)) + dh2 / square(1 + 0.015 * c);
                if (count === n && score >= scores[n - 1]) continue;
                let k = Math.min(count, n - 1);
                while (k && scores[k - 1] > score) {
                    candidates[k] = candidates[k - 1];
                    scores[k] = scores[k - 1];
                    k--;
                }
                scores[k] = score;
                candidates[k] = ids[j];
                if (count < n) count++;
                if (!score) break;
            }
            let winner = candidates[0], best = Infinity;
            for (let k = 0; k < count; k++) {
                const distance = deltaE(x, labs[candidates[k]]);
                if (distance < best) {
                    best = distance;
                    winner = candidates[k];
                    if (!best) break;
                }
            }
            cache.set(pixel, winner);
            cells[i] = winner;
        }
    }

    // Remove the color whose loss would increase the weighted error least. Re-evaluate
    // the nearest two survivors for each original sample group after every removal.
    function reduce(labs, ids, counts, limit, pins) {
        const n = ids.length;
        const cost = new Float64Array(n * n);
        for (let i = 0; i < n; i++) {
            for (let j = 0; j < i; j++) {
                const d = deltaE(labs[ids[i]], labs[ids[j]]);
                // Penalize large local shifts, even for a small accent.
                cost[i * n + j] = cost[j * n + i] = d * d;
            }
        }
        const active = ids.map((_, i) => i);
        const penalty = new Float64Array(n);
        while (active.length > limit) {
            penalty.fill(0);
            for (let i = 0; i < n; i++) {
                let first = Infinity, second = Infinity, winner;
                for (const j of active) {
                    const value = cost[i * n + j];
                    if (value < first) {
                        second = first;
                        first = value;
                        winner = j;
                    } else if (value < second) second = value;
                }
                penalty[winner] += counts[ids[i]] * (second - first);
            }
            let remove, least = Infinity;
            for (let i = active.length - 1; i >= 0; i--) {
                const j = active[i];
                if (!pins.has(ids[j]) && penalty[j] < least) {
                    remove = i;
                    least = penalty[j];
                }
            }
            active.splice(remove, 1);
        }
        return active.map((i) => ids[i]);
    }

    function match(pixels, palette, allowed, limit = 0, pins = []) {
        const ids = [...new Set(allowed)], fixed = new Set(pins);
        if (!ids.length || ids.some((id) => !palette[id])) throw Error('invalidPalette');
        if (!Number.isInteger(limit) || limit < 0 || limit >= palette.length) throw Error('invalidLimit');
        if ((limit && fixed.size > limit) || [...fixed].some((id) => !ids.includes(id))) throw Error('invalidPins');
        // A pinned code wins a tie between two codes with identical RGB values.
        const ordered = fixed.size ? ids.sort((a, b) => fixed.has(b) - fixed.has(a)) : ids;
        const labs = palette.map((entry) => entry && paletteLab(entry));
        const cells = new Uint16Array(pixels.length);
        mapPixels(pixels, cells, labs, ordered);
        if (limit && limit < ordered.length) {
            const counts = new Uint32Array(labs.length);
            for (const id of cells) counts[id]++;
            const used = ordered.filter((id) => counts[id] || fixed.has(id));
            if (used.length > limit) {
                const reduced = reduce(labs, used, counts, limit, fixed);
                mapPixels(pixels, cells, labs, reduced);
            }
        }
        return cells;
    }

    function compare(pixels, cells, palette) {
        const labs = palette.map((entry) => entry && paletteLab(entry));
        let count = 0, sum = 0, max = 0;
        for (let i = 0; i < pixels.length; i++) {
            if (pixels[i] < 0 || !cells[i]) continue;
            const d = deltaE(lab(pixels[i]), labs[cells[i]]);
            sum += d;
            max = Math.max(max, d);
            count++;
        }
        return { mean: count ? sum / count : 0, max };
    }

    function distanceFor(palette) {
        const labs = palette.map(entry => entry && paletteLab(entry));
        const cache = new Map();
        return (a, b) => {
            const key = Math.min(a, b) * palette.length + Math.max(a, b);
            if (!cache.has(key)) cache.set(key, deltaE(labs[a], labs[b]));
            return cache.get(key);
        };
    }

    return { match, compare, distanceFor };
})();
if (typeof module !== 'undefined') module.exports = BeadMatching;
