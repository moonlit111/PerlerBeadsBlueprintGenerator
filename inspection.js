// Physical connections only depend on occupancy. A white bead is still solid.
const BeadInspection = (() => {
    const grid = typeof module === 'undefined' ? BeadGrid : require('./grid.js');

    function inspect(cells, w) {
        const n = cells.length;
        if (!grid.valid(w, n / w)) throw Error('msg_invalid_grid');
        const labels = new Uint32Array(n), queue = new Uint32Array(n);
        let components = 0, largest = 0, largestSize = 0, size;
        function add(i) {
            if (cells[i] && !labels[i]) {
                labels[i] = components;
                queue[size++] = i;
            }
        }
        for (let start = 0; start < n; start++) {
            if (!cells[start] || labels[start]) continue;
            components++;
            size = 0;
            add(start);
            for (let j = 0; j < size; j++) {
                const i = queue[j];
                if (i % w) add(i - 1);
                if (i % w < w - 1) add(i + 1);
                if (i >= w) add(i - w);
                if (i + w < n) add(i + w);
            }
            if (size > largestSize) {
                largestSize = size;
                largest = components;
            }
        }

        const isolated = [], diagonal = [], detached = [];
        for (let i = 0; i < n; i++) {
            const id = labels[i];
            if (!id) continue;
            if (id !== largest) detached.push(i);
            const left = i % w > 0, right = i % w < w - 1;
            // A corner is only a weak connection if there is no edge path around it.
            const a = left && labels[i - w - 1], b = right && labels[i - w + 1],
                c = left && labels[i + w - 1], d = right && labels[i + w + 1];
            if ((a && a !== id) || (b && b !== id) || (c && c !== id) || (d && d !== id))
                diagonal.push(i);
            else if (!(left && labels[i - 1]) && !(right && labels[i + 1]) && !labels[i - w] && !labels[i + w])
                isolated.push(i);
        }
        return { isolated, diagonal, detached, components };
    }

    // Inspect each shared cell edge locally. Adjacent rows may be stretched
    // differently. Keep the nominal edge when the evidence is weak or diffuse.
    function edges({ width, height, data }, { cols, rows, dx, dy, ox, oy }, vertical, drift, correct) {
        const count = vertical ? cols : rows, runs = vertical ? rows : cols;
        const pitch = vertical ? dx : dy, span = vertical ? dy : dx;
        if (pitch < 3 || count < 2) return null;
        const origin = vertical ? ox : oy, across = vertical ? oy : ox;
        const length = vertical ? width : height, depth = vertical ? height : width;
        const step = vertical ? 4 : width * 4, stride = vertical ? width * 4 : 4;
        const nextCell = vertical ? 1 : cols, nextRun = vertical ? cols : 1;
        const positions = correct ? new Int32Array(drift.length) : null;
        for (let run = 0; run < runs; run++) {
            // Probe a narrow strip across the middle, away from intersecting edges.
            const center = Math.floor(across + (run + 0.5) * span);
            if (center < 0 || center >= depth) continue;
            const radius = Math.floor(span * 0.21);
            const first = Math.max(0, center - radius), end = Math.min(depth - 1, center + radius);
            const jump = Math.max(1, Math.ceil((end - first) / 6));
            const probes = 1 + Math.floor((end - first) / jump);
            for (let line = 1; line < count; line++) {
                const expected = origin + line * pitch;
                const lo = Math.max(1, Math.ceil(expected - 0.45 * pitch));
                const hi = Math.min(length - 1, Math.floor(expected + 0.45 * pitch));
                let best = 0, peak = 0, sum = 0;
                for (let k = lo; k <= hi; k++) {
                    let score = 0, hits = 0;
                    for (let q = first; q <= end; q += jump) {
                        const i = k * step + q * stride, j = i - step;
                        const a = data[i + 3], b = data[j + 3];
                        if (a < 100 && b < 100) continue;
                        const delta = Math.max(Math.abs(a - b), Math.min(a, b) / 255 * Math.max(
                            Math.abs(data[i] - data[j]), Math.abs(data[i + 1] - data[j + 1]),
                            Math.abs(data[i + 2] - data[j + 2])
                        ));
                        if (delta < 10) continue;
                        score += Math.min(96, delta);
                        hits++;
                    }
                    sum += score;
                    if (hits > probes / 2 && score > peak) {
                        peak = score;
                        best = k;
                    }
                }
                // Do not interpret fractional scaling's half-pixel rounding as drift.
                if (!peak || peak <= sum * 0.5 || Math.abs(best - expected) < Math.max(0.75, 0.08 * pitch))
                    continue;
                const i = run * nextRun + (line - 1) * nextCell;
                drift[i] = drift[i + nextCell] = 1;
                if (positions) positions[i] = best;
            }
        }
        return positions;
    }

    function sample(image, g, method, correct = false) {
        const pixels = grid.sample(image, g, method);
        const { cols, dx, dy, ox, oy } = g;
        const drift = new Uint8Array(pixels.length);
        const right = edges(image, g, true, drift, correct);
        const bottom = edges(image, g, false, drift, correct);
        const cell = { cols: 1, rows: 1 };
        let shifted = 0;
        for (let i = 0; i < pixels.length; i++) {
            if (!drift[i]) continue;
            shifted++;
            if (!correct) continue;
            const x = i % cols, y = Math.floor(i / cols);
            cell.ox = (x && right?.[i - 1]) || ox + x * dx;
            cell.oy = (y && bottom?.[i - cols]) || oy + y * dy;
            cell.dx = (right?.[i] || ox + (x + 1) * dx) - cell.ox;
            cell.dy = (bottom?.[i] || oy + (y + 1) * dy) - cell.oy;
            pixels[i] = grid.sample(image, cell, method)[0];
        }
        return { pixels, drift, shifted };
    }
    return { inspect, sample };
})();
if (typeof module !== 'undefined') module.exports = BeadInspection;
