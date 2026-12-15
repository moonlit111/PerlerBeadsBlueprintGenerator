// Review markers are transient. Output cells and the source sampling grid have
// different coordinate systems, especially after changing the output size.
const BeadReview = (() => {
    const { $, t, node, button, content, show, modal, drawer, active, on } = StudioUI;
    const { palette, code } = BeadColors;
    let review;

    function stop() {
        review = null;
        $('reviewBar').hidden = true;
    }
    function locate(step) {
        const r = review;
        if (!r) return;
        r.index = (r.index + step + r.marks.length) % r.marks.length;
        const cell = r.marks[r.index];
        r.col = cell % r.cols;
        r.row = Math.floor(cell / r.cols);
        $('reviewText').textContent = `${t(r.title)} ${r.index + 1}/${r.marks.length} · X${r.col + 1} Y${r.row + 1}` +
            (r.label ? ` · ${r.label(cell)}` : '');
        r.center = true;
        r.redraw();
    }
    function start(title, marks, cols, controls, grid, label) {
        modal.close();
        drawer();
        controls.switchView(!!grid);
        review = { title, marks, cols, grid, label, index: 0, redraw: controls.redraw };
        $('reviewBar').hidden = false;
        $('nextMark').disabled = $('prevMark').disabled = marks.length < 2;
        locate(0);
    }
    on('prevMark', () => locate(-1));
    on('nextMark', () => locate(1));
    on('stopReview', () => {
        if (!review) return;
        const redraw = review.redraw;
        stop();
        redraw();
    });

    function draw(ctx, geo, view) {
        const r = review;
        if (!r || geo.raw !== !!r.grid) return;
        const { dx, dy, ox, oy } = r.grid || { dx: 1, dy: 1, ox: 0, oy: 0 };
        const x = ox + r.col * dx, y = oy + r.row * dy;
        if (r.center) {
            r.center = false;
            const scale = Math.min(100 / view.zoom, Math.max(1, 28 / (geo.s * Math.min(dx, dy))));
            view.zoom *= scale;
            view.x = (geo.w / 2 - x - dx / 2) * geo.s * scale;
            view.y = (geo.h / 2 - y - dy / 2) * geo.s * scale;
            r.redraw();
            return;
        }
        const dpr = geo.dpr || 1;
        const snap = (v) => Math.round(v * dpr) / dpr;
        const rx = r.grid ? geo.x + x * geo.s : geo.x + snap(x * geo.s);
        const ry = r.grid ? geo.y + y * geo.s : geo.y + snap(y * geo.s);
        const rw = r.grid ? dx * geo.s : snap((x + dx) * geo.s) - snap(x * geo.s);
        const rh = r.grid ? dy * geo.s : snap((y + dy) * geo.s) - snap(y * geo.s);
        ctx.save();
        for (const [color, width] of [['#241536', 6], ['#ffdf50', 3]]) {
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.strokeRect(rx, ry, rw, rh);
        }
        ctx.restore();
    }

    function inspect(p, controls, draft) {
        const result = BeadInspection.inspect(p.cells, p.w);
        show('inspect');
        content.append(node('strong', t('components', { count: result.components })), node('p', t('inspectHelp')));
        function group(title, marks, grid) {
            const b = button(`${t(title)} · ${marks.length}`, () =>
                start(title, marks, grid?.cols ?? p.w, controls, grid));
            b.dataset.issue = title;
            b.disabled = !marks.length;
            content.append(b);
        }
        for (const key of ['isolated', 'diagonal', 'detached']) group(key, result[key]);
        if (draft?.sample.drift) {
            const marks = [];
            draft.sample.drift.forEach((value, i) => { if (value) marks.push(i); });
            group('drift', marks, draft.grid);
            content.append(node('p', t('driftHelp')));
        }
    }

    function thumbnail(p) {
        const canvas = BeadFiles.canvas(p.w, p.h);
        const ctx = canvas.getContext('2d');
        p.cells.forEach((id, i) => {
            if (!id) return;
            ctx.fillStyle = palette[id].hex;
            ctx.fillRect(i % p.w, Math.floor(i / p.w), 1, 1);
        });
        return canvas;
    }
    function compare(draft, controls, select) {
        const results = {};
        show('compareColors');
        const pair = node('div', '', 'comparePair');
        content.append(pair);
        for (const strategy of ['rgb', 'perceptual']) {
            const p = draft.strategy === strategy ? draft.preview : BeadGeneration.compute({ ...draft, strategy }, palette);
            results[strategy] = p;
            const { mean, max } = BeadMatching.compare(draft.pixels, p.cells, palette);
            const card = button('', () => {
                modal.close();
                select(strategy);
                drawer();
            }, 'compareCard');
            card.dataset.choice = strategy;
            active(card, strategy === draft.strategy);
            card.append(node('strong', t(strategy)), thumbnail(p),
                node('span', t('colorError', { mean: mean.toFixed(2), max: max.toFixed(2) })),
                node('span', t('info_color_count') + ' ' + BeadGrid.stats(p.cells).length));
            pair.append(card);
        }
        const marks = [];
        const { rgb, perceptual } = results;
        rgb.cells.forEach((id, i) => { if (id !== perceptual.cells[i]) marks.push(i); });
        const label = (i) => [rgb, perceptual].map((p) => code(p.cells[i], p.brand) || '∅').join(' → ');
        const diff = button(t('differences') + ' · ' + marks.length,
            () => start('differences', marks, rgb.w, controls, null, label), 'raised gold');
        diff.id = 'showDifferences';
        diff.disabled = !marks.length;
        content.append(node('p', t('compareHelp')), diff);
    }
    return { draw, stop, inspect, compare };
})();
