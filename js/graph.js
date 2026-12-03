let network, nodes, edges, container;
let currentPopup = null;
const visibleTypes = new Set(['family', 'romantic', 'friend', 'enemy', 'other']);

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
        nodes = new vis.DataSet(data.nodes.map(n => ({
            ...n, shape: 'image', size: 35
        })));
        // Каждой связи определим "категорию" для фильтра
        edges = new vis.DataSet(data.edges.map(e => ({
            ...e,
            _cat: e.type === 'family' ? 'family' : (e.subtype || 'other')
        })));

        container = document.getElementById('network-container');

        const options = {
            physics: {
                enabled: true,
                stabilization: { iterations: 300 },
                barnesHut: { gravitationalConstant: -3000, springLength: 150 }
            },
            interaction: { hover: true, dragNodes: true, dragView: true, zoomView: true },
            nodes: {
                font: { color: '#eaeaea', size: 14 },
                borderWidth: 2,
                color: { border: '#e94560' }
            },
            edges: {
                color: { color: '#2d3a56', highlight: '#e94560' },
                font: { color: '#8888a0', size: 12, strokeWidth: 0 },
                smooth: true
            }
        };

        network = new vis.Network(container, { nodes, edges }, options);

        // ⚡ ОТКЛЮЧАЕМ ФИЗИКУ ПОСЛЕ СТАБИЛИЗАЦИИ
        network.once('stabilizationIterationsDone', () => {
            network.setOptions({ physics: { enabled: false } });
        });

        // ---- Панель фильтров связей ----
        buildTypePanel(data);

        // ---- Клик: попап + подсветка ----
        network.on('click', function (params) {
            const rect = container.getBoundingClientRect();
            const clickX = rect.left + params.pointer.DOM.x;
            const clickY = rect.top + params.pointer.DOM.y;

            if (params.nodes.length > 0) {
                const node = nodes.get(params.nodes[0]);
                const edgeIds = data.edges.filter(e => e.from === node.id || e.to === node.id).map(e => e.id);
                const imgs = (data.gallery || []).filter(g =>
                    (g.characters || []).includes(node.id) ||
                    (g.edges || []).some(eid => edgeIds.includes(eid))
                );
                const galleryHTML = imgs.length ? `
                    <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">
                        ${imgs.slice(0, 4).map(i => `<img src="${i.src}" style="width:60px;height:60px;object-fit:cover;border-radius:6px">`).join('')}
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
                const edge = edges.get(params.edges[0]);
                const fromNode = nodes.get(edge.from);
                const toNode = nodes.get(edge.to);
                const imgs = (data.gallery || []).filter(g => (g.edges || []).includes(edge.id));
                const galleryHTML = imgs.length ? `
                    <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">
                        ${imgs.map(i => `<img src="${i.src}" style="width:80px;height:80px;object-fit:cover;border-radius:6px">`).join('')}
                    </div>` : '';

                showPopup(`
                    <h3>${edge.label || 'Связь'}</h3>
                    <p><b>${fromNode.label}</b> ↔ <b>${toNode.label}</b></p>
                    <p>${edge.title || ''}</p>
                    ${galleryHTML}
                `, clickX, clickY);
            } else {
                hidePopup();
                resetHighlight();
            }
        });
    });

// ---- Подсветка ----
function highlightNode(nodeId, data) {
    const connected = [nodeId];
    data.edges.forEach(e => {
        if (e.from === nodeId) connected.push(e.to);
        if (e.to === nodeId) connected.push(e.from);
    });
    nodes.update(nodes.get().map(n => ({
        id: n.id, opacity: connected.includes(n.id) ? 1 : 0.15
    })));
    edges.update(edges.get().map(e => ({
        id: e.id,
        color: (e.from === nodeId || e.to === nodeId)
            ? { color: '#e94560', highlight: '#e94560' }
            : { color: 'rgba(45,58,86,0.15)', highlight: 'rgba(45,58,86,0.15)' }
    })));
}

function resetHighlight() {
    nodes.update(nodes.get().map(n => ({ id: n.id, opacity: 1 })));
    edges.update(edges.get().map(e => ({
        id: e.id, color: { color: '#2d3a56', highlight: '#e94560' }
    })));
}

// ---- Панель фильтров ----
function buildTypePanel(data) {
    const panel = document.getElementById('type-panel');
    if (!panel) return;

    const categories = [
        { key: 'family',   label: 'Родословная' },
        { key: 'romantic', label: 'Романтические' },
        { key: 'friend',   label: 'Дружеские' },
        { key: 'enemy',    label: 'Враждебные' },
        { key: 'other',    label: 'Другое' }
    ];

    panel.innerHTML = categories.map(c => `
        <label class="type-toggle">
            <input type="checkbox" checked data-cat="${c.key}">
            ${c.label}
        </label>
    `).join('');

    panel.querySelectorAll('input').forEach(cb => {
        cb.addEventListener('change', () => {
            if (cb.checked) visibleTypes.add(cb.dataset.cat);
            else visibleTypes.delete(cb.dataset.cat);
            applyEdgeFilter();
        });
    });
}

function applyEdgeFilter() {
    edges.update(edges.get().map(e => ({
        id: e.id,
        hidden: !visibleTypes.has(e._cat)
    })));
}
