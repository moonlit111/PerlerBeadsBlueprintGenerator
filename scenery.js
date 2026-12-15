// Six Stardew-inspired pixel-art scenes behind the workspace. Uses packed custom images
// from STUDIO_SCENES when present, with low-res procedural pixel landscapes as fallback.
const StudioScenery = (() => {
    const loaded = new Map();
    const scenes = new WeakMap();

    function drawCustom(canvas, ctx, skin, night, w, h) {
        const scenesMap = typeof STUDIO_SCENES !== 'undefined' ? STUDIO_SCENES : null;
        const nightKey = `${skin}-night`;
        const dedicatedNight = night && !!scenesMap?.[nightKey];
        const key = dedicatedNight ? nightKey : skin;
        const src = scenesMap?.[key];
        if (!src) return false;
        if (!loaded.has(key)) {
            const image = new Image();
            const waiting = new Set();
            loaded.set(key, { image, waiting });
            image.onload = () => {
                for (const target of waiting) {
                    const s = scenes.get(target);
                    if (s && target.isConnected) paint(target, s.skin, s.night, s.thumbnail);
                }
                waiting.clear();
            };
            image.onerror = () => waiting.clear();
            image.src = src;
        }
        const { image, waiting } = loaded.get(key);
        if (!image.complete) {
            waiting.add(canvas);
            return false;
        }
        if (!image.naturalWidth) return false;
        const iw = image.naturalWidth, ih = image.naturalHeight;
        const scale = Math.max(w / iw, h / ih);
        const dw = Math.ceil(iw * scale), dh = Math.ceil(ih * scale);
        const dx = Math.round((w - dw) / 2), dy = Math.round((h - dh) / 2);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(image, dx, dy, dw, dh);
        if (night && !dedicatedNight) {
            ctx.fillStyle = 'rgba(14, 18, 44, 0.42)';
            ctx.fillRect(0, 0, w, h);
        }
        ctx.restore();
        return true;
    }

    function paint(canvas, skin, night, thumbnail = false) {
        scenes.set(canvas, { skin, night, thumbnail });
        const hasCustom = typeof STUDIO_SCENES !== 'undefined' && !!(STUDIO_SCENES[skin] || (night && STUDIO_SCENES[`${skin}-night`]));
        const scale = hasCustom
            ? 1
            : thumbnail
              ? Math.max(1, canvas.clientHeight / 56)
              : Math.max(2, Math.min(4, Math.round(canvas.clientHeight / 240)));
        const w = Math.round(canvas.clientWidth / scale);
        const h = Math.round(canvas.clientHeight / scale);
        if (!w || !h) return;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (hasCustom && drawCustom(canvas, ctx, skin, night, w, h)) return;

        const round = Math.round;
        const color = (day, dark) => (night ? dark : day);
        let seed = 7123;
        for (let i = 0; i < skin.length; i++) seed = (seed * 31 + skin.charCodeAt(i)) % 2147483647;
        function random(max) {
            seed = (seed * 16807) % 2147483647;
            return Math.floor((seed * max) / 2147483647);
        }
        function rect(x, y, width, height, fill) {
            ctx.fillStyle = fill;
            ctx.fillRect(round(x), round(y), round(width), round(height));
        }
        function gradient(y, height, stops) {
            const g = ctx.createLinearGradient(0, y, 0, y + height);
            stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
            rect(0, y, w, height, g);
        }
        function disk(x, y, radius, fill) {
            for (let i = -radius; i <= radius; i++) {
                const r = Math.floor(Math.sqrt(radius * radius - i * i));
                rect(x - r, y + i, r * 2 + 1, 1, fill);
            }
        }
        function sprite(x, y, pixels, colors) {
            pixels.forEach((row, j) => {
                for (let i = 0; i < row.length; i++)
                    if (colors[row[i]]) rect(x + i, y + j, 1, 1, colors[row[i]]);
            });
        }
        function stars(density = 420, tint = '#ffffe8', maxY = 0.68) {
            for (let i = 0; i < (w * h) / density; i++) {
                const x = random(w), y = random(h * maxY);
                if (i % 9 === 0) {
                    rect(x - 1, y, 3, 1, tint + '88');
                    rect(x, y - 1, 1, 3, tint + '88');
                }
                rect(x, y, 1, 1, tint);
            }
        }
        function sky(stops, nightStops = ['#19224a', '#4a4680', '#b87d92']) {
            gradient(0, h, night ? nightStops : stops);
            if (night) stars();
            const r = thumbnail ? 5 : 10, x = w - r * 2 - 5, y = round(h * 0.15);
            const light = night ? '#fff8da' : '#fff2a5';
            disk(x, y, r + 4, '#fff1ab30');
            disk(x, y, r + 1, '#fff2ad60');
            disk(x, y, r, light);
            if (night) disk(x + 3, y - 3, r - 1, nightStops[0]);
            for (let j = 0; j < (thumbnail ? 2 : 4); j++) {
                const cy = round(h * (0.14 + j * 0.13));
                for (let cx = j % 2 ? -22 : 2; cx < w; cx += 66 + random(42)) {
                    if (Math.abs(cy - y) < r + 6 && Math.abs(cx + 15 - x) < r + 20) continue;
                    const base = color('#fffcf0cf', '#bcafe538');
                    const shade = color('#e4f3fbd4', '#ac9fdc2e');
                    const n = 18 + random(15);
                    rect(cx, cy, n, 2, shade);
                    rect(cx + 2, cy - 2, n - 6, 2, base);
                    rect(cx + 5, cy - 4, n - 12, 2, base);
                    rect(cx + 9, cy - 6, 6, 2, base);
                }
            }
        }
        function hills(y, height, width, c, shift = 0) {
            for (let x = 0; x < w; x += 2) {
                const peak = Math.sin((x + shift) / width) * 0.68 + Math.sin((x + shift) / (width * 0.37)) * 0.32;
                const top = round(y + height * peak);
                rect(x, top, 2, h - top, c);
            }
        }
        function flower(x, y, c) {
            rect(x, y, 1, 4, '#459350');
            rect(x - 1, y, 3, 1, c);
            rect(x, y - 1, 1, 3, c);
            rect(x, y, 1, 1, '#ffaf3b');
        }
        function pineTree(x, y, size, trunk, shades, snow = false) {
            rect(x, y - size, 2, size, trunk);
            for (let i = 0; i < size - 3; i++) {
                const half = Math.floor(i * 0.25 + (i % 6) * 0.42);
                rect(x - half, y - size + i, 2 * half + 1, 1, shades[0]);
                rect(x - half, y - size + i, half + 1, 1, shades[1]);
                if (snow && i % 6 === 0) rect(x - half, y - size + i, 2 * half + 1, 1, color('#f2f8ff', '#a8c6e0'));
                else if (i % 6 !== 5) rect(x - half, y - size + i, 1 + random(2), 1, shades[2]);
            }
        }
        function leafyTree(x, y, size, trunk, shades) {
            rect(x - 1, y - size, 3, size, trunk);
            const r = Math.max(4, round(size * 0.52));
            disk(x, y - size, r, shades[0]);
            disk(x - 2, y - size - 2, round(r * 0.78), shades[1]);
            disk(x - 3, y - size - 4, round(r * 0.48), shades[2]);
        }
        const cottage = [
            '..............kkk....',
            '..............krk....',
            '........kkkkkkkrk....',
            '.......kppppppppk....',
            '......kpkrrrrrrrrk...',
            '.....kpywkrrprrrprk..',
            '....kpywwykrrrrrrrrk.',
            '...kpywkkwykrrrrprrrk',
            '..kpywwwwwwykkkkkkkkk',
            '.kpyyyyyyyyykddddddk.',
            '..kdwwwwwwwdkwwwywwk.',
            '..kdwkddkwydkwkkkywk.',
            '..kdwkbbkwydkwkbkywk.',
            '..kdwkdbkwydkwkkkywk.',
            '..kdwkdkkwydkyyyyyyk.',
            '..kkkkkkkkkkkkkkkkkk.',
        ];
        function fence(y, post, rail) {
            for (let x = -3; x < w; x += 10) {
                rect(x, y + 4, 10, 2, '#5a3122');
                rect(x, y + 3, 10, 1, rail);
                rect(x, y, 3, 9, '#5a3122');
                rect(x, y, 2, 7, post);
                rect(x, y, 3, 1, '#ffdf9e');
            }
        }

        function svSpring() {
            sky(['#7ccaf0', '#d8f3ff', '#ffe2e8']);
            const floor = h - (thumbnail ? 8 : 22);
            hills(h * 0.5, h * 0.09, 16, color('#9fc4c4', '#4d4d7c'), 60);
            hills(h * 0.6, h * 0.08, 22, color('#75b09a', '#35486e'), 20);
            hills(h * 0.72, h * 0.06, 15, color('#85bf60', '#2b4f4a'), 75);
            rect(0, floor, w, h - floor, color('#9cd05c', '#31574a'));
            const trunk = color('#854f34', '#422c3c');
            const pink = color(['#e37da1', '#ffabc7', '#ffe0ec'], ['#6b395c', '#9c5a82', '#d48cb3']);
            const green = color(['#43824d', '#69b056', '#a4d966'], ['#1d423e', '#2c6152', '#4c8768']);
            for (let x = 26; x < w - 18; x += thumbnail ? 24 : 38)
                leafyTree(x, floor + 1, thumbnail ? 10 : 20, trunk, x % 2 ? pink : green);
            const wood = {
                k: '#613a32', d: '#a45129', r: '#d15a4c', p: '#ff9680',
                w: color('#fff2be', '#be845f'), y: color('#f8c474', '#956054'), b: color('#87c9d4', '#ffff88'),
            };
            const hx = thumbnail ? 2 : 8;
            sprite(hx, floor - cottage.length + 1, cottage, wood);
            for (let i = 0; i < 4; i++) rect(hx + 15 + (i % 2) * 2, floor - 17 - i * 3, i + 1, 2, '#fff8e89e');
            if (!thumbnail) fence(floor + 5, '#e59856', '#ffce84');
            for (let i = 0; i < (thumbnail ? 18 : 55); i++)
                rect(random(w), random(floor + 4), 2, 1, color('#ffc2d8cc', '#e598bccc'));
            for (let x = 4; x < w; x += thumbnail ? 9 : 7)
                flower(x, h - 3 - random(thumbnail ? 3 : 7), ['#ff8fb8', '#fff8d4', '#ffd05b'][x % 3]);
        }

        function svBeach() {
            sky(['#72cceb', '#d4f5ee', '#ffdfb2']);
            const sea = round(h * 0.58);
            hills(sea + 1, 6, 15, color('#7ab8b4', '#335575'));
            gradient(sea, h - sea, night ? ['#235475', '#153147'] : ['#3d96be', '#5cc4cf', '#9ce6d9']);
            rect(0, sea, w, 1, '#fff8cf90');
            for (let i = 0; i < (w * h) / 110; i++)
                rect(random(w), sea + random(h - sea), 2 + random(6), 1, '#f4fff855');
            const gull = ['##....##', '..#..#..', '...##...'];
            for (const [gx, gy] of [[10, 0.27], [22, 0.22], [w - 18, 0.35]])
                sprite(gx, h * gy, gull, { '#': color('#386982', '#ffedc2') });
            const tx = thumbnail ? 13 : 20, ty = sea + 8;
            for (let r = 0; r < 7; r++) rect(tx - r - 5, ty - 2 + r, 10 + r * 2, 1, color('#528c74', '#224150'));
            for (let i = 0; i < 19; i++) {
                const rad = 4 - Math.floor(i / 9);
                rect(tx - rad, ty - i, rad * 2 + 1, 1, Math.floor(i / 4) % 2 ? '#ef795c' : '#fff6de');
            }
            rect(tx - 3, ty - 24, 7, 5, '#47576c');
            rect(tx - 2, ty - 24, 5, 4, '#fff3a8');
            if (night) disk(tx, ty - 22, 9, '#fff2a648');
            for (let i = 0; i < 5; i++) rect(tx - i, ty - 29 + i, i * 2 + 1, 1, '#ac4e3b');
            const px = w - (thumbnail ? 24 : 52), py = h - (thumbnail ? 10 : 22);
            rect(px, py, w - px, 3, color('#b87c4b', '#5e3d2a'));
            rect(px, py, w - px, 1, color('#e8b882', '#8c6244'));
            for (let x = px + 3; x < w; x += 9) rect(x, py + 3, 2, h - py, color('#75482b', '#382218'));
            for (let x = 0; x < w; x++) {
                const shore = h - (thumbnail ? 4 : 11) + Math.sin(x / 11) * 2;
                rect(x, shore - 2, 1, 3, '#e9fffcb0');
                rect(x, shore, 1, 16, color('#f5d79b', '#756862'));
            }
            if (!thumbnail) {
                rect(18, h - 5, 3, 1, '#ff7d66');
                rect(19, h - 6, 1, 3, '#ff7d66');
                rect(w - 30, h - 4, 2, 2, '#fff5d6');
            }
        }

        function svAutumn() {
            sky(['#e89c68', '#ffd296', '#ffeaad'], ['#1c1836', '#4a294d', '#9e4c5c']);
            const floor = h - (thumbnail ? 8 : 22);
            hills(h * 0.52, h * 0.09, 17, color('#b57c6c', '#4a304d'), 42);
            hills(h * 0.64, h * 0.07, 19, color('#c27a44', '#3b2436'), 12);
            rect(0, floor, w, h - floor, color('#c99449', '#4a342c'));
            const trunk = color('#693822', '#361b18');
            const crimson = color(['#a83226', '#d9532f', '#ff8c42'], ['#4d161b', '#752524', '#a84732']);
            const gold = color(['#bd6c1e', '#e89d2c', '#ffd15c'], ['#543118', '#7d4c21', '#b07834']);
            for (let x = 22; x < w - 20; x += thumbnail ? 22 : 34)
                leafyTree(x, floor + 1, thumbnail ? 11 : 21, trunk, x % 2 ? crimson : gold);
            const mx = w - (thumbnail ? 15 : 22), my = floor - (thumbnail ? 13 : 20);
            for (let i = my; i <= floor; i++) {
                const rad = 3 + Math.floor((i - my) / 6);
                rect(mx - rad, i, 2 * rad + 1, 1, '#5e2c1c');
                rect(mx - rad + 1, i, 2 * rad - 1, 1, color('#f0b86e', '#785042'));
            }
            for (let i = 0; i <= 5; i++) rect(mx - i, my - 5 + i, i * 2 + 1, 1, '#b83c2a');
            for (const sx of [-1, 1]) for (const sy of [-1, 1])
                for (let i = 1; i < 10; i++) {
                    rect(mx + i * sx - 1, my + i * sy, 3, 1, '#5e2c1c');
                    if (i > 2) rect(mx + i * sx, my + i * sy - 1, 2, 1, '#ffe9b8');
                }
            const barn = {
                k: '#542216', d: '#8f3020', r: '#b53824', p: '#e66745',
                w: color('#d94b34', '#752822'), y: color('#ffe4ad', '#b8855c'), b: color('#ffe27a', '#ffdd59'),
            };
            sprite(thumbnail ? 2 : 7, floor - cottage.length + 1, cottage, barn);
            for (let x = 8; x < w - 8; x += thumbnail ? 18 : 26) {
                const py = h - (thumbnail ? 4 : 9);
                rect(x, py, 5, 4, '#eb7a23');
                rect(x + 1, py, 3, 4, '#ffa338');
                rect(x + 2, py - 1, 1, 2, '#4d7a2e');
            }
            for (let i = 0; i < (thumbnail ? 14 : 44); i++)
                rect(random(w), random(floor + 5), 2, 1, ['#f26430cc', '#ffba42cc', '#c93828cc'][i % 3]);
        }

        function svWinter() {
            sky(['#8ec5eb', '#cfe8fa', '#eef7ff'], ['#0e1a38', '#1d325c', '#3c547d']);
            if (night) {
                for (let x = 0; x < w; x += 2) {
                    const ay = round(h * 0.24 + Math.sin(x / 18) * 6);
                    rect(x, ay, 2, 7, '#64f0c836');
                    rect(x, ay + 4, 2, 5, '#8ca8ff2e');
                }
            }
            const floor = h - (thumbnail ? 8 : 22);
            hills(h * 0.5, h * 0.09, 16, color('#a4c4de', '#283d61'), 30);
            hills(h * 0.62, h * 0.07, 20, color('#c4ddf0', '#354f75'), 72);
            const shades = color(['#2b5759', '#3f7370', '#6ca199'], ['#142c3b', '#1e4052', '#315d70']);
            for (let x = -4; x < w + 8; x += 6 + random(8))
                pineTree(x, floor + 2, 8 + random(thumbnail ? 8 : 19), color('#5c463d', '#2b2433'), shades, true);
            rect(0, floor, w, h - floor, color('#eaf4fc', '#4f6a87'));
            rect(w * 0.36, floor + 2, w * 0.28, h - floor - 3, color('#9cd0f0', '#2d4d73'));
            rect(w * 0.39, floor + 4, w * 0.14, 1, '#ffffffaa');
            const snowHouse = {
                k: '#36455c', d: '#6a7c94', r: '#e8f4ff', p: '#ffffff',
                w: color('#d6dfe8', '#687a91'), y: color('#a8b9cc', '#4b5d75'), b: '#ffd966',
            };
            const hx = thumbnail ? 2 : 9;
            sprite(hx, floor - cottage.length + 1, cottage, snowHouse);
            for (let i = 0; i < 4; i++) rect(hx + 15 + (i % 2) * 2, floor - 17 - i * 3, i + 1, 2, '#eef7ff99');
            for (let i = 0; i < (thumbnail ? 24 : 75); i++)
                rect(random(w), random(h), 1, 1, '#ffffffcc');
        }

        function svMines() {
            gradient(0, h, night ? ['#130d1f', '#221736', '#2e2047'] : ['#2d2042', '#422e61', '#543c73']);
            const floor = h - (thumbnail ? 8 : 20);
            for (let x = 0; x < w; x += 4) {
                const drop = 4 + random(thumbnail ? 6 : 16);
                rect(x, 0, 4, drop, color('#251938', '#100a1a'));
                rect(x, drop, 2, 3, color('#382752', '#1a1129'));
            }
            rect(0, floor, w, h - floor, color('#3d2d4f', '#1f162e'));
            const step = thumbnail ? 28 : 56;
            const beam = color('#784c36', '#4a2e23');
            rect(0, thumbnail ? 6 : 14, w, thumbnail ? 3 : 5, beam);
            for (let x = 10; x < w; x += step) {
                rect(x, thumbnail ? 6 : 14, thumbnail ? 3 : 5, floor - (thumbnail ? 6 : 14), beam);
                rect(x + 1, thumbnail ? 6 : 14, 1, floor - (thumbnail ? 6 : 14), color('#a66e4e', '#694434'));
                const lx = x + round(step / 2), ly = thumbnail ? 12 : 24;
                rect(lx, thumbnail ? 9 : 19, 1, 5, '#2b1d33');
                rect(lx - 1, ly, 3, 4, '#ffd966');
                rect(lx, ly + 1, 1, 2, '#fffbe0');
            }
            const railY = floor + (thumbnail ? 3 : 7);
            rect(0, railY, w, 1, '#9ea8bd');
            rect(0, railY + 3, w, 1, '#7a8499');
            for (let x = 2; x < w; x += 6) rect(x, railY - 1, 2, 6, '#5c3a29');
            const gems = [['#c680ff', '#f0ccff'], ['#5eead4', '#ccfbf1'], ['#ff85c0', '#ffd6eb']];
            for (let i = 0; i < (thumbnail ? 5 : 11); i++) {
                const gx = 6 + random(w - 12), gy = floor;
                const [c1, c2] = gems[i % gems.length];
                const gh = (thumbnail ? 4 : 9) + random(thumbnail ? 4 : 8);
                rect(gx - 2, gy - gh + 2, 2, gh - 2, c1);
                rect(gx, gy - gh, 3, gh, c1);
                rect(gx + 1, gy - gh + 1, 1, gh - 2, c2);
            }
        }

        function svIsland() {
            gradient(0, h, night ? ['#1b0d17', '#331524', '#52222c'] : ['#3d1d2b', '#692e36', '#94433b']);
            const lavaY = h - (thumbnail ? 7 : 18);
            // Distant volcano caldera silhouette in the calm center
            const vx = round(w * 0.5), vw = thumbnail ? 24 : 52, vh = thumbnail ? 10 : 22;
            for (let i = 0; i < vh; i++) {
                const half = round(vw * 0.35 + i * 1.1);
                rect(vx - half, lavaY - vh + i, half * 2, 1, color('#4f2b30', '#2b151c'));
            }
            rect(vx - round(vw * 0.35), lavaY - vh, round(vw * 0.7), 2, '#ff8533');
            // Stepped basalt cliffs on left and right edges
            for (let i = 0; i < 4; i++) {
                const cw = thumbnail ? 14 - i * 3 : 32 - i * 7;
                const cy = lavaY - (i + 1) * (thumbnail ? 4 : 9);
                rect(0, cy, cw, h - cy, i % 2 ? '#3d2429' : '#2e1a1f');
                rect(w - cw, cy, cw, h - cy, i % 2 ? '#3d2429' : '#2e1a1f');
            }
            // Bright molten lava river with cooled basalt stepping stones
            rect(0, lavaY, w, h - lavaY, '#ff6e1a');
            rect(0, lavaY + 2, w, h - lavaY - 2, '#ff9e2c');
            for (let i = 0; i < (thumbnail ? 10 : 28); i++)
                rect(random(w), lavaY + random(h - lavaY), 4, 2, '#ffe566');
            for (let x = round(w * 0.25); x < round(w * 0.75); x += thumbnail ? 10 : 18) {
                rect(x, lavaY + 2, thumbnail ? 6 : 11, thumbnail ? 3 : 5, '#2b191d');
                rect(x + 1, lavaY + 2, thumbnail ? 4 : 8, 2, '#4d3036');
            }
            // Tropical ferns & cinder sparks on outer edges
            for (const fx of [3, w - 7]) {
                rect(fx, lavaY - (thumbnail ? 8 : 16), 3, thumbnail ? 5 : 9, '#3d8f4a');
                rect(fx - 2, lavaY - (thumbnail ? 9 : 18), 7, 2, '#6ec758');
            }
            for (let i = 0; i < (thumbnail ? 10 : 26); i++)
                rect(random(w), random(lavaY), 1, 1, '#ffd966cc');
        }

        const renderers = {
            'sv-spring': svSpring,
            'sv-beach': svBeach,
            'sv-autumn': svAutumn,
            'sv-winter': svWinter,
            'sv-mines': svMines,
            'sv-island': svIsland,
        };
        (renderers[skin] || svSpring)();
    }

    return { paint };
})();
