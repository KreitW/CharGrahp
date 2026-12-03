let network, nodes, edges, container;
let currentPopup = null;
let appData = null;

const INITIAL_RADIUS = 300;
const SPRING_LENGTH  = 200;
const GRAVITY        = -250;

// Подписи — тёмные чернила на кремовой подложке
const EDGE_FONT = {
    color: '#1a1208',
    size: 13,
    face: 'Lora, Georgia, serif',
    strokeWidth: 0,
    background: 'rgba(250, 246, 234, 0.92)'
};
const EDGE_FONT_SMALL = {
    color: '#1a1208',
    size: 12,
    face: 'Lora, Georgia, serif',
    strokeWidth: 0,
    background: 'rgba(250, 246, 234, 0.92)'
};
const NODE_FONT = {
    color: '#1a1208',
    size: 15,
    face: 'Lora, Georgia, serif',
    strokeWidth: 0,
    background: 'rgba(250, 246, 234, 0.92)',
    vadjust: 2
};

const MOODS = {
    love:           { label: 'Любовь',         color: '#a63551' },
    sympathy:       { label: 'Симпатия',       color: '#c9748c' },
    respect:        { label: 'Уважение',       color: '#7a5a8a' },
    trust:          { label: 'Доверие',        color: '#4a7a8a' },
    gratitude:      { label: 'Благодарность',  color: '#b8922a' },
    interest:       { label: 'Интерес',        color: '#b8702a' },
    indifference:   { label: 'Равнодушие',     color: '#8a7a62' },
    resentment:     { label: 'Обида',          color: '#9a6d6d' },
    irritation:     { label: 'Раздражение',    color: '#b85a2a' },
    anger:          { label: 'Злость',         color: '#8a2a2a' },
    fear:           { label: 'Страх',          color: '#4a3a5a' },
    disappointment: { label: 'Разочарование',  color: '#5a5550' }
};

const FAMILY_ACTIVE = '#3a6a9a';
const FAMILY_INACTIVE = '#9a8a72';

const GROUPS = {
    family:        { label: 'Родословная', dot: FAMILY_ACTIVE },
    relationships: { label: 'Отношения',   dot: '#9b3a2f' }
};

const visibleGroups = new Set(['relationships']);

function defaultMood(e) { return e.subtype || 'indifference'; }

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

function feelingBlock(person, mood, text, targetName) {
    const m = MOODS[mood] || MOODS.indifference;
    const targetStr = targetName ? `<span style="color:var(--muted);font-weight:normal"> → ${targetName}</span>` : '';
    return `
        <div class="feeling-row" style="border-left-color:${m.color}">
            <img src="${person.image}" class="feeling-avatar" alt="">
            <div class="feeling-body">
                <div class="feeling-who" style="color:${m.color}">
                    ${person.label}${targetStr} <span style="opacity:0.6;font-weight:normal">(${m.label})</span>
                </div>
                <div class="feeling-text">${text || ''}</div>
            </div>
        </div>
    `;
}

function relationLine(orig, fromN, toN) {
    if (orig.type !== 'family') return '';
    let text = '';
    const lbl = (orig.label || '').toLowerCase();
    if (orig.subtype === 'parent') {
        text = `${fromN.label} — ${lbl} ${toN.label}`;
    } else if (orig.subtype === 'spouse' || orig.subtype === 'sibling') {
        text = `${fromN.label} и ${toN.label} — ${lbl}`;
    }
    if (orig.contact === 'no') text += ' • не общаются';
    else if (orig.contact === 'yes') text += ' • общаются';
    if (orig.pseudo) text += ' • псевдо-родство';
    if (orig.divorced) text += ' • развод';
    return text ? `<div class="popup-relation">${text}</div>` : '';
}

function makeVisualEdges(data, visible) {
    const result = [];
    const seenSym = new Set();
    const showFamily = visible.has('family');
    const showRel = visible.has('relationships');

    data.edges.forEach(e => {
        if (e.subtype === 'child') return;

        const isFamilyStructure = e.type === 'family' &&
            ['parent', 'spouse', 'sibling'].includes(e.subtype);

        if (e.subtype === 'sibling' || e.subtype === 'spouse') {
            const key = [e.from, e.to].sort().join('|') + '|' + e.subtype;
            if (seenSym.has(key)) return;
            seenSym.add(key);
        }

        let mode;
        if (isFamilyStructure && showFamily) mode = 'family';
        else if (showRel) mode = 'emotional';
        else return;

        if (mode === 'family') {
            const active = e.contact !== 'no';
            const color = active ? FAMILY_ACTIVE : FAMILY_INACTIVE;
            let arrows = 'none', dashes = false, width = 3;

            if (e.subtype === 'parent') arrows = { to: { enabled: true, scaleFactor: 0.9 } };
            if (e.pseudo) dashes = [5, 5];
            else if (e.divorced) dashes = [10, 5];

            result.push({
                id: e.id, from: e.from, to: e.to,
                label: e.label || '',
                arrows, dashes, width,
                color: { color, highlight: color, hover: color },
                font: EDGE_FONT,
                smooth: { enabled: true, type: 'continuous', roundness: 0.2 },
                _origEdge: e, _mode: 'family', _groupId: 'family', _origColor: color
            });
            return;
        }

        const fm = e.feelings?.fromMood || defaultMood(e);
        const tm = e.feelings?.toMood || fm;

        if (fm === tm) {
            const m = MOODS[fm] || MOODS.indifference;
            result.push({
                id: e.id, from: e.from, to: e.to,
                label: m.label,
                arrows: 'none', width: 2,
                color: { color: m.color, highlight: m.color, hover: m.color },
                font: EDGE_FONT,
                smooth: { enabled: true, type: 'continuous', roundness: 0.2 },
                _origEdge: e, _mode: 'emotional', _groupId: 'relationships', _origColor: m.color
            });
        } else {
            const mf = MOODS[fm] || MOODS.indifference;
            const mt = MOODS[tm] || MOODS.indifference;

            result.push({
                id: e.id + '|fm', from: e.from, to: e.to,
                label: mf.label,
                arrows: { to: { enabled: true, scaleFactor: 0.9 } },
                width: 2,
                color: { color: mf.color, highlight: mf.color, hover: mf.color },
                font: EDGE_FONT_SMALL,
                smooth: { enabled: true, type: 'curvedCW', roundness: 0.35 },
                _origEdge: e, _mode: 'emotional', _groupId: 'relationships',
                _side: 'from', _origColor: mf.color
            });
            result.push({
                id: e.id + '|tm', from: e.to, to: e.from,
                label: mt.label,
                arrows: { to: { enabled: true, scaleFactor: 0.9 } },
                width: 2,
                color: { color: mt.color, highlight: mt.color, hover: mt.color },
                font: EDGE_FONT_SMALL,
                smooth: { enabled: true, type: 'curvedCW', roundness: 0.35 },
                _origEdge: e, _mode: 'emotional', _groupId: 'relationships',
                _side: 'to', _origColor: mt.color
            });
        }
    });

    return result;
}

function buildEdgePopup(visEdge, data) {
    const orig = visEdge._origEdge;
    const fromN = data.nodes.find(n => n.id === orig.from);
    const toN = data.nodes.find(n => n.id === orig.to);
    const side = visEdge._side;

    const fm = orig.feelings?.fromMood || defaultMood(orig);
    const tm = orig.feelings?.toMood || fm;

    const relationHTML = relationLine(orig, fromN, toN);
    const hasFeelings = !!orig.feelings && fromN && toN;

    let title, contentHTML;

    if (side === 'from') {
        title = `${fromN.label} → ${toN.label}`;
        contentHTML = hasFeelings
            ? `<div class="feelings">${feelingBlock(fromN, fm, orig.feelings.from, toN.label)}</div>`
            : `<p>${orig.title || ''}</p>`;
    } else if (side === 'to') {
        title = `${toN.label} → ${fromN.label}`;
        contentHTML = hasFeelings
            ? `<div class="feelings">${feelingBlock(toN, tm, orig.feelings.to, fromN.label)}</div>`
            : `<p>${orig.title || ''}</p>`;
    } else {
        const isDirected = orig.subtype === 'parent';
        const arrow = isDirected ? '→' : '↔';

        title = hasFeelings
            ? `${fromN.label} ${arrow} ${toN.label}`
            : (orig.label || 'Связь');

        contentHTML = hasFeelings
            ? `<div class="feelings">
                ${feelingBlock(fromN, fm, orig.feelings.from, toN.label)}
                ${feelingBlock(toN, tm, orig.feelings.to, fromN.label)}
               </div>`
            : `<p>${orig.title || ''}</p>`;
    }

    const imgs = (data.gallery || []).filter(g => (g.edges || []).includes(orig.id));
    const galleryHTML = imgs.length ? `
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">
            ${imgs.map(i =>
                `<img src="${i.src}" style="width:80px;height:80px;object-fit:cover;border-radius:2px;border:2px solid #fdfaf0;box-shadow:0 1px 3px rgba(80,55,25,0.15)">`
            ).join('')}
        </div>` : '';

    return `<h3>${title}</h3>${relationHTML}${contentHTML}${galleryHTML}`;
}

fetch('data.json')
    .then(r => r.json())
    .then(data => {
        appData = data;
        nodes = new vis.DataSet(data.nodes.map((n, i) => {
            const angle = (2 * Math.PI * i) / data.nodes.length - Math.PI / 2;
            return {
                id: n.id, label: n.label, image: n.image,
                shape: 'image', size: 35, borderWidth: 2,
                color: { border: '#9b3a2f' },
                font: NODE_FONT,
                x: Math.cos(angle) * INITIAL_RADIUS,
                y: Math.sin(angle) * INITIAL_RADIUS
            };
        }));

        edges = new vis.DataSet(makeVisualEdges(data, visibleGroups));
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
                    damping: 0.5, avoidOverlap: 1
                },
                solver: 'forceAtlas2Based'
            },
            interaction: { hover: true, dragNodes: true, dragView: true, zoomView: true },
            nodes: { font: NODE_FONT }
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
                            `<img src="${i.src}" style="width:60px;height:60px;object-fit:cover;border-radius:2px;border:2px solid #fdfaf0;box-shadow:0 1px 3px rgba(80,55,25,0.15)">`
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
                showPopup(buildEdgePopup(visEdge, data), clickX, clickY);
                highlightEdge(params.edges[0]);
            } else {
                hidePopup();
                resetHighlight();
            }
        });
    })
    .catch(err => console.error('Ошибка загрузки:', err));

function rebuildEdges() {
    if (!appData) return;
    hidePopup();
    edges.clear();
    edges.add(makeVisualEdges(appData, visibleGroups));
    resetHighlight();
}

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
        const c = involved ? e._origColor : 'rgba(120,95,60,0.15)';
        return { id: e.id, color: { color: c, highlight: c, hover: c } };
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
        const c = isThis ? e._origColor : 'rgba(120,95,60,0.15)';
        return { id: e.id, color: { color: c, highlight: c, hover: c } };
    }));
}

function resetHighlight() {
    nodes.update(nodes.get().map(n => ({ id: n.id, opacity: 1 })));
    edges.update(edges.get().map(e => {
        const c = e._origColor;
        return { id: e.id, color: { color: c, highlight: c, hover: c } };
    }));
}

function buildTypePanel() {
    const panel = document.getElementById('type-panel');
    if (!panel) return;

    const filtersHTML = Object.keys(GROUPS).map(key => `
        <label class="type-toggle">
            <input type="checkbox" ${visibleGroups.has(key) ? 'checked' : ''} data-cat="${key}">
            <span class="color-dot" style="background:${GROUPS[key].dot}"></span>
            ${GROUPS[key].label}
        </label>
    `).join('');

    const moodLegendHTML = Object.keys(MOODS).map(key => `
        <div class="legend-row">
            <span class="color-dot" style="background:${MOODS[key].color}"></span>
            ${MOODS[key].label}
        </div>
    `).join('');

    const familyLegendHTML = `
        <div class="legend-row"><span class="legend-line" style="background:${FAMILY_ACTIVE}"></span>Общаются</div>
        <div class="legend-row"><span class="legend-line" style="background:${FAMILY_INACTIVE}"></span>Не общаются</div>
        <div class="legend-row"><span class="legend-line dashed" style="border-color:${FAMILY_ACTIVE}"></span>Псевдо-родство</div>
        <div class="legend-row"><span class="legend-line dashed-thick" style="border-color:${FAMILY_INACTIVE}"></span>Развод</div>
        <div class="legend-row"><span class="legend-arrow">→</span>Родитель → ребёнок</div>
    `;

    panel.innerHTML = `
        <div class="panel-title">Показать</div>
        ${filtersHTML}
        <div class="panel-sep"></div>
        <div class="panel-title">Цвета чувств</div>
        <div class="legend-list">${moodLegendHTML}</div>
        <div class="panel-sep"></div>
        <div class="panel-title">Обозначения родословной</div>
        <div class="legend-list">${familyLegendHTML}</div>
    `;

    panel.querySelectorAll('input').forEach(cb => {
        cb.addEventListener('change', () => {
            if (cb.checked) visibleGroups.add(cb.dataset.cat);
            else visibleGroups.delete(cb.dataset.cat);
            rebuildEdges();
        });
    });
}
