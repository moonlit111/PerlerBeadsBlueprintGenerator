'use strict';
(() => {
    const $ = (id) => document.getElementById(id);
    const all = (selector) => [...document.querySelectorAll(selector)];
    const t = (key, params) => i18n.t(key, params);
    const { palette, ids, code, systems, part, canvas } = BeadFiles;
    const G = BeadGrid;
    const screen = $('mainCanvas'),
        ctx = screen.getContext('2d');
    const modal = $('modal'),
        content = $('content'),
        actions = $('dialogActions');
    const mobile = matchMedia('(max-width:930px)');
    const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
    const on = (id, handler, event = 'click') => $(id).addEventListener(event, handler);
    const active = (el, yes) => {
        el.classList.toggle('active', yes);
        el.setAttribute('aria-pressed', String(yes));
    };
    function node(tag, text = '', className = '') {
        return Object.assign(document.createElement(tag), { textContent: text, className });
    }
    function button(text, fn, style = 'raised', symbol) {
        const b = node('button', text, style);
        if (symbol) b.insertAdjacentHTML('afterbegin', icon(symbol));
        b.onclick = fn;
        return b;
    }
    function input(title, type, value, min, max) {
        const el = node('input');
        el.type = type;
        if (type === 'checkbox') el.checked = value;
        else el.value = value;
        if (min !== undefined) Object.assign(el, { min, max });
        const label = node('label', t(title));
        label.append(el);
        content.append(label);
        return el;
    }
    let toastTimer;
    function toast(msg) {
        const box = $('toast');
        (modal.open ? modal : document.body).append(box);
        box.hidden = false;
        box.textContent = msg;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            box.hidden = true;
        }, 3200);
    }
    function show(title, confirm, ok = 'btn_confirm') {
        $('modalTitle').textContent = t(title);
        content.replaceChildren();
        actions.replaceChildren();
        if (confirm)
            actions.append(
                button(t('btn_cancel'), () => modal.close()),
                button(
                    t(ok),
                    () => {
                        if (confirm() !== false) modal.close();
                    },
                    'raised gold'
                )
            );
        if (!modal.open) modal.showModal();
        content.scrollTop = 0;
    }
    function ask(message, yes, save = false) {
        show('app_title', yes);
        content.append(node('p', t(message)));
        if (save) content.append(button(t('save'), () => BeadFiles.save(project), 'raised', 'download'));
    }
    function drawer(id) {
        for (const key of ['tools', 'inspector']) $(key).classList.toggle('open', key === id);
        $('shade').hidden = !id || !mobile.matches;
    }
    const picture = (source) =>
        source.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, source.width, source.height);
    const regular = (source, cols, rows) => ({
        cols,
        rows,
        dx: source.width / cols,
        dy: source.height / rows,
        ox: 0,
        oy: 0,
    });
    const pattern = (name, w, h) => ({
        name,
        w,
        h,
        source: null,
        config: null,
        cells: new Uint16Array(w * h),
        locked: new Uint8Array(w * h),
        brand: 'MARD',
        allowed: ids,
        size: 29,
        done: [],
    });
    function sample() {
        const source = studioCat(),
            p = pattern(t('sample'), source.width, source.height);
        p.source = source;
        p.config = { kind: 'pixel', grid: regular(source, p.w, p.h), method: 'dominant', limit: 0, clean: false };
        p.cells = G.match(G.sample(picture(source), p.config.grid, 'dominant'), palette, ids);
        return p;
    }

    let project,
        draft = null,
        mode = 'editing',
        tool = 'brush',
        chosen = 8,
        tab = 'used',
        board = 0,
        highlight = 0;
    let pristine = true,
        saveTimer,
        revision = 0,
        ready = false;
    const past = [],
        future = [];
    const view = { x: 0, y: 0, zoom: 1, original: false, grid: true, codes: false, beads: false };
    let frame = 0,
        geometry,
        selection = null,
        hover = -1;
    function status(key) {
        $('saved').textContent = t(key);
        $('saved').classList.toggle('warning', key === 'noSave');
    }
    async function saveLocal() {
        clearTimeout(saveTimer);
        saveTimer = 0;
        const current = revision;
        try {
            await BeadFiles.local(project);
            if (current === revision) status('saved');
        } catch {
            if (current === revision) status('noSave');
        }
    }
    function changed() {
        pristine = false;
        revision++;
        clearTimeout(saveTimer);
        status('saving');
        saveTimer = setTimeout(saveLocal, 220);
    }
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && saveTimer) saveLocal();
    });
    window.addEventListener('pagehide', () => {
        if (saveTimer) saveLocal();
    });
    function start(p) {
        project = p;
        draft = null;
        past.length = future.length = 0;
        board = 0;
        highlight = 0;
        tab = p.cells.some(Boolean) ? 'used' : 'all';
        chosen = p.allowed.includes(8) ? 8 : p.allowed[0];
        $('search').value = '';
        selectTool('brush');
        workspace('editing');
        changed();
    }
    function replace(p) {
        if (pristine) start(p);
        else ask('replaceProject', () => start(p), true);
    }
    // Published snapshots are never mutated. A stroke edits private cell arrays until pointerup.
    function commit(p, reset = false) {
        past.push(project);
        if (past.length > 50) past.shift();
        // Editing shares the image. Repeated regenerations can retain distinct full-size sources.
        const retained = new Set([p.source]);
        let pixels = p.source ? p.source.width * p.source.height : 0;
        for (let i = past.length - 1; i >= 0; i--) {
            const src = past[i].source;
            if (src && !retained.has(src)) {
                pixels += src.width * src.height;
                if (pixels > 32000000) {
                    past.splice(0, i + 1);
                    break;
                }
                retained.add(src);
            }
        }
        future.length = 0;
        project = p;
        if (reset) {
            board = 0;
            fit();
        }
        changed();
        refresh();
    }
    function travel(from, to) {
        if (!from.length || mode !== 'editing' || pointers.size) return;
        to.push(project);
        const old = project;
        project = from.pop();
        if (old.w !== project.w || old.h !== project.h || old.source !== project.source) fit();
        if (!project.allowed.includes(chosen)) chosen = project.allowed[0];
        board = 0;
        view.original = false;
        changed();
        refresh();
    }
    function editable() {
        return { ...project, cells: project.cells.slice(), locked: project.locked.slice() };
    }
    function edited(p) {
        if (!p.cells.some((v, i) => v !== project.cells[i] || p.locked[i] !== project.locked[i])) return;
        const cols = Math.ceil(p.w / p.size);
        const touched = new Set();
        p.cells.forEach((v, i) => {
            if (v !== project.cells[i])
                touched.add(Math.floor((i % p.w) / p.size) + cols * Math.floor(i / p.w / p.size));
        });
        p.done = p.done.filter((i) => !touched.has(i));
        commit(p);
    }
    function workspace(next) {
        if (next === 'generation' && !draft) {
            if (!project.source) {
                chooseImage('pixel');
                return;
            }
            makeDraft(project.source, project.name, project.config.kind, false, project.config);
        }
        cancelSelection();
        mode = next;
        $('workspace').dataset.mode = mode;
        syncPanels();
        for (const b of all('[data-ws]')) active(b, b.dataset.ws === mode);
        drawer();
        highlight = 0;
        hover = -1;
        view.original = mode === 'generation' || (mode === 'identify' && !!(draft?.source || project.source));
        if (mode === 'identify') {
            $('similarColorsList').replaceChildren();
            $('pickedColorInfo').textContent = t('msg_click_to_identify');
        }
        view.grid = mode !== 'identify';
        $('focusRow').value = 0;
        fit();
        refresh();
    }
    function parts() {
        return G.boards(project.w, project.h, project.size);
    }
    function visible() {
        if (mode === 'generation' || (mode === 'identify' && draft)) return draft.preview || draft;
        if (mode === 'build') return part(project, parts()[board]);
        return stroke?.p || project;
    }
    function original() {
        return mode === 'generation' || (mode === 'identify' && draft) ? draft.source : project.source;
    }
    function refresh() {
        const p = visible();
        $('filename').textContent =
            mode === 'build'
                ? '#' + (board + 1) + ' / ' + parts().length + '  ' + project.name
                : mode === 'generation' || (mode === 'identify' && draft)
                  ? draft.name
                  : project.name;
        $('rename').disabled = mode === 'generation' || !!(mode === 'identify' && draft);
        $('exportBtn').disabled = mode === 'generation' || mode === 'identify';
        $('colorSystem').value = project.brand;
        for (const id of ['undoBtn', 'mobileUndo']) $(id).disabled = mode !== 'editing' || !past.length;
        for (const id of ['redoBtn', 'mobileRedo']) $(id).disabled = mode !== 'editing' || !future.length;
        const mobileLabels = {
            editing: ['box', 'palette'],
            generation: ['source', 'target'],
            build: ['build', 'materials'],
            identify: ['start', 'tab_identify'],
        };
        ['mobileToggle', 'mobilePalette'].forEach((key, i) => {
            const label = [...$(key).childNodes].find(
                (n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim()
            );
            label.textContent = t(mobileLabels[mode][i]);
        });
        if (mode === 'build') showBoard(p);
        $('beadCount').previousElementSibling.textContent = t(mode === 'build' ? 'boardTotal' : 'total');
        if (mode === 'editing' || mode === 'build') {
            const list = G.stats(p.cells);
            $('beadCount').textContent = list.reduce((n, [, count]) => n + count, 0).toLocaleString();
            $('colorCountInfo').textContent = list.length;
            $('boardCount').textContent = parts().length;
            displayPalette(list);
        }
        if (mode === 'generation') showDraft();
        requestDraw();
    }
    function fit() {
        Object.assign(view, { x: 0, y: 0, zoom: 1 });
        requestDraw();
    }
    function zoom(factor, x = screen.clientWidth / 2, y = screen.clientHeight / 2) {
        const level = clamp(view.zoom * factor, 0.2, 100),
            ratio = level / view.zoom;
        view.x += (x - screen.clientWidth / 2 - view.x) * (1 - ratio);
        view.y += (y - screen.clientHeight / 2 - view.y) * (1 - ratio);
        view.zoom = level;
        requestDraw();
    }
    function requestDraw() {
        if (frame) return;
        frame = requestAnimationFrame(() => {
            frame = 0;
            if (ready) draw();
        });
    }
    function draw() {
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
        const p = visible(),
            src = original(),
            raw = !!src && view.original;
        if (!raw && !p.cells) return;
        const w = raw ? src.width : p.w,
            h = raw ? src.height : p.h;
        const margin = mode === 'build' ? 36 : Math.min(30, width * 0.05, height * 0.055);
        const s = Math.max(0.001, Math.min((width - 2 * margin) / w, (height - 2 * margin) / h)) * view.zoom;
        view.x = clamp(view.x, -(s * w + width) * 0.47, (s * w + width) * 0.47);
        view.y = clamp(view.y, -(s * h + height) * 0.47, (s * h + height) * 0.47);
        const x = (width - w * s) / 2 + view.x,
            y = (height - h * s) / 2 + view.y;
        geometry = { x, y, w, h, s, raw };
        const css = getComputedStyle(document.body);
        const line = css.getPropertyValue('--ink'),
            paper = css.getPropertyValue('--board');
        ctx.fillStyle = '#48316d3b';
        ctx.fillRect(x + 4, y + 5, w * s, h * s);
        if (raw) {
            ctx.fillStyle = paper;
            ctx.fillRect(x, y, w * s, h * s);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(src, x, y, w * s, h * s);
            const g = mode === 'generation' || (mode === 'identify' && draft) ? draft.grid : project.config?.grid;
            if (g && view.grid) {
                ctx.save();
                ctx.translate(x + g.ox * s, y + g.oy * s);
                ctx.beginPath();
                if (g.dx * s >= 3)
                    for (let i = 0; i <= g.cols; i++) {
                        ctx.moveTo(i * g.dx * s, 0);
                        ctx.lineTo(i * g.dx * s, g.rows * g.dy * s);
                    }
                if (g.dy * s >= 3)
                    for (let i = 0; i <= g.rows; i++) {
                        ctx.moveTo(0, i * g.dy * s);
                        ctx.lineTo(g.cols * g.dx * s, i * g.dy * s);
                    }
                ctx.lineWidth = 1;
                ctx.strokeStyle = 'rgba(41,19,70,.48)';
                ctx.stroke();
                ctx.setLineDash([3, 4]);
                ctx.strokeStyle = '#ffffff96';
                ctx.stroke();
                ctx.restore();
            }
            if (selection?.box) {
                const b = selection.box;
                ctx.fillStyle = '#9672ff50';
                ctx.strokeStyle = '#ff5f31';
                ctx.lineWidth = 2;
                ctx.fillRect(x + b.x * s, y + b.y * s, b.w * s, b.h * s);
                ctx.strokeRect(x + b.x * s, y + b.y * s, b.w * s, b.h * s);
            }
        } else if (p.cells) {
            const build = mode === 'build';
            PatternView.draw(ctx, p, x, y, s, {
                paper,
                line,
                grid: view.grid,
                beads: view.beads,
                codes: view.codes || build,
                coords: build,
                focus: build ? +$('focusRow').value : 0,
                highlight: build ? highlight : 0,
            });
            if (hover >= 0 && mode === 'editing' && tool !== 'pan') {
                ctx.lineWidth = 2;
                ctx.strokeStyle = '#a650fa';
                ctx.strokeRect(x + (hover % w) * s, y + Math.floor(hover / w) * s, s, s);
            }
        }
        $('canvasSizeInfo').textContent = w + ' × ' + h + (raw ? ' px' : '');
        $('zoomValue').textContent = Math.round(view.zoom * 100) + '%';
        $('toggleCompareBtn').hidden = !src || mode === 'build';
        $('toggleCompareBtn').title = t(raw ? 'btn_show_blueprint' : 'btn_show_original');
        $('toggleCompareBtn').setAttribute('aria-label', $('toggleCompareBtn').title);
        for (const [name, value] of Object.entries({
            showGridLines: view.grid,
            codes: view.codes || mode === 'build',
            beads: view.beads,
            toggleCompareBtn: raw,
            expand: document.body.classList.contains('focus'),
        }))
            active($(name), value);
        $('codes').disabled = raw || mode === 'build';
        $('beads').disabled = raw;
        $('viewLabel').hidden = !!selection || (!raw && mode !== 'generation');
        $('viewLabel').textContent = raw ? t('original') : t('previewOnly');
        screen.style.cursor = selection
            ? 'crosshair'
            : mode === 'identify'
              ? 'copy'
              : raw || tool === 'pan' || mode !== 'editing'
                ? 'grab'
                : 'crosshair';
    }

    // A draft owns its source and sampling settings. Preview never writes to project.
    let importKind = 'pixel',
        loadToken = 0,
        pendingPreview,
        lock = true;
    function chooseImage(kind) {
        importKind = kind;
        $('imageInput').click();
    }
    async function loadImage(file, kind) {
        if (!file || modal.open) return;
        const token = ++loadToken;
        try {
            const source = await BeadFiles.readImage(file);
            if (token !== loadToken) return;
            makeDraft(source, file.name.replace(/\.[^.]*$/, '').slice(0, 90) || t('pixel'), kind, true);
            workspace('generation');
            if (mobile.matches) toast(t('previewOnly'));
        } catch (e) {
            toast(t(e.message === 'imageLimit' ? 'imageLimit' : 'msg_analyze_failed'));
        }
    }
    function makeDraft(source, name, kind, fresh, config) {
        draft = {
            source,
            name,
            kind,
            fresh,
            data: picture(source),
            history: [],
            brand: project.brand,
            allowed: project.allowed,
        };
        scan(kind, config);
    }
    function scan(kind, config) {
        cancelSelection();
        const d = draft,
            { source } = d;
        d.kind = kind;
        d.manual = false;
        const photo = kind === 'photo';
        const ratio = 64 / Math.max(source.width, source.height);
        const g = regular(
            source,
            Math.max(1, Math.round(source.width * ratio)),
            Math.max(1, Math.round(source.height * ratio))
        );
        d.result = photo ? { confidence: 0, candidates: [g] } : G.detect(d.data, kind === 'chart');
        d.method = config?.method || (photo ? 'average' : 'dominant');
        d.clean = config?.clean || false;
        d.limit = config?.limit || 0;
        setGrid(config?.grid || d.result.candidates[0]);
        if (config) {
            d.w = project.w;
            d.h = project.h;
        }
        showDraft();
        fit();
    }
    function setGrid(g, manual = false) {
        Object.assign(draft, { grid: g, w: g.cols, h: g.rows, manual, preview: null });
        view.original = true;
        view.grid = true;
        showDraft();
        queuePreview();
    }
    const fields = { gridColsInput: 'dx', gridRowsInput: 'dy', gridOffsetXInput: 'ox', gridOffsetYInput: 'oy' };
    const round = (n) => Number(n.toFixed(5));
    function showDraft() {
        const d = draft,
            g = d.grid;
        for (const b of all('[data-kind]')) active(b, b.dataset.kind === d.kind);
        $('pixelGridCols').value = d.w;
        $('pixelGridRows').value = d.h;
        $('colorMethod').value = d.method;
        $('clean').checked = d.clean;
        $('limit').value = d.limit;
        $('draftBrand').value = d.brand;
        $('undoImageBtn').disabled = !d.history.length;
        $('detectPixelGridBtn').hidden = d.kind === 'photo';
        $('selectGridBtn').hidden = d.kind === 'photo';
        $('advanced').hidden = d.kind === 'photo';
        for (const [id, key] of Object.entries(fields)) $(id).value = round(g[key]);
        active($('lockOutput'), lock);
        const confidence = d.result.confidence;
        const status = d.manual
            ? t('manual') + ' ' + g.cols + ' × ' + g.rows
            : confidence >= 55
              ? t('msg_pixel_detected', {
                    cols: g.cols,
                    rows: g.rows,
                    pitchX: round(g.dx),
                    pitchY: round(g.dy),
                    confidence,
                })
              : t('msg_pixel_detect_low') + ' (' + confidence + '%)';
        $('pixelGridStatus').textContent =
            d.kind === 'photo' ? t('local_file_note') : (d.kind === 'chart' ? t('verify') + ' · ' : '') + status;
        $('candidates').replaceChildren();
        if (d.kind !== 'photo')
            for (const candidate of d.result.candidates) {
                const b = button(candidate.cols + '×' + candidate.rows, () => setGrid(candidate), '');
                active(b, !d.manual && g.cols === candidate.cols && g.rows === candidate.rows);
                $('candidates').append(b);
            }
        $('analyzeColorsBtn').innerHTML = icon('eye');
        $('analyzeColorsBtn').append(t(view.original ? 'preview' : 'btn_show_original'));
    }
    function queuePreview() {
        clearTimeout(pendingPreview);
        draft.preview = null;
        $('applyPixelGridBtn').disabled = true;
        $('draftInfo').textContent = '…';
        pendingPreview = setTimeout(() => {
            if (draft) compute();
        }, 90);
        requestDraw();
    }
    function compute() {
        clearTimeout(pendingPreview);
        const d = draft;
        if (d.preview) return true;
        try {
            if (!G.valid(d.w, d.h) || !Number.isInteger(d.limit) || d.limit < 0 || d.limit > ids.length)
                throw Error('msg_grid_limit');
            if (d.kind === 'photo') d.grid = regular(d.source, d.w, d.h);
            const raw = G.sample(
                d.data,
                d.grid,
                d.kind === 'chart' && d.method === 'dominant' ? 'chart' : d.method
            );
            const cells = G.match(G.resize(raw, d.grid, d.w, d.h), palette, d.allowed, d.limit);
            if (d.clean) G.clearBorder(cells, d.w);
            const config = { kind: d.kind, grid: d.grid, limit: d.limit, method: d.method, clean: d.clean };
            d.preview = {
                ...pattern(d.name, d.w, d.h),
                cells,
                config,
                source: d.source,
                allowed: d.allowed,
                brand: d.brand,
                size: project.size,
            };
            $('draftInfo').textContent =
                d.w + ' × ' + d.h + '  ·  ' + t('info_color_count') + ' ' + G.stats(cells).length;
            $('applyPixelGridBtn').disabled = false;
            requestDraw();
            return true;
        } catch (e) {
            d.preview = null;
            if (mode === 'generation') {
                view.original = true;
                $('analyzeColorsBtn').innerHTML = icon('eye');
                $('analyzeColorsBtn').append(t('preview'));
            }
            $('draftInfo').textContent = t(e.message);
            $('applyPixelGridBtn').disabled = true;
            requestDraw();
            return false;
        }
    }
    function compare() {
        if ((mode === 'generation' || (mode === 'identify' && draft)) && !compute()) return;
        cancelSelection();
        view.original = !view.original;
        hover = -1;
        if (mode === 'generation') showDraft();
        drawer();
        requestDraw();
    }
    function applyDraft() {
        if (!compute()) return;
        const p = draft.preview;
        if (draft.fresh) {
            replace(p);
            return;
        }
        ask('msg_confirm_grid_change', () => {
            draft = null;
            workspace('editing');
            commit(p, true);
        });
    }
    function manualGrid(dx, dy, ox, oy) {
        const { width, height } = draft.source;
        const cols = Math.floor((width - ox) / dx + 0.02),
            rows = Math.floor((height - oy) / dy + 0.02);
        if (
            ![dx, dy, ox, oy].every(Number.isFinite) ||
            dx < 0.01 ||
            dy < 0.01 ||
            dx > width ||
            dy > height ||
            Math.abs(ox) > width ||
            Math.abs(oy) > height ||
            !G.valid(cols, rows)
        ) {
            toast(t('msg_invalid_grid') + ' ' + t('msg_grid_limit'));
            return false;
        }
        setGrid({ cols, rows, dx, dy, ox, oy }, true);
        return true;
    }
    function changeSize(w, h) {
        draft.w = w;
        draft.h = h;
        $('pixelGridCols').value = w || '';
        $('pixelGridRows').value = h || '';
        queuePreview();
    }
    function cancelSelection() {
        selection = null;
        $('confirmBar').hidden = true;
        $('gridBox').hidden = true;
        requestDraw();
    }
    function selectBox(kind) {
        view.original = true;
        selection = { kind };
        $('confirmCropBtn').disabled = true;
        $('gridBox').hidden = kind !== 'grid';
        $('selectHint').textContent = t(kind === 'grid' ? 'gridCount' : 'drawBox');
        $('confirmBar').hidden = false;
        drawer();
        requestDraw();
    }
    function transform(w, h, paint) {
        try {
            const img = canvas(w, h);
            paint(img.getContext('2d', { willReadFrequently: true }), draft.source);
            const { source, kind, w: cols, h: rows, grid, method, limit, clean } = draft;
            draft.history.push({ source, kind, w: cols, h: rows, grid, method, limit, clean });
            while (
                draft.history.length > 8 ||
                draft.history.reduce((s, { source }) => s + source.width * source.height, 0) > 32000000
            )
                draft.history.shift();
            draft.source = img;
            draft.data = picture(img);
            scan(kind);
            return true;
        } catch {
            toast(t('imageLimit'));
            return false;
        }
    }
    function rotate(direction) {
        const { width: w, height: h } = draft.source;
        transform(h, w, (pen, img) => {
            pen.translate(h / 2, w / 2);
            pen.rotate((direction * Math.PI) / 2);
            pen.drawImage(img, -w / 2, -h / 2);
        });
    }
    function resizeDialog() {
        const { width, height } = draft.source;
        show('btn_resize', () => {
            const a = w.valueAsNumber,
                b = h.valueAsNumber;
            if (!(Number.isInteger(a) && Number.isInteger(b) && a > 0 && b > 0)) {
                toast(t('msg_invalid_size'));
                return false;
            }
            return transform(a, b, (pen, img) => {
                pen.imageSmoothingEnabled = smooth.checked;
                pen.drawImage(img, 0, 0, a, b);
            });
        });
        const w = input('label_target_width', 'number', width, 1, 8192),
            h = input('label_target_height', 'number', height, 1, 8192);
        const keep = input('lock', 'checkbox', true),
            smooth = input('algo_smooth', 'checkbox', draft.kind === 'photo');
        w.oninput = () => {
            if (keep.checked) h.value = Math.max(1, Math.round((w.value * height) / width));
        };
        h.oninput = () => {
            if (keep.checked) w.value = Math.max(1, Math.round((h.value * width) / height));
        };
    }
    function contrastDialog() {
        const { width, height } = draft.source;
        show('btn_contrast', () =>
            transform(width, height, (pen, img) => {
                const pixels = picture(img),
                    f = +slider.value / 100;
                for (let i = 0; i < pixels.data.length; i += 4)
                    for (let k = i; k < i + 3; k++) pixels.data[k] = (pixels.data[k] - 128) * f + 128;
                pen.putImageData(pixels, 0, 0);
            })
        );
        const preview = canvas(width, height);
        preview.getContext('2d').drawImage(draft.source, 0, 0);
        preview.style = 'max-width:100%;max-height:40vh;object-fit:contain';
        content.append(preview);
        const slider = input('label_contrast', 'range', 100, 0, 250);
        slider.oninput = () => (preview.style.filter = 'contrast(' + slider.value + '%)');
    }
    on('confirmCropBtn', () => {
        const { kind, box: b } = selection;
        if (!b) return;
        if (kind === 'crop') transform(b.w, b.h, (pen, img) => pen.drawImage(img, -b.x, -b.y));
        else {
            const n = +$('gridSelectionSize').value;
            if (!Number.isInteger(n) || n < 1 || n > 30) return toast(t('msg_invalid_grid'));
            const dx = b.w / n,
                dy = b.h / n;
            const phase = (start, pitch) => start - Math.floor(start / pitch + 1e-8) * pitch;
            if (!manualGrid(dx, dy, phase(b.x, dx), phase(b.y, dy))) return;
            cancelSelection();
        }
    });
    on('cancelCropBtn', cancelSelection);
    on('cropBtn', () => selectBox('crop'));
    on('selectGridBtn', () => selectBox('grid'));
    on('rotateLeftBtn', () => rotate(-1));
    on('rotateRightBtn', () => rotate(1));
    on('resizeBtn', resizeDialog);
    on('contrastBtn', contrastDialog);
    on('undoImageBtn', () => {
        const state = draft.history.pop();
        if (!state) return;
        draft.source = state.source;
        draft.data = picture(state.source);
        scan(state.kind, state);
        changeSize(state.w, state.h);
    });
    on('detectPixelGridBtn', () => scan(draft.kind));
    on('applyGridSettingsBtn', () => manualGrid(...Object.keys(fields).map((id) => $(id).valueAsNumber)));
    for (const [id, key] of Object.entries(fields))
        on(
            id,
            () => {
                if (!$('lockGridRatioBtn').checked) return;
                const g = draft.grid;
                if (key === 'dx') $('gridRowsInput').value = round((+$(id).value * g.dy) / g.dx);
                if (key === 'dy') $('gridColsInput').value = round((+$(id).value * g.dx) / g.dy);
            },
            'input'
        );
    for (const b of all('[data-kind]')) b.onclick = () => scan(b.dataset.kind);
    for (const b of all('[data-preset]'))
        b.onclick = () => {
            const side = +b.dataset.preset;
            const { cols, rows } = draft.kind === 'photo' ? draft.result.candidates[0] : draft.grid;
            const ratio = side ? side / Math.max(cols, rows) : 1;
            changeSize(Math.max(1, Math.round(cols * ratio)), Math.max(1, Math.round(rows * ratio)));
        };
    on('lockOutput', () => {
        lock = !lock;
        active($('lockOutput'), lock);
    });
    for (const id of ['pixelGridCols', 'pixelGridRows'])
        on(
            id,
            () => {
                const g = draft.grid;
                const ratio = draft.kind === 'photo' ? draft.source.width / draft.source.height : g.cols / g.rows;
                let w = +$('pixelGridCols').value,
                    h = +$('pixelGridRows').value;
                if (lock && +$(id).value > 0) {
                    if (id === 'pixelGridCols') h = Math.max(1, Math.round(w / ratio));
                    else w = Math.max(1, Math.round(h * ratio));
                }
                changeSize(w, h);
            },
            'input'
        );
    for (const id of ['colorMethod', 'limit', 'clean', 'draftBrand'])
        on(
            id,
            () => {
                Object.assign(draft, {
                    method: $('colorMethod').value,
                    limit: +$('limit').value,
                    clean: $('clean').checked,
                    brand: $('draftBrand').value,
                });
                queuePreview();
            },
            'input'
        );
    on('analyzeColorsBtn', compare);
    on('applyPixelGridBtn', applyDraft);
    on('cancelDraft', () => {
        draft = null;
        clearTimeout(pendingPreview);
        workspace('editing');
    });
    on('uploadBtnTop', () => chooseImage(draft.kind));
    on('uploadPixelArtBtn', () => chooseImage('pixel'));
    on('uploadBtnLarge', () => chooseImage('photo'));
    on(
        'imageInput',
        (e) => {
            loadImage(e.target.files[0], importKind);
            e.target.value = '';
        },
        'change'
    );
    document.addEventListener('dragover', (e) => {
        e.preventDefault();
        document.body.classList.add('dragging');
    });
    document.addEventListener('dragleave', (e) => {
        if (!e.relatedTarget) document.body.classList.remove('dragging');
    });
    document.addEventListener('drop', (e) => {
        e.preventDefault();
        document.body.classList.remove('dragging');
        if (ready) loadImage(e.dataTransfer.files[0], mode === 'generation' ? draft.kind : 'pixel');
    });
    document.addEventListener('paste', (e) => {
        if (ready && !e.target.matches('input,textarea') && e.clipboardData.files.length)
            loadImage(e.clipboardData.files[0], mode === 'generation' ? draft.kind : 'pixel');
    });

    // Palette availability affects matching and the picker, never existing beads.
    function swatch(id, brand, pressed, fn) {
        const b = button(code(id, brand), fn, 'swatch');
        const chip = node('i');
        chip.style.background = palette[id].hex;
        b.prepend(chip);
        b.title = palette[id].id + '  ' + palette[id].hex;
        b.dataset.id = id;
        active(b, pressed);
        return b;
    }
    function choose(id) {
        if (!id) return;
        chosen = id;
        if (['pan', 'eraser', 'eyedropper'].includes(tool)) selectTool('brush');
        displayPalette();
        drawer();
    }
    function displayPalette(list = G.stats(project.cells)) {
        const build = mode === 'build',
            brand = project.brand;
        const el = $('paletteUsed'),
            used = build || tab === 'used';
        $('currentColorDisplay').querySelector('i').style.background = palette[chosen].hex;
        $('chosen').textContent = code(chosen, brand) + '  ' + palette[chosen].hex;
        for (const b of all('[data-tab]')) active(b, b.dataset.tab === tab);
        $('search').hidden = used;
        const term = $('search').value.trim().toLowerCase();
        const matches = used
            ? list.map(([id]) => id)
            : project.allowed.filter((id) =>
                  (code(id, brand) + ' ' + palette[id].id + ' ' + palette[id].hex).toLowerCase().includes(term)
              );
        const scroll = el.scrollTop;
        el.replaceChildren();
        for (const id of matches) {
            const b = swatch(id, brand, id === (build ? highlight : chosen), () => {
                if (build) {
                    highlight = highlight === id ? 0 : id;
                    displayPalette(list);
                    drawer();
                    requestDraw();
                } else choose(id);
            });
            if (build) b.append(' ×' + list.find(([k]) => k === id)[1]);
            el.append(b);
        }
        if (!matches.length) el.append(node('p', t(used ? 'msg_no_used_colors' : 'msg_no_match_color')));
        el.scrollTop = scroll;
    }
    function managePalette() {
        const generating = mode === 'generation';
        const p = generating ? draft : project;
        const selected = new Set(p.allowed);
        show('modal_select_colors_title', () => {
            if (!selected.size) {
                toast(t('invalidPalette'));
                return false;
            }
            const allowed = ids.filter((id) => selected.has(id));
            if (generating) {
                draft.allowed = allowed;
                queuePreview();
            } else {
                if (!selected.has(chosen)) chosen = allowed[0];
                commit({ ...project, allowed });
                try {
                    saveSelectedColorIds(allowed.map((id) => palette[id].id));
                } catch {}
            }
        });
        const info = node('span'),
            controls = node('div', '', 'row'),
            list = node('div');
        list.id = 'colorSelectList';
        const update = () => {
            info.textContent = t('text_selected') + ' ' + selected.size + ' / ' + ids.length;
        };
        function toggle(group, on) {
            for (const id of group) on ? selected.add(id) : selected.delete(id);
            for (const b of list.querySelectorAll('button.swatch')) active(b, selected.has(+b.dataset.id));
            update();
        }
        controls.append(
            button(t('btn_select_all'), () => toggle(ids, true), ''),
            button(t('btn_deselect_all'), () => toggle(ids, false), ''),
            info
        );
        content.append(controls, list);
        const groups = new Map();
        for (const id of ids) {
            const group = getGroupBySystem(palette[id], p.brand) || 'MARD';
            if (!groups.has(group)) groups.set(group, []);
            groups.get(group).push(id);
        }
        for (const [key, group] of groups) {
            const row = node('div', key, 'row');
            row.append(
                button(t('btn_group_select_all'), () => toggle(group, true), ''),
                button(t('btn_group_deselect_all'), () => toggle(group, false), '')
            );
            list.append(row);
            for (const id of group)
                list.append(swatch(id, p.brand, selected.has(id), () => toggle([id], !selected.has(id))));
        }
        update();
    }
    function identify(i) {
        let c;
        if (view.original) {
            const img = original();
            const [r, g, b, a] = img
                .getContext('2d')
                .getImageData(i % img.width, Math.floor(i / img.width), 1, 1).data;
            if (a >= 100) c = { r, g, b };
        } else c = palette[visible().cells[i]]?.rgb;
        $('similarColorsList').replaceChildren();
        $('pickedColorInfo').textContent = c
            ? '#' +
              [c.r, c.g, c.b]
                  .map((v) => v.toString(16).padStart(2, '0'))
                  .join('')
                  .toUpperCase()
            : t('empty');
        if (c) {
            const ranking = project.allowed
                .map((id) => ({ id, d: colorDistance(c, palette[id].rgb) }))
                .sort((a, b) => a.d - b.d);
            for (const { id } of ranking.slice(0, 10)) {
                const b = button(
                    code(id, project.brand) + ' ' + colorSimilarity(c, palette[id].rgb) + '%',
                    () => {
                        workspace('editing');
                        choose(id);
                    },
                    ''
                );
                const chip = node('span', '', 'dot');
                chip.style.background = palette[id].hex;
                b.prepend(chip);
                $('similarColorsList').append(b);
            }
        }
        if (mobile.matches) drawer('inspector');
    }
    function statsDialog() {
        const p = visible();
        show('materials');
        const list = G.stats(p.cells);
        content.append(
            node('strong', t('total') + ' ' + list.reduce((sum, [, n]) => sum + n, 0) + ' · ' + p.brand)
        );
        for (const [id, count] of list) {
            const row = node('div', '', 'row material'),
                chip = node('span', '', 'dot');
            chip.style.background = palette[id].hex;
            row.append(chip, code(id, p.brand) + ' ' + palette[id].hex, node('strong', '× ' + count));
            content.append(row);
        }
        actions.append(button('CSV', () => BeadFiles.csv(p), 'raised gold', 'download'));
    }
    function showBoard(p) {
        const pieces = parts();
        const select = $('boardList');
        select.replaceChildren();
        pieces.forEach((b, i) =>
            select.add(
                new Option((project.done.includes(i) ? '✓ ' : '') + '#' + (i + 1) + ' · ' + b.w + '×' + b.h, i)
            )
        );
        select.value = board;
        $('boardSize').value = project.size;
        $('prev').disabled = !board;
        $('next').disabled = board === pieces.length - 1;
        $('focusRow').max = p.h;
        $('complete').textContent = t(project.done.includes(board) ? 'undone' : 'done');
        $('progress').max = pieces.length;
        $('progress').value = project.done.length;
        $('progressInfo').textContent =
            project.done.length +
            ' / ' +
            pieces.length +
            ' · X ' +
            (p.x + 1) +
            '–' +
            (p.x + p.w) +
            '  Y ' +
            (p.y + 1) +
            '–' +
            (p.y + p.h);
    }
    function selectBoard(i) {
        board = i;
        highlight = 0;
        $('focusRow').value = 0;
        fit();
        refresh();
    }
    on('boardList', (e) => selectBoard(+e.target.value), 'change');
    on('prev', () => selectBoard(board - 1));
    on('next', () => selectBoard(board + 1));
    on(
        'boardSize',
        (e) => {
            const size = clamp(Math.round(+e.target.value), 5, 100);
            e.target.value = size;
            if (size !== project.size) {
                board = 0;
                highlight = 0;
                $('focusRow').value = 0;
                commit({ ...project, size, done: [] }, true);
            }
        },
        'change'
    );
    on(
        'focusRow',
        (e) => {
            e.target.value = clamp(Math.round(+e.target.value), 0, +e.target.max);
            requestDraw();
        },
        'input'
    );
    on('complete', () => {
        const done = new Set(project.done);
        if (done.has(board)) done.delete(board);
        else done.add(board);
        commit({ ...project, done: [...done] });
    });
    on('statsBtn', statsDialog);
    on('managePaletteBtn', managePalette);
    on('selectColorsBtnTop', managePalette);
    on('search', () => displayPalette(), 'input');
    for (const b of all('[data-tab]'))
        b.onclick = () => {
            tab = b.dataset.tab;
            $('paletteUsed').scrollTop = 0;
            displayPalette();
        };
    on('colorSystem', (e) => commit({ ...project, brand: e.target.value }), 'change');
    function selectTool(name) {
        tool = name;
        for (const b of all('[data-tool]')) active(b, b.dataset.tool === tool);
        view.original = false;
        drawer();
        requestDraw();
    }
    function toolButtons() {
        $('toolbox').replaceChildren();
        for (const name of [
            'brush',
            'eraser',
            'bucket',
            'eyedropper',
            'replace',
            'pan',
            'remove',
            'merge',
            'mirror',
            'clear',
        ]) {
            const key = { remove: 'tool_remove_bg', merge: 'merge', mirror: 'mirror' }[name] || 'tool_' + name;
            const b = button(t(key), () => useTool(name), '', name);
            b.dataset.tool = name;
            active(b, tool === name);
            $('toolbox').append(b);
        }
    }
    function useTool(name) {
        drawer();
        view.original = false;
        requestDraw();
        const p = editable();
        if (name === 'clear')
            ask('msg_confirm_clear', () => {
                p.cells.fill(0);
                p.locked.fill(0);
                edited(p);
            });
        else if (name === 'mirror') {
            for (const a of [p.cells, p.locked])
                for (let i = 0; i < a.length; i += p.w) a.subarray(i, i + p.w).reverse();
            edited(p);
        } else if (name === 'remove') {
            const count = G.clearBorder(p.cells, p.w);
            if (!count) return toast(t('msg_bg_not_found'));
            edited(p);
            toast(t('msg_bg_removed', { count }));
        } else if (name === 'merge') {
            show('merge', () => {
                G.merge(p.cells, p.w, palette, +slider.value, p.locked);
                edited(p);
            });
            content.append(node('p', t('keepEdits')));
            const slider = input('label_merge_threshold', 'range', 32, 0, 150);
            const n = node('span', slider.value);
            slider.oninput = () => (n.textContent = slider.value);
            slider.parentElement.append(n);
        } else selectTool(name);
    }
    function point(e) {
        const r = screen.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function at(pos, edge = false) {
        const { x, y, s, w, h } = geometry;
        const a = (pos.x - x) / s,
            b = (pos.y - y) / s;
        if (edge) return { x: clamp(Math.round(a), 0, w), y: clamp(Math.round(b), 0, h) };
        return a < 0 || b < 0 || a >= w || b >= h ? -1 : Math.floor(a) + w * Math.floor(b);
    }
    let stroke = null,
        pan = false,
        pinching = false;
    const pointers = new Map();
    function paint(i) {
        if (i < 0) {
            stroke.last = -1;
            return;
        }
        const { p, last, color } = stroke;
        G.line(last < 0 ? i : last, i, p.w, (k) => {
            p.cells[k] = color;
            p.locked[k] = 1;
        });
        stroke.last = i;
        requestDraw();
    }
    function tap(i) {
        if (i < 0) return;
        if (mode === 'identify') return identify(i);
        const id = project.cells[i];
        if (tool === 'eyedropper') return choose(id);
        if (id === chosen || !['bucket', 'replace'].includes(tool)) return;
        const p = editable();
        const fill = (k) => {
            p.cells[k] = chosen;
            p.locked[k] = 1;
        };
        if (tool === 'bucket') G.flood(p.cells, p.w, [i], (v) => v === id).forEach(fill);
        else
            p.cells.forEach((v, k) => {
                if (v === id) fill(k);
            });
        edited(p);
    }
    function pinch() {
        const [a, b] = pointers.values();
        return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
    }
    function updateBox(pos) {
        const a = selection.anchor,
            b = at(pos, true);
        const box = {
            x: Math.min(a.x, b.x),
            y: Math.min(a.y, b.y),
            w: Math.abs(b.x - a.x),
            h: Math.abs(b.y - a.y),
        };
        selection.box = box;
        $('selectHint').textContent = box.w + ' × ' + box.h + ' px';
        $('confirmCropBtn').disabled = !box.w || !box.h;
        requestDraw();
    }
    on(
        'mainCanvas',
        (e) => {
            if (!geometry || e.button > 1 || (!view.original && !visible().cells)) return;
            e.preventDefault();
            screen.setPointerCapture(e.pointerId);
            const pos = point(e);
            pointers.set(e.pointerId, pos);
            if (pointers.size > 1) {
                stroke = null;
                pinching = true;
                requestDraw();
                return;
            }
            pan =
                e.button === 1 ||
                (!selection && mode !== 'identify' && (mode !== 'editing' || view.original || tool === 'pan'));
            if (pan) return;
            if (selection) {
                selection.anchor = at(pos, true);
                updateBox(pos);
                return;
            }
            const i = at(pos);
            if (mode === 'editing' && ['brush', 'eraser'].includes(tool)) {
                stroke = { p: editable(), last: -1, color: tool === 'brush' ? chosen : 0 };
                paint(i);
            }
        },
        'pointerdown'
    );
    on(
        'mainCanvas',
        (e) => {
            if (!geometry) return;
            const pos = point(e),
                prev = pointers.get(e.pointerId);
            if (!prev) {
                if (e.pointerType === 'mouse') {
                    hover = at(pos);
                    requestDraw();
                }
                return;
            }
            const before = pointers.size > 1 && pinch();
            pointers.set(e.pointerId, pos);
            if (before) {
                const after = pinch();
                zoom(after.d / before.d, before.x, before.y);
                view.x += after.x - before.x;
                view.y += after.y - before.y;
            } else if (pan || pinching) {
                view.x += pos.x - prev.x;
                view.y += pos.y - prev.y;
                requestDraw();
            } else if (selection?.anchor) updateBox(pos);
            else if (stroke) paint(at(pos));
        },
        'pointermove'
    );
    function release(e) {
        if (!pointers.delete(e.pointerId)) return;
        if (!pan && !pinching && e.type === 'pointerup') {
            const pos = point(e);
            if (selection?.anchor) {
                updateBox(pos);
                selection.anchor = null;
            } else if (stroke) {
                paint(at(pos));
                const p = stroke.p;
                stroke = null;
                edited(p);
            } else tap(at(pos));
        }
        if (!pointers.size) {
            stroke = null;
            pan = false;
            pinching = false;
        }
        hover = -1;
        requestDraw();
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) on('mainCanvas', release, type);
    on(
        'mainCanvas',
        () => {
            hover = -1;
            requestDraw();
        },
        'pointerleave'
    );
    screen.addEventListener(
        'wheel',
        (e) => {
            e.preventDefault();
            const pos = point(e);
            zoom(Math.exp(-e.deltaY * 0.0018), pos.x, pos.y);
        },
        { passive: false }
    );

    function exportDialog() {
        show('modal_export_title');
        const p = project;
        const grid = input('label_show_grid', 'checkbox', true);
        const interval = input('label_line_interval', 'number', 5, 1, 100);
        const line = input('label_line_color', 'color', '#453957');
        const coords = input('label_show_coords', 'checkbox', true);
        const step = input('label_coord_interval', 'number', 5, 1, 100);
        const codes = input('label_hide_codes', 'checkbox', false);
        const stats = input('label_include_stats', 'checkbox', true);
        async function run(action) {
            const opts = {
                grid: grid.checked,
                interval: clamp(+interval.value, 1, 100),
                line: line.value,
                coords: coords.checked,
                step: clamp(+step.value, 1, 100),
                codes: !codes.checked,
                stats: stats.checked,
            };
            try {
                if (action === 'print' || action === 'part') {
                    modal.close();
                    PatternView.printBoards(p, opts, action === 'part' ? board : undefined);
                } else {
                    await PatternView.png(p, opts, action === 'copy');
                    modal.close();
                    if (action === 'copy') toast(t('msg_copied'));
                }
            } catch (e) {
                toast(
                    t(
                        ['manyPages', 'usePrint', 'msg_clipboard_unsupported'].includes(e.message)
                            ? e.message
                            : 'msg_copy_failed'
                    )
                );
            }
        }
        actions.append(
            button('CSV', () => BeadFiles.csv(p)),
            button(t('btn_copy_clipboard'), () => run('copy')),
            button(t('printBoards'), () => run('print'))
        );
        if (mode === 'build') actions.append(button(t('thisBoard'), () => run('part')));
        actions.append(button('PNG', () => run('png'), 'raised gold', 'download'));
    }
    on('exportBtn', exportDialog);
    window.addEventListener('afterprint', () => $('print').replaceChildren());
    on('blankBtn', () => {
        drawer();
        show('blank', () => {
            if (!G.valid(+w.value, +h.value)) {
                toast(t('msg_grid_limit'));
                return false;
            }
            const p = pattern(t('blank'), +w.value, +h.value);
            p.allowed = project.allowed;
            p.brand = project.brand;
            modal.close();
            replace(p);
            return false;
        });
        const w = input('pixel_output_cols', 'number', 29, 1, 2000),
            h = input('pixel_output_rows', 'number', 29, 1, 2000);
    });
    on('rename', () => {
        show('rename', () => {
            if (!name.value.trim()) return false;
            commit({ ...project, name: name.value.trim() });
        });
        const name = input('rename', 'text', project.name);
        name.maxLength = 90;
        name.select();
    });
    on('projectBtn', () => {
        show('project');
        content.append(
            node('p', project.name + ' · ' + project.w + ' × ' + project.h),
            button(
                t('save'),
                () => {
                    BeadFiles.save(project);
                    modal.close();
                },
                'raised gold',
                'download'
            ),
            button(
                t('open'),
                () => {
                    modal.close();
                    $('projectInput').click();
                },
                'raised',
                'folder'
            ),
            button(
                t('reset'),
                () => {
                    modal.close();
                    replace(sample());
                },
                'raised',
                'cat'
            ),
            node('p', t(mode === 'generation' ? 'previewOnly' : 'local_file_note'))
        );
    });
    on(
        'projectInput',
        async (e) => {
            const file = e.target.files[0];
            e.target.value = '';
            if (!file) return;
            const token = ++loadToken;
            try {
                if (file.size > 100000000) throw Error();
                const p = await BeadFiles.unpack(JSON.parse(await file.text()));
                if (token === loadToken) replace(p);
            } catch {
                toast(t('badProject'));
            }
        },
        'change'
    );
    on('closeModal', () => modal.close());
    on(
        'modal',
        () => {
            $('toast').hidden = true;
        },
        'close'
    );
    for (const b of all('[data-ws]')) b.onclick = () => workspace(b.dataset.ws);
    on('mobileToggle', () => drawer('tools'));
    on('mobilePalette', () => drawer('inspector'));
    on('shade', () => drawer());
    mobile.addEventListener('change', () => drawer());
    on('toggleCompareBtn', compare);
    on('showGridLines', () => {
        view.grid = !view.grid;
        requestDraw();
    });
    on('beads', () => {
        view.beads = !view.beads;
        requestDraw();
    });
    on('codes', () => {
        view.codes = !view.codes;
        if (view.codes && geometry.s < 14) toast(t('codeZoom'));
        requestDraw();
    });
    on('expand', () => {
        document.body.classList.toggle('focus');
        requestDraw();
    });
    on('zoomIn', () => zoom(1.25));
    on('zoomOut', () => zoom(0.8));
    on('fit', fit);
    on('zoomValue', fit);
    for (const id of ['undoBtn', 'mobileUndo']) on(id, () => travel(past, future));
    for (const id of ['redoBtn', 'mobileRedo']) on(id, () => travel(future, past));
    // Layout is local to each workspace. Mobile drawers do not change these preferences.
    const panelState = new Map();
    function syncPanels(toggle) {
        for (const side of ['Left', 'Right']) {
            const key = 'beads.' + mode + '.hide' + side;
            let hidden = panelState.get(key) ?? (preference(key) === '1');
            if (toggle === side) {
                hidden = !hidden;
                preference(key, hidden ? '1' : '0');
            }
            panelState.set(key, hidden);
            $('workspace').classList.toggle('hide' + side, hidden);
            const control = $(side.toLowerCase() + 'PanelToggle');
            control.title = t((hidden ? 'show' : 'hide') + side);
            control.setAttribute('aria-label', control.title);
            control.setAttribute('aria-expanded', String(!hidden));
        }
    }
    on('leftPanelToggle', () => syncPanels('Left'));
    on('rightPanelToggle', () => syncPanels('Right'));

    const skins = ['farm', 'blocks', 'coast', 'arcade', 'garden'];
    function applySkin(name) {
        const skin = skins.includes(name) ? name : 'farm';
        document.body.dataset.skin = skin;
        $('skinName').textContent = t(skin);
        $('emblem').innerHTML = icon(skin === 'garden' ? 'cat' : skin);
        preference('beads.skin', skin);
        paintScenery();
        requestDraw();
    }
    function paintScenery() {
        StudioScenery.paint($('scenery'), document.body.dataset.skin, document.body.classList.contains('dark'));
    }
    on('skinBtn', () => {
        show('skins');
        const list = node('div', '', 'theme-list');
        content.append(list);
        for (const name of skins) {
            const card = button('', () => {
                applySkin(name);
                modal.close();
            }, 'theme-card');
            card.dataset.skin = name;
            const preview = node('canvas');
            preview.setAttribute('aria-hidden', 'true');
            const title = node('span', t(name));
            const current = name === document.body.dataset.skin;
            card.setAttribute('aria-pressed', String(current));
            if (current) title.insertAdjacentHTML('beforeend', icon('check'));
            card.append(preview, title);
            list.append(card);
        }
        for (const card of list.children) {
            StudioScenery.paint(card.firstChild, card.dataset.skin, document.body.classList.contains('dark'), true);
        }
    });
    function theme(dark) {
        document.body.classList.toggle('dark', dark);
        $('themeToggle').innerHTML = icon(dark ? 'sun' : 'moon');
        preference('theme', dark ? 'dark' : 'light');
        paintScenery();
        requestDraw();
    }
    on('themeToggle', () => theme(!document.body.classList.contains('dark')));
    on('languageBtn', () => {
        show('label_language');
        for (const [value, label] of Object.entries({
            'zh-CN': '简体中文',
            en: 'English',
            'zh-TW': '繁體中文（臺灣）',
            'zh-HK': '繁體中文（香港）',
            ja: '日本語',
        }))
            content.append(
                button(label, () => {
                    modal.close();
                    i18n.setLanguage(value);
                    $('skinName').textContent = t(document.body.dataset.skin);
                    syncPanels();
                    toolButtons();
                    refresh();
                    status($('saved').classList.contains('warning') ? 'noSave' : pristine ? 'demo' : 'saved');
                })
            );
    });
    document.addEventListener('keydown', (e) => {
        if (!ready || modal.open || e.target.matches('input,select,textarea,[contenteditable]')) return;
        if (e.key === 'Escape') {
            if (!$('shade').hidden) drawer();
            else if (selection) cancelSelection();
            else document.body.classList.remove('focus');
        }
        if (e.metaKey || e.ctrlKey) {
            const key = e.key.toLowerCase();
            if (key === 'z' && mode === 'editing') {
                e.preventDefault();
                if (e.shiftKey) travel(future, past);
                else travel(past, future);
            }
            if (key === 's') {
                e.preventDefault();
                BeadFiles.save(project);
            }
        }
    });
    async function init() {
        document.body.inert = true;
        i18n.setLanguage(preference('app_language'));
        addIcons();
        toolButtons();
        theme(preference('theme') === 'dark');
        applySkin(preference('beads.skin'));
        for (const brand of systems) $('draftBrand').add(new Option(brand));
        project = sample();
        try {
            const legacy = getSelectedColorIds();
            const allowed = ids.filter(
                (i) => legacy.has(palette[i].id) || legacy.has(normalizeColorId(palette[i].id))
            );
            if (allowed.length) project.allowed = allowed;
        } catch {}
        status('demo');
        try {
            const data = await BeadFiles.local();
            if (data) {
                project = await BeadFiles.unpack(data);
                pristine = false;
                status('saved');
            }
        } catch {
            status('noSave');
        }
        if (!project.allowed.includes(chosen)) chosen = project.allowed[0];
        if (!project.cells.some(Boolean)) tab = 'all';
        ready = true;
        document.body.inert = false;
        workspace('editing');
        new ResizeObserver(() => {
            paintScenery();
            requestDraw();
        }).observe(screen);
    }
    init();
})();
