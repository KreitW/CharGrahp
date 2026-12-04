/* ==========================================================
   СТРАНИЦА ПЕРСОНАЖА
   ==========================================================
   Что делает файл:
   1. Читает id персонажа из адреса (?id=mira) — приходит из каталога/графа
   2. Загружает data.json и находит нужного персонажа
   3. Рисует баннер: имя, описание, теги, портрет, три «стикера» с фактами
   4. Переключает три вкладки: Родственники / Связи / Галерея
   5. Строит ДРЕВО РОДСТВА (SVG): родители сверху, дети снизу, братья/сёстры рядом.
      • клик по точке (персонажу)  -> переход на character.html?id=...
      • клик по стрелке (связи)     -> уточнение связи (опекун / старший родитель …)
   6. Строит блок «Связи» по макету:
        фото слева -> имя -> эмоция на цветной полосе -> описание чувства,
        справа миниатюра, ниже второй персонаж тем же блоком.
      Внизу — лента миниатюр (рулетка) для переключения связи.
   7. Строит плитку галереи

   ГДЕ ЧТО МЕНЯТЬ:
   - MOODS              -> цвета эмоций (остаются цветными)
   - STICKER_FIELDS     -> какие именно факты попадут в три «стикера»
   - SIDE_THUMB_COUNT   -> сколько картинок показывать сбоку в рулетке
   - FAMILY_HEIGHT      -> высота схемы родства
   - RELATION_ROLES     -> варианты уточнения родственной связи (клик по стрелке)
   ========================================================== */

/* id персонажа приходит из адреса страницы */
const params = new URLSearchParams(window.location.search);
const id = params.get('id');

/* Данные галереи — хранятся отдельно (для лайтбокса) */
let allGalleryData = [];

/* Цвета эмоций — остаются цветными, это смысл графа */
const MOODS = {
    love:           { label: 'Любовь',        color: '#a63551' },
    sympathy:       { label: 'Симпатия',      color: '#c9748c' },
    respect:        { label: 'Уважение',      color: '#7a5a8a' },
    trust:          { label: 'Доверие',       color: '#4a7a8a' },
    gratitude:      { label: 'Благодарность', color: '#b8922a' },
    interest:       { label: 'Интерес',       color: '#b8702a' },
    indifference:   { label: 'Равнодушие',    color: '#8a7a62' },
    resentment:     { label: 'Обида',         color: '#9a6d6d' },
    irritation:     { label: 'Раздражение',   color: '#b85a2a' },
    anger:          { label: 'Злость',        color: '#8a2a2a' },
    fear:           { label: 'Страх',         color: '#4a3a5a' },
    disappointment: { label: 'Разочарование', color: '#5a5550' }
};

/* Цвета родословной — приглушённые под чб-тему */
const FAMILY_ACTIVE = '#5a5a5a';
const FAMILY_INACTIVE = '#b0b0b0';

/* Какие факты из data.json попадут в три «стикера». */
const STICKER_FIELDS = ['Возраст', 'Роль', 'Вселенная'];

/* Наклейки-фото: ориентация / энниаграмма / тритип.
   Показываются в баннере справа, если поле есть в node.info.
   Картинка берётся из node.photos[<поле>] (если заполнишь в data.json). */
const PHOTO_STICKERS = ['Ориентация', 'Энниаграмма', 'Тритип'];

/* Сколько картинок показывать сбоку в рулетке (ограничено по месту) */
const SIDE_THUMB_COUNT = 4;

/* Высота схемы родства в пикселях */
const FAMILY_HEIGHT = 520;

/* Варианты уточнения родственной связи — показываются по клику на стрелку.
   Клик по стрелке открывает мини-панель: можно уточнить, КАК связаны. */
const RELATION_ROLES = {
    parent: [
        { value: 'Родитель',           note: 'биологический родитель' },
        { value: 'Опекун',             note: 'усыновил / опекает' },
        { value: 'Старший родитель',  note: 'старший в семье' },
        { value: 'Приёмный родитель',  note: 'принял в семью' }
    ],
    sibling: [
        { value: 'Родственник',    note: 'полный/неполный брат-сестра' },
        { value: 'Сводный брат',   note: 'общий родитель' },
        { value: 'Приёмный брат',  note: 'принят в семью' },
        { value: 'Однофамилец',    note: 'общий родитель, но не признан' }
    ],
    spouse: [
        { value: 'Супруги',   note: 'в браке' },
        { value: 'Помолвлены', note: 'помолвлены' },
        { value: 'Бывшие',    note: 'расстались' }
    ]
};

/* Локальные ссылки на DOM — заполняются после загрузки данных */
let dom = {};

/* Данные всех узлов, чтобы быстро искать по id */
let nodeById = {};

fetch('data.json')
    .then(r => r.json())
    .then(data => {
        allGalleryData = data.gallery || [];
        data.nodes.forEach(n => { nodeById[n.id] = n; });

        const node = data.nodes.find(n => n.id === id);

        if (!node) {
            document.body.insertAdjacentHTML('afterbegin',
                '<p style="padding:40px;text-align:center">Персонаж не найден. <a href="catalog.html">В каталог</a></p>');
            return;
        }

        document.title = node.label + ' — Character Graph';

        /* ---------- 1. БАННЕР ---------- */
        document.getElementById('char-name').textContent = node.label;
        document.getElementById('char-desc').textContent = node.description || '';

        /* Портрет: картинка из data.json */
        document.getElementById('char-art').innerHTML =
            `<img src="${node.image}" alt="${node.label}">`;

        /* Теги: подписи берём из data.tagLabels */
        const labels = data.tagLabels || {};
        const tagsBox = document.getElementById('char-tags');
        (node.tags || []).forEach(t => {
            const el = document.createElement('span');
            el.className = 'char-tag';
            el.textContent = labels[t] || t;
            tagsBox.appendChild(el);
        });

        /* Три «стикера» с базовой информацией */
        const stickersBox = document.getElementById('char-stickers');
        STICKER_FIELDS.forEach(field => {
            const value = (node.info || {})[field];
            if (!value) return;
            const el = document.createElement('div');
            el.className = 'char-sticker';
            el.innerHTML = `
                <div class="char-sticker__label">${field}</div>
                <div class="char-sticker__value">${value}</div>
            `;
            stickersBox.appendChild(el);
        });

        /* ---------- 1b. НАКЛЕЙКИ-ФОТО ----------
           Дополнительные наклейки: ориентация, энниаграмма, тритип.
           Данные берём из node.info по полям PHOTO_STICKERS.
           Если у поля нет картинки (node.photos[field]), показываем
           просто факт текстом; если есть — наклейка с фото. */
        PHOTO_STICKERS.forEach(field => {
            const value = (node.info || {})[field];
            if (!value) return;
            const photo = (node.photos || {})[field];
            const el = document.createElement('div');
            el.className = 'char-sticker char-sticker--photo';
            el.innerHTML = `
                ${photo ? `<img src="${photo}" alt="${field}">` : ''}
                <div class="char-sticker__label">${field}</div>
                <div class="char-sticker__value">${value}</div>
            `;
            stickersBox.appendChild(el);
        });

        /* ---------- 2. ВКЛАДКИ ---------- */
        const tabs = document.querySelectorAll('.char-tab');
        const panels = document.querySelectorAll('.char-panel');
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                tabs.forEach(t => t.classList.toggle('is-active', t === tab));
                panels.forEach(p => {
                    p.classList.toggle('is-active', p.dataset.panel === tab.dataset.panel);
                });
                /* Граф родства рисуется один раз; при возврате на вкладку
                   пересчитываем размеры (SVG чувствителен к ширине контейнера) */
                if (tab.dataset.panel === 'family' && window.__redrawFamilyTree) {
                    window.__redrawFamilyTree();
                }
            });
        });

        /* ---------- 3. РОДСТВО (дерево + легенда) ---------- */
        buildFamilyTree(data, node);

        /* ---------- 4. СВЯЗИ (блоки по макету + рулетка) ---------- */
        buildRelations(data, node);

        /* ---------- 5. ГАЛЕРЕЯ ---------- */
        buildGallery(node);
    })
    .catch(err => console.error('Ошибка загрузки:', err));

/* ==========================================================
   3. РОДСТВО — ДЕРЕВО (SVG, без vis-network)
   ------------------------------------------------------------
   Логика:
   • уровень -1 — родители персонажа,
   • уровень  0 — сам персонаж + братья/сёстры + супруг(а),
   • уровень +1 — дети персонажа.
   Рисуем вручную SVG: линии родитель->ребёнок со стрелкой,
   горизонтальные «перекладины» для братьев/сестёр.

   Клик по точке  -> открыть страницу этого персонажа.
   Клик по стрелке-> уточнить, КАК связаны (RELATION_ROLES).
   ========================================================== */
function buildFamilyTree(data, node) {
    const container = document.getElementById('family-graph');
    if (!container) return;

    const redraw = () => drawFamilyTree(container, data, node);
    window.__redrawFamilyTree = redraw;
    redraw();
    window.addEventListener('resize', redraw);
}

/* Собирает структуру родства вокруг персонажа. */
function collectFamily(data, node) {
    const famEdges = data.edges.filter(e =>
        e.type === 'family' && (e.from === node.id || e.to === node.id)
    );

    const parents = [], children = [], siblings = [], spouses = [];

    famEdges.forEach(e => {
        if (e.subtype === 'parent') {
            /* parent: from = родитель, to = ребёнок */
            if (e.to === node.id) parents.push(e);
            else if (e.from === node.id) children.push(e);
        } else if (e.subtype === 'sibling') {
            siblings.push(e);
        } else if (e.subtype === 'spouse') {
            spouses.push(e);
        }
    });

    return { famEdges, parents, children, siblings, spouses };
}

/* Рисует дерево родства в контейнере. */
function drawFamilyTree(container, data, node) {
    const { parents, children, siblings, spouses } = collectFamily(data, node);

    /* Убираем дубли симметричных связей (брат/сестра и т.п.) */
    const seen = new Set();
    const uniq = arr => arr.filter(e => {
        const key = [e.from, e.to].sort().join('|') + '|' + e.subtype;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });

    const sibEdges = uniq(siblings);
    const spEdges  = uniq(spouses);

    /* --- собираем «узлы дерева»: персонаж + окружение --- */
    const people = [];   // {id, level, side}
    const addPerson = (pid, level, side) => {
        if (!nodeById[pid]) return;
        if (people.some(p => p.id === pid)) return;
        people.push({ id: pid, level, side: side || 0 });
    };

    addPerson(node.id, 0, 0);
    parents.forEach(e => addPerson(e.from, -1, 0));
    children.forEach(e => addPerson(e.to, 1, 0));
    sibEdges.forEach(e => {
        addPerson(e.from, 0, -1);
        addPerson(e.to, 0, 1);
    });
    spEdges.forEach(e => {
        addPerson(e.from, 0, 1);
        addPerson(e.to, 0, -1);
    });

    /* --- раскладка по уровням --- */
    const levels = {};
    people.forEach(p => { (levels[p.level] = levels[p.level] || []).push(p); });
    Object.keys(levels).forEach(k => {
        levels[k].sort((a, b) => a.side - b.side || a.id.localeCompare(b.id));
    });

    const order = Object.keys(levels).map(Number).sort((a, b) => a - b);
    const COL = 150;            // шаг между соседями по X
    const ROW = 165;            // шаг между уровнями по Y
    const levelCount = order.length;
    const H = FAMILY_HEIGHT;
    const W = Math.max(container.clientWidth || 900, 720);

    /* ширина уровня = кол-во людей на нём */
    const widthOf = lvl => (levels[lvl] || []).length;
    const maxWidth = Math.max(...order.map(widthOf));
    const totalW = Math.max(maxWidth * COL + 120, W - 60);

    /* координаты */
    const pos = {};
    order.forEach(lvl => {
        const row = levels[lvl];
        const rowW = row.length * COL;
        const startX = (W - rowW) / 2 + COL / 2;
        row.forEach((p, i) => {
            pos[p.id] = { x: startX + i * COL, y: 70 + (lvl - order[0]) * ROW, level: lvl };
        });
    });

    /* --- рисуем SVG --- */
    const parts = [];
    parts.push(`<svg class="family-svg" viewBox="0 0 ${W} ${H}" width="100%" height="${H}">`);

    /* линии: родитель -> ребёнок */
    const drawParentLink = (edge, fromId, toId) => {
        const a = pos[fromId], b = pos[toId];
        if (!a || !b) return;
        const active = edge.contact !== 'no';
        const color = active ? FAMILY_ACTIVE : FAMILY_INACTIVE;
        const dash = edge.pseudo ? ' stroke-dasharray="5 5"' : '';
        const midY = (a.y + b.y) / 2;
        parts.push(
            `<path class="ft-edge" data-edge="${edge.id}" data-kind="parent"
                   d="M ${a.x} ${a.y + 26} C ${a.x} ${midY}, ${b.x} ${midY}, ${b.x} ${b.y - 26}"
                   stroke="${color}" stroke-width="3" fill="none"${dash}
                   marker-end="url(#ft-arrow)"></path>`
        );
        /* подпись связи на линии */
        parts.push(
            `<text class="ft-edge-label" x="${(a.x + b.x) / 2}" y="${midY - 6}" text-anchor="middle">${edge.label || 'Родитель'}</text>`
        );
    };

    parents.forEach(e => drawParentLink(e, e.from, e.to));
    children.forEach(e => drawParentLink(e, e.from, e.to));

    /* братья/сёстры: горизонтальная связь между точками одного уровня */
    sibEdges.forEach(e => {
        const a = pos[e.from], b = pos[e.to];
        if (!a || !b) return;
        const active = e.contact !== 'no';
        const color = active ? FAMILY_ACTIVE : FAMILY_INACTIVE;
        const dash = e.pseudo ? ' stroke-dasharray="5 5"' : '';
        parts.push(
            `<path class="ft-edge" data-edge="${e.id}" data-kind="sibling"
                   d="M ${a.x + 26} ${a.y}, C ${a.x + 80} ${a.y - 34}, ${b.x - 80} ${a.y - 34}, ${b.x - 26} ${a.y}"
                   stroke="${color}" stroke-width="3" fill="none"${dash}></path>`
        );
        parts.push(
            `<text class="ft-edge-label" x="${(a.x + b.x) / 2}" y="${a.y - 30}" text-anchor="middle">${e.label || 'Родственники'}</text>`
        );
    });

    /* супруги: двойная линия */
    spEdges.forEach(e => {
        const a = pos[e.from], b = pos[e.to];
        if (!a || !b) return;
        const active = e.contact !== 'no';
        const color = active ? FAMILY_ACTIVE : FAMILY_INACTIVE;
        parts.push(
            `<path class="ft-edge" data-edge="${e.id}" data-kind="spouse"
                   d="M ${a.x + 26} ${a.y}, C ${a.x + 70} ${a.y + 30}, ${b.x - 70} ${b.y + 30}, ${b.x - 26} ${b.y}"
                   stroke="${color}" stroke-width="3" fill="none"></path>`
        );
        parts.push(
            `<path class="ft-edge" data-edge="${e.id}" data-kind="spouse"
                   d="M ${a.x + 26} ${a.y + 6}, C ${a.x + 70} ${a.y + 36}, ${b.x - 70} ${b.y + 36}, ${b.x - 26} ${b.y + 6}"
                   stroke="${color}" stroke-width="3" fill="none" opacity=".55"></path>`
        );
        parts.push(
            `<text class="ft-edge-label" x="${(a.x + b.x) / 2}" y="${Math.max(a.y, b.y) + 46}" text-anchor="middle">${e.label || 'Супруги'}</text>`
        );
    });

    /* точки-персонажи */
    people.forEach(p => {
        const n = nodeById[p.id];
        const posXY = pos[p.id];
        const isMain = p.id === node.id;
        const r = isMain ? 34 : 28;
        parts.push(
            `<g class="ft-node ${isMain ? 'is-main' : ''}" data-id="${p.id}">
                <circle cx="${posXY.x}" cy="${posXY.y}" r="${r + 6}" fill="#ffffff" stroke="${isMain ? '#141414' : '#c9c9c9'}" stroke-width="2"></circle>
                <image href="${n.image}" x="${posXY.x - r}" y="${posXY.y - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#ft-circle)"></image>
                <circle cx="${posXY.x}" cy="${posXY.y}" r="${r}" fill="none" stroke="${isMain ? '#141414' : '#9a9a9a'}" stroke-width="2"></circle>
                <text class="ft-node-label" x="${posXY.x}" y="${posXY.y + r + 20}" text-anchor="middle">${n.label}</text>
            </g>`
        );
    });

    parts.push('</svg>');

    container.innerHTML =
        `<svg class="family-svg-defs" width="0" height="0">
            <defs>
                <marker id="ft-arrow" viewBox="0 0 10 10" refX="9" refY="5"
                        markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="${FAMILY_ACTIVE}"></path>
                </marker>
                <clipPath id="ft-circle"><circle cx="0" cy="0" r="1" /></clipPath>
            </defs>
        </svg>` + parts.join('');

    /* clipPath для круглых фото — свой для каждой точки */
    const svg = container.querySelector('svg.family-svg');
    people.forEach(p => {
        const n = nodeById[p.id];
        const xy = pos[p.id];
        const r = p.id === node.id ? 34 : 28;
        const cid = 'clip-' + p.id.replace(/[^a-z0-9_-]/gi, '');
        const clip = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
        clip.setAttribute('id', cid);
        clip.setAttribute('clipPathUnits', 'userSpaceOnUse');
        clip.innerHTML = `<circle cx="${xy.x}" cy="${xy.y}" r="${r}"></circle>`;
        svg.querySelector('defs')?.appendChild(clip);
        const img = svg.querySelector(`g.ft-node[data-id="${p.id}"] image`);
        if (img) img.setAttribute('clip-path', `url(#${cid})`);
    });

    /* --- клики --- */
    /* клик по точке -> страница персонажа */
    container.querySelectorAll('.ft-node').forEach(g => {
        g.addEventListener('click', ev => {
            ev.stopPropagation();
            const pid = g.dataset.id;
            if (pid === node.id) return;
            window.location.href = 'character.html?id=' + encodeURIComponent(pid);
        });
    });

    /* клик по стрелке -> уточнение связи */
    container.querySelectorAll('.ft-edge').forEach(path => {
        path.addEventListener('click', ev => {
            ev.stopPropagation();
            openRelationEditor(path.dataset.edge, path.dataset.kind, data, node);
        });
    });
}

/* Мини-панель уточнения связи: опекун / старший родитель / …
   Выбранный вариант меняет подпись связи прямо на дереве. */
function openRelationEditor(edgeId, kind, data, node) {
    const edge = data.edges.find(e => e.id === edgeId);
    if (!edge) return;

    const options = RELATION_ROLES[kind] || RELATION_ROLES.parent;
    const otherId = edge.from === node.id ? edge.to : edge.from;
    const other = nodeById[otherId];

    const old = document.getElementById('rel-editor');
    if (old) old.remove();

    const box = document.createElement('div');
    box.id = 'rel-editor';
    box.className = 'rel-editor';
    box.innerHTML = `
        <div class="rel-editor__title">${other ? other.label : 'Связь'} — как связаны?</div>
        <div class="rel-editor__opts">
            ${options.map(o => `<button class="rel-editor__opt" data-value="${o.value}">
                <span class="rel-editor__val">${o.value}</span>
                <span class="rel-editor__note">${o.note}</span>
            </button>`).join('')}
        </div>
        <button class="rel-editor__close">Закрыть</button>
    `;
    document.body.appendChild(box);

    box.querySelector('.rel-editor__close').addEventListener('click', () => box.remove());
    box.querySelectorAll('.rel-editor__opt').forEach(btn => {
        btn.addEventListener('click', () => {
            const val = btn.dataset.value;
            /* обновляем подпись на самой связи в data.json (в памяти) */
            edge.label = val;
            /* и на дереве */
            const pathEl = document.querySelector(`.ft-edge[data-edge="${edge.id}"]`);
            const labelEl = pathEl && pathEl.parentElement
                ? Array.from(pathEl.parentElement.querySelectorAll('.ft-edge-label'))
                      .find(t => t.textContent === (edge.label || ''))
                : null;
            if (labelEl) labelEl.textContent = val;
            /* проще: перерисовываем дерево целиком */
            drawFamilyTree(document.getElementById('family-graph'), data, node);
            box.remove();
        });
    });
}

/* ==========================================================
   4. СВЯЗИ — блоки по макету + рулетка
   ------------------------------------------------------------
   Макет блока связи:
     [фото]  ИМЯ
             ▬▬▬▬▬▬  (цветная полоса = эмоция)
             Эмоция
             текст чувства
   Справа — миниатюра арта этой связи.
   Ниже — блок второго персонажа (его эмоция к первому).
   Внизу — лента-рулетка для переключения между связями.
   ========================================================== */
function buildRelations(data, node) {
    const mainBox = document.getElementById('rel-main');
    const sideBox = document.getElementById('rel-side');
    const navBox  = document.getElementById('rel-nav');
    if (!mainBox || !sideBox || !navBox) return;

    /* Только эмоциональные связи (без родства) */
    const rels = data.edges.filter(e =>
        e.type !== 'family' && (e.from === node.id || e.to === node.id)
    );

    if (rels.length === 0) {
        mainBox.innerHTML = '<p style="color:var(--muted)">Связей пока нет.</p>';
        return;
    }

    /* Собираем по каждой связи: с кем, эмоция каждой стороны, тексты */
    const items = rels.map(e => {
        const otherId = (e.from === node.id) ? e.to : e.from;
        const other = nodeById[otherId];
        const isFrom = e.from === node.id;
        const myMoodKey  = isFrom
            ? (e.feelings?.fromMood || e.subtype || 'indifference')
            : (e.feelings?.toMood   || e.subtype || 'indifference');
        const otherMoodKey = isFrom
            ? (e.feelings?.toMood   || e.subtype || 'indifference')
            : (e.feelings?.fromMood || e.subtype || 'indifference');
        const myText = isFrom ? (e.feelings?.from || e.title || '') : (e.feelings?.to || e.title || '');
        const otherText = isFrom ? (e.feelings?.to || e.title || '') : (e.feelings?.from || e.title || '');
        return {
            edge: e,
            other: other,
            myMood: MOODS[myMoodKey] || MOODS.indifference,
            otherMood: MOODS[otherMoodKey] || MOODS.indifference,
            myText: myText,
            otherText: otherText,
            imgs: (data.gallery || []).filter(g => (g.edges || []).includes(e.id))
        };
    });

    let current = 0;

    /* --- главный блок: два персонажа, каждый со своей эмоцией --- */
    function renderMain() {
        const it = items[current];
        mainBox.innerHTML = `
            <!-- Первый блок: наш персонаж -->
            <article class="rel-card">
                <div class="rel-card__photo">
                    <img src="${node.image}" alt="${node.label}">
                </div>
                <div class="rel-card__body">
                    <h2 class="rel-card__name">${node.label}</h2>
                    <div class="rel-card__stripe" style="background:${it.myMood.color}"></div>
                    <div class="rel-card__mood" style="color:${it.myMood.color}">${it.myMood.label}</div>
                    <p class="rel-card__text">${it.myText || ''}</p>
                </div>
            </article>

            <!-- Второй блок: тот, с кем связь -->
            <article class="rel-card">
                <div class="rel-card__photo">
                    <img src="${it.other.image}" alt="${it.other.label}">
                </div>
                <div class="rel-card__body">
                    <h2 class="rel-card__name">${it.other.label}</h2>
                    <div class="rel-card__stripe" style="background:${it.otherMood.color}"></div>
                    <div class="rel-card__mood" style="color:${it.otherMood.color}">${it.otherMood.label}</div>
                    <p class="rel-card__text">${it.otherText || ''}</p>
                </div>
            </article>

            <a class="rel-card__link" href="character.html?id=${encodeURIComponent(it.other.id)}">
                К странице персонажа →
            </a>
        `;
    }

    /* --- миниатюры справа --- */
    function renderSide() {
        const it = items[current];
        sideBox.innerHTML = '';
        const thumbs = it.imgs.slice(0, SIDE_THUMB_COUNT);
        if (thumbs.length === 0) {
            sideBox.innerHTML = '<div class="side-thumb side-thumb--empty">Без артов</div>';
            return;
        }
        thumbs.forEach(g => {
            const fig = document.createElement('figure');
            fig.className = 'side-thumb';
            fig.innerHTML = `
                <img src="${g.src}" alt="${g.caption || ''}">
                ${g.caption ? `<figcaption>${g.caption}</figcaption>` : ''}
            `;
            sideBox.appendChild(fig);
        });
    }

    /* --- лента-рулетка внизу --- */
    function renderNav() {
        navBox.innerHTML = '';
        items.forEach((it, i) => {
            const btn = document.createElement('button');
            btn.className = 'roulette__thumb' + (i === current ? ' is-active' : '');
            btn.innerHTML = `
                <span class="roulette__thumb-title">${it.other.label}</span>
                <span class="roulette__thumb-mood" style="color:${it.myMood.color}">${it.myMood.label}</span>
            `;
            btn.addEventListener('click', () => {
                current = i;
                renderMain();
                renderSide();
                renderNav();
            });
            navBox.appendChild(btn);
        });
    }

    renderMain();
    renderSide();
    renderNav();
}

/* ==========================================================
   5. ГАЛЕРЕЯ — плитка
   ========================================================== */
function buildGallery(node) {
    const grid = document.getElementById('gallery-grid');
    if (!grid) return;

    const edgeIds = allGalleryData
        .filter(g => (g.characters || []).includes(node.id))
        .map(g => g.id);

    const arts = allGalleryData.filter(g =>
        (g.characters || []).includes(node.id) ||
        (g.edges || []).some(eid => edgeIds.includes(eid))
    );

    if (arts.length === 0) {
        grid.innerHTML = '<div class="gallery-empty">Галерея пуста</div>';
        return;
    }

    arts.forEach(g => {
        const card = document.createElement('article');
        card.className = 'gallery-card';
        card.innerHTML = `
            <div class="gallery-card__frame">
                <img src="${g.src}" alt="${g.caption || ''}">
            </div>
            <div class="gallery-card__body">
                <h3 class="gallery-card__title">${g.caption || ''}</h3>
                <div class="gallery-card__meta">
                    ${g.author ? (g.authorLink
                        ? `<a href="${g.authorLink}" target="_blank" rel="noopener">${g.author}</a>`
                        : g.author) : ''}
                </div>
            </div>
        `;
        grid.appendChild(card);
    });
}
