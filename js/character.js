/* ==========================================================
   СТРАНИЦА ПЕРСОНАЖА
   ==========================================================
   Что делает файл:
   1. Читает id персонажа из адреса (?id=mira) — приходит из каталога/графа
   2. Загружает data.json и находит нужного персонажа
   3. Рисует баннер: имя, описание, теги, портрет, три «стикера» с фактами
   4. Переключает три вкладки: Родственники / Связи / Галерея
   5. Строит схему родства (mini-graph) с легендой
   6. Строит «рулетку» связей: главная плашка + картинки сбоку + ползунок
   7. Строит плитку галереи

   ГДЕ ЧТО МЕНЯТЬ:
   - MOODS              -> цвета эмоций (остаются цветными)
   - STICKER_FIELDS     -> какие именно факты попадут в три «стикера»
   - SIDE_THUMB_COUNT   -> сколько картинок показывать сбоку в рулетке
   - FAMILY_HEIGHT      -> высота схемы родства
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

/* Какие факты из data.json попадут в три «стикера».
   Порядок = порядок на странице. Меняешь здесь — меняются стикеры. */
const STICKER_FIELDS = ['Возраст', 'Роль', 'Вселенная'];

/* Сколько картинок показывать сбоку в рулетке (ограничено по месту) */
const SIDE_THUMB_COUNT = 4;

/* Высота схемы родства в пикселях */
const FAMILY_HEIGHT = 520;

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
        const profile = document.getElementById('profile');

        if (!node) {
            if (profile) {
                profile.innerHTML = '<p>Персонаж не найден. <a href="catalog.html">В каталог</a></p>';
            }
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

        /* ---------- 2. ВКЛАДКИ ---------- */
        const tabs = document.querySelectorAll('.char-tab');
        const panels = document.querySelectorAll('.char-panel');
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                tabs.forEach(t => t.classList.toggle('is-active', t === tab));
                panels.forEach(p => {
                    p.classList.toggle('is-active', p.dataset.panel === tab.dataset.panel);
                });
            });
        });

        /* ---------- 3. РОДСТВО (схема + легенда) ---------- */
        buildFamilyGraph(data, node);

        /* ---------- 4. СВЯЗИ (рулетка) ---------- */
        buildRelations(data, node);

        /* ---------- 5. ГАЛЕРЕЯ ---------- */
        buildGallery(node);
    })
    .catch(err => console.error('Ошибка загрузки:', err));

/* ==========================================================
   3. РОДСТВО — маленькая схема родственных связей
   Берём связи с type==='family' (родитель/супруг/брат), где персонаж
   участвует, и строим из них отдельный граф.
   ========================================================== */
function buildFamilyGraph(data, node) {
    const container = document.getElementById('family-graph');
    if (!container) return;
    container.style.height = FAMILY_HEIGHT + 'px';

    /* Все родственные связи, где наш персонаж — участник */
    const familyEdges = data.edges.filter(e =>
        e.type === 'family' && (e.from === node.id || e.to === node.id)
    );

    /* Убираем дубли симметричных связей (брат/сестра и т.п.) */
    const seen = new Set();
    const uniqueEdges = familyEdges.filter(e => {
        if (e.subtype === 'sibling' || e.subtype === 'spouse') {
            const key = [e.from, e.to].sort().join('|') + '|' + e.subtype;
            if (seen.has(key)) return false;
            seen.add(key);
        }
        return true;
    });

    /* Собираем список участников схемы */
    const ids = new Set([node.id]);
    uniqueEdges.forEach(e => { ids.add(e.from); ids.add(e.to); });

    const nodesData = [...ids].map(id => {
        const n = nodeById[id];
        return {
            id: n.id,
            label: n.label,
            shape: 'image',
            image: n.image,
            size: 42,
            borderWidth: 2,
            color: { border: n.id === node.id ? '#141414' : '#9a9a9a',
                     highlight: { background: '#141414', border: '#141414' } },
            font: { color: '#141414', size: 14, face: 'Lora, Georgia, serif' }
        };
    });

    const edgesData = uniqueEdges.map(e => {
        const active = e.contact !== 'no';
        const color = active ? FAMILY_ACTIVE : FAMILY_INACTIVE;
        let arrows = 'none';
        let dashes = false;
        if (e.subtype === 'parent') arrows = { to: { enabled: true, scaleFactor: 0.9 } };
        if (e.pseudo) dashes = [5, 5];
        else if (e.divorced) dashes = [10, 5];

        return {
            id: e.id,
            from: e.from,
            to: e.to,
            label: e.label || '',
            arrows, dashes,
            width: 3,
            color: { color, highlight: color, hover: color },
            font: { color: '#141414', size: 13, face: 'Lora, Georgia, serif',
                    background: 'rgba(255,255,255,0.92)' },
            smooth: { enabled: true, type: 'continuous', roundness: 0.2 }
        };
    });

    const dsNodes = new vis.DataSet(nodesData);
    const dsEdges = new vis.DataSet(edgesData);

    const network = new vis.Network(container, { nodes: dsNodes, edges: dsEdges }, {
        physics: {
            enabled: true,
            stabilization: { iterations: 500, fit: true },
            forceAtlas2Based: {
                gravitationalConstant: -220,
                centralGravity: 0.05,
                springLength: 170,
                springConstant: 0.08,
                damping: 0.6,
                avoidOverlap: 1
            },
            solver: 'forceAtlas2Based'
        },
        interaction: { hover: true, dragNodes: true, zoomView: true }
    });

    network.once('stabilized', () => network.setOptions({ physics: { enabled: false } }));
}

/* ==========================================================
   4. СВЯЗИ — «рулетка»
   Собираем все эмоциональные связи персонажа.
   Каждая связь = один «крутик» рулетки:
     - главная плашка (выбранная связь)
     - картинки сбоку (арты этой связи)
     - ползунок внизу (соседние связи, кликабельные)
   ========================================================== */
function buildRelations(data, node) {
    const mainBox = document.getElementById('rel-main');
    const sideBox = document.getElementById('rel-side');
    const navBox = document.getElementById('rel-nav');

    /* Только эмоциональные связи (без родства) */
    const rels = data.edges.filter(e =>
        e.type !== 'family' && (e.from === node.id || e.to === node.id)
    );

    if (rels.length === 0) {
        mainBox.innerHTML = '<p style="color:var(--muted)">Связей пока нет.</p>';
        return;
    }

    /* Для каждой связи определяем: с кем, какая эмоция, какой текст */
    const items = rels.map(e => {
        const otherId = (e.from === node.id) ? e.to : e.from;
        const other = nodeById[otherId];
        const isFrom = e.from === node.id;
        const moodKey = isFrom
            ? (e.feelings?.fromMood || e.subtype || 'indifference')
            : (e.feelings?.toMood  || e.subtype || 'indifference');
        const text = isFrom ? (e.feelings?.from || e.title || '') : (e.feelings?.to || e.title || '');
        return {
            edge: e,
            other: other,
            mood: MOODS[moodKey] || MOODS.indifference,
            moodKey: moodKey,
            text: text,
            /* Арты этой связи из галереи */
            imgs: (data.gallery || []).filter(g => (g.edges || []).includes(e.id))
        };
    });

    /* Текущая выбранная связь */
    let current = 0;

    /* Главная плашка */
    function renderMain() {
        const it = items[current];
        mainBox.innerHTML = `
            <div class="roulette__eyebrow">Связь</div>
            <h2 class="roulette__title">${it.other.label} — ${it.mood.label}</h2>
            <span class="roulette__mood" style="color:${it.mood.color}">${it.mood.label}</span>
            <p class="roulette__text">${it.text || ''}</p>
            <div class="roulette__from">
                <div class="roulette__who" style="color:${it.mood.color}">${node.label}</div>
                <p class="roulette__text">${it.text || ''}</p>
            </div>
        `;
    }

    /* Картинки сбоку — ограниченное количество */
    function renderSide() {
        const it = items[current];
        sideBox.innerHTML = '';
        const thumbs = it.imgs.slice(0, SIDE_THUMB_COUNT);
        if (thumbs.length === 0) {
            sideBox.innerHTML = '<div class="side-thumb"><div style="padding:14px;color:var(--muted);font-size:.85em">Без скинков</div></div>';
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

    /* Ползунок соседних связей внизу */
    function renderNav() {
        navBox.innerHTML = '';
        items.forEach((it, i) => {
            const btn = document.createElement('button');
            btn.className = 'roulette__thumb' + (i === current ? ' is-active' : '');
            btn.innerHTML = `
                <span class="roulette__thumb-title">${it.other.label}</span>
                <span class="roulette__thumb-mood" style="color:${it.mood.color}">${it.mood.label}</span>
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
   Картинки могут быть разного размера, поэтому в CSS задан
   квадратная рамка + object-fit: contain: ничего не обрезается.
   ========================================================== */
function buildGallery(node) {
    const grid = document.getElementById('gallery-grid');
    if (!grid) return;

    /* Все арты, где есть наш персонаж (в галерее или в связях) */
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
