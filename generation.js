// A draft owns image transforms and sampling. Applying it is the only step that
// publishes a project. Keep the sampled RGB grid when only output settings change.
const BeadGeneration = (() => {
    const grid = typeof module === 'undefined' ? BeadGrid : require('./grid.js');
    const project = typeof module === 'undefined' ? BeadProject : require('./project.js');
    const colors = typeof module === 'undefined' ? BeadColors : require('./colors.js');
    const matching = typeof module === 'undefined' ? BeadMatching : require('./matching.js');
    const inspection = typeof module === 'undefined' ? BeadInspection : require('./inspection.js');

    function regular(source, cols, rows) {
        return { cols, rows, dx: source.width / cols, dy: source.height / rows, ox: 0, oy: 0 };
    }

    function manual({ width, height }, dx, dy, ox, oy) {
        const cols = Math.floor((width - ox) / dx + 0.02);
        const rows = Math.floor((height - oy) / dy + 0.02);
        if (![dx, dy, ox, oy].every(Number.isFinite) ||
            dx < 0.01 || dy < 0.01 || dx > width || dy > height ||
            Math.abs(ox) > width || Math.abs(oy) > height || !grid.valid(cols, rows)) return null;
        return { cols, rows, dx, dy, ox, oy };
    }

    function scan(d, kind, config) {
        const photo = kind === 'photo';
        const { width, height } = d.source;
        const ratio = 64 / Math.max(width, height);
        const initial = regular(d.source, Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio)));
        d.result = photo ? { confidence: 0, candidates: [initial] } : grid.detect(d.data, kind === 'chart');
        d.kind = kind;
        d.method = config?.method ?? (photo ? 'average' : 'dominant');
        d.clean = config?.clean ?? false;
        d.limit = config?.limit ?? d.limit ?? 0;
        d.strategy = config?.strategy ?? d.strategy ?? 'rgb';
        d.correct = kind === 'pixel' && (config?.correct ?? false);
        d.pins = (config?.pins ?? d.pins ?? []).filter((id) => d.allowed.includes(id));
        d.sample = null;
        return config?.grid ?? d.result.candidates[0];
    }

    // Keep explicit draft choices while following changes made in the editor.
    function sync(d, current) {
        if (!d.fresh) {
            d.name = current.name;
            if (d.base?.cells !== current.cells || d.base?.locked !== current.locked) d.preview = null;
            d.base = current;
        }
        if (!d.brandChanged) d.brand = current.brand;
        if (d.preview && d.preview.brand !== d.brand) d.preview = { ...d.preview, brand: d.brand };
        if (!d.paletteChanged && d.allowed !== current.allowed) {
            d.allowed = current.allowed;
            d.pins = (d.pins || []).filter((id) => current.allowed.includes(id));
            d.preview = null;
        }
    }

    function validateOutput(w, h, limit, max) {
        if (!grid.valid(w, h)) throw Error('msg_grid_limit');
        if (!Number.isInteger(limit) || limit < 0 || limit > max) throw Error('invalidLimit');
    }

    // A draft has its own limit. An applied project keeps it in config.
    function artPrompt({ w, h, brand, allowed, config, limit = config?.limit ?? 0 }, t, subject = '') {
        validateOutput(w, h, limit, colors.ids.length);
        if (!allowed.length) throw Error('invalidPalette');
        const codes = allowed.map((id) => colors.code(id, brand));
        const counts = new Map();
        for (const code of codes) counts.set(code, (counts.get(code) || 0) + 1);
        const hex = new Set();
        const entries = allowed.map((id, i) => {
            const color = colors.palette[id];
            hex.add(color.hex);
            // Some brand labels refer to multiple MARD colors.
            const duplicate = counts.get(codes[i]) > 1;
            return codes[i] + (duplicate ? '(MARD ' + color.id + ')' : '') + '=' + color.hex;
        });
        const max = Math.min(limit || hex.size, hex.size);
        return [
            t('promptSubject', { subject: subject.trim() || t('promptPlaceholder') }),
            t('promptGrid', { w, h }),
            t('promptShape') + (Math.min(w, h) >= 5 ? ' ' + t('promptMargin') : ''),
            t('promptColors', { max }) + ' ' + t(max === 1 ? 'promptSilhouette' : 'promptContrast'),
            !limit && max > 12 ? t('promptSimple') : '',
            t('promptAvoid'),
            t('promptPalette', { brand, count: entries.length }),
            entries.join(' '),
            t('promptCheck', { w, h, max }),
        ].filter(Boolean).join('\n');
    }

    function lockSource(d) {
        return d.base && d.base.source === d.source && d.base.w === d.w && d.base.h === d.h &&
            d.base.locked.some(Boolean) ? d.base : null;
    }

    function compute(d, palette) {
        const { w, h, kind, method, limit, clean, allowed, brand, source, data, strategy = 'rgb', pins = [] } = d;
        validateOutput(w, h, limit, palette.length - 1);
        if (kind === 'photo' && (d.grid.cols !== w || d.grid.rows !== h || d.grid.ox || d.grid.oy ||
            d.grid.dx !== source.width / w || d.grid.dy !== source.height / h)) d.grid = regular(source, w, h);
        const sampling = kind === 'chart' && method === 'dominant' ? 'chart' : method;
        const correct = kind === 'pixel' && !!d.correct;
        if (d.sample?.grid !== d.grid || d.sample.method !== sampling || d.sample.data !== data ||
            d.sample.correct !== correct || d.sample.kind !== kind) {
            const result = kind === 'pixel' ? inspection.sample(data, d.grid, sampling, correct)
                : { pixels: grid.sample(data, d.grid, sampling), shifted: 0 };
            d.sample = { grid: d.grid, method: sampling, data, correct, kind, ...result };
        }
        const pixels = grid.resize(d.sample.pixels, d.grid, w, h);
        d.pixels = pixels;
        const base = d.keepLocks === false ? null : lockSource(d);
        const reserved = new Set(pins);
        const samples = base ? pixels.slice() : pixels;
        if (base) {
            for (let i = 0; i < base.cells.length; i++) {
                if (!base.locked[i]) continue;
                if (base.cells[i]) reserved.add(base.cells[i]);
                samples[i] = -1;
            }
            if ((limit && reserved.size > limit) || [...reserved].some((id) => !allowed.includes(id)))
                throw Error('lockedConflict');
        }
        const matcher = strategy === 'perceptual' ? matching : grid;
        const cells = matcher.match(samples, palette, allowed, limit, [...reserved]);
        if (clean) grid.clearBorder(cells, w);
        const config = { kind, grid: d.grid, limit, method, clean, strategy, pins, correct };
        const result = project.create(d.name, w, h, allowed, brand, cells);
        if (base) {
            result.locked.set(base.locked);
            for (let i = 0; i < cells.length; i++) if (base.locked[i]) cells[i] = base.cells[i];
        }
        return { ...result, config, source };
    }

    function remember(d) {
        const { source, kind, w, h, grid, method, limit, clean, manual, history } = d;
        history.push({ source, kind, w, h, grid, method, limit, clean, manual,
            strategy: d.strategy, pins: d.pins, correct: d.correct });
        while (history.length > 8 ||
            history.reduce((sum, { source }) => sum + source.width * source.height, 0) > project.maxSourcePixels)
            history.shift();
    }

    return { regular, manual, scan, sync, compute, remember, artPrompt, lockSource };
})();
if (typeof module !== 'undefined') module.exports = BeadGeneration;
