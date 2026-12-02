let network, nodes, edges, container;
let currentPopup = null;

function hidePopup() {
    if (currentPopup) {
        currentPopup.remove();
        currentPopup = null;
    }
}

function showPopup(html, x, y) {
    hidePopup();

    const popup = document.createElement('div');
    popup.className = 'info-popup';
    popup.innerHTML = `
        <span class="popup-close">×</span>
        ${html}
    `;

    // Размещаем чуть в стороне от курсора
    popup.style.left = (x + 15) + 'px';
    popup.style.top = (y + 15) + 'px';
    document.body.appendChild(popup);

    // Закрытие по крестику
    popup.querySelector('.popup-close').addEventListener('click', hidePopup);

    // Не даём вылезти за экран
    const rect = popup.getBoundingClientRect();
    if (rect.right > window.innerWidth - 10) {
        popup.style.left = (window.innerWidth - rect.width - 15) + 'px';
    }
    if (rect.bottom > window.innerHeight - 10) {
        popup.style.top = (window.innerHeight - rect.height - 15) + 'px';
    }

    currentPopup = popup;
}

fetch('data.json')
    .then(r => r.json())
    .then(data => {
        nodes = new vis.DataSet(data.nodes.map(n => ({
            ...n,
            shape: 'image',
            size: 35,
        })));
        edges = new vis.DataSet(data.edges);

        container = document.getElementById('network-container');

        const options = {
            physics: {
                enabled: true,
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

        // Клик по узлу или связи
        network.on('click', function(params) {
            const rect = container.getBoundingClientRect();

            // Координаты клика относительно страницы
            const clickX = rect.left + params.pointer.DOM.x;
            const clickY = rect.top + params.pointer.DOM.y;

            if (params.nodes.length > 0) {
                const node = nodes.get(params.nodes[0]);
                showPopup(`
                    <h3>${node.label}</h3>
                    <img src="${node.image}" alt="${node.label}">
                    <p>${node.description || ''}</p>
                    <a href="character.html?id=${encodeURIComponent(node.id)}" class="popup-link">Подробнее →</a>
                `, clickX, clickY);

            } else if (params.edges.length > 0) {
                const edge = edges.get(params.edges[0]);
                const fromNode = nodes.get(edge.from);
                const toNode = nodes.get(edge.to);
                showPopup(`
                    <h3>${edge.label || 'Связь'}</h3>
                    <p><b>${fromNode.label}</b> ↔ <b>${toNode.label}</b></p>
                    <p>${edge.title || ''}</p>
                `, clickX, clickY);
            } else {
                hidePopup();
            }
        });

        // Клик мимо графа (по пустому месту страницы) — закрываем попап
        document.addEventListener('click', (e) => {
            if (currentPopup &&
                !currentPopup.contains(e.target) &&
                !container.contains(e.target)) {
                hidePopup();
            }
        });

        // Наведение на связь — подсветка двух персонажей
        network.on('hoverEdge', function(params) {
            const edge = edges.get(params.edge);
            if (!edge) return;
            const involved = [edge.from, edge.to];
            nodes.update(nodes.get().map(n => ({
                id: n.id,
                opacity: involved.includes(n.id) ? 1 : 0.15
            })));
        });
        network.on('blurEdge', function() {
            nodes.update(nodes.get().map(n => ({ id: n.id, opacity: 1 })));
        });

        // Клик по узлу — подсветить его и его связи, остальных затенить
        network.on('click', function(params) {
            if (params.nodes.length > 0) {
                const selectedId = params.nodes[0];
                const connectedIds = edges.get().reduce((acc, e) => {
                    if (e.from === selectedId) acc.push(e.to);
                    if (e.to === selectedId) acc.push(e.from);
                    return acc;
                }, []);
                connectedIds.push(selectedId);

                nodes.update(nodes.get().map(n => ({
                    id: n.id,
                    opacity: connectedIds.includes(n.id) ? 1 : 0.15
                })));
                edges.update(edges.get().map(e => ({
                    id: e.id,
                    color: (e.from === selectedId || e.to === selectedId) ?
                        { color: '#e94560', highlight: '#e94560' } :
                        { color: 'rgba(45,58,86,0.15)', highlight: 'rgba(45,58,86,0.15)' }
                })));
            } else if (params.edges.length === 0) {
                // Клик по пустому месту — сбрасываем всё
                nodes.update(nodes.get().map(n => ({ id: n.id, opacity: 1 })));
                edges.update(edges.get().map(e => ({
                    id: e.id,
                    color: { color: '#2d3a56', highlight: '#e94560' }
                })));
            }
        });
    })
    .catch(err => console.error('Ошибка загрузки:', err));
