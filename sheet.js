// Fixed, light print palette. Screen themes must never recolor an exported pattern.
const BeadSheet = (() => {
    const website = 'https://moonlit111.github.io/PerlerBeadsBlueprintGenerator/';
    const ink = '#502d21', rim = '#663921', paper = '#fff4d2';
    const { palette, code } = BeadColors;

    // Scale the stationery separately from the grid. Dimensions below are in sheet units.
    function layout(p, opts, count) {
        for (let pitch = 32; pitch >= (opts.codes ? 12 : 2); pitch--) {
            const gridW = pitch * p.w, gridH = pitch * p.h;
            const scale = gridW >= 1920 ? 2 : gridW >= 1260 ? 1.5 : 1;
            const inset = opts.coords ? 80 : 44;
            const w = Math.max(840, Math.ceil((gridW + inset * 2) / (4 * scale)) * 4 + 32);
            const cols = Math.max(1, Math.floor((w - 72) / 174));
            const y = 136 * scale + (opts.coords ? 44 : 22);
            const legend = Math.ceil((y + gridH + 24) / (4 * scale)) * 4;
            const foot = legend + (count ? 64 + Math.ceil(count / cols) * 44 : 0);
            const h = foot + 64;
            if (BeadFiles.validImage(w * scale, h * scale))
                return { pitch, scale, w, h, cols, x: Math.floor((w * scale - gridW) / 2), y, legend, foot };
        }
        throw Error('usePrint');
    }

    // Short ruler ticks outside the grid also identify the exact extent on reimport.
    // Keep them at native resolution, independent of the scale of the artwork.
    const tick = '#ab754a';
    // This near-white is outside the MARD palette. Only use it on our ruled
    // sheets, so a real white bead and a blank cell survive a PNG round trip.
    const blank = 0xfdfdfd;
    function restoreBlanks({width, data}, {cols, ox, oy, dx, dy}, pixels) {
        for (let i = 0; i < pixels.length; i++) {
            // One pixel inside the top-left corner avoids the grid and the text.
            const x = ox + i % cols * dx + 1;
            const y = oy + Math.floor(i / cols) * dy + 1;
            const j = (y * width + x) * 4;
            if ((data[j] << 16 | data[j + 1] << 8 | data[j + 2]) === blank) pixels[i] = -1;
        }
    }
    function readGrid({ width, height, data }) {
        if (width < 840) return null;
        const pixel = (x, y) => {
            const i = (y * width + x) * 4;
            return data[i] * 65536 + data[i + 1] * 256 + data[i + 2];
        };
        const mark = parseInt(tick.slice(1), 16);
        for (const scale of [1, 1.5, 2]) {
            // Confirm the original sky and top wood trim before looking for rulers.
            if (pixel(22 * scale, 22 * scale) !== 0xb2e2f9 || pixel(24 * scale, 6 * scale) !== 0xffdb85) continue;
            for (const gap of [44, 22]) {
                const oy = 136 * scale + gap;
                const ticks = [];
                for (let x = 16 * scale; x < width - 16 * scale; x++)
                    if (pixel(x, oy - 4) === mark) ticks.push(x);
                const ox = ticks[0], pitch = ticks[1] - ox, cols = ticks.length - 1;
                if (cols < 1 || pitch < 2 || pitch > 32 || Math.abs(2 * ox + cols * pitch - width) > 1 ||
                    !ticks.every((x, i) => x === ox + i * pitch)) continue;
                let n = 0;
                while (oy + n * pitch < height && pixel(ox - 4, oy + n * pitch) === mark) n++;
                if (BeadGrid.valid(cols, n - 1))
                    return { cols, rows: n - 1, ox, oy, dx: pitch, dy: pitch };
            }
        }
        return null;
    }

    function paint(ctx, p, list, { scale, w, h, cols, legend, foot, x, y, pitch }, opts) {
        ctx.save();
        ctx.scale(scale, scale);
        ctx.textBaseline = 'middle';
        function box(x, y, width, height, color) {
            ctx.fillStyle = color;
            ctx.fillRect(x, y, width, height);
        }
        function tile(x, y, width, height, color, cut = 4) {
            box(x + cut, y, width - 2 * cut, height, color);
            box(x, y + cut, width, height - 2 * cut, color);
        }
        function symbol(key, x, y, size, color = ink) {
            if (sprites[key]) {
                const step = size / 16;
                spritePixels(key, (i, j, fill) => box(x + i * step, y + j * step, step, step, fill));
            } else {
                ctx.save();
                ctx.translate(x, y);
                ctx.scale(size / 16, size / 16);
                ctx.strokeStyle = color;
                ctx.lineWidth = 1.5;
                ctx.stroke(new Path2D(shapes[key]));
                ctx.restore();
            }
        }
        function text(value, x, y, size, max, color = ink, align = 'left') {
            ctx.font = size + 'px Pixel, PixelFull, monospace';
            ctx.textAlign = align;
            ctx.fillStyle = color;
            ctx.fillText(value, x, y, max);
        }
        function pin(x, y) {
            tile(x - 6, y - 6, 12, 12, rim, 2);
            box(x - 4, y - 4, 8, 8, '#db8527');
            box(x - 4, y - 4, 6, 6, '#ffdb56');
            box(x - 4, y - 4, 4, 2, '#fff4ba');
        }

        // Honey oak frame, stepped corners and brass pins.
        box(0, 0, w, h, paper);
        tile(0, 0, w, h, ink, 8);
        tile(4, 4, w - 8, h - 8, '#b55c2a', 6);
        tile(4, 4, w - 8, h - 12, '#f2a754', 6);
        box(10, 4, w - 20, 4, '#ffdb85');
        tile(12, 12, w - 24, h - 24, rim);
        box(16, 16, w - 32, h - 32, paper);
        for (const x of [10, w - 10]) for (const y of [10, h - 10]) pin(x, y);

        // A miniature meadow stays above the working area. Draw at integer pixel steps.
        box(16, 16, w - 32, 74, '#b2e2f9');
        box(16, 48, w - 32, 42, '#c9effc');
        box(16, 68, w - 32, 22, '#e0f7fb');
        function cloud(x, y) {
            box(x, y, 72, 8, '#fffdf4');
            box(x + 8, y - 8, 52, 8, '#fffdf4');
            box(x + 16, y - 16, 24, 8, '#fffdf4');
            box(x + 8, y + 8, 68, 4, '#a6d7ee');
        }
        cloud(w - 292, 46);
        cloud(w - 112, 38);
        if (w > 1020) cloud(w - 480, 54);
        const hills = [1, 2, 3, 4, 4, 5, 5, 5, 4, 3, 2, 2, 1, 1, 2, 3];
        for (let i = 0; i < (w - 32) / 8; i++) {
            const x = w - 16 - 8 * (i + 1);
            if (x < 16) break;
            const top = 82 - 4 * Math.min(x > 460 ? 5 : 1, hills[i % hills.length]);
            box(x, top, 8, 90 - top, '#70b992');
            box(x, top + 4, 8, 86 - top, '#a7d877');
        }
        symbol('cat', w - 184, 22, 64);
        box(16, 82, w - 32, 8, '#7ab94d');
        box(16, 82, w - 32, 4, '#bee36a');
        for (const x of [w - 340, w - 218, w - 86, w - 58]) {
            box(x, 74, 4, 12, '#458043');
            box(x - 4, 66, 12, 12, '#fffbed');
            box(x, 70, 4, 4, '#f39535');
        }
        symbol('stardew', 36, 22, 56);
        const title = i18n.t('app_title');
        text(title, 106, 52, 36, 344, '#fffdf4');
        text(title, 104, 50, 36, 344);
        box(16, 90, w - 32, 4, rim);
        box(16, 94, w - 32, 42, '#ffce80');
        box(16, 94, w - 32, 4, '#ffe5a9');
        box(16, 132, w - 32, 4, rim);
        symbol('grid', 34, 102, 24);
        text(p.w + ' × ' + p.h, 70, 116, 24, 160);
        symbol('palette', w - 136, 102, 24);
        text(p.brand, w - 102, 116, 24, 74);
        box(16, 136, w - 32, legend - 136, '#ffffff');

        if (list.length) {
            box(16, legend, w - 32, 46, rim);
            box(16, legend + 4, w - 32, 38, '#ffda83');
            box(16, legend + 4, w - 32, 4, '#ffedb1');
            symbol('chart', 36, legend + 10, 24);
            text(i18n.t('materials'), 72, legend + 24, 24, w - 514);
            const total = list.reduce((sum, [, n]) => sum + n, 0);
            symbol('palette', w - 420, legend + 12, 22);
            text(i18n.t('info_color_count') + ' ' + list.length, w - 386, legend + 24, 21, 136);
            symbol('beads', w - 226, legend + 12, 22);
            text(i18n.t('total') + ' ' + total, w - 192, legend + 24, 21, 166);
            const stride = Math.floor((w - 64) / cols);
            list.forEach(([id, n], i) => {
                const x = 36 + (i % cols) * stride;
                const y = legend + 62 + Math.floor(i / cols) * 44;
                tile(x, y, 32, 32, ink);
                tile(x + 2, y + 2, 28, 28, palette[id].hex, 2);
                box(x + 4, y + 4, 12, 2, '#ffffff90');
                box(x + 12, y + 12, 8, 8, ink);
                box(x + 14, y + 14, 4, 4, paper);
                text(code(id, p.brand), x + 42, y + 17, 24, 64);
                text('× ' + n, x + stride - 20, y + 17, 21, stride - 120, '#734631', 'right');
            });
        }
        box(16, foot, w - 32, 2, rim);
        box(16, foot + 2, w - 32, 46, '#ffe4ae');
        symbol('globe', 36, foot + 14, 22);
        text(website, 70, foot + 26, 20, w - 166);
        symbol('sparkle', w - 70, foot + 16, 16, '#ae6027');
        symbol('sparkle', w - 50, foot + 10, 22, '#ae6027');
        ctx.restore();
        if (opts.grid) {
            ctx.save();
            for (let i = 0; i <= p.w; i++) box(x + i * pitch, y - 5, 1, 4, tick);
            for (let i = 0; i <= p.h; i++) box(x - 5, y + i * pitch, 4, 1, tick);
            ctx.restore();
        }
    }
    return { website, layout, paint, readGrid, restoreBlanks, blankPaper: '#' + blank.toString(16) };
})();
