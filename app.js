'use strict';
(() => {
    const {
        $, all, t, modal, content, actions, mobile, on, active,
        node, button, input, toast, show, drawer, syncPanels,
    } = StudioUI;
    const { palette, ids, code, systems } = BeadColors;
    const { canvas, maxSide } = BeadFiles;
    const G = BeadGrid;
    const P = BeadProject;
    const review = BeadReview;
    const generation = BeadGeneration;
    const history = P.history();
    const screen = $('mainCanvas'),
        ctx = screen.getContext('2d');
    const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
    function ask(message, yes, save = false) {
        show('app_title', yes);
        content.append(node('p', t(message)));
        if (save) content.append(button(t('save'), downloadProject, 'raised', 'download'));
    }
    function downloadProject() {
        try {
            BeadFiles.save(project);
            return true;
        } catch {
            toast(t('saveFailed'));
            return false;
        }
    }
    const picture = (source) =>
        source.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, source.width, source.height);
    function sample() {
        const source = studioCat();
        const { width: w, height: h } = source;
        return generation.compute({
            name: t('sample'), w, h, source, data: picture(source),
            allowed: ids, brand: 'MARD', grid: generation.regular(source, w, h),
            kind: 'pixel', method: 'dominant', limit: 0, clean: false,
        }, palette);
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
    const view = { x: 0, y: 0, zoom: 1, original: false, grid: true, codes: false, beads: false };
    const boardChoices = ['Theme', 'Auto', 'Light', 'Blue', 'Gray', 'Dark', 'Custom'];
    function boardSettings(build) {
        const key = build ? 'beads.buildBoard' : 'beads.board';
        const choice = preference(key);
        const color = preference(key + '.color');
        return {
            key, choice: boardChoices.includes(choice) ? choice : build ? 'Auto' : 'Theme',
            color: /^#[\da-f]{6}$/i.test(color) ? color : '#aab9c9',
            preview: !build && preference(key + '.preview') === '1',
        };
    }
    const normalBoard = boardSettings(false), buildBoard = boardSettings(true);
    let frame = 0,
        geometry,
        selection = null,
        hover = -1;
    let saveStatus, saveVersion = 0, saveQueue = Promise.resolve();
    function status(key) {
        saveStatus = key;
        $('saved').textContent = t(key);
        $('saved').classList.toggle('warning', key === 'noSave' || key === 'saveConflict');
        $('saved').title = key === 'saveConflict' ? t('saveConflictHelp') : '';
    }
    function saveLocal() {
        clearTimeout(saveTimer);
        saveTimer = 0;
        const current = revision;
        saveQueue = saveQueue.then(async () => {
            if (current !== revision || saveStatus === 'saveConflict') return;
            try {
                saveVersion = await BeadFiles.local(project, saveVersion);
                if (current === revision) status('saved');
            } catch (e) {
                if (e?.message === 'saveConflict') {
                    status('saveConflict');
                    toast(t('saveConflictHelp'));
                } else if (current === revision) status('noSave');
            }
        });
    }
    function changed() {
        pristine = false;
        revision++;
        clearTimeout(saveTimer);
        if (saveStatus === 'saveConflict') return;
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
        discardDraft();
        history.clear();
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
    function commit(p, { reset = false, edit = false } = {}) {
        if (project === p) return;
        review.stop();
        canvasInput.cancel();
        project = history.commit(project, p);
        if (!p.allowed.includes(chosen)) chosen = p.allowed[0];
        if (reset) {
            board = 0;
            if (!edit) fit();
        }
        changed();
        if (edit) workspace('editing');
        else refresh();
    }
    function travel(redo = false) {
        review.stop();
        if (mode !== 'editing' || canvasInput.active) return;
        const old = project;
        project = redo ? history.redo(old) : history.undo(old);
        if (old === project) return;
        if (old.w !== project.w || old.h !== project.h || old.source !== project.source) fit();
        if (draft && !draft.fresh && old.config !== project.config) discardDraft();
        if (!project.allowed.includes(chosen)) chosen = project.allowed[0];
        board = 0;
        view.original = false;
        changed();
        refresh();
    }
    function edited(p) {
        commit(P.finishEdit(project, p));
    }
    function usingDraft() {
        return mode === 'generation' || (mode === 'identify' && !!draft);
    }
    function workspace(next) {
        review.stop();
        if (next === 'generation' && !draft) {
            if (!project.source) {
                chooseImage('pixel');
                return;
            }
            makeDraft({ source:project.source, data:picture(project.source), history:[] },
                project.name, project.config.kind, project.config);
        }
        canvasInput.cancel();
        cancelSelection();
        mode = next;
        currentBoard = null;
        if (usingDraft()) {
            generation.sync(draft, project);
            if (!draft.preview && !pendingPreview) queuePreview();
        }
        $('workspace').dataset.mode = mode;
        syncPanels();
        for (const b of all('[data-ws]')) active(b, b.dataset.ws === mode);
        drawer();
        highlight = 0;
        hover = -1;
        view.original = mode === 'generation' || (mode === 'identify' && !!(draft?.source || project.source));
        if (mode === 'identify') {
            picked = undefined;
            renderPickedColor();
        }
        view.grid = mode !== 'identify';
        $('focusRow').value = 0;
        fit();
        refresh();
    }
    // Pan, zoom and hover should not repartition the project or copy the board.
    let partition, currentBoard;
    function parts() {
        const { w, h, size } = project;
        if (!partition || partition.w !== w || partition.h !== h || partition.size !== size)
            partition = { w, h, size, pieces: G.boards(w, h, size) };
        return partition.pieces;
    }
    function visible() {
        if (usingDraft()) return draft.preview || draft;
        if (mode === 'build') {
            if (currentBoard?.project !== project || currentBoard.index !== board)
                currentBoard = { project, index: board, piece: G.part(project, parts()[board]) };
            return currentBoard.piece;
        }
        return stroke || project;
    }
    function original() {
        return usingDraft() ? draft.source : project.source;
    }
    function refresh() {
        const p = visible();
        $('filename').textContent =
            mode === 'build'
                ? '#' + (board + 1) + ' / ' + parts().length + '  ' + project.name
                : usingDraft()
                  ? draft.name
                  : project.name;
        $('rename').disabled = usingDraft();
        $('exportBtn').disabled = mode === 'generation' || mode === 'identify';
        $('colorSystem').value = project.brand;
        for (const id of ['undoBtn', 'mobileUndo']) $(id).disabled = mode !== 'editing' || !history.canUndo;
        for (const id of ['redoBtn', 'mobileRedo']) $(id).disabled = mode !== 'editing' || !history.canRedo;
        const mobileLabels = {
            editing: ['box', 'palette'],
            generation: ['source', 'target'],
            build: ['build', 'materials'],
            identify: ['start', 'tab_identify'],
        };
        ['mobileToggle', 'mobilePalette'].forEach((key, i) => {
            $(key).querySelector('span').textContent = t(mobileLabels[mode][i]);
        });

        $('totalLabel').textContent = t(mode === 'build' ? 'boardTotal' : 'total');
        if (mode === 'editing' || mode === 'build') {
            const list = G.stats(p.cells);
            if (mode === 'build') showBoard(p, list);
            $('beadCount').textContent = list.reduce((n, [, count]) => n + count, 0).toLocaleString();
            $('colorCountInfo').textContent = list.length;
            const rare = list.filter(([, count]) => count <= 3).length;
            $('simplifyBtn').textContent = t('simplify') + (rare ? ' · ' + t('rareCount', { rare }) : '');
            $('simplifyBtn').disabled = list.length < 2;
            $('boardCount').textContent = parts().length;
            displayPalette(list);
        }
        if (mode === 'generation') showDraft();
        requestDraw();
    }
    function fit() {
        geometry = null;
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
        geometry = PatternView.screenView(ctx, visible(), view, {
            display: mode === 'build' ? buildBoard : normalBoard,
            // Keep the background stable until a brush gesture commits.
            paperSource: stroke ? project : undefined,
            src: original(),
            grid: usingDraft() ? draft.grid : project.config?.grid,
            box: selection?.box,
            build: mode === 'build',
            focus: +$('focusRow').value,
            highlight,
            hover: mode === 'editing' && tool !== 'pan' ? hover : -1,
        });
        if (!geometry) return;
        review.draw(ctx, geometry, view);
        const { w, h, raw } = geometry;
        $('canvasSizeInfo').textContent = w + ' × ' + h + (raw ? ' px' : '');
        $('zoomValue').textContent = Math.round(view.zoom * 100) + '%';
        $('toggleCompareBtn').hidden = !original() || mode === 'build';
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
        $('boardSettings').disabled = raw;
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
    // If the user opened a dialog during decoding, finish the import after it closes.
    async function importReady(token) {
        while (modal.open && token === loadToken)
            await new Promise((resolve) => modal.addEventListener('close', resolve, { once: true }));
        return token === loadToken;
    }
    async function loadImage(file, kind) {
        if (!file || modal.open) return;
        const token = ++loadToken;
        try {
            const source = await BeadFiles.readImage(file);
            if (!(await importReady(token))) return;
            const input = prepareImage(source, kind);
            const { width, height } = input.source;
            const ruledSheet = kind !== 'photo' && BeadSheet.readGrid(input.data);
            if (ruledSheet) kind = 'chart';
            else if (kind !== 'photo' && width * height >= 1_000_000) {
                if (!(await detectLargeImage(input, kind)) || token !== loadToken) return;
            }
            makeDraft(input, file.name.replace(/\.[^.]*$/, '').slice(0, 90) || t('pixel'), kind);
            workspace('generation');
            if (mobile.matches) toast(t('previewOnly'));
        } catch (e) {
            if (token !== loadToken) return;
            toast(t(e.message === 'imageLimit' ? 'imageLimit' : 'msg_analyze_failed'));
        }
    }
    function fitsPrompt(source) {
        return promptSize && source.width % promptSize.w === 0 &&
            source.width / promptSize.w === source.height / promptSize.h;
    }
    function prepareImage(source, kind) {
        const data = picture(source);
        // Choose the canvas before grid detection. Undo can scan the original on demand.
        const bounds = kind === 'pixel' && fitsPrompt(source) ? null : generation.contentBounds(data);
        if (!bounds) return { source, data, history:[] };
        const { x, y, w, h } = bounds;
        const cropped = canvas(w,h);
        cropped.getContext('2d', {willReadFrequently:true}).drawImage(source, -x, -y);
        return { source:cropped, data:picture(cropped), history:[{source, kind, autoTrim:true}] };
    }
    async function detectLargeImage(input, kind) {
        let worker;
        try {
            worker = G.detectorWorker();
        } catch {
            return true; // The regular scan below works without Worker support.
        }
        show('pixel_detect_button');
        actions.append(button(t('btn_cancel'), () => modal.close()));
        const cancelled = new AbortController();
        try {
            const response = await new Promise((resolve, reject) => {
                modal.addEventListener('close', () => { if (!modal.open) resolve(null); },
                    {signal:cancelled.signal});
                worker.onmessage = e => resolve(e.data);
                worker.onerror = worker.onmessageerror = reject;
                worker.postMessage({image:input.data, chart:kind === 'chart'}, [input.data.data.buffer]);
            });
            if (!response || !modal.open) return false;
            input.data = response.image;
            input.detected = response.result;
            return true;
        } catch {
            if (!modal.open) return false;
            input.data = picture(input.source);
            return true;
        } finally {
            cancelled.abort();
            worker.terminate();
            modal.close();
        }
    }
    function makeDraft({source, data, history, detected}, name, kind, config) {
        draft = { source, data, history, name, kind, fresh:!config, brand:project.brand, allowed:project.allowed };
        scan(kind, config, detected);
    }
    function scan(kind, config, detected) {
        cancelSelection();
        const grid = generation.scan(draft, kind, config, detected);
        const output = config ? { w: config.w ?? project.w, h: config.h ?? project.h } : undefined;
        setGrid(grid, config?.manual, output);
        fit();
    }
    function setGrid(g, manual = false, { w, h } = { w: g.cols, h: g.rows }) {
        Object.assign(draft, { grid: g, w, h, manual });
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
        showPromptSize();
        $('pixelGridCols').value = d.w;
        $('pixelGridRows').value = d.h;
        $('colorMethod').value = d.method;
        $('clean').checked = d.clean;
        $('correctionLabel').hidden = d.kind !== 'pixel';
        $('correctGrid').checked = d.correct;
        for (const b of all('[data-strategy]')) active(b, b.dataset.strategy === d.strategy);
        $('keepLocks').checked = d.keepLocks !== false;
        $('pinColors').textContent = t('pins') + (d.pins.length ? ` · ${d.pins.length}` : '');
        $('limit').value = d.limit;
        $('simplifyLevel').value = d.simplify || 0;
        $('draftBrand').value = d.brand;
        $('undoImageBtn').disabled = !d.history.length;
        $('restoreCanvas').hidden = !d.history.at(-1)?.autoTrim;
        $('detectPixelGridBtn').hidden = d.kind === 'photo';
        $('selectGridBtn').hidden = d.kind === 'photo';
        $('advanced').hidden = d.kind === 'photo';
        for (const [id, key] of Object.entries(fields)) $(id).value = round(g[key]);
        active($('lockOutput'), lock);
        const confidence = d.result.confidence;
        const first = d.result.candidates[0];
        let status;
        if (d.manual || first.cols !== g.cols || first.rows !== g.rows)
            status = t('manual') + ' ' + g.cols + ' × ' + g.rows;
        else if (d.result.overLimit)
            status = t('gridTooLarge', d.result.overLimit) + ' ' + t('msg_grid_limit');
        else if (confidence >= 55)
            status = t('msg_pixel_detected', {
                cols: g.cols, rows: g.rows, pitchX: round(g.dx), pitchY: round(g.dy), confidence,
            });
        else status = t('msg_pixel_detect_low') + ' (' + confidence + '%)';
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
        showPreviewStatus();
    }
    function showPreviewStatus() {
        const d = draft;
        const locks = generation.lockSource(d);
        $('keepLocksLabel').hidden = !locks;
        $('locksWarning').hidden = !!locks || !d.base?.locked.some(Boolean);
        $('draftInfo').textContent = d.preview
            ? d.w + ' × ' + d.h + '  ·  ' + t('info_color_count') + ' ' + d.colorCount +
                (d.simplified ? ' · ' + t('simpleResult', d.simplified) : '') +
                (d.sample.shifted ? ` · ${t('drift')} ${d.sample.shifted}` : '')
            : d.error ? t(d.error, { max: ids.length }) : '…';
    }
    function queuePreview() {
        review.stop();
        clearTimeout(pendingPreview);
        draft.preview = null;
        $('applyPixelGridBtn').disabled = true;
        draft.error = null;
        showPreviewStatus();
        pendingPreview = setTimeout(() => {
            if (draft) compute();
        }, 90);
        requestDraw();
    }
    function compute() {
        clearTimeout(pendingPreview);
        pendingPreview = null;
        const d = draft;
        if (d.preview) return true;
        try {
            d.preview = generation.compute(d, palette);
            d.colorCount = G.stats(d.preview.cells).length;
            showPreviewStatus();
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
            d.error = ['msg_grid_limit', 'msg_invalid_grid', 'invalidLimit', 'invalidPins', 'lockedConflict'].includes(e.message)
                ? e.message : 'msg_analyze_failed';
            showPreviewStatus();
            $('applyPixelGridBtn').disabled = true;
            requestDraw();
            return false;
        }
    }
    function compare() {
        review.stop();
        if (usingDraft() && !compute()) return;
        canvasInput.cancel();
        cancelSelection();
        geometry = null;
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
            replace({ ...p, size: project.size });
            return;
        }
        ask('msg_confirm_grid_change', () => {
            discardDraft();
            commit(P.regenerate(project, p), { reset: true, edit: true });
        });
    }
    function manualGrid(dx, dy, ox, oy) {
        const grid = generation.manual(draft.source, dx, dy, ox, oy);
        if (!grid) {
            toast(t('msg_invalid_grid') + ' ' + t('msg_grid_limit'));
            return false;
        }
        setGrid(grid, true);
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
        if (selection) canvasInput.cancel();
        selection = null;
        $('confirmBar').hidden = true;
        $('gridBox').hidden = true;
        requestDraw();
    }
    function selectBox(kind) {
        review.stop();
        canvasInput.cancel();
        geometry = null;
        view.original = true;
        selection = { kind };
        showDraft();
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
            const data = picture(img);
            generation.remember(draft);
            draft.source = img;
            draft.data = data;
            scan(draft.kind);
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
        const w = input('label_target_width', 'number', width, 1, maxSide),
            h = input('label_target_height', 'number', height, 1, maxSide);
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
        scan(state.kind, state.autoTrim ? undefined : state);
    });
    on('restoreCanvas', () => $('undoImageBtn').click());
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
    on('draftBrand', (e) => {
        draft.brand = e.target.value;
        draft.brandChanged = true;
        if (draft.preview) draft.preview = { ...draft.preview, brand: draft.brand };
        requestDraw();
    }, 'change');
    for (const id of ['colorMethod', 'limit', 'clean', 'simplifyLevel'])
        on(
            id,
            () => {
                Object.assign(draft, {
                    method: $('colorMethod').value,
                    limit: +$('limit').value,
                    simplify: +$('simplifyLevel').value,
                    clean: $('clean').checked,
                });
                queuePreview();
            },
            'input'
        );
    const reviewControls = {
        redraw: requestDraw,
        switchView(raw) {
            cancelSelection();
            view.original = raw;
            if (raw) view.grid = true;
            if (mode === 'generation') showDraft();
            fit();
        },
    };
    function selectStrategy(strategy) {
        draft.strategy = strategy;
        queuePreview();
        reviewControls.switchView(false);
    }
    for (const b of all('[data-strategy]')) b.onclick = () => selectStrategy(b.dataset.strategy);
    on('keepLocks', (e) => {
        draft.keepLocks = e.target.checked;
        queuePreview();
    }, 'change');
    on('correctGrid', (e) => {
        draft.correct = e.target.checked;
        queuePreview();
    }, 'change');
    on('compareColors', () => {
        if (compute()) review.compare(draft, reviewControls, selectStrategy);
        else toast($('draftInfo').textContent);
    });
    on('inspectDraft', () => {
        if (compute()) review.inspect(draft.preview, reviewControls, draft);
        else toast($('draftInfo').textContent);
    });
    on('inspectEdit', () => review.inspect(project, reviewControls));
    on('analyzeColorsBtn', compare);
    on('applyPixelGridBtn', applyDraft);
    function discardDraft() {
        draft = null;
        loadToken++;
        clearTimeout(pendingPreview);
        pendingPreview = null;
    }
    on('cancelDraft', () => {
        discardDraft();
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
    let paletteKey;
    function displayPalette(list) {
        const build = mode === 'build',
            brand = project.brand;
        const el = $('paletteUsed'),
            used = build || tab === 'used';
        $('currentColorDisplay').querySelector('i').style.background = palette[chosen].hex;
        $('chosen').textContent = code(chosen, brand) + '  ' + palette[chosen].hex;
        for (const b of all('[data-tab]')) active(b, b.dataset.tab === tab);
        $('search').hidden = used;
        const term = $('search').value.trim().toLowerCase();
        if (used && !list) list = G.stats(visible().cells);
        const matches = used
            ? list.map(([id]) => id)
            : project.allowed.filter((id) =>
                  (code(id, brand) + ' ' + palette[id].id + ' ' + palette[id].hex).toLowerCase().includes(term)
              );
        // Keep buttons (and their keyboard focus) while only the selected color changes.
        const complete = build ? P.completedColors(project, board, matches) : [];
        const key = [i18n.currentLang, brand, build, used, build ? list.join() : matches.join(), complete.join()].join('|');
        const selected = build ? highlight : chosen;
        if (key === paletteKey) {
            const previous = el.querySelector('.active');
            if (previous) active(previous, false);
            const current = el.querySelector('[data-id="' + selected + '"]');
            if (current) active(current, true);
            return;
        }
        paletteKey = key;
        const scroll = el.scrollTop;
        const buttons = matches.map((id, index) => {
            const b = swatch(id, brand, id === selected, () => {
                if (!build) return choose(id);
                selectColor(highlight === id ? 0 : id);
                drawer();
                requestDraw();
            });
            if (build) {
                b.append(' ×' + list[index][1]);
                if (complete.includes(id)) {
                    b.classList.add('finished');
                    b.title += ' · ' + t('colorDone');
                    b.setAttribute('aria-label', b.title);
                }
            }
            return b;
        });
        if (!buttons.length) buttons.push(node('p', t(used ? 'msg_no_used_colors' : 'msg_no_match_color')));
        el.replaceChildren(...buttons);
        el.scrollTop = scroll;
    }
    function applyPalette(brand, allowed) {
        if (mode === 'generation') {
            draft.allowed = allowed;
            draft.paletteChanged = true;
            draft.pins = draft.pins.filter((id) => allowed.includes(id));
            if (brand !== draft.brand) draft.brandChanged = true;
            draft.brand = brand;
            queuePreview();
            showDraft();
            return;
        }
        let config = project.config;
        if (config) config = { ...config, pins: config.pins.filter((id) => allowed.includes(id)) };
        commit({ ...project, allowed, brand, config });
        try {
            saveSelectedColorIds(allowed.map((id) => palette[id].id));
        } catch {}
    }
    on('draftSupplies', () => BeadSupplies.open(draft, applyPalette, true));
    on('supplies', () => BeadSupplies.open(project, applyPalette));
    on('pinColors', () => managePalette(true));
    function managePalette(pinning = false) {
        const p = mode === 'generation' ? draft : project;
        const available = pinning ? p.allowed : ids;
        const initial = pinning ? p.pins : p.allowed;
        const selected = new Set(initial);
        show(pinning ? 'pins' : 'modal_select_colors_title', () => {
            if (!pinning && !selected.size) {
                toast(t('invalidPalette'));
                return false;
            }
            if (pinning && p.limit && selected.size > p.limit) {
                toast(t('invalidPins'));
                return false;
            }
            const allowed = available.filter((id) => selected.has(id));
            if (initial.length === allowed.length && initial.every((id, i) => id === allowed[i])) return;
            if (pinning) {
                draft.pins = allowed;
                queuePreview();
                showDraft();
            } else applyPalette(p.brand, allowed);
        });
        if (pinning) content.append(node('p', t('pinHelp')));
        const info = node('span'),
            controls = node('div', '', 'row'),
            list = node('div');
        list.id = 'colorSelectList';
        const update = () => {
            info.textContent = t('text_selected') + ' ' + selected.size + ' / ' + available.length;
        };
        const swatches = new Map();
        function toggle(group, on) {
            for (const id of group) {
                if (on) selected.add(id);
                else selected.delete(id);
                active(swatches.get(id), on);
            }
            update();
        }
        controls.append(
            button(t('btn_select_all'), () => toggle(available, true), ''),
            button(t('btn_deselect_all'), () => toggle(available, false), ''),
            info
        );
        content.append(controls, list);
        const groups = new Map();
        for (const id of available) {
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
            for (const id of group) {
                const chip = swatch(id, p.brand, selected.has(id), () => toggle([id], !selected.has(id)));
                swatches.set(id, chip);
                list.append(chip);
            }
        }
        update();
    }
    let promptSize = null;
    function showPromptSize() {
        const btn = $('applyPromptSize');
        btn.hidden = !promptSize;
        if (promptSize) btn.textContent = t('usePromptSize', promptSize);
    }
    on('applyPromptSize', () => {
        const { w, h } = promptSize;
        if (draft.kind === 'pixel' && fitsPrompt(draft.source))
            setGrid(generation.regular(draft.source, w, h), true);
        else changeSize(w, h);
    });
    const promptPrefs = {
        w: 58,
        h: 58,
        background: 'transparent',
        colorLimit: 12,
        connected: true,
        margin: true,
        includePalette: false,
    };
    function openPromptModal() {
        const source = usingDraft() ? draft : project;
        const { brand, allowed } = source;
        const sourceLimit = source.limit ?? source.config?.limit ?? 0;
        const defaultW = usingDraft() || !pristine ? source.w : 58;
        const defaultH = usingDraft() || !pristine ? source.h : 58;
        const defaultLimit = usingDraft() && sourceLimit > 0 ? sourceLimit : 12;

        const state = {
            w: usingDraft() || !pristine ? source.w : promptPrefs.w,
            h: usingDraft() || !pristine ? source.h : promptPrefs.h,
            background: promptPrefs.background,
            colorLimit: usingDraft() && sourceLimit > 0 ? sourceLimit : promptPrefs.colorLimit,
            connected: promptPrefs.connected,
            margin: promptPrefs.margin,
            includePalette: promptPrefs.includePalette,
            subject: '',
        };

        drawer();
        show('promptTitle');

        // 1. Grid size (columns x rows + presets)
        const sizeField = node('div', '', 'promptField');
        sizeField.append(node('span', t('promptSizeLabel'), 'promptFieldTitle'));
        const sizeRow = node('div', '', 'promptSizeRow');
        const sizeInputs = node('div', '', 'promptSizeInputs');
        const colsInput = node('input');
        colsInput.id = 'promptCols';
        colsInput.type = 'number';
        colsInput.min = '1';
        colsInput.max = '2000';
        colsInput.setAttribute('aria-label', t('pixel_output_cols'));
        const rowsInput = node('input');
        rowsInput.id = 'promptRows';
        rowsInput.type = 'number';
        rowsInput.min = '1';
        rowsInput.max = '2000';
        rowsInput.setAttribute('aria-label', t('pixel_output_rows'));
        sizeInputs.append(colsInput, node('span', '×'), rowsInput);

        const sizePresets = node('div', '', 'row presets');
        const presetSpecs = [
            { label: '29×29', w: 29, h: 29 },
            { label: '52×52', w: 52, h: 52 },
            { label: '58×58', w: 58, h: 58 },
            { label: '87×87', w: 87, h: 87 },
        ];
        if (!presetSpecs.some((s) => s.w === source.w && s.h === source.h)) {
            presetSpecs.push({
                label: t('promptCurrentSize', { w: source.w, h: source.h }),
                w: source.w,
                h: source.h,
                current: true,
            });
        }
        const sizePresetBtns = presetSpecs.map((spec) => {
            const btn = button(spec.label, () => {
                colsInput.value = String(spec.w);
                rowsInput.value = String(spec.h);
                syncFromControls();
            }, '');
            btn.dataset.sizePreset = spec.current ? 'current' : spec.w + 'x' + spec.h;
            sizePresets.append(btn);
            return { btn, spec };
        });
        sizeRow.append(sizeInputs, sizePresets);
        sizeField.append(sizeRow);

        // 2. Background mode (transparent / solid / scene)
        const bgField = node('div', '', 'promptField');
        bgField.append(node('span', t('promptBgLabel'), 'promptFieldTitle'));
        const bgSwitch = node('div', '', 'switch');
        const bgSpecs = [
            { value: 'transparent', key: 'promptBgOptTransparent' },
            { value: 'solid', key: 'promptBgOptSolid' },
            { value: 'scene', key: 'promptBgOptScene' },
        ];
        const bgBtns = bgSpecs.map(({ value, key }) => {
            const btn = button(t(key), () => {
                state.background = value;
                syncFromControls();
            }, '');
            btn.dataset.promptBg = value;
            bgSwitch.append(btn);
            return { btn, value };
        });
        bgField.append(bgSwitch);

        // 3. Color limit (number + quick chips)
        const colorField = node('div', '', 'promptField');
        colorField.append(node('span', t('promptColorLimitLabel'), 'promptFieldTitle'));
        const colorRow = node('div', '', 'promptColorRow');
        const colorInput = node('input');
        colorInput.id = 'promptColors';
        colorInput.type = 'number';
        colorInput.min = '0';
        colorInput.max = String(ids.length);
        colorInput.title = '0 = ∞';
        colorInput.setAttribute('aria-label', t('promptColorLimitLabel'));
        const colorPresets = node('div', '', 'row presets');
        const colorPresetSpecs = [
            { label: '8', value: 8 },
            { label: '12', value: 12 },
            { label: '16', value: 16 },
            { label: '24', value: 24 },
            { label: t('promptUnlimited'), value: 0 },
        ];
        const colorPresetBtns = colorPresetSpecs.map((spec) => {
            const btn = button(spec.label, () => {
                colorInput.value = String(spec.value);
                syncFromControls();
            }, '');
            btn.dataset.colorPreset = String(spec.value);
            colorPresets.append(btn);
            return { btn, value: spec.value };
        });
        colorRow.append(colorInput, colorPresets);
        colorField.append(colorRow);

        // 4. Structural & palette toggles
        const checks = node('div', '', 'promptChecks');
        function makeCheck(id, labelKey, spanAll = false) {
            const el = node('input');
            el.type = 'checkbox';
            el.id = id;
            const wrap = node('label', t(labelKey), spanAll ? 'spanAll' : '');
            wrap.append(el);
            checks.append(wrap);
            return { el, wrap };
        }
        const connectedCheck = makeCheck('promptConnected', 'promptOptConnected');
        const marginCheck = makeCheck('promptMargin', 'promptOptMargin');
        const paletteCheck = makeCheck('promptUsePalette', 'promptOptPalette', true);

        const paletteSummary = node('div', '', 'promptPalette');
        const paletteInfo = t('promptInfo', { brand, count: allowed.length });
        paletteSummary.append(node('span', paletteInfo));
        for (const id of allowed.slice(0, 12)) {
            const chip = node('i');
            chip.style.background = palette[id].hex;
            chip.title = code(id, brand) + ' ' + palette[id].hex;
            paletteSummary.append(chip);
        }
        if (allowed.length > 12) paletteSummary.append('…');

        // 5. Optional subject description
        const subjectLabel = node('label', t('promptInput'));
        const subjectInput = node('input');
        subjectInput.type = 'text';
        subjectInput.id = 'promptInput';
        subjectInput.placeholder = t('promptExample');
        subjectLabel.append(subjectInput);

        // 6. Help/status + live preview
        const notice = node('p', t('promptHelp'));
        notice.id = 'promptNotice';
        notice.setAttribute('role', 'status');

        const output = node('textarea');
        output.id = 'promptText';
        output.readOnly = true;
        output.setAttribute('aria-label', t('promptTitle'));

        content.append(sizeField, bgField, colorField, checks, paletteSummary, subjectLabel, notice, output);

        const resetBtn = button(t('promptReset'), () => {
            state.w = defaultW;
            state.h = defaultH;
            state.background = 'transparent';
            state.colorLimit = defaultLimit;
            state.connected = true;
            state.margin = true;
            state.includePalette = false;
            state.subject = '';
            applyStateToControls();
            syncFromControls();
        });
        resetBtn.id = 'resetPromptBtn';

        const copyBtn = button(t('copyPrompt'), copy, 'raised gold', 'copy');
        copyBtn.id = 'confirmCopyPromptBtn';
        actions.append(resetBtn, copyBtn);

        function applyStateToControls() {
            colsInput.value = String(state.w);
            rowsInput.value = String(state.h);
            colorInput.value = String(state.colorLimit);
            connectedCheck.el.checked = state.connected;
            marginCheck.el.checked = state.margin;
            paletteCheck.el.checked = state.includePalette;
            subjectInput.value = state.subject;
        }

        function syncFromControls() {
            const w = Number(colsInput.value);
            const h = Number(rowsInput.value);
            const limitRaw = colorInput.value.trim();
            const colorLimit = limitRaw === '' ? NaN : Number(limitRaw);

            state.w = w;
            state.h = h;
            state.colorLimit = colorLimit;
            state.connected = connectedCheck.el.checked;
            state.margin = marginCheck.el.checked;
            state.includePalette = paletteCheck.el.checked;
            state.subject = subjectInput.value;

            for (const { btn, spec } of sizePresetBtns) {
                active(btn, w === spec.w && h === spec.h);
            }
            for (const { btn, value } of bgBtns) {
                active(btn, state.background === value);
            }
            for (const { btn, value } of colorPresetBtns) {
                active(btn, colorLimit === value);
            }

            const isScene = state.background === 'scene';
            connectedCheck.el.disabled = isScene;
            connectedCheck.wrap.classList.toggle('disabled', isScene);

            const marginDisabled = isScene || !Number.isFinite(w) || !Number.isFinite(h) || Math.min(w, h) < 5;
            marginCheck.el.disabled = marginDisabled;
            marginCheck.wrap.classList.toggle('disabled', marginDisabled);

            paletteSummary.hidden = !state.includePalette;

            try {
                const text = generation.artPrompt(source, t, state);
                output.value = text;
                notice.textContent = t('promptHelp');
                notice.classList.remove('warning');
                copyBtn.disabled = false;

                promptPrefs.background = state.background;
                promptPrefs.colorLimit = state.colorLimit;
                promptPrefs.connected = state.connected;
                promptPrefs.margin = state.margin;
                promptPrefs.includePalette = state.includePalette;
                if (!usingDraft() && pristine) {
                    promptPrefs.w = state.w;
                    promptPrefs.h = state.h;
                }
            } catch (e) {
                notice.textContent = t(e.message, { max: ids.length });
                notice.classList.add('warning');
                copyBtn.disabled = true;
            }
        }

        colsInput.oninput = syncFromControls;
        rowsInput.oninput = syncFromControls;
        colorInput.oninput = syncFromControls;
        connectedCheck.el.onchange = syncFromControls;
        marginCheck.el.onchange = syncFromControls;
        paletteCheck.el.onchange = syncFromControls;
        subjectInput.oninput = syncFromControls;

        async function copy() {
            if (copyBtn.disabled) return;
            // Also expose the size when clipboard access requires manual copying.
            promptSize = { w: state.w, h: state.h };
            showPromptSize();
            const summary = t('promptCopiedInfo', { w: state.w, h: state.h }) +
                (state.includePalette ? ' · ' + paletteInfo : '');
            try {
                await navigator.clipboard.writeText(output.value);
                if (output.isConnected && modal.open) modal.close();
                toast(t('msg_copied') + ' · ' + summary);
            } catch {
                if (!output.isConnected || !modal.open) return;
                notice.textContent = t('promptManual');
                notice.classList.remove('warning');
                output.focus();
                output.select();
            }
        }

        applyStateToControls();
        syncFromControls();
        BeadDesignUI.mount(source, state, p => replace({ ...p, size:project.size }));
    }
    for (const group of all('.promptTools')) {
        group.querySelector('button').onclick = openPromptModal;
    }
    let picked;
    function identifyAt(i) {
        if (i < 0) return;
        let c;
        if (view.original) {
            const img = original();
            const [r, g, b, a] = img
                .getContext('2d')
                .getImageData(i % img.width, Math.floor(i / img.width), 1, 1).data;
            if (a >= 100) c = { r, g, b };
        } else c = palette[visible().cells[i]]?.rgb;
        picked = c ?? null;
        renderPickedColor();
        if (mobile.matches) drawer('inspector');
    }
    function renderPickedColor() {
        const c = picked;
        $('similarColorsList').replaceChildren();
        if (c === undefined) {
            $('pickedColorInfo').textContent = t('msg_click_to_identify');
            return;
        }
        $('pickedColorInfo').textContent = c
            ? '#' +
              [c.r, c.g, c.b]
                  .map((v) => v.toString(16).padStart(2, '0'))
                  .join('')
                  .toUpperCase()
            : t('empty');
        if (c) {
            for (const { id, similarity } of BeadColors.nearest(c, project.allowed, 10)) {
                const b = button(
                    code(id, project.brand) + ' ' + similarity + '%',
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
    }
    on('simplifyBtn', () => openSimplify(project, edited));
    function statsDialog() {
        const p = visible();
        show('materials');
        const list = G.stats(p.cells);
        content.append(
            node('strong', t('total') + ' ' + list.reduce((sum, [, n]) => sum + n, 0) + ' · ' + p.brand)
        );
        const order = node('select');
        for (const key of ['mostFirst', 'leastFirst', 'rareOnly']) order.add(new Option(t(key), key));
        const items = node('div', '', 'stack');
        content.append(order, items);
        order.onchange = () => {
            const sorted = order.value === 'mostFirst' ? list : list.slice().reverse();
            items.replaceChildren();
            for (const [id, count] of sorted) {
                if (order.value === 'rareOnly' && count > 3) continue;
                const row = node('div', '', 'row material'),
                    chip = node('span', '', 'dot');
                chip.style.background = palette[id].hex;
                row.append(chip, code(id, p.brand) + ' ' + palette[id].hex, node('strong', '× ' + count));
                items.append(row);
            }
            if (!items.childElementCount) items.append(node('p', t('noRare')));
        };
        order.onchange();
        if (mode === 'editing' && list.length > 1)
            actions.append(button(t('simplify'), () => openSimplify(project, edited)));
        actions.append(button('CSV', () => BeadFiles.csv(p), 'raised gold', 'download'));
    }
    let listedPieces, listedDone;
    let boardColors = [];
    function selectColor(id) {
        highlight = id;
        refresh();
    }
    function showBoard(p, list) {
        boardColors = list.map(([id]) => id);
        const complete = P.completedColors(project, board, boardColors);
        const picker = $('boardColor');
        picker.replaceChildren(new Option(t('tab_all_colors'), 0), ...list.map(([id, count]) =>
            new Option(`${complete.includes(id) ? '✓ ' : ''}${code(id, project.brand)} × ${count}`, id)));
        picker.value = highlight;
        picker.disabled = !list.length;
        $('buildChip').hidden = !highlight;
        if (highlight) $('buildChip').style.background = palette[highlight].hex;
        $('colorProgress').textContent = `${t('boardColor')} · ${complete.length} / ${boardColors.length}`;
        $('finishColor').disabled = !highlight;
        $('finishColor').innerHTML = icon('check');
        $('finishColor').append(t(complete.includes(highlight) ? 'undoColor' : 'finishColor'));
        $('nextColor').disabled = !boardColors.some((id) => id !== highlight && !complete.includes(id));
        const pieces = parts();
        const select = $('boardList');
        if (listedPieces !== pieces || listedDone !== project.done) {
            const completed = new Set(project.done);
            const options = pieces.map((b, i) =>
                new Option((completed.has(i) ? '✓ ' : '') + '#' + (i + 1) + ' · ' + b.w + '×' + b.h, i)
            );
            select.replaceChildren(...options);
            listedPieces = pieces;
            listedDone = project.done;
        }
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
                commit({ ...project, size, done: [], doneColors: {} }, { reset: true });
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
    on('complete', () => commit(P.mark(project, board, boardColors)));
    on('boardColor', (e) => selectColor(+e.target.value), 'change');
    on('finishColor', () => {
        if (highlight) commit(P.mark(project, board, boardColors, highlight));
    });
    on('nextColor', () => {
        const done = P.completedColors(project, board, boardColors);
        const start = boardColors.indexOf(highlight) + 1;
        const next = boardColors.slice(start).concat(boardColors.slice(0, start))
            .find((id) => id !== highlight && !done.includes(id));
        if (next) selectColor(next);
    });
    on('statsBtn', statsDialog);
    on('managePaletteBtn', () => managePalette());
    on('selectColorsBtnTop', () => managePalette());
    on('search', () => displayPalette(), 'input');
    for (const b of all('[data-tab]'))
        b.onclick = () => {
            tab = b.dataset.tab;
            $('paletteUsed').scrollTop = 0;
            displayPalette();
        };
    on('colorSystem', (e) => commit({ ...project, brand: e.target.value }), 'change');
    function selectTool(name) {
        canvasInput.cancel();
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
        if (!['clear', 'mirror', 'remove', 'merge'].includes(name)) return selectTool(name);
        canvasInput.cancel();
        drawer();
        view.original = false;
        requestDraw();
        const p = P.editable(project);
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
        }
    }
    let stroke = null;
    function beginGesture(start) {
        if (selection) {
            const update = (point) => updateBox(start, point);
            update(start);
            return { move: update, end: update, cancel: () => update(start) };
        }
        if (mode === 'identify') return { end: ({ cell }) => identifyAt(cell) };
        if (mode !== 'editing' || view.original || tool === 'pan') return null;
        if (tool !== 'brush' && tool !== 'eraser') return { end: ({ cell }) => tap(cell) };

        const edit = P.editable(project);
        stroke = edit;
        const color = tool === 'brush' ? chosen : 0;
        let last = -1;
        function paint({ cell }) {
            if (cell >= 0 && cell !== last) {
                G.line(last < 0 ? cell : last, cell, edit.w, (i) => {
                    edit.cells[i] = color;
                    edit.locked[i] = 1;
                });
                requestDraw();
            }
            last = cell;
        }
        paint(start);
        return {
            move: paint,
            end(point) {
                paint(point);
                stroke = null;
                edited(edit);
            },
            cancel() {
                stroke = null;
                requestDraw();
            },
        };
    }
    function tap(i) {
        if (i < 0) return;
        const id = project.cells[i];
        if (tool === 'eyedropper') return choose(id);
        if (id === chosen || !['bucket', 'replace'].includes(tool)) return;
        const p = P.editable(project);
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
    function updateBox(a, b) {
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
    const canvasInput = BeadInput.bind(screen, {
        geometry: () => geometry,
        begin: beginGesture,
        zoom,
        pan(dx, dy) {
            view.x += dx;
            view.y += dy;
            requestDraw();
        },
        hover(cell) {
            if (mode !== 'editing' || tool === 'pan' || view.original || cell === hover) return;
            hover = cell;
            requestDraw();
        },
    });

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
                            : action === 'copy' ? 'msg_copy_failed' : 'exportFailed'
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
            const p = P.create(t('blank'), +w.value, +h.value, project.allowed, project.brand);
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
            if (name.value.trim() !== project.name) commit({ ...project, name: name.value.trim() });
        });
        const name = input('rename', 'text', project.name);
        name.maxLength = 90;
        name.select();
    });
    on('projectBtn', () => {
        show('project');
        if (saveStatus === 'saveConflict') content.append(node('p', t('saveConflictHelp'), 'warning'));
        content.append(
            node('p', project.name + ' · ' + project.w + ' × ' + project.h),
            button(
                t('save'),
                () => {
                    if (downloadProject()) modal.close();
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
                if (await importReady(token)) replace(p);
            } catch {
                if (token === loadToken) toast(t('badProject'));
            }
        },
        'change'
    );
    for (const b of all('[data-ws]')) b.onclick = () => workspace(b.dataset.ws);
    on('toggleCompareBtn', compare);
    on('boardSettings', () => {
        const build = mode === 'build', settings = build ? buildBoard : normalBoard;
        function dropdown(title, choices, value) {
            const label = node('label', t(title));
            const select = node('select');
            for (const item of choices) select.add(new Option(t('board' + item), item));
            select.value = value;
            label.append(select);
            content.append(label);
            return select;
        }
        show('boardSettings', () => {
            settings.preview = style.value === 'Preview';
            settings.choice = paper.value;
            settings.color = color.value;
            preference(settings.key, settings.choice);
            preference(settings.key + '.color', settings.color);
            preference(settings.key + '.preview', settings.preview ? '1' : '0');
            requestDraw();
        });
        const style = dropdown('boardMode', build ? ['Build'] : ['Clear', 'Preview'],
            build ? 'Build' : settings.preview ? 'Preview' : 'Clear');
        style.disabled = build;
        const paper = dropdown('boardPaper', boardChoices, settings.choice);
        const color = input('boardCustom', 'color', settings.color);
        const update = () => {
            paper.disabled = style.value === 'Preview';
            color.parentElement.hidden = paper.disabled || paper.value !== 'Custom';
        };
        style.onchange = paper.onchange = update;
        update();
        content.append(node('p', t('boardHint')));
    });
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
        if (view.codes && geometry?.s < 14) toast(t('codeZoom'));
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
    for (const id of ['undoBtn', 'mobileUndo']) on(id, () => travel());
    for (const id of ['redoBtn', 'mobileRedo']) on(id, () => travel(true));
    on('languageBtn', () => {
        show('label_language');
        for (const [value, label] of Object.entries(i18n.languages))
            content.append(
                button(label, () => {
                    modal.close();
                    i18n.setLanguage(value);
                    $('skinName').textContent = t(document.body.dataset.skin);
                    syncPanels();
                    toolButtons();
                    refresh();
                    status(saveStatus);
                    if (mode === 'identify') renderPickedColor();
                    if (selection && !selection.box)
                        $('selectHint').textContent = t(selection.kind === 'grid' ? 'gridCount' : 'drawBox');
                })
            );
    });
    document.addEventListener('keydown', (e) => {
        if (!ready || modal.open || e.target.matches('input,select,textarea,[contenteditable]')) return;
        if (e.key === 'Escape') {
            if (!$('reviewBar').hidden) return $('stopReview').click();
            if (!$('shade').hidden) drawer();
            else if (selection) cancelSelection();
            else {
                document.body.classList.remove('focus');
                requestDraw();
            }
        }
        if (e.metaKey || e.ctrlKey) {
            const key = e.key.toLowerCase();
            if (key === 'z' && mode === 'editing') {
                e.preventDefault();
                travel(e.shiftKey);
            }
            if (key === 's') {
                e.preventDefault();
                downloadProject();
            }
        }
    });
    async function init() {
        document.body.inert = true;
        StudioUI.init(requestDraw);
        toolButtons();
        for (const id of ['draftBrand', 'colorSystem'])
            for (const brand of systems) $(id).add(new Option(brand));
        $('limit').max = ids.length;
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
            const { data, version } = await BeadFiles.loadLocal();
            if (data !== undefined) {
                project = await BeadFiles.unpack(data);
                saveVersion = version;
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
    }
    init();
})();
