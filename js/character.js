const params = new URLSearchParams(window.location.search);
const id = params.get('id');

let allGalleryData = [];
let networkFamily = null;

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

        // ---- плашка ----
        const infoHTML = renderInfoPlate(node, labels);

        // ---- компактные связи ----
        const connectionsHTML = nonFamily.length ? nonFamily.map(edge => {
            const otherId = edge.from === id ? edge.to : edge.from;
            const other = data.nodes.find(n => n.id === otherId);
            if (!other) return '';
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
            return `
                <div class="connection-compact" data-cid="${edge.id}">
                    <img class="conn-avatar" src="${other.image}" alt="${other.label}" onerror="this.style.opacity=0.2">
                    <a href="character.html?id=${encodeURIComponent(other.id)}" class="conn-name" onclick="event.stopPropagation()">${other.label}</a>
                    <span class="conn-label">${edge.label || 'Связь'}</span>
                    <div class="conn-details">
                        ${edge.title ? `<p class="conn-desc">${edge.title}</p>` : ''}
                        ${edgeGalleryHTML}
                    </div>
                </div>
            `;
        }).join('') : '<p style="color:var(--muted)">Связей нет.</p>';

        // ---- галерея ----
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

        profile.innerHTML = `
            <div class="left">
                <img src="${node.image}" alt="${node.label}" onerror="this.style.display='none'">
            </div>
            <div class="right">
                <h1>${node.label}</h1>
                <div class="description">${node.description || ''}</div>

                ${infoHTML}

                <div class="family-section">
                    <h2>Родословное древо</h2>
                    <div id="family-tree-section"></div>
                </div>

                <div class="connections">
                    <h2>Связи (${nonFamily.length})</h2>
                    ${connectionsHTML}
                </div>

                <div class="gallery-section">
                    <h2>Галерея</h2>
                    ${galleryHTML}
                </div>
            </div>
        `;

        // ---- инициализация дерева ----
        initFamilyTree(data, id);

        // ---- лайтбокс ----
        document.querySelectorAll('[data-gid]').forEach(el => {
            el.addEventListener('click', (e) => {
                e.stopPropagation();
                const img = allGalleryData.find(g => g.id === el.dataset.gid);
                if (img) openLightbox(img);
            });
        });

        // ---- раскрытие связей ----
        document.querySelectorAll('.connection-compact').forEach(el => {
            el.addEventListener('click', () => {
                el.classList.toggle('expanded');
            });
        });
    });


// ---------- ПЛАШКА "ОСНОВНОЕ" ----------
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

    return `
        <div class="info-plate">
            <h2>Основное</h2>
            <div class="info-rows">${rowsHTML}</div>
            ${tagsHTML}
        </div>
    `;
}


// ---------- РОДОСЛОВНОЕ ДРЕВО ----------
function initFamilyTree(data, selfId) {
    const container = document.getElementById('family-tree-section');
    if (!container) return;

    const familyEdges = data.edges.filter(e => e.type === 'family');

    // родители
    const parents = familyEdges
        .filter(e => e.to === selfId && e.subtype === 'parent')
        .map(e => e.from);

    // супруг(а) родителей (чтобы увидеть и второго родителя)
    const allParents = [...parents];
    parents.forEach(pid => {
        familyEdges.forEach(e => {
            if (e.subtype === 'spouse' && (e.from === pid || e.to === pid)) {
                const other = e.from === pid ? e.to : e.from;
                if (!allParents.includes(other)) allParents.push(other);
            }
        });
    });

    // дяди/тёти — siblings родителей
    const uncles = [];
    parents.forEach(pid => {
        familyEdges.forEach(e => {
            if (e.subtype === 'sibling' && (e.from === pid || e.to === pid)) {
                const other = e.from === pid ? e.to : e.from;
                if (!uncles.includes(other) && !allParents.includes(other) && other !== selfId) {
                    uncles.push(other);
                }
            }
        });
    });

    // братья/сёстры
    const siblings = familyEdges
        .filter(e => e.subtype === 'sibling' && (e.from === selfId || e.to === selfId))
        .map(e => e.from === selfId ? e.to : e.from);

    // дети
    const children = familyEdges
        .filter(e => e.from === selfId && e.subtype === 'parent')
        .map(e => e.to);

    // супруг(а) себя
    const selfSpouses = familyEdges
        .filter(e => e.subtype === 'spouse' && (e.from === selfId || e.to === selfId))
        .map(e => e.from === selfId ? e.to : e.from);

    // если вообще никого — сообщение
    if (allParents.length === 0 && siblings.length === 0 && children.length === 0 && selfSpouses.length === 0) {
        container.innerHTML = '<p style="color:var(--muted)">Родственных связей нет.</p>';
        return;
    }

    // ---- позиции ----
    const treeNodes = [];
    const treeEdges = [];
    const SP = 180;

    // Уровень 0 — родители + их братья/сёстры
    // Расставляем: каждый родитель на своей позиции, дяди/тёти — рядом со своим sibling-родителем
    const parentPositions = {};
    // сначала распределяем родителей по кругу от центра
    allParents.forEach((pid, i) => {
        parentPositions[pid] = (i - (allParents.length - 1) / 2) * SP;
    });
    // дяди/тёти — рядом с их родителем-братом/сестрой
    uncles.forEach(uid => {
        const sibEdge = familyEdges.find(e =>
            e.subtype === 'sibling' && (e.from === uid || e.to === uid) &&
            allParents.includes(e.from === uid ? e.to : e.from)
        );
        if (sibEdge) {
            const parentId = sibEdge.from === uid ? sibEdge.to : sibEdge.from;
            const parentX = parentPositions[parentId] || 0;
            const dir = parentX <= 0 ? -1 : 1;
            parentPositions[uid] = parentX + dir * SP;
        }
    });

    [...allParents, ...uncles].forEach(pid => {
        const p = data.nodes.find(n => n.id === pid);
        if (!p) return;
        treeNodes.push({
            id: pid,
            label: p.label,
            image: p.image,
            shape: 'circularImage',
            size: 30,
            x: parentPositions[pid],
            y: 0,
            font: { color: '#eaeaea', size: 12 },
            borderWidth: 2,
            color: { border: '#2d3a56' }
        });
    });

    // Уровень 1 — я + братья/сёстры + супруг(а)
    const level1 = [...siblings];
    const insertAt = Math.floor(level1.length / 2);
    level1.splice(insertAt, 0, selfId);
    // супруг(а) сразу после "я"
    if (selfSpouses.length) {
        const selfIdx = level1.indexOf(selfId);
        level1.splice(selfIdx + 1, 0, ...selfSpouses);
    }

    const level1Start = -((level1.length - 1) * SP) / 2;
    level1.forEach((pid, i) => {
        const p = data.nodes.find(n => n.id === pid);
        if (!p) return;
        treeNodes.push({
            id: pid,
            label: p.label,
            image: p.image,
            shape: 'circularImage',
            size: 30,
            x: level1Start + i * SP,
            y: 230,
            font: { color: '#eaeaea', size: 12 },
            borderWidth: pid === selfId ? 3 : 2,
            color: { border: pid === selfId ? '#e94560' : '#2d3a56' }
        });
    });

    // Уровень 2 — дети
    if (children.length > 0) {
        const level2Start = -((children.length - 1) * SP) / 2;
        children.forEach((pid, i) => {
            const p = data.nodes.find(n => n.id === pid);
            if (!p) return;
            treeNodes.push({
                id: pid,
                label: p.label,
                image: p.image,
                shape: 'circularImage',
                size: 30,
                x: level2Start + i * SP,
                y: 460,
                font: { color: '#eaeaea', size: 12 },
                borderWidth: 2,
                color: { border: '#2d3a56' }
            });
        });
    }

    // ---- рёбра ----
    const placed = new Set(treeNodes.map(n => n.id));
    familyEdges.forEach(e => {
        if (!placed.has(e.from) || !placed.has(e.to)) return;

        if (e.subtype === 'parent') {
            treeEdges.push({
                id: e.id, from: e.from, to: e.to,
                title: e.title || '',
                arrows: 'to',
                color: { color: '#4a90d9' },
                width: 2
            });
        } else if (e.subtype === 'spouse') {
            treeEdges.push({
                id: e.id, from: e.from, to: e.to,
                title: e.title || '',
                arrows: 'none',
                dashes: e.divorced ? [6, 6] : false,
                color: { color: e.divorced ? '#8888a0' : '#e9459d' },
                width: e.divorced ? 2 : 3
            });
        } else if (e.subtype === 'sibling') {
            treeEdges.push({
                id: e.id, from: e.from, to: e.to,
                title: e.title || '',
                arrows: 'none',
                dashes: [4, 6],
                color: { color: '#4a90d9' },
                width: 1.5
            });
        }
    });

    // ---- контейнер и сеть ----
    container.innerHTML = '<div id="family-tree" class="family-tree-container"></div>';
    const ftContainer = document.getElementById('family-tree');

    networkFamily = new vis.Network(ftContainer, {
        nodes: new vis.DataSet(treeNodes),
        edges: new vis.DataSet(treeEdges)
    }, {
        physics: { enabled: false },
        interaction: {
            dragNodes: false,
            zoomView: true,
            dragView: true,
            hover: true
        },
        nodes: { shape: 'circularImage', size: 30 },
        edges: { smooth: { enabled: true, type: 'continuous', roundness: 0.3 } }
    });

    // подгон под контейнер
    setTimeout(() => {
        if (networkFamily) {
            networkFamily.fit({ animation: false, maxZoomLevel: 1.1 });
        }
    }, 100);

    // клик по узлу → переход
    networkFamily.on('click', function (params) {
        if (params.nodes.length > 0) {
            const clickedId = params.nodes[0];
            if (clickedId !== selfId) {
                window.location.href = `character.html?id=${encodeURIComponent(clickedId)}`;
            }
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
        if (img.authorLink) {
            lbAuthor.innerHTML = `🎨 Автор: <a href="${img.authorLink}" target="_blank" rel="noopener">${img.author}</a>`;
        } else {
            lbAuthor.textContent = `🎨 Автор: ${img.author}`;
        }
    } else {
        lbAuthor.textContent = '';
    }

    const ext = (img.src.split('.').pop() || 'jpg').split('?')[0];
    const safeName = (img.caption || 'image').replace(/[^\wа-яёА-ЯЁ]+/gi, '_');
    lbDownload.href = img.src;
    lbDownload.download = `${safeName}.${ext}`;

    lb.classList.add('open');
}

function closeLightbox() {
    document.getElementById('lightbox').classList.remove('open');
}

document.getElementById('lightbox').addEventListener('click', e => {
    if (e.target.id === 'lightbox' || e.target.classList.contains('lightbox-close')) {
        closeLightbox();
    }
});
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeLightbox();
});
