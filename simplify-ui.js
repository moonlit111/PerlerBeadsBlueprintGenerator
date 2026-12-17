function openSimplify(p, commitEdit) {
    const { t, content, actions, show, node, button, input, active } = StudioUI;
    const { palette, code } = BeadColors;
    const usage = BeadGrid.stats(p.cells);
    const distance = BeadMatching.distanceFor(palette);
    let rows, local = false, mode = 'preview', focus = null;
    show('simplify', () => {
        const next = BeadProject.editable(p);
        BeadSimplify.apply(next.cells, rows);
        commitEdit(next);
    }, 'applySimple');
    const apply = actions.lastElementChild;
    const kinds = node('div', '', 'switch');
    const help = node('small');
    content.append(kinds);
    const limit = input('simpleLimit', 'number', 3, 1, 100);
    const summary = node('strong');
    summary.setAttribute('aria-live', 'polite');
    limit.required = true;
    const preview = node('div', '', 'simplePreview');
    const canvas = BeadFiles.canvas(p.w, p.h);
    const ctx = canvas.getContext('2d');
    const views = node('div', '', 'switch');
    const list = node('div', '', 'simpleRows');
    preview.append(canvas, views, summary);
    content.append(help, preview, list);
    for (const key of ['original', 'preview', 'differences']) {
        views.append(button(t(key), () => { mode = key; focus = null; draw(); }, ''));
    }
    function draw() {
        const after = p.cells.slice();
        BeadSimplify.apply(after, rows);
        let count = 0;
        ctx.clearRect(0, 0, p.w, p.h);
        const highlight = focus && new Set(focus.indices);
        for (let i = 0; i < after.length; i++) {
            const changed = after[i] !== p.cells[i];
            if (changed) count++;
            if (!after[i]) continue;
            const id = mode === 'original' ? p.cells[i] : after[i];
            const dim = highlight ? !highlight.has(i) : mode === 'differences' && !changed;
            ctx.globalAlpha = dim ? 0.13 : 1;
            ctx.fillStyle = palette[id].hex;
            ctx.fillRect(i % p.w, Math.floor(i / p.w), 1, 1);
        }
        [...views.children].forEach((b, i) => active(b, !focus && mode === ['original', 'preview', 'differences'][i]));
        summary.textContent = t('simpleStats', { from: usage.length, to: BeadGrid.stats(after).length, count });
        apply.disabled = !count || !limit.checkValidity() || !limit.value;
    }

    function rebuild() {
        if (!limit.checkValidity() || !limit.value) { apply.disabled = true; return; }
        focus = null;
        help.textContent = t(local ? 'localHelp' : 'rareHelp');
        const retained = [];
        rows = BeadSimplify.plan(p, palette, +limit.value, local, retained);
        list.replaceChildren();
        if (!rows.length) list.append(node('p', t('noRare')));
        for (const row of rows) {
            const name = id => code(id, p.brand);
            const line = node('div', '', 'simpleLine');
            const check = node('input');
            check.type = 'checkbox';
            check.checked = row.selected;
            check.disabled = !row.to;
            check.setAttribute('aria-label', name(row.id));
            check.onchange = () => { row.selected = check.checked; focus = null; draw(); };
            const source = button(name(row.id) + ' ×' + row.indices.length, () => {
                focus = focus === row ? null : row;
                draw();
            }, 'row');
            const chip = node('span', '', 'dot');
            chip.style.background = palette[row.id].hex;
            source.prepend(chip);
            source.title = t('locateSimple');
            line.append(check, source);
            if (row.to) {
                const dest = node('select');
                dest.setAttribute('aria-label', name(row.id) + ' →');
                const dot = node('span', '', 'dot');
                const note = node('small');
                function update() {
                    dot.style.background = palette[row.to].hex;
                    note.textContent = 'ΔE00 ' + distance(row.id, row.to).toFixed(1) +
                        (row.to === suggested && row.detail ? ' · ' + t('detailRisk') :
                            distance(row.id, row.to) > 4 ? ' · ' + t('largeShift') : '');
                }
                const suggested = row.to;
                dest.add(new Option(name(row.to), row.to));
                if (!local) {
                    // Populate alternatives on demand to keep large palettes responsive.
                    const expand = () => {
                        if (dest.options.length > 1) return;
                        for (const id of retained.filter(id => id !== suggested)
                            .sort((a, b) => distance(row.id, a) - distance(row.id, b)))
                            dest.add(new Option(name(id), id));
                    };
                    dest.onfocus = dest.onpointerdown = expand;
                    dest.onchange = () => {
                        row.to = +dest.value;
                        row.selected = check.checked = true;
                        focus = null;
                        update();
                        draw();
                    };
                } else dest.disabled = true;
                update();
                line.append('→', dot, dest, note);
            } else line.append(node('small', t('simpleKeep')));
            list.append(line);
        }
        draw();
    }
    for (const key of ['rareMode', 'localMode']) kinds.append(button(t(key), () => {
        local = key === 'localMode';
        active(kinds.firstChild, !local);
        active(kinds.lastChild, local);
        limit.value = local ? 1 : 3;
        rebuild();
    }, ''));
    active(kinds.firstChild, true);
    limit.oninput = rebuild;
    rebuild();
}
