const params = new URLSearchParams(window.location.search);
const id = params.get('id');

let allGalleryData = [];
let networkFamily = null;

const MOODS = {
    love:           { label: 'Любовь',         color: '#ff4d6d' },
    sympathy:       { label: 'Симпатия',       color: '#ff9ebb' },
    respect:        { label: 'Уважение',       color: '#9d4edd' },
    trust:          { label: 'Доверие',        color: '#4cc9f0' },
    gratitude:      { label: 'Благодарность',  color: '#ffd60a' },
    interest:       { label: 'Интерес',        color: '#ff8500' },
    indifference:   { label: 'Равнодушие',     color: '#adb5bd' },
    resentment:     { label: 'Обида',          color: '#b5838d' },
    irritation:     { label: 'Раздражение',    color: '#e85d04' },
    anger:          { label: 'Злость',         color: '#d00000' },
    fear:           { label: 'Страх',          color: '#5a189a' },
    disappointment: { label: 'Разочарование',  color: '#495057' }
};

fetch('data.json')
    .then(r => r.json())
    .then(data => {
        allGalleryData = data.gallery || [];

        const profile = document.getElementById('profile');
        const node = data.nodes.find(n => n.id === id);

        if (!node) {
            profile.innerHTML = '<p>Персонаж не найден. <a href="catalog.html">В каталог</a></p>';
            return;
        }

        document.title = node.label + ' — Character Graph';
        const labels = data.tagLabels || {};

        const connections = data.edges.filter(e => e.from === id || e.to === id);
        const nonFamily = connections.filter(e => e.type !== 'family');

        const infoHTML = renderInfoPlate(node, labels);

        const connectionsHTML = nonFamily.length ? nonFamily.map(edge => {
            const otherId = edge.from === id ? edge.to : edge.from;
            const other = data.nodes.find(n => n.id === otherId);
            if (!other) return '';

            const fromN = data.nodes.find(n => n.id === edge.from);
            const toN = data.nodes.find(n => n.id === edge.to);

            const edgeImages = allGalleryData.filter(g => (g.edges || []).includes(edge.id));
            const edgeGalleryHTML = edgeImages.length ? `
                <div class="edge-gallery">
                    ${edgeImages.map(img => `
                        <figure data-gid="${img.id}">
                            <img src="${img.src}" alt="${img.caption || ''}">
                            <figcaption>${img.caption || ''}</figcaption>
                        </figure>
                    `).join('')}
                </div>` : '';

            const feelingsHTML = edge.feelings ? `
                <div class="feelings">
                    <div class="feeling-row">
                        <img src="${fromN.image}" class="feeling-avatar" alt="">
                        <div class="feeling-body">
                            <div class="feeling-who">${fromN.label} →</div>
                            <div class="feeling-text">${edge.feelings.from || ''}</div>
                        </div>
                    </div>
                    <div class="feeling-row">
                        <img src="${toN.image}" class="feeling-avatar" alt="">
                        <div class="feeling-body">
                            <div class="feeling-who">${toN.label} →</div>
                            <div class="feeling-text">${edge.feelings.to || ''}</div>
                        </div>
                    </div>
                </div>
            ` : `<p class="conn-desc">${edge.title || ''}</p>`;

            return `
                <div class="connection-compact" data-cid="${edge.id}">
                    <img class="conn-avatar" src="${other.image}" alt="${other.label}" onerror="this.style.opacity=0.2">
                    <a href="character.html?id=${encodeURIComponent(other.id)}" class="conn-name" onclick="event.stopPropagation()">${other.label}</a>
                    <span class="conn-label">${edge.label || 'Связь'}</span>
                    <div class="conn-details">
                        ${feelingsHTML}
                        ${edgeGalleryHTML}
                    </div>
                </div>
            `;
        }).join('') : '<p style="color:var(--muted)">Связей нет.</p>';

        const myEdgeIds = connections.map(e => e.id);
        const myImages = allGalleryData.filter(g =>
            (g.characters || []).includes(id) ||
            (g.edges || []).some(eid => myEdgeIds.includes(eid))
        );
        const galleryHTML = myImages.length ? `
            <div class="gallery">
                ${myImages.map(img => `
                    <figure data-gid="${img.id}">
                        <img src="${img.src}" alt="${img.caption || ''}">
                        <figcaption>${img.caption || ''}</figcaption>
                        ${img.author ? `<div class="thumb-author">🎨 ${img.author}</div>` : ''}
                    </figure>
                `).join('')}
            </div>
        ` : '<p style="color:var(--muted)">Картинок пока нет.</p>';

        const legendHTML = `
    <div class="tree-legend tree-legend-family">
        <div class="legend-item"><span class="legend-line" style="background:#4a90d9"></span>Общаются</div>
        <div class="legend-item"><span class="legend-line" style="background:#8888a0"></span>Не общаются</div>
        <div class="legend-item"><span class="legend-line dashed" style="border-color:#4a90d9"></span>Псевдо-родство</div>
        <div class="legend-item"><span class="legend-line dashed-thick" style="border-color:#8888a0"></span>Развод</div>
        <div class="legend-item"><span class="legend-arrow">→</span>Родитель → ребёнок</div>
    </div>
`;

        profile.innerHTML = `
            <div class="left">
                <img src="${node.image}" alt="${node.label}" onerror="this.style.display='none'">
            </div>
            <div class="right">
                <h1>${node.label}</h1>
                <div class="description">${node.description || ''}</div>

                ${infoHTML ? `
                <details class="block" open>
                    <summary>Основное</summary>
                    <div class="block-content">${infoHTML}</div>
                </details>` : ''}

                <details class="block family-block">
                    <summary>Родословное древо</summary>
                    <div class="block-content">
                        ${legendHTML}
                        <div id="family-tree-section" class="family-tree-container">
                            <div class="tree-placeholder">Открыть родословную</div>
                        </div>
                    </div>
                </details>

                <details class="block" open>
                    <summary>Связи (${nonFamily.length})</summary>
                    <div class="block-content">${connectionsHTML}</div>
                </details>

                <details class="block" open>
                    <summary>Галерея</summary>
                    <div class="block-content">${galleryHTML}</div>
                </details>
            </div>
        `;

        const familyBlock = profile.querySelector('.family-block');
        familyBlock.addEventListener('toggle', () => {
            if (!familyBlock.open) return;
            if (!networkFamily) {
                initFamilyTree(data, id);
            } else {
                setTimeout(() => {
                    if (networkFamily) networkFamily.fit({ animation: false, maxZoomLevel: 1.1 });
                }, 60);
            }
        });

        profile.querySelectorAll('[data-gid]').forEach(el => {
            el.addEventListener('click', (e) => {
                e.stopPropagation();
                const img = allGalleryData.find(g => g.id === el.dataset.gid);
                if (img) openLightbox(img);
            });
        });

        profile.querySelectorAll('.connection-compact').forEach(el => {
            el.addEventListener('click', () => {
                el.classList.toggle('expanded');
            });
        });
    });


// ---------- ПЛАШКА ----------
function renderInfoPlate(node, labels) {
    const info = node.info || {};
    const tags = node.tags || [];

    const rowsHTML = Object.entries(info).map(([k, v]) => `
        <div class="info-row">
            <span class="info-key">${k}</span>
            <span class="info-val">${v}</span>
        </div>
    `).join('');

    const tagsHTML = tags.length ? `
        <div class="info-tags">
            ${tags.map(t => `<span class="tag-chip active" style="cursor:default">${labels[t] || t}</span>`).join('')}
        </div>` : '';

    if (!rowsHTML && !tagsHTML) return '';
    return `<div class="info-rows">${rowsHTML}</div>${tagsHTML}`;
}


// ---------- ПОПАП ДЛЯ ДЕРЕВА ----------
function treeHidePopup() {
    const existing = document.querySelector('.tree-popup');
    if (existing) existing.remove();
}

function treeShowPopup(html, x, y) {
    treeHidePopup();
    const popup = document.createElement('div');
    popup.className = 'info-popup tree-popup';
    popup.innerHTML = `<span class="popup-close">×</span>${html}`;
    popup.style.left = (x + 15) + 'px';
    popup.style.top = (y + 15) + 'px';
    document.body.appendChild(popup);

    popup.querySelector('.popup-close').addEventListener('click', treeHidePopup);

    const rect = popup.getBoundingClientRect();
    if (rect.right > window.innerWidth - 10)
        popup.style.left = (window.innerWidth - rect.width - 15) + 'px';
    if (rect.bottom > window.innerHeight - 10)
        popup.style.top = (window.innerHeight - rect.height - 15) + 'px';
}


// ---------- ДЕРЕВО ----------
function initFamilyTree(data, selfId) {
    const container = document.getElementById('family-tree-section');
    if (!container) return;

    const TREE_H_STEP      = 260;
    const TREE_Y_LEVEL_1   = 260;
    const TREE_Y_LEVEL_2   = 520;
    const TREE_NODE_SIZE   = 30;
    const TREE_EDGE_WIDTH  = 4;
    const TREE_ARROW_SCALE = 1.4;
    const FAMILY_ACTIVE    = '#4a90d9';
    const FAMILY_INACTIVE  = '#8888a0';

    const familyEdges = data.edges.filter(e => e.type === 'family');

    const parents = familyEdges
        .filter(e => e.subtype === 'parent' && e.to === selfId)
        .map(e => e.from);
    const allParents = [...parents];
    parents.forEach(pid => {
        familyEdges.forEach(e => {
            if (e.subtype === 'spouse' && (e.from === pid || e.to === pid)) {
                const other = e.from === pid ? e.to : e.from;
                if (!allParents.includes(other)) allParents.push(other);
            }
        });
    });

    const uncles = [];
    parents.forEach(pid => {
        familyEdges.forEach(e => {
            if (e.subtype === 'sibling' && (e.from === pid || e.to === pid)) {
                const other = e.from === pid ? e.to : e.from;
                if (!uncles.includes(other) && !allParents.includes(other) && other !== selfId)
                    uncles.push(other);
            }
        });
    });

    const siblings = familyEdges
        .filter(e => e.subtype === 'sibling' && (e.from === selfId || e.to === selfId))
        .map(e => e.from === selfId ? e.to : e.from);
    const children = familyEdges
        .filter(e => e.subtype === 'parent' && e.from === selfId)
        .map(e => e.to);
    const selfSpouses = familyEdges
        .filter(e => e.subtype === 'spouse' && (e.from === selfId || e.to === selfId))
        .map(e => e.from === selfId ? e.to : e.from);

    if (allParents.length === 0 && siblings.length === 0 && children.length === 0 && selfSpouses.length === 0) {
        container.innerHTML = '<p style="color:var(--muted);padding:20px">Родственных связей нет.</p>';
        return;
    }

    const treeNodes = [];
    const treeEdges = [];
    const parentPositions = {};

    allParents.forEach((pid, i) => {
        parentPositions[pid] = (i - (allParents.length - 1) / 2) * TREE_H_STEP;
    });
    uncles.forEach(uid => {
        const sibEdge = familyEdges.find(e =>
            e.subtype === 'sibling' && (e.from === uid || e.to === uid) &&
            allParents.includes(e.from === uid ? e.to : e.from)
        );
        if (sibEdge) {
            const parentId = sibEdge.from === uid ? sibEdge.to : sibEdge.from;
            const parentX = parentPositions[parentId] || 0;
            const dir = parentX <= 0 ? -1 : 1;
            parentPositions[uid] = parentX + dir * TREE_H_STEP;
        }
    });

    [...allParents, ...uncles].forEach(pid => {
        const p = data.nodes.find(n => n.id === pid);
        if (!p) return;
        treeNodes.push({
            id: pid, label: p.label, image: p.image,
            shape: 'circularImage', size: TREE_NODE_SIZE,
            x: parentPositions[pid], y: 0,
            font: { color: '#eaeaea', size: 12 },
            borderWidth: 2, color: { border: '#2d3a56' }
        });
    });

    const level1 = [...siblings];
    level1.splice(Math.floor(level1.length / 2), 0, selfId);
    if (selfSpouses.length) {
        const selfIdx = level1.indexOf(selfId);
        level1.splice(selfIdx + 1, 0, ...selfSpouses);
    }
    const level1Start = -((level1.length - 1) * TREE_H_STEP) / 2;
    level1.forEach((pid, i) => {
        const p = data.nodes.find(n => n.id === pid);
        if (!p) return;
        treeNodes.push({
            id: pid, label: p.label, image: p.image,
            shape: 'circularImage', size: TREE_NODE_SIZE,
            x: level1Start + i * TREE_H_STEP, y: TREE_Y_LEVEL_1,
            font: { color: '#eaeaea', size: 12 },
            borderWidth: pid === selfId ? 3 : 2,
            color: { border: pid === selfId ? '#e94560' : '#2d3a56' }
        });
    });

    if (children.length > 0) {
        const level2Start = -((children.length - 1) * TREE_H_STEP) / 2;
        children.forEach((pid, i) => {
            const p = data.nodes.find(n => n.id === pid);
            if (!p) return;
            treeNodes.push({
                id: pid, label: p.label, image: p.image,
                shape: 'circularImage', size: TREE_NODE_SIZE,
                x: level2Start + i * TREE_H_STEP, y: TREE_Y_LEVEL_2,
                font: { color: '#eaeaea', size: 12 },
                borderWidth: 2, color: { border: '#2d3a56' }
            });
        });
    }

    const solidColor = (c) => ({ color: c, highlight: c, hover: c });
    const placed = new Set(treeNodes.map(n => n.id));

    familyEdges.forEach(e => {
        if (!placed.has(e.from) || !placed.has(e.to)) return;
        const active = e.contact !== 'no';
        const color = active ? FAMILY_ACTIVE : FAMILY_INACTIVE;

        let arrows = 'none', dashes = false, width = TREE_EDGE_WIDTH;
        if (e.subtype === 'parent') arrows = { to: { enabled: true, scaleFactor: TREE_ARROW_SCALE } };
        else if (e.subtype === 'sibling') width = TREE_EDGE_WIDTH - 1;

        if (e.pseudo) dashes = [5, 5];
        else if (e.divorced) dashes = [10, 5];

        treeEdges.push({
            id: e.id, from: e.from, to: e.to,
            arrows, dashes, width,
            color: solidColor(color)
        });
    });

    container.innerHTML = '<div id="family-tree" style="width:100%;height:100%"></div>';
    const ftContainer = document.getElementById('family-tree');

    networkFamily = new vis.Network(ftContainer, {
        nodes: new vis.DataSet(treeNodes),
        edges: new vis.DataSet(treeEdges)
    }, {
        physics: { enabled: false },
        interaction: {
            dragNodes: false, zoomView: true, dragView: true, hover: true,
            selectEdges: false, selectNodes: false
        },
        nodes: { shape: 'circularImage', size: TREE_NODE_SIZE },
        edges: {
            smooth: { enabled: true, type: 'continuous', roundness: 0.3 },
            selectionWidth: 0, hoverWidth: 0
        }
    });

    setTimeout(() => {
        if (networkFamily) networkFamily.fit({ animation: false, maxZoomLevel: 1.1 });
    }, 100);

    networkFamily.on('click', function (p) {
        const rect = ftContainer.getBoundingClientRect();
        const clickX = rect.left + p.pointer.DOM.x;
        const clickY = rect.top + p.pointer.DOM.y;

        if (p.nodes.length > 0) {
            const clickedId = p.nodes[0];
            const n = data.nodes.find(x => x.id === clickedId);
            if (!n) return;
            const isSelf = clickedId === selfId;
            treeShowPopup(`
                <h3>${n.label}${isSelf ? ' (вы)' : ''}</h3>
                <img src="${n.image}" alt="${n.label}" style="max-width:100%;border-radius:8px;margin-bottom:8px">
                <p>${n.description || ''}</p>
                ${!isSelf ? `<a href="character.html?id=${encodeURIComponent(clickedId)}" class="popup-link">Перейти →</a>` : ''}
            `, clickX, clickY);
            networkFamily.unselectAll();

        } else if (p.edges.length > 0) {
            const edge = data.edges.find(e => e.id === p.edges[0]);
            if (!edge) return;
            const fromN = data.nodes.find(n => n.id === edge.from);
            const toN = data.nodes.find(n => n.id === edge.to);
            if (!fromN || !toN) return;

            // заголовок — кто с кем (не "Отец")
            let title = `${fromN.label} ↔ ${toN.label}`;

            // строка родства
            let relation = '';
            const lbl = (edge.label || '').toLowerCase();
            if (edge.subtype === 'parent') {
                relation = `${fromN.label} — ${lbl} ${toN.label}`;
            } else if (edge.subtype === 'spouse' || edge.subtype === 'sibling') {
                relation = `${fromN.label} и ${toN.label} — ${lbl}`;
            }
            if (edge.contact === 'no') relation += ' • не общаются';
            else if (edge.contact === 'yes') relation += ' • общаются';
            if (edge.pseudo) relation += ' • псевдо-родство';
            if (edge.divorced) relation += ' • развод';
            const relationHTML = relation ? `<div class="popup-relation">${relation}</div>` : '';

            // чувства
            let content = title ? `<h3>${title}</h3>${relationHTML}` : relationHTML;
            if (edge.feelings) {
                const fm = edge.feelings.fromMood || 'indifference';
                const tm = edge.feelings.toMood || fm;
                const mf = (typeof MOODS !== 'undefined' ? MOODS[fm] : null) || { color: '#8888a0', label: fm };
                const mt = (typeof MOODS !== 'undefined' ? MOODS[tm] : null) || { color: '#8888a0', label: tm };
                content += `
                    <div class="feelings">
                        <div class="feeling-row" style="border-left-color:${mf.color}">
                            <img src="${fromN.image}" class="feeling-avatar" alt="">
                            <div class="feeling-body">
                                <div class="feeling-who" style="color:${mf.color}">${fromN.label} → <span style="opacity:0.6;font-weight:normal">${mf.label}</span></div>
                                <div class="feeling-text">${edge.feelings.from || ''}</div>
                            </div>
                        </div>
                        <div class="feeling-row" style="border-left-color:${mt.color}">
                            <img src="${toN.image}" class="feeling-avatar" alt="">
                            <div class="feeling-body">
                                <div class="feeling-who" style="color:${mt.color}">${toN.label} → <span style="opacity:0.6;font-weight:normal">${mt.label}</span></div>
                                <div class="feeling-text">${edge.feelings.to || ''}</div>
                            </div>
                        </div>
                    </div>`;
            } else if (edge.title) {
                content += `<p>${edge.title}</p>`;
            }

            treeShowPopup(content, clickX, clickY);
            networkFamily.unselectAll();
        } else {
            treeHidePopup();
        }
    });

    document.addEventListener('click', (e) => {
        const popup = document.querySelector('.tree-popup');
        if (popup && !popup.contains(e.target) && !ftContainer.contains(e.target)) {
            treeHidePopup();
        }
    });
}


// ---------- ЛАЙТБОКС ----------
function openLightbox(img) {
    const lb = document.getElementById('lightbox');
    const lbImg = lb.querySelector('.lightbox-img');
    const lbCaption = lb.querySelector('.lb-caption');
    const lbAuthor = lb.querySelector('.lb-author');
    const lbDownload = lb.querySelector('.lb-download');

    lbImg.src = img.src;
    lbImg.alt = img.caption || '';
    lbCaption.textContent = img.caption || '';

    if (img.author) {
        if (img.authorLink)
            lbAuthor.innerHTML = `🎨 Автор: <a href="${img.authorLink}" target="_blank" rel="noopener">${img.author}</a>`;
        else
            lbAuthor.textContent = `🎨 Автор: ${img.author}`;
    } else lbAuthor.textContent = '';

    const ext = (img.src.split('.').pop() || 'jpg').split('?')[0];
    const safeName = (img.caption || 'image').replace(/[^\wа-яёА-ЯЁ]+/gi, '_');
    lbDownload.href = img.src;
    lbDownload.download = `${safeName}.${ext}`;
    lb.classList.add('open');
}

function closeLightbox() { document.getElementById('lightbox').classList.remove('open'); }
document.getElementById('lightbox').addEventListener('click', e => {
    if (e.target.id === 'lightbox' || e.target.classList.contains('lightbox-close')) closeLightbox();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLightbox(); });
