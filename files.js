// Files stay on device. The stable IDs in the project survive palette reordering.
const BeadFiles = (() => {
    const grid = typeof module === 'undefined' ? BeadGrid : require('./grid.js');
    const colors = typeof module === 'undefined' ? BeadColors : require('./colors.js');
    const { palette, ids, byCode, systems, code, ink } = colors;
    const maxSide = 8192;
    const maxPixels = 16_000_000;

    function validImage(w, h) {
        return Number.isInteger(w) && Number.isInteger(h) &&
            w > 0 && h > 0 && w <= maxSide && h <= maxSide && w * h <= maxPixels;
    }
    function canvas(w, h) {
        if (!validImage(w, h)) throw Error('imageLimit');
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
            done: [...p.done],
            doneColors: Object.fromEntries(Object.entries(p.doneColors).map(([board, colors]) =>
                [board, colors.map((id) => palette[id].id)])),
            source: p.source ? pngs.get(p.source) : null,
            config: p.config && { ...p.config, pins: (p.config.pins || []).map((id) => palette[id].id) },
            allowed: p.allowed.map((i) => palette[i].id),
            cells: Array.from(p.cells, (i) => (i ? palette[i].id : null)),
            locked: Array.from(p.locked),
        };
    }
    async function unpack(data) {
        function check(ok) {
            if (!ok) throw Error('badProject');
        }
        check(data && typeof data === 'object');
        const { version, name, w, h, brand, size, done, source, allowed, cells, locked, config } = data;
        const list = (a, n, test) => Array.isArray(a) && a.length === n && a.every(test);
        check(
            version === 1 &&
                grid.valid(w, h) &&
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
        const { doneColors: partial = {} } = data;
        check(partial && typeof partial === 'object' && !Array.isArray(partial));
        const doneColors = {}, completed = new Set(done);
        const pieces = grid.boards(w, h, size);
        for (const [key, codes] of Object.entries(partial)) {
            const index = Number(key);
            check(String(index) === key && Number.isInteger(index) && index >= 0 && index < count &&
                !completed.has(index) && Array.isArray(codes) && codes.length > 0 && codes.length <= ids.length);
            const piece = pieces[index], used = new Set();
            for (let y = piece.y; y < piece.y + piece.h; y++)
                for (let x = piece.x; x < piece.x + piece.w; x++) {
                    const id = cells[y * w + x];
                    if (id) used.add(id);
                }
            check(codes.every((id) => used.has(id)) && new Set(codes).size === codes.length && codes.length < used.size);
            doneColors[key] = codes.map((id) => byCode.get(id));
        }
        check(source === null || (typeof source === 'string' && source.startsWith('data:image/png;base64,')));
        let image = null;
        let settings = null;
        if (source) {
            // Validate cheap metadata before decoding the embedded PNG.
            check(config?.grid);
            const { grid: g, kind, method, limit, clean } = config;
            check(
                ['pixel', 'photo', 'chart'].includes(kind) && ['average', 'center', 'dominant'].includes(method)
            );
            check(Number.isInteger(limit) && limit >= 0 && limit <= ids.length && typeof clean === 'boolean');
            const { strategy = 'rgb', pins = [], correct = false, simplify = 0 } = config;
            check([0, 2, 3, 5].includes(simplify));
            check(['rgb', 'perceptual'].includes(strategy) && typeof correct === 'boolean' &&
                Array.isArray(pins) && pins.length <= (limit || ids.length) &&
                pins.every((id) => byCode.has(id)) && new Set(pins).size === pins.length);
            const { cols, rows, dx, dy, ox, oy } = g;
            check(grid.valid(cols, rows) && [dx, dy, ox, oy].every(Number.isFinite) &&
                dx > 0 && dy > 0 && dx <= maxSide && dy <= maxSide);
            image = await decode(source);
            check(Math.abs(ox) <= image.width && Math.abs(oy) <= image.height);
            pngs.set(image, source);
            settings = { kind, method, limit, clean, grid: { cols, rows, dx, dy, ox, oy },
                strategy, correct, simplify, pins: pins.map((id) => byCode.get(id)) };
        } else check(config === null);
        return {
            name,
            w,
            h,
            brand,
            size,
            done: [...new Set(done)],
            doneColors,
            source: image,
            config: settings,
            allowed: [...new Set(allowed.map((s) => byCode.get(s)))],
            cells: Uint16Array.from(cells, (s) => byCode.get(s) || 0),
            locked: Uint8Array.from(locked),
        };
    }
    // A transient failure must not permanently disable saving for the tab.
    let connection;
    function openDatabase() {
        if (connection) return connection;
        const opening = new Promise((resolve, reject) => {
            const request = indexedDB.open('perler-workshop', 1);
            request.onupgradeneeded = () => request.result.createObjectStore('projects');
            request.onerror = () => reject(request.error);
            request.onblocked = () => reject(Error('noSave'));
            request.onsuccess = () => {
                const db = request.result;
                if (connection !== opening) {
                    db.close();
                    return;
                }
                db.onclose = db.onversionchange = () => {
                    if (connection === opening) connection = null;
                    db.close();
                };
                resolve(db);
            };
        });
        connection = opening;
        opening.catch(() => {
            if (connection === opening) connection = null;
        });
        return opening;
    }

    // Version 0 means the slot is empty. Existing unversioned saves start at 1.
    // Keep the token outside downloaded projects and compare it in the same
    // transaction as the write so two tabs cannot both replace the same save.
    const savedImages = new WeakMap();
    async function loadLocal() {
        const db = await openDatabase();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('projects', 'readonly');
            const store = tx.objectStore('projects');
            const data = store.get('current');
            const version = store.get('currentVersion');
            data.onsuccess = () => {
                // Legacy saves already include the PNG. Reassemble split records
                // before unpack() so exported v1 projects keep the same format.
                if (data.result?.source !== 'currentSource') return;
                const image = store.get('currentSource');
                image.onsuccess = () => { data.result.source = image.result; };
            };
            tx.oncomplete = () => resolve({
                data: data.result, version: data.result === undefined ? 0 : version.result ?? 1,
            });
            tx.onabort = () => reject(tx.error);
        });
    }
    async function local(project, expected = 0) {
        if (!project) return (await loadLocal()).data;
        const db = await openDatabase();
        const data = pack(project);
        return new Promise((resolve, reject) => {
            const tx = db.transaction('projects', 'readwrite');
            const store = tx.objectStore('projects');
            const key = store.getKey('current');
            const version = store.get('currentVersion');
            let conflict = false;
            version.onsuccess = () => {
                const actual = key.result === undefined ? 0 : version.result ?? 1;
                if (actual !== expected) {
                    conflict = true;
                    tx.abort();
                    return;
                }
                if (project.source) {
                    if (savedImages.get(project.source) !== expected) store.put(data.source, 'currentSource');
                    data.source = 'currentSource';
                } else store.delete('currentSource');
                store.put(data, 'current');
                store.put(expected + 1, 'currentVersion');
            };
            tx.oncomplete = () => {
                if (project.source) savedImages.set(project.source, expected + 1);
                resolve(expected + 1);
            };
            tx.onabort = () => reject(conflict ? Error('saveConflict') : tx.error);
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
        for (const [id, count] of grid.stats(p.cells))
            rows.push([palette[id].id, p.brand, code(id, p.brand), palette[id].hex, count]);
        download(
            new Blob(['\uFEFF' + rows.map((r) => r.join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }),
            p.name + '.csv'
        );
    }
    return {
        palette, ids, systems, code, ink, part: grid.part, validImage, maxSide,
        canvas, readImage, pack, unpack, local, loadLocal, save, csv, download,
    };
})();
if (typeof module !== 'undefined') module.exports = BeadFiles;
