// Shared controls and appearance settings are independent of project history.
const StudioUI = (() => {
    const $ = (id) => document.getElementById(id);
    const all = (selector) => [...document.querySelectorAll(selector)];
    const t = (key, params) => i18n.t(key, params);
    const modal = $('modal'),
        content = $('content'),
        actions = $('dialogActions');
    const mobile = matchMedia('(max-width:930px)');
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
    let panel, opener;
    function drawer(id) {
        const previous = opener;
        panel = mobile.matches && id ? $(id) : null;
        opener = panel && $(id === 'tools' ? 'mobileToggle' : 'mobilePalette');
        for (const el of all('header, main, #mobileDock')) el.inert = !!panel;
        for (const key of ['tools', 'inspector']) {
            const el = $(key), open = panel === el;
            el.classList.toggle('open', open);
            el.inert = !!panel && !open;
            $(key === 'tools' ? 'mobileToggle' : 'mobilePalette').setAttribute('aria-expanded', String(open));
            if (!open) {
                for (const attr of ['role','aria-modal','aria-label','tabindex']) el.removeAttribute(attr);
            }
        }
        $('shade').hidden = !panel;
        if (panel) {
            panel.setAttribute('role','dialog');
            panel.setAttribute('aria-modal','true');
            panel.setAttribute('aria-label',opener.textContent.trim());
            panel.tabIndex = -1;
            panel.focus({ preventScroll:true });
        } else if (mobile.matches) previous?.focus({ preventScroll:true });
    }
    document.addEventListener('keydown', e => {
        if (!panel || modal.open) return;
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopImmediatePropagation();
            drawer();
        } else if (e.key === 'Tab') {
            const items = [...panel.querySelectorAll('button,input,select,textarea,summary,[tabindex]')]
                .filter(el => el.tabIndex >= 0 && !el.disabled && el.getClientRects().length);
            const first = items[0], last = items.at(-1);
            if (e.target === panel || e.target === (e.shiftKey ? first : last)) {
                e.preventDefault();
                (e.shiftKey ? last : first)?.focus();
            }
        }
    });
    on('closeModal', () => modal.close());
    on(
        'modal',
        () => {
            if (modal.contains($('toast'))) $('toast').hidden = true;
        },
        'close'
    );
    on('mobileToggle', () => drawer('tools'));
    on('mobilePalette', () => drawer('inspector'));
    on('shade', () => drawer());
    mobile.addEventListener('change', () => drawer());
    // Layout is local to each workspace. Mobile drawers do not change these preferences.
    const panelState = new Map();
    function syncPanels(toggle) {
        const mode = $('workspace').dataset.mode;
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

    let redraw;
    const skins = ['sv-spring', 'sv-beach', 'sv-autumn', 'sv-winter', 'sv-mines', 'sv-island'];
    const legacySkins = {
        farm: 'sv-spring',
        coast: 'sv-beach',
        garden: 'sv-spring',
        blocks: 'sv-spring',
        arcade: 'sv-mines',
    };
    function applySkin(name) {
        const mapped = legacySkins[name] || (name && name.startsWith('mc-') ? 'sv-spring' : name);
        const skin = skins.includes(mapped) ? mapped : 'sv-spring';
        document.body.dataset.skin = skin;
        $('skinName').textContent = t(skin);
        $('emblem').innerHTML = icon('stardew');
        preference('beads.skin', skin);
        paintScenery();
        redraw();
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
    function theme(dark, initial = false) {
        document.body.classList.toggle('dark', dark);
        $('themeToggle').innerHTML = icon(dark ? 'sun' : 'moon');
        preference('theme', dark ? 'dark' : 'light');
        if (!initial) {
            paintScenery();
            redraw();
        }
    }
    on('themeToggle', () => theme(!document.body.classList.contains('dark')));

    function init(requestDraw) {
        redraw = requestDraw;
        i18n.setLanguage(preference('app_language'));
        addIcons();
        theme(preference('theme') === 'dark', true);
        applySkin(preference('beads.skin'));
        new ResizeObserver(() => {
            paintScenery();
            redraw();
        }).observe($('mainCanvas'));
    }

    return {
        $, all, t, modal, content, actions, mobile, on, active,
        node, button, input, toast, show, drawer, syncPanels, init,
    };
})();
