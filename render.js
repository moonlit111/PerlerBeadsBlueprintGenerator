// Screen and print use the same cell, coordinate and palette conventions.
const PatternView = (() => {
    const { palette, code, ink } = BeadColors;
    const { canvas, validImage, download } = BeadFiles;
    const { part } = BeadGrid;
    let dotShadow;
    function stipple(ctx, color, step, size) {
        const tile = document.createElement('canvas');
        tile.width = tile.height = step * 2;
        const pen = tile.getContext('2d');
        pen.fillStyle = color;
        pen.fillRect(0, 0, size, size);
        pen.fillRect(step, step, size, size);
        return ctx.createPattern(tile, 'repeat');
    }
    function shadowPattern(ctx) {
        return dotShadow || (dotShadow = stipple(ctx, '#180e2694', 2, 1));
    }
    const papers = { Light: '#e8e8e4', Blue: '#aab9c9', Gray: '#92969e', Dark: '#343841' };
    function brightness(r, g, b) {
        return (299 * r + 587 * g + 114 * b) / 1000;
    }
    function paperTone(css) {
        const values = css.trim().startsWith('#')
            ? css.match(/[a-f\d]{2}/gi).map(v => parseInt(v, 16))
            : css.match(/[\d.]+/g).map(Number);
        return brightness(...values);
    }
    const tones = palette.map(c => c && brightness(c.rgb.r, c.rgb.g, c.rgb.b));
    const automatic = new WeakMap();
    function autoPaper({ cells, w }) {
        if (automatic.has(cells)) return automatic.get(cells);
        // Count exposed beads once, independent of the current viewport.
        const counts = new Uint32Array(palette.length);
        for (let k = 0; k < cells.length; k++) {
            if (!cells[k]) continue;
            if (!cells[k - w] || !cells[k + w] || k % w === 0 || k % w === w - 1 || !cells[k - 1] || !cells[k + 1])
                counts[cells[k]]++;
        }
        let best = papers.Gray, score = 0;
        for (const paper of Object.values(papers)) {
            const tone = paperTone(paper);
            // Cap the reward for already clear edges so mixed outlines favor midtones.
            const value = counts.reduce((sum, n, id) => sum + n * Math.min(105, Math.abs(tones[id] - tone)), 0);
            if (value > score) {
                best = paper;
                score = value;
            }
        }
        automatic.set(cells, best);
        return best;
    }
    function guides(ctx, p, s, snap, bounds, options) {
        const { cells, w, h } = p;
        const { startX, startY, endX, endY } = bounds;
        const { grid, build, focus, highlight, beads, paper, dpr } = options;
        const base = paperTone(paper);
        const unit = Math.round(dpr) / dpr;
        const weight = Math.max(unit, snap(Math.min(1.5, s * 0.13)));
        const strength = Math.min(1, s / 9) * (build ? 1.25 : 1);
        const dot = snap(Math.min(3, s * 0.15));
        for (let j = startY; j < endY; j++) {
            const y = snap(j * s), ch = snap((j + 1) * s) - y;
            for (let i = startX; i < endX; i++) {
                const k = j * w + i, id = cells[k];
                const x = snap(i * s), cw = snap((i + 1) * s) - x;
                const muted = (focus && j + 1 !== focus) || (highlight && highlight !== id);
                const tone = !id || muted || beads ? base : tones[id];
                ctx.fillStyle = tone < 143 ? '#fff' : '#000';
                if (grid) {
                    const alpha = strength * (id ? 1 : 0.72);
                    if (i) {
                        ctx.globalAlpha = alpha * (i % 5 ? 0.16 : 0.36);
                        ctx.fillRect(x, y, unit, ch);
                    }
                    if (j) {
                        ctx.globalAlpha = alpha * (j % 5 ? 0.16 : 0.36);
                        ctx.fillRect(x, y, cw, unit);
                    }
                    if (!id && s >= 8) {
                        ctx.globalAlpha = build ? 0.34 : 0.22;
                        ctx.fillRect(x + snap((cw - dot) / 2), y + snap((ch - dot) / 2), dot, dot);
                    }
                }
                if (!id || muted || (beads && s >= 5)) continue;
                const contrast = Math.abs(tone - base);
                if (contrast >= 90 && !build) continue;
                ctx.globalAlpha = strength * Math.max(build ? 0.24 : 0, 0.76 - contrast / 115);
                if (i && !cells[k - 1]) ctx.fillRect(x, y, weight, ch);
                if (i + 1 < w && !cells[k + 1]) ctx.fillRect(x + cw - weight, y, weight, ch);
                if (j && !cells[k - w]) ctx.fillRect(x, y, cw, weight);
                if (j + 1 < h && !cells[k + w]) ctx.fillRect(x, y + ch - weight, cw, weight);
            }
        }
        ctx.globalAlpha = 1;
    }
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
            dpr = 1,
        } = options;
        const { w, h, cells, brand } = p;
        // Share one device-pixel edge grid across fills, grid lines, focus and hover
        // so cells never bleed across or leave hairlines beside grid lines at fractional zoom.
        const snap = (v) => Math.round(v * dpr) / dpr;
        const width = snap(w * s),
            height = snap(h * s);
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = options.paper || 'white';
        ctx.fillRect(0, 0, width, height);
        const startX = Math.max(0, Math.floor(-x / s)),
            startY = Math.max(0, Math.floor(-y / s));
        const endX = Math.min(w, Math.ceil(((options.viewportWidth ?? ctx.canvas.width) - x) / s)),
            endY = Math.min(h, Math.ceil(((options.viewportHeight ?? ctx.canvas.height) - y) / s));
        const labels = codes && (print || s >= 14);
        const beadBase = beads && !print && !options.preview ? paperTone(options.paper || '#ffffff') : null;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold ' + Math.min(22, Math.max(4, s * 0.44)) + 'px monospace';
        const colors = new Map();
        for (let j = startY; j < endY; j++) {
            const y0 = snap(j * s),
                y1 = snap((j + 1) * s),
                ch = y1 - y0;
            for (let i = startX; i < endX; i++) {
                const id = cells[j * w + i];
                if (!id) continue;
                const x0 = snap(i * s),
                    x1 = snap((i + 1) * s),
                    cw = x1 - x0;
                ctx.globalAlpha = (focus && j + 1 !== focus) || (highlight && highlight !== id) ? 0.18 : 1;
                ctx.fillStyle = palette[id].hex;
                if (beads && s >= 5) {
                    const cx = (x0 + x1) / 2,
                        cy = (y0 + y1) / 2,
                        radius = Math.min(cw, ch);
                    ctx.beginPath();
                    ctx.arc(cx, cy, radius * 0.47, 0, Math.PI * 2);
                    if (!labels) ctx.arc(cx, cy, radius * 0.19, 0, Math.PI * 2, true);
                    ctx.fill();
                    ctx.strokeStyle = beadBase !== null && Math.abs(tones[id] - beadBase) < 70
                        ? (tones[id] < 143 ? '#ffffffaa' : '#00000099') : '#26193544';
                    ctx.lineWidth = Math.min(1, s * 0.04);
                    ctx.stroke();
                } else ctx.fillRect(x0, y0, cw, ch);
                if (labels) {
                    if (!colors.has(id)) colors.set(id, code(id, brand));
                    ctx.fillStyle = ink(id);
                    ctx.fillText(colors.get(id), (x0 + x1) / 2, y0 + ch * 0.53, cw * 0.96);
                }
            }
        }
        ctx.globalAlpha = 1;
        if (!print && !options.preview && s >= 4) {
            guides(ctx, p, s, snap, { startX, startY, endX, endY }, { ...options, dpr, paper: options.paper || '#ffffff' });
        } else if (grid && (print || s >= 4)) {
            const px = 1 / dpr;
            const unit = Math.max(1, Math.round(dpr)) * px;
            ctx.fillStyle = line;
            for (let axis = 0; axis < 2; axis++) {
                for (let i = 1; i < (axis ? h : w); i++) {
                    const heavy = interval && i % interval === 0;
                    ctx.globalAlpha = print ? (heavy ? 0.7 : 0.29) : heavy ? 0.16 : 0.08;
                    const weight = heavy && print ? 2 : unit;
                    const half = Math.floor(Math.round(weight * dpr) / 2) * px;
                    const at = snap(i * s) - half;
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
            const fy0 = snap((focus - 1) * s),
                fy1 = snap(focus * s);
            ctx.strokeStyle = '#f47520';
            ctx.lineWidth = 2;
            ctx.strokeRect(0, fy0, width, fy1 - fy0);
        }
        if (coords) {
            ctx.fillStyle = line;
            const font = print ? Math.min(16, s * 0.67) : 11;
            ctx.font = 'bold ' + font + 'px monospace';
            for (let i = 0; i < w; i++)
                if (i === 0 || (i + 1) % step === 0)
                    ctx.fillText((p.x || 0) + i + 1, (snap(i * s) + snap((i + 1) * s)) / 2, -font, s * step * 0.96);
            for (let j = 0; j < h; j++)
                if (j === 0 || (j + 1) % step === 0)
                    ctx.fillText(
                        (p.y || 0) + j + 1,
                        -font * 1.55,
                        (snap(j * s) + snap((j + 1) * s)) / 2,
                        font * 2.7
                    );
        }
        ctx.restore();
    }

    // The viewport is in CSS pixels. Only the backing buffer uses device pixels.
    function screenView(ctx, p, view, { src, grid, box, build, focus, highlight, hover, display = {}, paperSource = p }) {
        const screen = ctx.canvas;
        const raw = !!src && view.original;
        if (!raw && !p.cells) return null;
        const clamp = (value, range) => Math.min(range, Math.max(-range, value));
        const width = screen.clientWidth,
            height = screen.clientHeight;
        if (!width || !height) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (screen.width !== Math.round(width * dpr) || screen.height !== Math.round(height * dpr)) {
            screen.width = Math.round(width * dpr);
            screen.height = Math.round(height * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
        const w = raw ? src.width : p.w,
            h = raw ? src.height : p.h;
        const margin = build ? 36 : Math.min(30, width * 0.05, height * 0.055);
        const s = Math.max(0.001, Math.min((width - 2 * margin) / w, (height - 2 * margin) / h)) * view.zoom;
        view.x = clamp(view.x, (s * w + width) * 0.47);
        view.y = clamp(view.y, (s * h + height) * 0.47);
        const snap = (v) => Math.round(v * dpr) / dpr;
        const x = snap((width - w * s) / 2 + view.x),
            y = snap((height - h * s) / 2 + view.y);
        const boardW = snap(w * s),
            boardH = snap(h * s);

        const css = getComputedStyle(document.body);
        const line = css.getPropertyValue('--ink'),
            paper = css.getPropertyValue('--board');
        // Dense pixelated dotted drop shadow only along outer bottom and right edges.
        ctx.fillStyle = shadowPattern(ctx);
        ctx.fillRect(x + boardW, y + 6, 8, boardH + 2);
        if (boardW > 6) ctx.fillRect(x + 6, y + boardH, boardW - 6, 8);
        if (raw) {
            ctx.fillStyle = paper;
            ctx.fillRect(x, y, boardW, boardH);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(src, x, y, boardW, boardH);
            const g = grid;
            if (g && view.grid) {
                ctx.save();
                ctx.translate(x, y);
                ctx.beginPath();
                const gx0 = snap(g.ox * s),
                    gy0 = snap(g.oy * s),
                    gx1 = snap((g.ox + g.cols * g.dx) * s),
                    gy1 = snap((g.oy + g.rows * g.dy) * s);
                if (g.dx * s >= 3)
                    for (let i = 0; i <= g.cols; i++) {
                        const at = snap((g.ox + i * g.dx) * s);
                        ctx.moveTo(at, gy0);
                        ctx.lineTo(at, gy1);
                    }
                if (g.dy * s >= 3)
                    for (let i = 0; i <= g.rows; i++) {
                        const at = snap((g.oy + i * g.dy) * s);
                        ctx.moveTo(gx0, at);
                        ctx.lineTo(gx1, at);
                    }
                ctx.lineWidth = 1;
                ctx.strokeStyle = 'rgba(41,19,70,.48)';
                ctx.stroke();
                ctx.setLineDash([3, 4]);
                ctx.strokeStyle = '#ffffff96';
                ctx.stroke();
                ctx.restore();
            }
            if (box) {
                const b = box;
                ctx.fillStyle = '#9672ff50';
                ctx.strokeStyle = '#ff5f31';
                ctx.lineWidth = 2;
                ctx.fillRect(x + b.x * s, y + b.y * s, b.w * s, b.h * s);
                ctx.strokeRect(x + b.x * s, y + b.y * s, b.w * s, b.h * s);
            }
        } else {
            const choice = display.preview ? 'Theme' : display.choice;
            draw(ctx, p, x, y, s, {
                paper: choice === 'Auto' ? autoPaper(paperSource) : choice === 'Custom' ? display.color : papers[choice] || paper,
                preview: display.preview,
                build,
                line,
                dpr,
                viewportWidth: width,
                viewportHeight: height,
                grid: view.grid,
                beads: view.beads,
                codes: view.codes || build,
                coords: build,
                focus: build ? focus : 0,
                highlight: build ? highlight : 0,
            });
            if (hover >= 0) {
                const col = hover % w,
                    row = Math.floor(hover / w);
                const hx = x + snap(col * s),
                    hy = y + snap(row * s);
                const hw = snap((col + 1) * s) - snap(col * s),
                    hh = snap((row + 1) * s) - snap(row * s);
                ctx.lineWidth = 2;
                ctx.strokeStyle = '#a650fa';
                ctx.strokeRect(hx, hy, hw, hh);
            }
        }
        return { x, y, w, h, s, raw, dpr };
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
            if (validImage(w, h)) break;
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
        pages.forEach((rect, index) => {
            const piece = part(p, rect);
            const s = page(
                '#' +
                    ((only ?? index) + 1) +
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
    return { draw, screenView, png, printBoards, renderExport };
})();
