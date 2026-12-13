// Files stay on device. The stable IDs in the project survive palette reordering.
const BeadFiles = (() => {
    const palette = [null, ...getAllColors()];
    const ids = palette.slice(1).map((_, i) => i + 1);
    const byCode = new Map(ids.map((id) => [palette[id].id, id]));
    const systems = ['MARD', 'COCO', '漫漫', '盼盼', '咪小窝'];
    function code(id, brand) {
        if (!id) return '';
        const mard = palette[id].id;
        if (brand === 'MARD') return mard;
        const other = getColorCodeBySystem(mard, brand);
        return other && other !== '-' ? other : 'M-' + mard;
    }
    function canvas(w, h) {
        if (!(w > 0 && h > 0 && w <= 8192 && h <= 8192 && w * h <= 16000000)) throw Error('imageLimit');
        return Object.assign(document.createElement('canvas'), { width: w, height: h });
    }
    async function decode(url) {
        const image = new Image();
        image.src = url;
        await image.decode();
        const out = canvas(image.naturalWidth, image.naturalHeight);
        out.getContext('2d', { willReadFrequently: true }).drawImage(image, 0, 0);
        return out;
    }
    async function readImage(file) {
        const url = URL.createObjectURL(file);
        try {
            return await decode(url);
        } finally {
            URL.revokeObjectURL(url);
        }
    }
    const pngs = new WeakMap();
    function pack(p) {
        if (p.source && !pngs.has(p.source)) {
            const url = p.source.toDataURL();
            if (!url.startsWith('data:image/png;base64,')) throw Error('imageLimit');
            pngs.set(p.source, url);
        }
        return {
            version: 1,
            name: p.name,
            w: p.w,
            h: p.h,
            brand: p.brand,
            size: p.size,
            done: p.done,
            source: p.source ? pngs.get(p.source) : null,
            config: p.config,
            allowed: p.allowed.map((i) => palette[i].id),
            cells: Array.from(p.cells, (i) => (i ? palette[i].id : null)),
            locked: Array.from(p.locked),
        };
    }
    async function unpack(data) {
        function check(ok) {
            if (!ok) throw Error('badProject');
        }
        const { version, name, w, h, brand, size, done, source, allowed, cells, locked, config } = data;
        const list = (a, n, test) => Array.isArray(a) && a.length === n && a.every(test);
        check(
            version === 1 &&
                BeadGrid.valid(w, h) &&
                systems.includes(brand) &&
                typeof name === 'string' &&
                name.length <= 100 &&
                Number.isInteger(size) &&
                size >= 5 &&
                size <= 100
        );
        const count = Math.ceil(w / size) * Math.ceil(h / size);
        check(
            Array.isArray(done) &&
                done.length <= count &&
                done.every((i) => Number.isInteger(i) && i >= 0 && i < count)
        );
        check(
            Array.isArray(allowed) &&
                allowed.length > 0 &&
                allowed.length <= ids.length &&
                allowed.every((s) => byCode.has(s))
        );
        check(
            list(cells, w * h, (s) => s === null || byCode.has(s)) &&
                list(locked, w * h, (v) => v === 0 || v === 1)
        );
        check(source === null || (typeof source === 'string' && source.startsWith('data:image/png;base64,')));
        const image = source ? await decode(source) : null;
        if (image) {
            pngs.set(image, source);
            const { grid: g, kind, method, limit, clean } = config;
            check(
                ['pixel', 'photo', 'chart'].includes(kind) && ['average', 'center', 'dominant'].includes(method)
            );
            check(Number.isInteger(limit) && limit >= 0 && limit <= ids.length && typeof clean === 'boolean');
            check(
                BeadGrid.valid(g.cols, g.rows) &&
                    [g.dx, g.dy, g.ox, g.oy].every(Number.isFinite) &&
                    g.dx > 0 &&
                    g.dy > 0 &&
                    g.dx <= 8192 &&
                    g.dy <= 8192 &&
                    Math.abs(g.ox) <= image.width &&
                    Math.abs(g.oy) <= image.height
            );
        } else check(config === null);
        return {
            name,
            w,
            h,
            brand,
            size,
            done: [...new Set(done)],
            source: image,
            config,
            allowed: [...new Set(allowed.map((s) => byCode.get(s)))],
            cells: Uint16Array.from(cells, (s) => byCode.get(s) || 0),
            locked: Uint8Array.from(locked),
        };
    }
    let connection;
    async function local(project) {
        if (!connection)
            connection = new Promise((resolve, reject) => {
                const request = indexedDB.open('perler-workshop', 1);
                request.onupgradeneeded = () => request.result.createObjectStore('projects');
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
                request.onblocked = () => reject(Error('noSave'));
            });
        const db = await connection;
        return new Promise((resolve, reject) => {
            const tx = db.transaction('projects', project ? 'readwrite' : 'readonly');
            const store = tx.objectStore('projects');
            const req = project ? store.put(pack(project), 'current') : store.get('current');
            tx.oncomplete = () => resolve(req.result);
            tx.onabort = () => reject(tx.error);
        });
    }
    function download(blob, name) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name.replace(/[\\/:*?"<>|]/g, '-');
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
    function save(p) {
        download(new Blob([JSON.stringify(pack(p))], { type: 'application/json' }), p.name + '.beads.json');
    }
    function csv(p) {
        const rows = [['MARD', 'System', 'Code', 'HEX', 'Count']];
        for (const [id, count] of BeadGrid.stats(p.cells))
            rows.push([palette[id].id, p.brand, code(id, p.brand), palette[id].hex, count]);
        download(
            new Blob(['\uFEFF' + rows.map((r) => r.join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }),
            p.name + '.csv'
        );
    }
    function part(p, rect) {
        const { x, y, w, h } = rect;
        const cells = new Uint16Array(w * h);
        for (let j = 0; j < h; j++) {
            const start = (j + y) * p.w + x;
            cells.set(p.cells.subarray(start, start + w), j * w);
        }
        return { ...p, x, y, w, h, cells };
    }
    function ink(id) {
        const { r, g, b } = palette[id].rgb;
        return r * 0.299 + g * 0.587 + b * 0.114 < 143 ? '#ffffff' : '#211930';
    }
    return { palette, ids, systems, code, canvas, readImage, pack, unpack, local, save, csv, download, part, ink };
})();
