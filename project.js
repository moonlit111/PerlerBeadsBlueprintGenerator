// Published projects are snapshots. Only editable() copies the mutable cell buffers.
const BeadProject = (() => {
    const grid = typeof module === 'undefined' ? BeadGrid : require('./grid.js');
    const maxSteps = 50;
    const maxSourcePixels = 32_000_000;

    function create(name, w, h, allowed, brand = 'MARD', cells) {
        if (!grid.valid(w, h)) throw Error('msg_grid_limit');
        if (cells && cells.length !== w * h) throw Error('msg_invalid_grid');
        return {
            name, w, h, allowed, brand,
            source: null,
            config: null,
            cells: cells ?? new Uint16Array(w * h),
            locked: new Uint8Array(w * h),
            size: 29,
            done: [],
            doneColors: {},
        };
    }

    function editable(p) {
        return { ...p, cells: p.cells.slice(), locked: p.locked.slice() };
    }

    // Complete boards imply every color. Only partial boards need a color list.
    function completedColors(p, index, colors) {
        return p.done.includes(index) ? colors : (p.doneColors[index] || []);
    }
    function mark(p, index, colors, id = 0) {
        const done = new Set(p.done);
        const doneColors = { ...p.doneColors };
        if (id) {
            if (!colors.includes(id)) return p;
            const checked = new Set(completedColors(p, index, colors));
            if (checked.has(id)) checked.delete(id);
            else checked.add(id);
            if (checked.size === colors.length) done.add(index);
            else done.delete(index);
            if (checked.size && !done.has(index)) doneColors[index] = [...checked];
            else delete doneColors[index];
        } else {
            if (done.has(index)) done.delete(index);
            else done.add(index);
            delete doneColors[index];
        }
        return { ...p, done: [...done], doneColors };
    }

    // Compare placement, not lock flags. On a completed board retain unaffected colors.
    function preserveProgress(previous, next) {
        const { w, h, size, cells } = previous;
        if (w !== next.w || h !== next.h || size !== next.size) return { ...next, done: [], doneColors: {} };
        const done = new Set(previous.done), doneColors = { ...previous.doneColors };
        if (!done.size && !Object.keys(doneColors).length) return next;
        const pieces = grid.boards(w, h, size);
        for (const index of [...done, ...Object.keys(doneColors).map(Number)]) {
            const piece = pieces[index];
            const affected = new Set(), used = new Set();
            for (let y = piece.y; y < piece.y + piece.h; y++) {
                const start = y * w + piece.x;
                for (let i = start; i < start + piece.w; i++) {
                    if (next.cells[i]) used.add(next.cells[i]);
                    if (cells[i] !== next.cells[i]) {
                        affected.add(cells[i]);
                        affected.add(next.cells[i]);
                    }
                }
            }
            if (!affected.size) continue;
            const keep = (done.has(index) ? [...used] : doneColors[index])
                .filter((id) => used.has(id) && !affected.has(id));
            done.delete(index);
            delete doneColors[index];
            if (keep.length && keep.length === used.size) done.add(index);
            else if (keep.length) doneColors[index] = keep;
        }
        return { ...next, done: [...done], doneColors };
    }

    function finishEdit(previous, edit) {
        const changed = edit.cells.some((v, i) => v !== previous.cells[i] || edit.locked[i] !== previous.locked[i]);
        return changed ? preserveProgress(previous, edit) : previous;
    }

    function regenerate(previous, preview) {
        return preserveProgress(previous, { ...preview, name: previous.name, size: previous.size });
    }

    function history() {
        const past = [], future = [];
        function travel(from, to, current) {
            if (!from.length) return current;
            to.push(current);
            return from.pop();
        }
        function commit(current, next) {
            if (current === next) return current;
            past.push(current);
            future.length = 0;
            if (past.length > maxSteps) past.shift();

            // A stroke shares the same source canvas. Count it just once.
            const retained = new Set();
            let pixels = 0;
            for (let i = past.length; i >= 0; i--) {
                const { source } = i === past.length ? next : past[i];
                if (!source || retained.has(source)) continue;
                pixels += source.width * source.height;
                if (pixels > maxSourcePixels) {
                    past.splice(0, i + 1);
                    break;
                }
                retained.add(source);
            }
            return next;
        }
        return {
            commit,
            undo: (current) => travel(past, future, current),
            redo: (current) => travel(future, past, current),
            get canUndo() { return past.length > 0; },
            get canRedo() { return future.length > 0; },
            clear() { past.length = future.length = 0; },
        };
    }
    return { create, editable, completedColors, mark, finishEdit, regenerate, history, maxSourcePixels };
})();
if (typeof module !== 'undefined') module.exports = BeadProject;
