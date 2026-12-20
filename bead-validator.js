// The target is chosen by the user. A drawing can never change these rules.
const BeadValidator = (() => {
    const grid = typeof module === 'undefined' ? BeadGrid : require('./grid.js');
    const colors = typeof module === 'undefined' ? BeadColors : require('./colors.js');
    const inspection = typeof module === 'undefined' ? BeadInspection : require('./inspection.js');

    function check(ok, key, params = {}) {
        if (!ok) throw Object.assign(Error(key), { params });
    }
    function target(spec) {
        check(spec && grid.valid(spec.w, spec.h), 'msg_grid_limit');
        const { w, h, margin = 0, occupied = null, maxColors = 0, connected = true,
            palette, brand = 'MARD', format = 'layers' } = spec;
        check(Number.isInteger(margin) && margin >= 0 && 2 * margin < Math.min(w,h), 'designMarginInvalid');
        check(occupied === null || (Array.isArray(occupied) && occupied.length === 2 &&
            grid.valid(...occupied) && occupied[0] <= w - 2 * margin && occupied[1] <= h - 2 * margin),
            'designSizeInvalid', { w: w - 2 * margin, h: h - 2 * margin });
        check(Number.isInteger(maxColors) && maxColors >= 0 && maxColors <= colors.ids.length,
            'invalidLimit', { max: colors.ids.length });
        check(typeof connected === 'boolean' && ['layers', 'rows'].includes(format), 'designFormat');
        check(colors.systems.includes(brand) && palette && typeof palette === 'object' &&
            !Array.isArray(palette) && Object.keys(palette).length, 'invalidPalette');
        const allowed = Object.keys(palette).map(code => {
            const id = colors.byCode.get(code);
            check(id && colors.palette[id].hex === palette[code], 'invalidPalette');
            return id;
        });
        return { w, h, margin, occupied, maxColors, connected, brand, allowed, format };
    }

    function validate(p, rules) {
        const { w, h, margin, occupied, maxColors, connected, allowed } = rules;
        check(p.w === w && p.h === h && p.cells.length === w * h, 'designFormat');
        const available = new Set(allowed), used = new Set();
        let left = w, right = -1, top = h, bottom = -1, count = 0;
        for (let i = 0; i < p.cells.length; i++) {
            const id = p.cells[i];
            if (!id) continue;
            check(available.has(id), 'invalidPalette');
            used.add(id);
            const x = i % w, y = Math.floor(i / w);
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
            count++;
        }
        check(count, 'designEmpty');
        const width = right - left + 1, height = bottom - top + 1;
        const gap = Math.min(left, top, w - 1 - right, h - 1 - bottom);
        check(gap >= margin, 'designMarginError', { gap, margin });
        check(!occupied || (width === occupied[0] && height === occupied[1]), 'designBoundsError',
            { width, height, expected: occupied?.join(' × ') });
        check(!maxColors || used.size <= maxColors, 'designLimitError', { count: used.size, max: maxColors });
        const { components, detached } = inspection.inspect(p.cells, w);
        if (connected && components > 1) {
            const i = detached[0];
            check(false, 'designBroken', { components, x: i % w, y: Math.floor(i / w) });
        }
        return { width, height, gap, count, colors: used.size, components };
    }
    return { check, target, validate };
})();
if (typeof module !== 'undefined') module.exports = BeadValidator;
