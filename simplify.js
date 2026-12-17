// Plan against an immutable grid. Only retained colors can be destinations.
const BeadSimplify = (() => {
    const grid = typeof module === 'undefined' ? BeadGrid : require('./grid.js');
    const matching = typeof module === 'undefined' ? BeadMatching : require('./matching.js');

    function neighbors(i, w, length, visit) {
        if (i % w) visit(i - 1);
        if (i % w < w - 1) visit(i + 1);
        if (i >= w) visit(i - w);
        if (i + w < length) visit(i + w);
    }

    function plan(p, palette, limit, local = false, destinations = null) {
        const { cells, w, h, size, locked } = p;
        const fixed = new Set(p.config?.pins);
        const completed = new Set(Object.values(p.doneColors).flat());
        for (let i = 0; i < cells.length; i++) if (locked[i]) fixed.add(cells[i]);
        if (p.done.length) {
            const boards = grid.boards(w, h, size);
            for (const index of p.done) for (const id of grid.part(p, boards[index]).cells) completed.add(id);
        }
        const allowed = new Set(p.allowed);
        for (const id of completed) {
            fixed.add(id);
            allowed.delete(id);
        }
        const counts = grid.stats(cells);
        const distance = matching.distanceFor(palette);
        const cap = limit <= 2 ? 2 : limit <= 3 ? 4 : 8;
        const rows = [];
        function suggest(id, indices, targets) {
            let to, delta = Infinity;
            if (!fixed.has(id)) for (const target of targets) {
                if (target === id || !allowed.has(target)) continue;
                const d = distance(id, target);
                if (d < delta) { to = target; delta = d; }
            }
            // Keep small highlights if replacing them erases a contrasting edge.
            let detail = false;
            if (to) for (const i of indices) neighbors(i, w, cells.length, j => {
                const near = cells[j];
                if (!near || near === id) return;
                const before = distance(id, near);
                if (before >= 6 && distance(to, near) < before * 0.5) detail = true;
            });
            rows.push({ id, indices, to, delta, detail, selected: !!to && !detail && delta <= cap });
        }

        if (!local) {
            const targets = counts.filter(([id, n]) => n > limit || fixed.has(id)).map(([id]) => id);
            // If all colors are rare, retain the most frequent allowed shade as an anchor.
            if (!targets.some(id => allowed.has(id))) {
                const anchor = counts.find(([id]) => allowed.has(id));
                if (anchor) targets.push(anchor[0]);
            }
            if (destinations) destinations.push(...targets.filter(id => allowed.has(id)));
            const positions = new Map(counts.filter(([, n]) => n <= limit).map(([id]) => [id, []]));
            for (let i = 0; i < cells.length; i++) positions.get(cells[i])?.push(i);
            for (const [id, indices] of positions) suggest(id, indices, targets);
        } else {
            // Group tiny four-connected regions by source and stable adjacent destination.
            const seen = new Uint8Array(cells.length), stable = new Uint8Array(cells.length);
            const small = [];
            for (let i = 0; i < cells.length; i++) {
                if (!cells[i] || seen[i]) continue;
                const region = [i];
                seen[i] = 1;
                for (const k of region) neighbors(k, w, cells.length, j => {
                    if (!seen[j] && cells[j] === cells[i]) { seen[j] = 1; region.push(j); }
                });
                if (region.length > limit || fixed.has(cells[i])) {
                    for (const k of region) stable[k] = 1;
                } else small.push(region);
            }
            const groups = new Map();
            for (const region of small) {
                const id = cells[region[0]], border = [];
                for (const i of region) neighbors(i, w, cells.length, j => {
                    if (stable[j] && allowed.has(cells[j])) border.push(cells[j]);
                });
                const to = grid.stats(border)[0]?.[0];
                if (!to) continue;
                const key = id + '/' + to;
                if (!groups.has(key)) groups.set(key, { id, to, indices: [] });
                groups.get(key).indices.push(...region);
            }
            for (const { id, to, indices } of groups.values()) suggest(id, indices, [to]);
        }
        rows.sort((a, b) => a.indices.length - b.indices.length || a.id - b.id);
        return rows;
    }

    function apply(cells, rows) {
        for (const row of rows) if (row.selected && row.to)
            for (const i of row.indices) cells[i] = row.to;
    }
    return { plan, apply };
})();
if (typeof module !== 'undefined') module.exports = BeadSimplify;
