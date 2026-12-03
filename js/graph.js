let network, nodes, edges, container;
let currentPopup = null;

// Цвет по подтипу (для визуального различия), но фильтр — по группе
const EDGE_COLORS = {
    family:    '#4a90d9',
    romantic:  '#e9459d',
    friend:    '#4ecc8a',
    enemy:     '#cc4444',
    other:     '#8888a0'
};

const GROUPS = {
    family:        { label: 'Родословная', dot: '#4a90d9' },
    relationships: { label: 'Отношения',   dot: '#e9459d' }
};

const visibleGroups = new Set(Object.keys(GROUPS));

function edgeGroup(e) {
    return e.type === 'family' ? 'family' : 'relationships';
}

function edgeColor(e) {
    if (e.type === 'family') return EDGE_COLORS.family;
    return EDGE_COLORS[e.subtype] || EDGE_COLORS.other;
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

fetch('data.json')
    .then(r => r.json())
    .then(data => {
        // --- узлы: изначально ставим по кругу, чтобы не слипались ---
        const radius = 550;
        nodes = new vis.DataSet(data.nodes.map((n, i) => {
            const angle = (2 * Math.PI * i) / data.nodes.length - Math.PI / 2;
            return {
                id: n.id,
                label: n.label,
                image: n.image,
                shape: 'image',
                size: 35,
                borderWidth: 2,
                color: { border: '#e94560' },
                x: Math.cos(angle) * radius,
                y: Math.sin(angle) * radius
            };
        }));

        edges = new vis.DataSet(data.edges.map(e => ({
            id: e.id,
            from: e.from,
            to: e.to,
            label: e.label,
            _group: edgeGroup(e),
            color: { color: edgeColor(e), highlight: '#e94560' },
            font: { color: '#8888a0', size: 12, strokeWidth: 0 },
            smooth: true
        })));

        container = document.getElementById('network-container');

        const options = {
            physics: {
                enabled: true,
                stabilization: { iterations: 600, fit: true },
                forceAtlas2Based: {
                    gravitationalConstant: -250,
                    centralGravity: 0.005,
                    springLength: 320,
                    springConstant: 0.06,
                    damping: 0.5,
                    avoidOverlap: 1
                },
                solver: 'forceAtlas2Based'
            },
            interaction: { hover: true, dragNodes: true, dragView: true, zoomView: true },
            nodes: { font: { color: '#eaeaea', size: 14 } }
        };

        network = new vis.Network(container, { nodes, edges }, options);

        // ⚡ физику выключаем — узлы не "возвращаются"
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
                const edge = data.edges.find(e => e.id === params.edges[0]);
                const fromNode = data.nodes.find(n => n.id === edge.from);
                const toNode = data.nodes.find(n => n.id === edge.to);
                const imgs = (data.gallery || []).filter(g => (g.edges || []).includes(edge.id));
                const galleryHTML = imgs.length ? `
                    <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">
                        ${imgs.map(i =>
                            `<img src="${i.src}" style="width:80px;height:80px;object-fit:cover;border-radius:6px">`
                        ).join('')}
                    </div>` : '';

                showPopup(`
                    <h3>${edge.label || 'Связь'}</h3>
                    <p><b>${fromNode.label}</b> ↔ <b>${toNode.label}</b></p>
                    <p>${edge.title || ''}</p>
                    ${galleryHTML}
                `, clickX, clickY);

                highlightEdge(edge.id);

            } else {
                hidePopup();
                resetHighlight();
            }
        });
    })
    .catch(err => console.error('Ошибка загрузки данных:', err));


// ---------- ПОДСВЕТКА ----------
function highlightNode(nodeId, data) {
    const connected = [nodeId];
    data.edges.forEach(e => {
        if (e.from === nodeId) connected.push(e.to);
        if (e.to === nodeId) connected.push(e.from);
    });
    nodes.update(nodes.get().map(n => ({
        id: n.id,
        opacity: connected.includes(n.id) ? 1 : 0.12
    })));
    edges.update(edges.get().map(e => ({
        id: e.id,
        color: (e.from === nodeId || e.to === nodeId)
            ? { color: '#e94560', highlight: '#e94560' }
            : { color: 'rgba(45,58,86,0.12)', highlight: 'rgba(45,58,86,0.12)' }
    })));
}

function highlightEdge(edgeId) {
    const edge = edges.get(edgeId);
    if (!edge) return;
    const involved = [edge.from, edge.to];
    nodes.update(nodes.get().map(n => ({
        id: n.id,
        opacity: involved.includes(n.id) ? 1 : 0.12
    })));
    edges.update(edges.get().map(e => ({
        id: e.id,
        color: e.id === edgeId
            ? { color: '#e94560', highlight: '#e94560' }
            : { color: 'rgba(45,58,86,0.12)', highlight: 'rgba(45,58,86,0.12)' }
    })));
}

function resetHighlight() {
    nodes.update(nodes.get().map(n => ({ id: n.id, opacity: 1 })));
    edges.update(edges.get().map(e => ({
        id: e.id,
        color: { color: edgeColor({ type: e._group === 'family' ? 'family' : 'relationship', subtype: 'other' }), highlight: '#e94560' }
    })));
    // восстановим правильные цвета по группам
    edges.update(edges.get().map(e => {
        const color = e._group === 'family' ? EDGE_COLORS.family : EDGE_COLORS.other;
        // при сбросе используем соответствующий подтип, если известен
        return { id: e.id, color: { color, highlight: '#e94560' } };
    }));
    // на самом деле нужно пересчитать по исходным данным:
    edges.update(edges.get().map(e => ({ id: e.id, color: { color: e._origColor || '#8888a0', highlight: '#e94560' } })));
}

// ---------- ФИЛЬТРЫ ----------
function buildTypePanel() {
    const panel = document.getElementById('type-panel');
    if (!panel) return;

    panel.innerHTML = Object.keys(GROUPS).map(key => `
        <label class="type-toggle">
            <input type="checkbox" checked data-cat="${key}">
            <span class="color-dot" style="background:${GROUPS[key].dot}"></span>
            ${GROUPS[key].label}
        </label>
    `).join('');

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
