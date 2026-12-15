// Original landscapes in low-resolution pixels. Each scene sits behind the editor
// and is redrawn only on layout or appearance changes, never on brush strokes.
const StudioScenery = (() => {
    const loaded = new Map();
    const scenes = new WeakMap();
    function asset(canvas, ctx, key, x, y, maxWidth, maxHeight, opacity = 1) {
        const src = typeof STUDIO_ASSETS !== 'undefined' ? STUDIO_ASSETS[key] : null;
        if (!src) return;
        if (!loaded.has(key)) {
            const image = new Image();
            const waiting = new Set();
            loaded.set(key, { image, waiting });
            image.onload = () => {
                for (const target of waiting) {
                    const scene = scenes.get(target);
                    if (scene && target.isConnected) paint(target, scene.skin, scene.night, scene.thumbnail);
                }
                waiting.clear();
            };
            image.onerror = () => waiting.clear();
            image.src = src;
        }
        const { image, waiting } = loaded.get(key);
        if (!image.complete) {
            waiting.add(canvas);
            return;
        }
        if (!image.naturalWidth) return;
        const scale = Math.min(maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;
        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(image, Math.round(x), Math.round(y), Math.round(width), Math.round(height));
        ctx.restore();
    }
    function paint(canvas, skin, night, thumbnail = false) {
        scenes.set(canvas, { skin, night, thumbnail });
        const scale = thumbnail ? Math.max(1, canvas.clientHeight / 56) : Math.max(2, Math.min(4, Math.round(canvas.clientHeight / 240)));
        const w = Math.round(canvas.clientWidth / scale);
        const h = Math.round(canvas.clientHeight / scale);
        if (!w || !h) return;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        const round = Math.round;
        const color = (day, dark) => (night ? dark : day);
        let seed = 7123;
        function random(max) {
            seed = (seed * 16807) % 2147483647;
            return Math.floor(seed * max / 2147483647);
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
        function stars() {
            for (let i = 0; i < w * h / 420; i++) {
                const x = random(w), y = random(h * 0.68);
                if (i % 10 === 0) {
                    rect(x - 1, y, 3, 1, '#fff6d999');
                    rect(x, y - 1, 1, 3, '#fff6d999');
                }
                rect(x, y, 1, 1, '#ffffe8');
            }
        }
        function sky(stops, square = false) {
            gradient(0, h, night ? ['#19224a', '#55518b', '#d28b94'] : stops);
            if (night) stars();
            const r = thumbnail ? 5 : 10, x = w - r * 2 - 5, y = round(h * 0.15);
            const light = night ? '#fff8da' : '#fff2a5';
            if (square) {
                rect(x - r, y - r, 2 * r, 2 * r, light);
                rect(x - r + 2, y - r + 2, 2 * r - 4, 2 * r - 4, '#ffffec');
            } else {
                disk(x, y, r + 4, '#fff1ab32');
                disk(x, y, r + 1, '#fff2ad65');
                disk(x, y, r, light);
                if (night) disk(x + 3, y - 3, r - 1, '#2b2e5c');
            }
            for (let j = 0; j < (thumbnail ? 2 : 4); j++) {
                const cy = round(h * (0.15 + j * 0.14));
                for (let cx = j % 2 ? -25 : 1; cx < w; cx += 68 + random(44)) {
                    if (Math.abs(cy-y)<r+6 && Math.abs(cx+15-x)<r+20) continue;
                    const base = color('#fffcf0cf', '#bcafe53d');
                    const shade = color('#e4f3fbd9', '#ac9fdc31');
                    const n = 18 + random(15);
                    rect(cx, cy, n, 2, shade);
                    rect(cx + 2, cy - 2, n - 6, 2, base);
                    if (square) {
                        rect(cx + 7, cy - 5, 13, 3, base);
                        rect(cx + n + 4, cy + 3, 8, 2, shade);
                    } else {
                        rect(cx + 5, cy - 4, n - 13, 2, base);
                        rect(cx + 9, cy - 6, 6, 2, base);
                        rect(cx - 2, cy + 2, 12, 1, shade);
                        rect(cx + n + 3, cy + 1, 6, 1, base);
                    }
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
            rect(x, y, 1, 5, '#459350');
            rect(x - 1, y, 3, 1, c);
            rect(x, y - 1, 1, 3, c);
            rect(x, y, 1, 1, '#ffaf3b');
        }
        function farm() {
            sky(['#73c6eb', '#ffefba', '#ffcf88']);
            const floor = h - (thumbnail ? 8 : 22);
            hills(h * .5, h * .095, 16, color('#94b6bc', '#514e7b'), 64);
            hills(h * .58, h * .082, 22, color('#6fa6a0', '#35466b'), 25);
            hills(h * .66, h * .07, 16, color('#5b9582', '#263e5d'), 80);
            const pine = color(['#346d5b', '#4c8b57', '#7cb84b'], ['#152f41', '#1d4656', '#31626b']);
            function fir(x, y, size) {
                rect(x, y - size, 2, size, color('#965739','#412e42'));
                for (let i = 0; i < size - 3; i++) {
                    const width = Math.floor(i * 0.25 + (i % 6) * 0.42);
                    rect(x - width, y - size + i, 2 * width + 1, 1, pine[0]);
                    rect(x - width, y - size + i, width + 1, 1, pine[1]);
                    if (i % 6 !== 5) rect(x - width, y - size + i, 1 + random(2), 1, pine[2]);
                }
            }
            for (let x = -4; x < w + 10; x += 4 + random(7)) {
                const y = round(h * .78 + 4 * Math.sin(x / 14));
                fir(x, y, 6 + random(thumbnail ? 8 : 19));
            }
            hills(h * .775, 4, 16, color('#91bb50','#3e634e'), 38);
            hills(h * .84, 4, 11, color('#cbdc68','#57744c'), 16);
            rect(0, floor, w, h - floor, color('#9ec957','#34554b'));
            for (let i = 0; i < w; i++) {
                const y = floor + random(h - floor);
                rect(random(w), y, random(3) + 1, 1, color(i % 2 ? '#bdd95e' : '#81b351', '#416855'));
            }
            if (!thumbnail) {
                fir(1, floor, 46);
                fir(w - 2, floor - 4, 38);
            }
            // Small timber cottage and a windmill on opposite edges of the valley.
            const house = [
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
            const wood = {
                k:'#613a32', d:'#a45129', r:'#ca5230', p:'#ff8750',
                w:color('#ffefb3','#be845f'), y: color('#f8be66','#956054'), b:color('#83c1cb','#ffff88')
            };
            const homeX = thumbnail ? 2 : 7;
            rect(homeX + 1, floor, 22, 2, color('#679549','#274539'));
            sprite(homeX, floor - house.length + 1, house, wood);
            for (let i = 0; i < 4; i++) rect(homeX + 15 + (i % 2) * 2, floor - 17 - i * 3, i + 1, 2, '#fff8db9e');
            const mx = w - (thumbnail ? 16 : 21), my = floor - (thumbnail ? 13 : 19);
            for (let i = my; i <= floor; i++) {
                const r = 3 + Math.floor((i - my) / 6);
                rect(mx - r, i, 2 * r + 1, 1, wood.k);
                rect(mx - r + 1, i, 2 * r - 1, 1, wood.y);
                rect(mx - r + 1, i, r, 1, wood.w);
            }
            for (let i = 0; i <= 5; i++) rect(mx - i, my - 5 + i, i * 2 + 1, 1, i === 5 ? wood.k : wood.r);
            rect(mx - 1, floor - 4, 3, 5, wood.k);
            rect(mx - 1, floor - 8, 2, 2, wood.b);
            for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
                for (let i = 1; i < 10; i++) {
                    const x = mx + i * sx, y = my + i * sy;
                    rect(x - 1, y, 3, 1, wood.k);
                    if (i > 2) rect(x + (sx === sy ? 0 : -2), y - 1, 3, 1, wood.w);
                }
            }
            disk(mx, my, 2, wood.k);
            rect(mx, my, 1, 1, '#ffee87');
            if (!thumbnail) {
                for (let x = -3; x < w; x += 10) {
                    rect(x, floor + 9, 10, 2, wood.k);
                    rect(x, floor + 8, 10, 1, '#ffce84');
                    rect(x, floor + 5, 3, 9, wood.k);
                    rect(x, floor + 5, 2, 7, '#e59856');
                    rect(x, floor + 5, 3, 1, '#ffdc94');
                }
            }
            for (let x = 0; x < w; x += 2 + random(2)) {
                const y = h - 5 - random(thumbnail ? 3 : 8);
                rect(x, y, 1, h - y, '#ba7d37');
                for (let i = 0; i < 3; i++) rect(x - (i % 2), y + i, 2, 1, i ? '#f7b83d' : '#fff29b');
                if (random(3) === 0) flower(x, h - 3 - random(3), random(2) ? '#fff9dd' : '#ff9262');
            }
        }
        function blocks() {
            sky(['#639fe9', '#b7e4fc', '#fff5c5'], true);
            for (let layer = 0; layer < 2; layer++) {
                const stone = color(['#88b5ce','#6896a9'], ['#494775','#344268'])[layer];
                const grass = color(['#92cbb0','#72ac89'], ['#535c7e','#415676'])[layer];
                for (let x = 0; x < w; x += 8) {
                    const y = round(h * (.46 + layer * .16)) + 6 * round(1.5 * Math.sin(x / 11 + layer * 3)) + random(2) * 6;
                    rect(x, y, 8, h - y, stone);
                    rect(x, y, 8, 4, grass);
                }
            }
            const floor = h - (thumbnail ? 7 : 24);
            rect(0, floor - 6, w, 15, color('#61add6', '#325a99'));
            for (let i = 0; i < w / 4; i++) rect(random(w), floor - random(7), 5, 1, '#dafeff70');
            function tree(x, y, size) {
                const b = size;
                rect(x, y - b * 4, b, b * 4, '#774829');
                rect(x + 1, y - b * 3, 2, b * 3, '#a87844');
                rect(x + b - 2, y - b * 4, 2, b * 4, '#563c27');
                for (let j = 0; j < 3; j++) {
                    const width = j ? 5 : 3;
                    for (let i = -Math.floor(width / 2); i <= width / 2; i++) {
                        const u = x + i * b, v = y - (5 - j) * b;
                        const shade = j + (i > 1 ? 1 : 0);
                        rect(u, v, b, b, ['#92d553','#65b944','#49953c','#357638'][shade]);
                        for (let k = 0; k < b; k++) rect(u + random(b - 1),v + random(b - 1), 2, 2, random(2) ? '#1e502738' : '#eaff653e');
                    }
                }
            }
            const b = thumbnail ? 6 : 12;
            for (let i = 0; i * b < w; i++) {
                const x = b * i, edge = Math.min(i, Math.ceil(w / b) - i - 1);
                const y = floor - (edge < 3 ? b : 0);
                for (let v = y; v < h; v += b) {
                    rect(x, v, b, b, '#925f40');
                    for (let j = 0; j < b; j++) rect(x + random(b - 1), v + random(b - 1), 2, 2, ['#774b35','#b0784b','#88543c','#a16840'][random(4)]);
                    rect(x, v + b - 1, b, 1, '#472e2238');
                    rect(x, v, 1, b, '#e5cd9a40');
                }
                for (let j = 0; j < b; j += 2) rect(x + j, y, 2, 2 + random(4), random(2) ? '#65ad34' : '#488f33');
                rect(x, y, b, 1, '#a4db47');
                if (edge === 1 || edge === 5) tree(x + 1, y, edge === 1 ? b - 2 : round(b / 2));
                if (edge === 3) flower(x + 3, y - 5, '#ff7151');
            }
            if (night) rect(0, floor - b * 6, w, b * 10, '#12276042');
        }
        function coast() {
            sky(['#86d9ee', '#e1f5ec', '#ffd6ae']);
            const y = round(h * .61);
            hills(y + 1, 6, 14, color('#7dbab4','#35597a'));
            gradient(y,h-y,night ? ['#2b6181','#19364e'] : ['#459ac0','#60c7d0','#ace6da']);
            rect(0, y, w, 1, '#fff8cf90');
            for (let i = 0; i < w * h / 105; i++) {
                const x = random(w);
                rect(x,y+random(h-y),random(7)+1,1,Math.abs(x - w + 24) < 9 ? '#fff7d999' : '#f6fff548');
            }
            const gull = ['##....##','..#..#..','...##...'];
            for (const [i,j] of [[9,.29],[19,.24],[w-15,.38]]) sprite(i,h*j,gull,{'#':color('#386982','#ffedc2')});
            const tx = thumbnail ? 13 : 19, ty = y + 8;
            const roof = color('#ac4e3b','#a05848');
            for (let row = 0; row < 7; row++) rect(tx - row - 5, ty - 2 + row, 10 + row * 2, 1, color('#518c73','#224150'));
            for (let i = 0; i < 19; i++) {
                const r = 4 - Math.floor(i / 9);
                rect(tx - r, ty - i, r * 2 + 1, 1, Math.floor(i / 4) % 2 ? '#ef795c' : '#fff6de');
                rect(tx + r - 1, ty - i, 2, 1, '#5d476a4d');
            }
            rect(tx - 1,ty - 4,3,5,'#394a60');
            rect(tx - 4,ty - 19,9,1,'#414e60');
            rect(tx - 3,ty - 24,7,5,'#47576c');
            rect(tx - 2,ty - 24,5,4,'#fff3a8');
            if (night) disk(tx,ty - 22,8,'#fff2a648');
            for (let i=0; i<5; i++) rect(tx - i,ty - 29 + i,i * 2 + 1,1,roof);
            rect(tx,ty - 32,1,4,roof);
            for(let i = 0; i < 14; i++) {
                const x = i * 2;
                rect(x,ty+1+random(2),3,4+random(3),color('#526973','#243e52'));
            }
            function sail(x,b) {
                rect(x,b-17,1,18,'#5a4850');
                for(let i=0;i<13;i++) {
                    const r = Math.floor(i * .6);
                    rect(x-r-1,b-15+i,r,1,'#fff8df');
                    rect(x+1,b-15+i,r,1,i<8 ? '#ffb498' : '#ed7462');
                }
                for(let i=0;i<3;i++) rect(x-9+i,b+i,18-i*2,1,color('#325060','#da9b76'));
                rect(x-10,b+3,20,1,'#ecffff');
            }
            sail(w - 18,y + round((h-y)*.55));
            for (let x = 0; x < w; x++) {
                const shore = h - (thumbnail ? 4 : 11) + Math.sin(x / 11) * 2;
                rect(x, shore - 3,1,4,'#e9fffcad');
                rect(x, shore,1,15,color('#f8dca5','#7c7473'));
            }
        }
        function arcade() {
            const y = round(h * .73);
            gradient(0, y, night ? ['#100d2d','#40205d','#ab367a'] : ['#372c86','#9353d8','#ff85ac']);
            stars();
            const r = thumbnail ? 11 : 18;
            const sx = w - r - (thumbnail ? 6 : 10);
            for(let i = -r; i<=r; i++) {
                const width = Math.floor(Math.sqrt(r*r - i*i));
                if (i < -2 || i % 3) rect(sx - width,y - r + i - 7, 2*width, 1,i < -2 ? '#ffda77' : '#ff877b');
            }
            for(let k=0; k<2; k++) {
                for(let x=0; x<w;) {
                    const a = 5 + random(8);
                    const maxHeight = Math.abs(x - sx) < r + 4 ? (k ? .04 : .08) : (k ? .14 : .29);
                    const top = y - 4 - random(h * maxHeight);
                    const fill = k ? '#19162e' : '#462670';
                    rect(x, top, a, y - top, fill);
                    rect(x, top, a, 1, '#db6ce6');
                    if(random(3) === 1) {
                        rect(x+2,top - 6,1,6,fill);
                        rect(x+2,top - 7,1,1,'#ffb8ff');
                    }
                    for (let j=top+3;j<y-1;j+=3) for(let i=x+1; i<x+a-1; i+=3)
                        if(random(3)) rect(i,j,1,2,['#e976c3','#6379ed','#60cdef','#8850be'][random(4)]);
                    x+=a;
                }
            }
            gradient(y,h-y,['#271846','#17162e']);
            for (let i=0; i<h-y; i+=1+Math.ceil(i*.32)) rect(0,y+i,w,1,'#fa5ce49c');
            for (let i=-w/2; i<w/2; i+=12) {
                for (let j=0; j<h-y; j++) rect(w/2 + i * (1+j/(h-y)*1.5), y+j, 1, 1,'#9a76efb3');
            }
            rect(0,y,w,1,'#67f7ff');
            sprite(7,h*.24,['....y..','...yy..','..yy...','.yyyyy.','...yy..','..yy...','.y.....'],{y:'#fff776'});
        }
        function garden() {
            if (!thumbnail) return;
            sky(['#bba8ff','#ffe7f5']);
            hills(h*.69,3,10,color('#b2a9e6','#6761a6'));
            hills(h*.83,2,9,color('#bade8e','#499577'));
            for(let x=4; x<w; x+=11) flower(x,h-6-random(3),'#fff');
            for(const x of [10,w-21]) sprite(x,h-13,['...ppp...','.pppwwpp.','ppwpppppp','ppppppwwp','...www...','...www...'],{p:'#ee647b',w:'#fff7dd'});
        }
        ({ farm, blocks, coast, arcade, garden })[skin]();
        if (skin === 'farm') {
            const size = thumbnail ? 24 : 78;
            asset(canvas, ctx, 'junimo', thumbnail ? 2 : 3, h - size * 1.18, size, size * 1.35);
            asset(canvas, ctx, 'stardrop', w - (thumbnail ? 28 : 52), thumbnail ? 7 : h * .19, thumbnail ? 22 : 34, thumbnail ? 22 : 34);
        } else if (skin === 'blocks') {
            const size = thumbnail ? 22 : 72;
            asset(canvas, ctx, 'grass', thumbnail ? 3 : 4, h - size * .82, size, size);
            asset(canvas, ctx, 'crafting', w - size - (thumbnail ? 3 : 5), h - size * .88, size, size);
            asset(canvas, ctx, 'diamond', w - (thumbnail ? 26 : 50), thumbnail ? 5 : h * .18, thumbnail ? 20 : 30, thumbnail ? 20 : 30);
        } else if (skin === 'arcade') {
            asset(canvas, ctx, 'diamond', w - (thumbnail ? 26 : 52), thumbnail ? 6 : h * .18, thumbnail ? 20 : 32, thumbnail ? 20 : 32, .94);
        }
    }
    return { paint };
})();
