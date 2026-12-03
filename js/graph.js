let network, nodes, edges, container;
let currentPopup = null;

// ============ РАССТОЯНИЯ ============
const INITIAL_RADIUS = 300;
const SPRING_LENGTH  = 220;
const GRAVITY        = -250;
// ====================================

// ============ ПАЛИТРА ЭМОЦИЙ ============
const MOODS = {
    family:   { label: 'Семья',      color: '#4a90d9' },
    romantic: { label: 'Романтика',  color: '#e9459d' },
    friend:   { label: 'Дружба',     color: '#4ecc8a' },
    enemy:    { label: 'Вражда',     color: '#cc4444' },
    neutral:  { label: 'Нейтрально', color: '#8888a0' },
    other:    { label: 'Другое',     color: '#b39ddb' }
};

const GROUPS = {
    family:        { label: 'Родословная', dot: '#4a90d9' },
    relationships: { label: 'Отношения',   dot: '#e9459d' }
};
const visibleGroups = new Set(Object.keys(GROUPS));

function defaultMood(e) {
    if (e.type === 'family') return 'family';
    return e.subtype || 'other';
}

// строит визуальные рёбра (с учётом раздвоения на две кривые)
function makeVisualEdges(data) {
    const result = [];
    const seenSym = new Set();

    data.edges.forEach(e => {
        if (e.subtype === 'child') return;

        if (e.subtype === 'sibling' || e.subtype === 'spouse') {
            const key = [e.from, e.to].sort().join('|') + '|' + e.subtype;
            if (seenSym.has(key)) return;
            seenSym.add(key);
        }

        const fm = e.feelings?.fromMood || defaultMood(e);
        const tm = e.feelings?.toMood   || fm;
        const isSym = e.subtype === 'sibling' || e.subtype === 'spouse';
        const group = e.type === 'family' ? 'family' : 'relationships';

        if (fm === tm) {
            const c = (MOODS[fm] || MOODS.other).color;
            result.push({
                id: e.id,
                from: e.from, to: e.to,
                label: e.label || '',
                arrows: isSym ? 'none' : { to: { enabled: true, scaleFactor: 0.9 } },
                color: { color: c, highlight: c, hover: c },
                font: { color: '#a0a0b8', size: 12, strokeWidth: 0 },
                smooth: { enabled: true, type: 'continuous', roundness: 0 },
                _origEdge: e, _group: group, _mood: fm, _side: 'both',
                _origColor: c
            });
        } else {
            const cf = (MOODS[fm] || MOODS.other).color;
            const ct = (MOODS[tm] || MOODS.other).color;

            // from → to (цвет from)
            result.push({
                id: e.id + '|fm',
                from: e.from, to: e.to,
                label: '',
                arrows: isSym ? 'none' : { to: { enabled: true, scaleFactor: 0.9 } },
                color: { color: cf, highlight: cf, hover: cf },
                font: { color: '#a0a0b8', size: 11, strokeWidth: 0 },
                smooth: { enabled: true, type: 'curvedCW', roundness: 0.35 },
                _origEdge: e, _group: group, _mood: fm, _side: 'from',
                _origColor: cf
            });
            // to → from (цвет to)
            result.push({
                id: e.id + '|tm',
                from: e.to, to: e.from,
                label: '',
                arrows: isSym ? 'none' : { to: { enabled: true, scaleFactor: 0.9 } },
                color: { color: ct, highlight: ct, hover: ct },
                font: { color: '#a0a0b8', size: 11, strokeWidth: 0 },
                smooth: { enabled: true, type: 'curvedCW', roundness: 0.35 },
                _origEdge: e, _group: group, _mood: tm, _side: 'to',
                _origColor: ct
            });
        }
    });

    return result;
}

function hidePopup() {
    if (currentPopup) { currentPopup.remove(); currentPopup = null; }
}

function showPopup(html, x, y) {
    hidePopup();
    const popup = document.createElement('div');
    popup.className = 'info-popup';
    popup.innerHTML = `<span class="popup-close">×</span>${html}`;
    popup.style.left = (x + 15) + 'px';
    popup.style.top = (y + 15) + 'px';
    document.body.appendChild(popup);
    popup.querySelector('.popup-close').addEventListener('click', hidePopup);

    const rect = popup.getBoundingClientRect();
    if (rect.right > window.innerWidth - 10)
        popup.style.left = (window.innerWidth - rect.width - 15) + 'px';
    if (rect.bottom > window.innerHeight - 10)
        popup.style.top = (window.innerHeight - rect.height - 15) + 'px';
    currentPopup = popup;
}

function feelingBlock(person, mood, text) {
    const m = MOODS[mood] || MOODS.other;
    return `
        <div class="feeling-row" style="border-left-color:${m.color}">
            <img src="${person.image}" class="feeling-avatar" alt="">
            <div class="feeling-body">
                <div class="feeling-who" style="color:${m.color}">${person.label} → <span style="opacity:0.6;font-weight:normal">${m.label}</span></div>
                <div class="feeling-text">${text || ''}</div>
            </div>
        </div>
    `;
}

fetch('data.json')
    .then(r => r.json())
    .then(data => {
        nodes = new vis.DataSet(data.nodes.map((n, i) => {
            const angle = (2 * Math.PI * i) / data.nodes.length - Math.PI / 2;
            return {
                id: n.id, label: n.label, image: n.image,
                shape: 'image', size: 35, borderWidth: 2,
                color: { border: '#e94560' },
                x: Math.cos(angle) * INITIAL_RADIUS,
                y: Math.sin(angle) * INITIAL_RADIUS
            };
        }));

        edges = new vis.DataSet(makeVisualEdges(data));

        container = document.getElementById('network-container');

        network = new vis.Network(container, { nodes, edges }, {
            physics: {
                enabled: true,
                stabilization: { iterations: 600, fit: true },
                forceAtlas2Based: {
                    gravitationalConstant: GRAVITY,
                    centralGravity: 0.005,
                    springLength: SPRING_LENGTH,
                    springConstant: 0.06,
                    damping: 0.5,
                    avoidOverlap: 1
                },
                solver: 'forceAtlas2Based'
            },
            interaction: { hover: true, dragNodes: true, dragView: true, zoomView: true },
            nodes: { font: { color: '#eaeaea', size: 14 } }
        });

        network.once('stabilized', () => {
            network.setOptions({ physics: { enabled: false } });
        });

        buildTypePanel();

        network.on('click', function (params) {
            const rect = container.getBoundingClientRect();
            const clickX = rect.left + params.pointer.DOM.x;
            const clickY = rect.top + params.pointer.DOM.y;

            if (params.nodes.length > 0) {
                const node = data.nodes.find(n => n.id === params.nodes[0]);
                const edgeIds = data.edges
                    .filter(e => e.from === node.id || e.to === node.id)
                    .map(e => e.id);
                const imgs = (data.gallery || []).filter(g =>
                    (g.characters || []).includes(node.id) ||
                    (g.edges || []).some(eid => edgeIds.includes(eid))
                );
                const galleryHTML = imgs.length ? `
                    <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">
                        ${imgs.slice(0, 4).map(i =>
                            `<img src="${i.src}" style="width:60px;height:60px;object-fit:cover;border-radius:6px">`
                        ).join('')}
                    </div>` : '';

                showPopup(`
                    <h3>${node.label}</h3>
                    <img src="${node.image}" alt="${node.label}">
                    <p>${node.description || ''}</p>
                    ${galleryHTML}
                    <a href="character.html?id=${encodeURIComponent(node.id)}" class="popup-link">Подробнее →</a>
                `, clickX, clickY);

                highlightNode(node.id, data);

            } else if (params.edges.length > 0) {
                const visEdge = edges.get(params.edges[0]);
                if (!visEdge) return;
                const orig = visEdge._origEdge;
                const fromN = data.nodes.find(n => n.id === orig.from);
                const toN = data.nodes.find(n => n.id === orig.to);
                const imgs = (data.gallery || []).filter(g => (g.edges || []).includes(orig.id));
                const galleryHTML = imgs.length ? `
                    <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">
                        ${imgs.map(i =>
                            `<img src="${i.src}" style="width:80px;height:80px;object-fit:cover;border-radius:6px">`
                        ).join('')}
                    </div>` : '';

                const fm = orig.feelings?.fromMood || defaultMood(orig);
                const tm = orig.feelings?.toMood   || fm;

                let feelingsHTML;
                if (orig.feelings && fromN && toN) {
                    feelingsHTML = `
                        <div class="feelings">
                            ${feelingBlock(fromN, fm, orig.feelings.from)}
                            ${feelingBlock(toN, tm, orig.feelings.to)}
                        </div>
                    `;
                } else {
                    feelingsHTML = `<p>${orig.title || ''}</p>`;
                }

                showPopup(`
                    <h3>${orig.label || 'Связь'}</h3>
                    ${feelingsHTML}
                    ${galleryHTML}
                `, clickX, clickY);

                highlightEdge(params.edges[0]);

            } else {
                hidePopup();
                resetHighlight();
            }
        });
    })
    .catch(err => console.error('Ошибка загрузки:', err));


// ---------- ПОДСВЕТКА ----------
function highlightNode(nodeId, data) {
    const connected = [nodeId];
    data.edges.forEach(e => {
        if (e.from === nodeId) connected.push(e.to);
        if (e.to === nodeId) connected.push(e.from);
    });
    nodes.update(nodes.get().map(n => ({
        id: n.id, opacity: connected.includes(n.id) ? 1 : 0.12
    })));
    edges.update(edges.get().map(e => {
        const involved = e._origEdge.from === nodeId || e._origEdge.to === nodeId;
        const c = involved ? e._origColor : 'rgba(45,58,86,0.12)';
        return {
            id: e.id,
            color: { color: c, highlight: c, hover: c }
        };
    }));
}

function highlightEdge(visEdgeId) {
    const visEdge = edges.get(visEdgeId);
    if (!visEdge) return;
    const involved = [visEdge._origEdge.from, visEdge._origEdge.to];
    nodes.update(nodes.get().map(n => ({
        id: n.id, opacity: involved.includes(n.id) ? 1 : 0.12
    })));
    edges.update(edges.get().map(e => {
        const isThis = e.id === visEdgeId || e._origEdge.id === visEdge._origEdge.id;
        const c = isThis ? e._origColor : 'rgba(45,58,86,0.12)';
        return {
            id: e.id,
            color: { color: c, highlight: c, hover: c }
        };
    }));
}

function resetHighlight() {
    nodes.update(nodes.get().map(n => ({ id: n.id, opacity: 1 })));
    edges.update(edges.get().map(e => {
        const c = e._origColor;
        return { id: e.id, color: { color: c, highlight: c, hover: c } };
    }));
}

// ---------- ФИЛЬТРЫ + ЛЕГЕНДА ----------
function buildTypePanel() {
    const panel = document.getElementById('type-panel');
    if (!panel) return;

    const filtersHTML = Object.keys(GROUPS).map(key => `
        <label class="type-toggle">
            <input type="checkbox" checked data-cat="${key}">
            <span class="color-dot" style="background:${GROUPS[key].dot}"></span>
            ${GROUPS[key].label}
        </label>
    `).join('');

    const legendHTML = Object.keys(MOODS).map(key => `
        <div class="legend-row">
            <span class="color-dot" style="background:${MOODS[key].color}"></span>
            ${MOODS[key].label}
        </div>
    `).join('');

    panel.innerHTML = `
        <div class="panel-title">Показать</div>
        ${filtersHTML}
        <div class="panel-sep"></div>
        <div class="panel-title">Эмоции</div>
        <div class="legend-list">${legendHTML}</div>
    `;

    panel.querySelectorAll('input').forEach(cb => {
        cb.addEventListener('change', () => {
            if (cb.checked) visibleGroups.add(cb.dataset.cat);
            else visibleGroups.delete(cb.dataset.cat);
            applyEdgeFilter();
        });
    });
}

function applyEdgeFilter() {
    edges.update(edges.get().map(e => ({
        id: e.id,
        hidden: !visibleGroups.has(e._group)
    })));
}
