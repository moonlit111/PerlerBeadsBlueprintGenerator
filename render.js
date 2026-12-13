// Screen and print use the same cell, coordinate and palette conventions.
const PatternView = (() => {
    const { palette, code, ink, canvas, part, download } = BeadFiles;
    function draw(ctx, p, x, y, s, options) {
        const {
            grid,
            beads,
            codes,
            coords,
            interval = 5,
            line = '#43394e',
            step = 5,
            focus,
            highlight,
            print,
        } = options;
        const { w, h, cells, brand } = p;
        const width = w * s,
            height = h * s;
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = options.paper || 'white';
        ctx.fillRect(0, 0, width, height);
        const startX = Math.max(0, Math.floor(-x / s)),
            startY = Math.max(0, Math.floor(-y / s));
        const endX = Math.min(w, Math.ceil((ctx.canvas.width - x) / s)),
            endY = Math.min(h, Math.ceil((ctx.canvas.height - y) / s));
        const labels = codes && (print || s >= 14);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold ' + Math.min(22, Math.max(4, s * 0.44)) + 'px monospace';
        const colors = new Map();
        for (let j = startY; j < endY; j++)
            for (let i = startX; i < endX; i++) {
                const id = cells[j * w + i];
                if (!id) continue;
                const a = i * s,
                    b = j * s;
                ctx.globalAlpha = (focus && j + 1 !== focus) || (highlight && highlight !== id) ? 0.18 : 1;
                ctx.fillStyle = palette[id].hex;
                if (beads && s >= 5) {
                    ctx.beginPath();
                    ctx.arc(a + s / 2, b + s / 2, s * 0.47, 0, Math.PI * 2);
                    if (!labels) ctx.arc(a + s / 2, b + s / 2, s * 0.19, 0, Math.PI * 2, true);
                    ctx.fill();
                    ctx.strokeStyle = '#26193544';
                    ctx.lineWidth = Math.min(1, s * 0.04);
                    ctx.stroke();
                } else
                    ctx.fillRect(
                        Math.floor(a),
                        Math.floor(b),
                        Math.ceil(a + s) - Math.floor(a),
                        Math.ceil(b + s) - Math.floor(b)
                    );
                if (labels) {
                    if (!colors.has(id)) colors.set(id, code(id, brand));
                    ctx.fillStyle = ink(id);
                    ctx.fillText(colors.get(id), a + s / 2, b + s * 0.53, s * 0.96);
                }
            }
        ctx.globalAlpha = 1;
        if (grid && (print || s >= 4)) {
            ctx.fillStyle = line;
            for (let axis = 0; axis < 2; axis++) {
                for (let i = 1; i < (axis ? h : w); i++) {
                    const heavy = interval && i % interval === 0;
                    ctx.globalAlpha = print ? (heavy ? 0.7 : 0.29) : heavy ? 0.28 : 0.14;
                    const at = Math.round(i * s),
                        weight = heavy && print ? 2 : 1;
                    if (axis) ctx.fillRect(0, at, width, weight);
                    else ctx.fillRect(at, 0, weight, height);
                }
            }
            ctx.globalAlpha = 1;
        }
        ctx.lineWidth = print ? 2 : 1.5;
        ctx.strokeStyle = line;
        ctx.strokeRect(0, 0, width, height);
        if (focus) {
            ctx.strokeStyle = '#f47520';
            ctx.lineWidth = 2;
            ctx.strokeRect(0, (focus - 1) * s, width, s);
        }
        if (coords) {
            ctx.fillStyle = line;
            const font = print ? Math.min(16, s * 0.67) : 11;
            ctx.font = 'bold ' + font + 'px monospace';
            for (let i = 0; i < w; i++)
                if (i === 0 || (i + 1) % step === 0)
                    ctx.fillText((p.x || 0) + i + 1, (i + 0.5) * s, -font, s * step * 0.96);
            for (let j = 0; j < h; j++)
                if (j === 0 || (j + 1) % step === 0)
                    ctx.fillText((p.y || 0) + j + 1, -font * 1.55, (j + 0.5) * s, font * 2.7);
        }
        ctx.restore();
    }

    function renderExport(p, opts) {
        const list = opts.stats ? BeadGrid.stats(p.cells) : [];
        const total = list.reduce((a, [, n]) => a + n, 0);
        let s = 32,
            w,
            h,
            cols;
        const margin = opts.coords ? 60 : 24;
        // Keep the material legend readable, even for narrow strips and large palettes.
        for (; s >= 2; s--) {
            w = Math.max(720, p.w * s + margin * 2);
            cols = Math.max(1, Math.floor((w - 44) / 165));
            h = p.h * s + margin + 90 + Math.ceil(list.length / cols) * 36;
            if (w <= 8192 && h <= 8192 && w * h <= 16000000) break;
        }
        if (s < 2 || (opts.codes && s < 12)) throw Error('usePrint');
        const out = canvas(w, h),
            ctx = out.getContext('2d');
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#332549';
        ctx.font = 'bold 21px sans-serif';
        ctx.fillText(
            p.name +
                '    ' +
                p.w +
                ' × ' +
                p.h +
                '    ' +
                p.brand +
                (list.length
                    ? '    ' +
                      i18n.t('total') +
                      '  ' +
                      total +
                      '    ' +
                      i18n.t('info_color_count') +
                      '  ' +
                      list.length
                    : ''),
            26,
            35,
            w - 52
        );
        draw(ctx, p, (w - p.w * s) / 2, 48 + margin, s, { ...opts, print: true });
        ctx.font = 'bold 17px monospace';
        list.forEach(([id, n], i) => {
            const x = 24 + (i % cols) * Math.floor((w - 44) / cols),
                y = p.h * s + margin + 68 + Math.floor(i / cols) * 36;
            ctx.fillStyle = palette[id].hex;
            ctx.fillRect(x, y, 24, 24);
            ctx.strokeStyle = '#3e3256';
            ctx.strokeRect(x, y, 24, 24);
            ctx.fillStyle = '#332549';
            ctx.fillText(code(id, p.brand) + ' × ' + n, x + 32, y + 18, 124);
        });
        return out;
    }
    function png(p, opts, copy) {
        const result = renderExport(p, opts);
        const blob = new Promise((resolve, reject) =>
            result.toBlob((b) => (b ? resolve(b) : reject(Error('usePrint'))))
        );
        if (!copy) return blob.then((b) => download(b, p.name + '.png'));
        if (!navigator.clipboard?.write || !window.ClipboardItem) throw Error('msg_clipboard_unsupported');
        return navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    }
    // Each board is a print page, followed by the complete materials list.
    function printBoards(p, opts, only) {
        const container = document.getElementById('print');
        container.replaceChildren();
        const boards = BeadGrid.boards(p.w, p.h, p.size);
        const pages = only === undefined ? boards : [boards[only]];
        if (pages.length > 100) throw Error('manyPages');
        function page(title) {
            const s = document.createElement('section');
            const h = document.createElement('h3');
            h.textContent = p.name + ' · ' + p.brand + ' · ' + title;
            s.append(h);
            container.append(s);
            return s;
        }
        pages.forEach((rect) => {
            const piece = part(p, rect);
            const s = page(
                '#' +
                    (boards.indexOf(rect) + 1) +
                    ' / ' +
                    boards.length +
                    '    X ' +
                    (rect.x + 1) +
                    '–' +
                    (rect.x + rect.w) +
                    '    Y ' +
                    (rect.y + 1) +
                    '–' +
                    (rect.y + rect.h)
            );
            const size = Math.min(
                42,
                Math.floor(2000 / p.size),
                Math.floor(Math.sqrt(20000000 / pages.length) / p.size)
            );
            const img = canvas(p.size * size + 100, p.size * size + 100);
            draw(img.getContext('2d'), piece, 65, 58, size, { ...opts, print: true });
            img.style.width = '100%';
            s.append(img);
        });
        if (opts.stats) {
            const list = BeadGrid.stats((only === undefined ? p : part(p, boards[only])).cells);
            let s;
            list.forEach(([id, n], i) => {
                if (i % 90 === 0) {
                    s = page(
                        i18n.t('materials') +
                            '   ' +
                            (Math.floor(i / 90) + 1) +
                            ' / ' +
                            Math.ceil(list.length / 90)
                    );
                    s.className = 'printedList';
                }
                const el = document.createElement('p');
                const swatch = document.createElement('i');
                swatch.style.background = palette[id].hex;
                el.append(swatch, code(id, p.brand) + ' × ' + n);
                s.append(el);
            });
        }
        window.print();
    }
    return { draw, png, printBoards, renderExport };
})();
