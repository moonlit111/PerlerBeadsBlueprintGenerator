// Keep the user's supplies separate from undoable projects and shared .beads.json files.
const BeadSupplies = (() => {
    const colors = typeof module === 'undefined' ? BeadColors : require('./colors.js');
    const { palette, byCode, code, systems } = colors;
    const storageKey = 'beads.supplies.v1';
    const whole = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 9999999;
    function needs(count, stock, pack) {
        if (!whole(count) || !whole(pack) || !pack || (stock != null && !whole(stock))) throw Error('invalidQuantity');
        if (stock == null) return { missing: null, packs: null };
        const missing = Math.max(0, count - stock);
        return { missing, packs: Math.ceil(missing / pack) };
    }
    function read(raw) {
        if (raw == null) return { cards: [], stock: {}, pack: 100 };
        const data = JSON.parse(raw);
        const valid = (obj) => obj && typeof obj === 'object' && !Array.isArray(obj);
        if (!valid(data) || !whole(data.pack) || !data.pack || !Array.isArray(data.cards) ||
            !data.cards.every((c) => valid(c) && typeof c.name === 'string' && c.name.trim() && systems.includes(c.brand) &&
                Array.isArray(c.colors) && c.colors.length && c.colors.every((id) => byCode.has(id)) &&
                new Set(c.colors).size === c.colors.length) || !valid(data.stock) ||
            !Object.entries(data.stock).every(([brand, entries]) => systems.includes(brand) && valid(entries) &&
                Object.entries(entries).every(([key, n]) => byCode.has(key) && whole(n)))) throw Error('suppliesError');
        return data;
    }
    function display(id, brand) {
        const label = code(id, brand);
        return brand === 'MARD' ? label : `${label} (MARD ${palette[id].id})`;
    }
    function order(brand, usage, stock, pack, t) {
        const lines = [];
        for (const [id, count] of usage) {
            const { packs } = needs(count, stock[palette[id].id], pack);
            if (packs) lines.push(`${display(id, brand)} × ${t('packCount', { packs })}`);
        }
        return lines.length ? [brand + ' · ' + t('packSize') + ' ' + pack, ...lines].join('\n') : '';
    }
    function open(p, apply, cardsOnly = false) {
        const { t, show, button, node, content, modal, toast, actions, input } = StudioUI;
        let data;
        try {
            data = read(localStorage.getItem(storageKey));
        } catch {
            toast(t('suppliesError'));
            return;
        }
        function save() {
            try {
                localStorage.setItem(storageKey, JSON.stringify(data));
                return true;
            } catch {
                toast(t('suppliesError'));
                return false;
            }
        }
        show(cardsOnly ? 'myCards' : 'stockTitle');
        const cards = node('details', '', 'cards');
        cards.open = cardsOnly;
        const summary = node('summary', t('myCards') + ' · ' + p.brand + ' · ' + p.allowed.length);
        const form = node('div', '', 'row');
        const name = node('input');
        name.type = 'text';
        name.id = 'cardName';
        name.maxLength = 40;
        name.placeholder = t('cardName');
        name.setAttribute('aria-label', t('cardName'));
        const list = node('div');
        function renderCards() {
            list.replaceChildren();
            for (const card of data.cards) {
                const row = node('div', '', 'row');
                const use = button(t('useCard'), () => {
                    apply(card.brand, card.colors.map((s) => byCode.get(s)));
                    modal.close();
                }, 'useCard');
                const remove = button(t('deleteCard'), () => {
                    if (!window.confirm(t('deleteCheck', { name: card.name }))) return;
                    const previous = data.cards;
                    data.cards = previous.filter((c) => c !== card);
                    if (!save()) data.cards = previous;
                    renderCards();
                }, '');
                row.append(node('span', `${card.name} · ${card.brand} · ${card.colors.length}`), use, remove);
                list.append(row);
            }
        }
        const store = button(t('saveCard'), () => {
            const label = name.value.trim();
            if (!label || data.cards.some((c) => c.name === label)) return toast(t('uniqueCard'));
            data.cards.push({ name: label, brand: p.brand, colors: p.allowed.map((id) => palette[id].id) });
            if (!save()) return void data.cards.pop();
            name.value = '';
            renderCards();
        }, 'gold');
        store.id = 'saveCard';
        form.append(name, store);
        cards.append(summary, node('p', t('cardHelp')), form, list);
        renderCards();
        content.append(cards);
        if (cardsOnly) return;

        const usage = BeadGrid.stats(p.cells);
        const stock = data.stock[p.brand] ??= {};
        content.append(node('strong', p.brand + ' · ' + t('wholePattern')), node('p', t('stockHelp')));
        const pack = input('packSize', 'number', data.pack, 1, 9999999);
        pack.id = 'packSize';
        const table = node('div', '', 'stockGrid');
        for (const key of ['code', 'required', 'inStock', 'shortage', 'packs']) table.append(node('strong', t(key)));
        const rows = [];
        for (const [id, count] of usage) {
            const key = palette[id].id;
            const label = node('label', '', 'stockCode');
            const chip = node('i', '', 'dot');
            chip.style.background = palette[id].hex;
            label.append(chip, display(id, p.brand));
            const field = node('input');
            Object.assign(field, { type: 'number', id: 'stock-' + key, min: 0, max: 9999999,
                value: stock[key] ?? '', placeholder: '—' });
            label.htmlFor = field.id;
            field.setAttribute('aria-label', display(id, p.brand) + ' ' + t('inStock'));
            const missing = node('span'), packs = node('span');
            table.append(label, node('span', count), field, missing, packs);
            rows.push({ count, key, field, missing, packs });
        }
        const status = node('p');
        status.setAttribute('role', 'status');
        const fallback = node('textarea');
        fallback.readOnly = true;
        fallback.setAttribute('aria-label', t('copyOrder'));
        const copy = button(t('copyOrder'), async () => {
            const text = order(p.brand, usage, stock, data.pack, t);
            try {
                await navigator.clipboard.writeText(text);
                toast(t('msg_copied'));
            } catch {
                fallback.hidden = false;
                fallback.value = text;
                fallback.focus();
                fallback.select();
                toast(t('promptManual'));
            }
        }, 'raised gold', 'copy');
        copy.id = 'copyOrder';
        function update(persist) {
            let unknown = 0, total = 0, valid = pack.validity.valid && !!pack.value;
            fallback.hidden = true;
            for (const { count, key, field, missing, packs } of rows) {
                if (!field.validity.valid || !pack.validity.valid || !pack.value) {
                    valid = false;
                    missing.textContent = packs.textContent = '—';
                    continue;
                }
                if (field.value === '') delete stock[key];
                else stock[key] = field.valueAsNumber;
                const result = needs(count, stock[key], pack.valueAsNumber);
                missing.textContent = result.missing ?? t('unknown');
                packs.textContent = result.packs ?? '—';
                missing.classList.toggle('short', result.missing > 0);
                if (result.missing == null) unknown++;
                else total += result.packs;
            }
            status.textContent = valid ? t('stockSummary', { total, unknown }) : t('invalidQuantity');
            copy.disabled = !valid || !total;
            if (!valid) return;
            data.pack = pack.valueAsNumber;
            if (persist) save();
        }
        table.oninput = pack.oninput = () => update(true);
        content.append(table, status, fallback);
        actions.append(copy);
        update(false);
    }
    return { needs, read, order, open };
})();
if (typeof module !== 'undefined') module.exports = BeadSupplies;
