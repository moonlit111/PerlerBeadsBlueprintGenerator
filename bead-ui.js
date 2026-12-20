// Keep AI output in the dialog until a checked, previewed drawing is explicitly applied.
const BeadDesignUI = (() => {
    const { t, content, actions, button, node, active, modal, toast } = StudioUI;
    const { palette, ids } = BeadColors;
    const sessions = new WeakMap();

    function mount(source, imageState, apply) {
        let session = sessions.get(source);
        const imageFields = [...content.children], imageButtons = [...actions.children];
        const modes = node('div', '', 'switch designModes');
        const entries = [['image','designImage'], ['layers','designLayers'], ['rows','designRowsMode']];
        const select = format => {
            for (const b of modes.children) active(b, b.dataset.format === format);
            content.replaceChildren(modes);
            actions.replaceChildren();
            if (format === 'image') {
                content.append(...imageFields);
                actions.append(...imageButtons);
            } else {
                if (!session) {
                    session = {
                        w: imageState.w, h: imageState.h, limit: imageState.colorLimit,
                        connected: imageState.connected, subject: imageState.subject,
                        margin: imageState.margin && Math.min(imageState.w, imageState.h) >= 5 ? 1 : 0,
                        fixed: false, width: '', height: '', input: { layers:'', rows:'' },
                    };
                    sessions.set(source, session);
                }
                setup(format);
            }
            content.scrollTop = 0;
        };
        for (const [key, label] of entries) {
            const b = button(t(label), () => select(key), '');
            b.dataset.format = key;
            active(b, key === 'image');
            modes.append(b);
        }
        content.prepend(modes);

        function setup(format) {
            const s = session;
            const swatches = Object.fromEntries(source.allowed.map(id => [palette[id].id, palette[id].hex]));
            const settings = node('div', '', 'designSettings');
            const message = node('p', t(format === 'rows' ? 'designRowHelp' : 'designHelp'));
            const notice = node('p', '', 'designError');
            notice.setAttribute('role', 'status');
            function field(key, label, type, max, min = 0) {
                const el = node('input');
                el.id = 'design-' + key;
                el.type = type;
                if (type === 'checkbox') el.checked = s[key];
                else el.value = s[key];
                if (type === 'number') Object.assign(el, { min, max });
                const wrap = node('label', t(label));
                wrap.append(el);
                settings.append(wrap);
                el.oninput = () => {
                    s[key] = type === 'checkbox' ? el.checked : el.value;
                    update();
                };
                return el;
            }
            const w = field('w', 'pixel_output_cols', 'number', 2000, 1);
            const h = field('h', 'pixel_output_rows', 'number', 2000, 1);
            const presets = node('div', '', 'row presets');
            for (const size of [29,52,58,87]) presets.append(button(size + '×' + size, () => {
                s.w = s.h = w.value = h.value = size;
                update();
            }, ''));
            settings.append(presets);
            const margin = field('margin', 'designMargin', 'number', 999);
            const limit = field('limit', 'limit', 'number', ids.length);
            field('connected', 'promptOptConnected', 'checkbox');
            field('fixed', 'designOccupied', 'checkbox');
            const width = field('width', 'designWidth', 'number', 2000, 1);
            const height = field('height', 'designHeight', 'number', 2000, 1);
            const subject = field('subject', 'promptInput', 'text');
            subject.parentElement.className = 'designSubject';
            subject.placeholder = t('promptExample');

            const info = node('div', '', 'promptPalette');
            info.append(node('span', t('promptInfo', { brand:source.brand, count:source.allowed.length })));
            for (const id of source.allowed.slice(0,12)) {
                const chip = node('i');
                chip.style.background = palette[id].hex;
                chip.title = palette[id].id + ' ' + palette[id].hex;
                info.append(chip);
            }
            if (source.allowed.length > 12) info.append('…');
            const details = node('details');
            const output = node('textarea', '', 'designText');
            output.readOnly = true;
            output.id = 'designPrompt';
            output.setAttribute('aria-label', t('designShow'));
            details.append(node('summary',t('designShow')),output);
            const download = button(t('designSpec'), () => {
                BeadFiles.download(new Blob([JSON.stringify(spec,null,2)],{type:'application/json'}), 'target.json');
            }, '', 'download');
            download.id = 'designSpec';
            info.append(download);
            content.append(message, settings, info, details, notice);
            let spec;
            const next = button(t('designImport'), () => openInput(format, spec));
            next.id = 'designImport';
            const copy = button(t('copyPrompt'), async () => {
                const current = spec;
                try {
                    await navigator.clipboard.writeText(output.value);
                    if (current !== spec || !output.isConnected || !modal.open) return;
                    openInput(format,current);
                    toast(t('msg_copied'));
                } catch {
                    if (!output.isConnected || !modal.open) return;
                    details.open = true;
                    output.focus();
                    output.select();
                    notice.textContent = t('promptManual');
                    notice.hidden = false;
                }
            }, 'raised gold','copy');
            copy.id = 'designCopy';
            actions.append(next,copy);
            function update() {
                width.parentElement.hidden = height.parentElement.hidden = !s.fixed;
                for (const b of presets.children) active(b, b.textContent === s.w + '×' + s.h);
                spec = {
                    w:w.valueAsNumber, h:h.valueAsNumber, format, margin:margin.valueAsNumber,
                    occupied:s.fixed ? [width.valueAsNumber,height.valueAsNumber] : null,
                    connected:s.connected, maxColors:limit.valueAsNumber, brand:source.brand, palette:swatches,
                };
                try {
                    output.value = BeadDesign.prompt(spec,s.subject,t);
                    notice.textContent = '';
                } catch (e) {
                    output.value = '';
                    notice.textContent = t(e.message,e.params);
                }
                notice.hidden = !notice.textContent;
                next.disabled = copy.disabled = download.disabled = !output.value;
            }
            update();
        }

        function openInput(format, spec) {
            const s = session;
            const summary = node('strong', t(entries.find(([key]) => key === format)[1]) +
                ' · ' + spec.w + ' × ' + spec.h);
            const choose = node('input');
            choose.type = 'file';
            choose.accept = '.json,application/json';
            choose.id = 'designFile';
            choose.hidden = true;
            const load = button(t('designFile'), () => choose.click(), '', 'folder');
            const head = node('div', '', 'row designHead');
            head.append(summary, load, choose);
            const input = node('textarea', '', 'designText');
            input.id = 'designJSON';
            input.placeholder = t('designPaste');
            input.setAttribute('aria-label', t('designPaste'));
            input.spellcheck = false;
            input.value = s.input[format];
            const status = node('p');
            status.id = 'designStatus';
            status.setAttribute('role','status');
            const preview = node('div', '', 'designPreview');
            const savePNG = button(t('designNative'), () => {
                if (!result) return;
                const name = result.project.name;
                preview.querySelector('canvas').toBlob(blob => {
                    if (blob) BeadFiles.download(blob, name + '.png');
                    else toast(t('exportFailed'));
                });
            }, '', 'download');
            savePNG.id = 'designNative';
            head.append(savePNG);
            const feedback = button(t('designFix'), async () => {
                const text = t('designRevise') + '\n' + status.textContent;
                try {
                    await navigator.clipboard.writeText(text);
                    toast(t('msg_copied'));
                } catch {
                    fallback.value = text;
                    fallback.hidden = false;
                    fallback.focus();
                    fallback.select();
                }
            },'', 'copy');
            const fallback = node('textarea', '', 'designText');
            fallback.readOnly = true;
            fallback.setAttribute('aria-label', t('designFix'));
            content.replaceChildren(head,input,status,feedback,fallback,preview);
            let result, timer, version = 0;
            const confirm = button(t('btn_gen_and_edit'), () => {
                if (!result || s.input[format] !== input.value) return;
                modal.close();
                apply(result.project);
            },'raised gold','pencil');
            confirm.id = 'applyDesign';
            actions.replaceChildren(button(t('designBack'), () => select(format)),confirm);
            function reset() {
                version++;
                clearTimeout(timer);
                result = null;
                confirm.disabled = true;
                preview.replaceChildren();
                savePNG.hidden = preview.hidden = feedback.hidden = fallback.hidden = true;
                status.classList.remove('designError');
                status.textContent = '';
            }
            function error(e) {
                status.classList.add('designError');
                status.textContent = t(e.message,e.params);
                feedback.hidden = false;
            }
            function checkDrawing() {
                if (!input.isConnected || !modal.open || !input.value.trim()) return;
                try {
                    const rendered = BeadDesign.render(input.value,spec);
                    const { w,h,cells } = rendered.project;
                    const canvas = BeadFiles.canvas(w,h);
                    const ctx = canvas.getContext('2d');
                    cells.forEach((id,i) => {
                        if (!id) return;
                        ctx.fillStyle = palette[id].hex;
                        ctx.fillRect(i % w, Math.floor(i / w), 1, 1);
                    });
                    canvas.setAttribute('aria-label',rendered.project.name);
                    preview.append(canvas);
                    status.textContent = t('designSummary', rendered.stats);
                    result = rendered;
                    savePNG.hidden = preview.hidden = confirm.disabled = false;
                } catch (e) {
                    error(e);
                }
            }
            input.oninput = () => {
                reset();
                s.input[format] = input.value;
                timer = setTimeout(checkDrawing,160);
            };
            choose.onchange = async () => {
                const file = choose.files[0];
                if (!file) return;
                choose.value = '';
                reset();
                const token = version;
                input.value = s.input[format] = '';
                try {
                    if (file.size > BeadDesign.maxLength) throw Error('designBudget');
                    const text = await file.text();
                    if (token !== version || !input.isConnected || !modal.open) return;
                    input.value = s.input[format] = text;
                    checkDrawing();
                } catch (e) {
                    if (token === version) error(Error(e.message === 'designBudget' ? 'designBudget' : 'designJSON'));
                }
            };
            reset();
            content.scrollTop = 0;
            if (!input.value) input.focus();
            else load.focus();
            checkDrawing();
        }
    }
    return { mount };
})();
