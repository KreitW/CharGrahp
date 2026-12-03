const params = new URLSearchParams(window.location.search);
const id = params.get('id');

let allGalleryData = [];

const MOODS = {
    love: { label: 'Любовь', color: '#a63551' },
    sympathy: { label: 'Симпатия', color: '#c9748c' },
    respect: { label: 'Уважение', color: '#7a5a8a' },
    trust: { label: 'Доверие', color: '#4a7a8a' },
    gratitude: { label: 'Благодарность', color: '#b8922a' },
    interest: { label: 'Интерес', color: '#b8702a' },
    indifference: { label: 'Равнодушие', color: '#8a7a62' },
    resentment: { label: 'Обида', color: '#9a6d6d' },
    irritation: { label: 'Раздражение', color: '#b85a2a' },
    anger: { label: 'Злость', color: '#8a2a2a' },
    fear: { label: 'Страх', color: '#4a3a5a' },
    disappointment: { label: 'Разочарование', color: '#5a5550' }
};

const FAMILY_ACTIVE = '#3a6a9a';
const FAMILY_INACTIVE = '#9a8a72';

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
        const sideHTML = renderSideInfo(node);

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
                    ${feelingBlockHTML(fromN, edge.feelings.fromMood, edge.feelings.from)}
                    ${feelingBlockHTML(toN, edge.feelings.toMood, edge.feelings.to)}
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
                <div class="legend-item"><span class="legend-line" style="background:${FAMILY_ACTIVE}"></span>Общаются</div>
                <div class="legend-item"><span class="legend-line" style="background:${FAMILY_INACTIVE}"></span>Не общаются</div>
                <div class="legend-item"><span class="legend-line dashed" style="border-color:${FAMILY_ACTIVE}"></span>Псевдо-родство</div>
                <div class="legend-item"><span class="legend-line dashed-thick" style="border-color:${FAMILY_INACTIVE}"></span>Развод</div>
                <div class="legend-item"><span class="legend-arrow">↓</span>Родитель → ребёнок</div>
            </div>
        `;

        profile.innerHTML = `
            <div class="left">
                <img src="${node.image}" alt="${node.label}" onerror="this.style.display='none'">
            </div>
            <div class="right">
                <h1>${node.label}</h1>

                <div class="info-zone">
                    <div class="info-zone-main">
                        <div class="description">${node.description || ''}</div>

                        ${infoHTML ? `
                        <details class="block" open>
                            <summary>Основное</summary>
                            <div class="block-content">${infoHTML}</div>
                        </details>` : ''}
                    </div>

                    ${sideHTML}
                </div>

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
            if (!document.querySelector('.family-svg')) {
                initFamilyTree(data, id);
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


// ---------- ИНФО-ПЛАШКА (только текст, иконки переехали в сайдбар) ----------
function renderInfoPlate(node, labels) {
    const info = node.info || {};
    const tags = node.tags || [];

    const rowsHTML = Object.entries(info).map(([k, v]) => {
        const isObj = (typeof v === 'object' && v !== null);
        const text = isObj ? (v.text ?? '') : v;

        return `
            <div class="info-row">
                <span class="info-key">${k}</span>
                <span class="info-val">${text}</span>
            </div>
        `;
    }).join('');

    const tagsHTML = tags.length ? `
        <div class="info-tags">
            ${tags.map(t => `<span class="tag-chip active" style="cursor:default">${labels[t] || t}</span>`).join('')}
        </div>` : '';

    if (!rowsHTML && !tagsHTML) return '';
    return `<div class="info-rows">${rowsHTML}</div>${tagsHTML}`;
}

// ---------- САЙДБАР С ИКОНКАМИ ----------
function renderSideInfo(node) {
    const side = node.sideInfo || [];
    if (!side.length) return '';

    return `
        <aside class="info-side">
            ${side.map(card => {
        const icons = Array.isArray(card.icons) ? card.icons : [];
        if (!icons.length) return '';

        const iconsHTML = icons.map(ic => {
            const src = (typeof ic === 'string') ? ic : ic.src;
            const title = (typeof ic === 'string') ? '' : (ic.title || '');
            const label = (typeof ic === 'string') ? '' : (ic.label || '');
            return `
                        <figure class="info-card-item" title="${title}">
                            <img src="${src}" alt="${title}" class="info-card-icon"
                                 onerror="this.style.outline='2px solid red'; this.alt='?'; this.title='Не грузится: ${src}'">
                            ${label ? `<figcaption class="info-card-label">${label}</figcaption>` : ''}
                        </figure>
                    `;
        }).join('');

        return `
                    <div class="info-card">
                        ${card.title ? `<div class="info-card-title">${card.title}</div>` : ''}
                        <div class="info-card-icons">${iconsHTML}</div>
                    </div>
                `;
    }).join('')}
        </aside>
    `;
}


function feelingBlockHTML(person, mood, text) {
    const m = MOODS[mood] || MOODS.indifference;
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

function edgeRelationLabel(edge) {
    if (edge.subtype === 'parent') return 'Родитель / родственник';
    if (edge.subtype === 'sibling') return 'Родственники';
    if (edge.subtype === 'spouse') {
        if (edge.divorced) return 'Разведены';
        if (edge.pseudo) return 'Псевдо-родственники';
        return 'Супруги';
    }
    return 'Связь';
}

function initFamilyTree(data, selfId) {
    const container = document.getElementById('family-tree-section');
    if (!container) return;

    const NODE_D = 64, NODE_R = 32;
    const COUPLE_GAP = 24, SIBLING_GAP = 40, UNCLE_GAP = 40;
    const LEVEL_HEIGHT = 190, PADDING = 40;

    const familyEdges = data.edges.filter(e => e.type === 'family');

    const parents = familyEdges.filter(e => e.subtype === 'parent' && e.to === selfId).map(e => e.from);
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
                if (!allParents.includes(other) && other !== selfId && !uncles.find(u => u.id === other))
                    uncles.push({ id: other, viaParent: pid });
            }
        });
    });

    const siblings = familyEdges.filter(e => e.subtype === 'sibling' && (e.from === selfId || e.to === selfId))
        .map(e => e.from === selfId ? e.to : e.from);
    const selfSpouses = familyEdges.filter(e => e.subtype === 'spouse' && (e.from === selfId || e.to === selfId))
        .map(e => e.from === selfId ? e.to : e.from);
    const children = familyEdges.filter(e => e.subtype === 'parent' && e.from === selfId).map(e => e.to);

    if (allParents.length === 0 && siblings.length === 0 && children.length === 0 && selfSpouses.length === 0) {
        container.innerHTML = '<p style="color:var(--muted);padding:20px">Родственных связей нет.</p>';
        return;
    }

    const positions = {};
    const Y0 = 0, Y1 = LEVEL_HEIGHT, Y2 = LEVEL_HEIGHT * 2;

    if (parents.length === 2) {
        positions[parents[0]] = { x: -(NODE_D / 2 + COUPLE_GAP / 2), y: Y0 };
        positions[parents[1]] = { x: (NODE_D / 2 + COUPLE_GAP / 2), y: Y0 };
    } else if (parents.length === 1) {
        positions[parents[0]] = { x: 0, y: Y0 };
    }

    uncles.forEach(u => {
        const p = positions[u.viaParent];
        if (!p) return;
        const dir = p.x <= 0 ? -1 : 1;
        positions[u.id] = { x: p.x + dir * (NODE_D + UNCLE_GAP), y: Y0 };
    });

    positions[selfId] = { x: 0, y: Y1 };

    siblings.forEach((s, i) => {
        positions[s] = { x: -(i + 1) * (NODE_D + SIBLING_GAP), y: Y1 };
    });

    selfSpouses.forEach((sp, i) => {
        positions[sp] = { x: (i + 1) * (NODE_D + COUPLE_GAP), y: Y1 };
    });

    children.forEach((c, i) => {
        const offset = (i - (children.length - 1) / 2) * (NODE_D + SIBLING_GAP);
        positions[c] = { x: offset, y: Y2 };
    });

    let xMin = Infinity, xMax = -Infinity;
    Object.values(positions).forEach(p => {
        if (p.x - NODE_R < xMin) xMin = p.x - NODE_R;
        if (p.x + NODE_R > xMax) xMax = p.x + NODE_R;
    });
    const width = xMax - xMin + 2 * PADDING;
    const offsetX = -xMin + PADDING;
    Object.values(positions).forEach(p => {
        p.x += offsetX;
        p.y += PADDING + NODE_R;
    });

    const hasChildren = children.length > 0;
    const height = (hasChildren ? Y2 : Y1) + NODE_R * 2 + PADDING * 2 + 30;

    let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" class="family-svg">`;

    svg += `<defs>
        <marker id="ft-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="${FAMILY_ACTIVE}"/></marker>
        <marker id="ft-arrow-gray" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="${FAMILY_INACTIVE}"/></marker>`;

    Object.keys(positions).forEach(id => {
        const p = positions[id];
        svg += `<clipPath id="ft-clip-${id}"><circle cx="${p.x}" cy="${p.y}" r="${NODE_R}"/></clipPath>`;
    });
    svg += `</defs>`;

    if (parents.length === 2) {
        const sp = familyEdges.find(e => e.subtype === 'spouse' &&
            ((e.from === parents[0] && e.to === parents[1]) || (e.from === parents[1] && e.to === parents[0])));
        if (sp) {
            const p1 = positions[parents[0]], p2 = positions[parents[1]];
            const st = edgeStyle(sp);
            svg += `<line class="ft-edge" data-edge-id="${sp.id}" x1="${p1.x + NODE_R}" y1="${p1.y}" x2="${p2.x - NODE_R}" y2="${p2.y}" stroke="${st.color}" stroke-width="3" ${st.dash ? `stroke-dasharray="${st.dash}"` : ''}/>`;
        }
    }

    uncles.forEach(u => {
        const sib = familyEdges.find(e => e.subtype === 'sibling' &&
            ((e.from === u.id && e.to === u.viaParent) || (e.to === u.id && e.from === u.viaParent)));
        if (!sib) return;
        const pU = positions[u.id], pP = positions[u.viaParent];
        const st = edgeStyle(sib);
        const x1 = pU.x < pP.x ? pU.x + NODE_R : pU.x - NODE_R;
        const x2 = pU.x < pP.x ? pP.x - NODE_R : pP.x + NODE_R;
        svg += `<line class="ft-edge" data-edge-id="${sib.id}" x1="${x1}" y1="${pU.y}" x2="${x2}" y2="${pP.y}" stroke="${st.color}" stroke-width="2" ${st.dash ? `stroke-dasharray="${st.dash}"` : ''}/>`;
    });

    const allChildren = [selfId, ...siblings];
    if (allParents.length > 0 && allChildren.length > 0) {
        const parentXs = allParents.map(pid => positions[pid].x);
        const parentCenterX = (Math.min(...parentXs) + Math.max(...parentXs)) / 2;
        const y0 = positions[allParents[0]].y + NODE_R;
        const yBus = y0 + (Y1 - Y0 - NODE_R * 2) / 2;

        svg += `<line class="ft-bus" x1="${parentCenterX}" y1="${y0}" x2="${parentCenterX}" y2="${yBus}" stroke="${FAMILY_ACTIVE}" stroke-width="2"/>`;

        const childXs = allChildren.map(cid => positions[cid].x);
        svg += `<line class="ft-bus" x1="${Math.min(...childXs)}" y1="${yBus}" x2="${Math.max(...childXs)}" y2="${yBus}" stroke="${FAMILY_ACTIVE}" stroke-width="2"/>`;

        allChildren.forEach(cid => {
            const cp = positions[cid];
            const childTopY = cp.y - NODE_R;
            const ce = familyEdges.find(e => e.subtype === 'parent' && e.to === cid && allParents.includes(e.from));
            const st = ce ? edgeStyle(ce) : { color: FAMILY_ACTIVE, dash: null };
            const marker = st.color === FAMILY_ACTIVE ? 'url(#ft-arrow)' : 'url(#ft-arrow-gray)';

            svg += `<line class="ft-edge" data-child-id="${cid}" x1="${cp.x}" y1="${yBus}" x2="${cp.x}" y2="${childTopY}" stroke="${st.color}" stroke-width="2" marker-end="${marker}" ${st.dash ? `stroke-dasharray="${st.dash}"` : ''}/>`;
        });
    }

    siblings.forEach(sib => {
        const se = familyEdges.find(e => e.subtype === 'sibling' &&
            ((e.from === selfId && e.to === sib) || (e.to === selfId && e.from === sib)));
        if (!se) return;
        const pS = positions[selfId], pB = positions[sib];
        const st = edgeStyle(se);
        const x1 = pB.x < pS.x ? pB.x + NODE_R : pB.x - NODE_R;
        const x2 = pB.x < pS.x ? pS.x - NODE_R : pS.x + NODE_R;
        svg += `<line class="ft-edge" data-edge-id="${se.id}" x1="${x1}" y1="${pB.y}" x2="${x2}" y2="${pS.y}" stroke="${st.color}" stroke-width="2" ${st.dash ? `stroke-dasharray="${st.dash}"` : ''}/>`;
    });

    selfSpouses.forEach(sp => {
        const se = familyEdges.find(e => e.subtype === 'spouse' &&
            ((e.from === selfId && e.to === sp) || (e.to === selfId && e.from === sp)));
        if (!se) return;
        const pS = positions[selfId], pSp = positions[sp];
        const st = edgeStyle(se);
        svg += `<line class="ft-edge" data-edge-id="${se.id}" x1="${pS.x + NODE_R}" y1="${pS.y}" x2="${pSp.x - NODE_R}" y2="${pSp.y}" stroke="${st.color}" stroke-width="3" ${st.dash ? `stroke-dasharray="${st.dash}"` : ''}/>`;
    });

    if (children.length > 0) {
        const parentXs = [positions[selfId].x];
        if (selfSpouses.length > 0) parentXs.push(positions[selfSpouses[0]].x);
        const parentCenterX = (Math.min(...parentXs) + Math.max(...parentXs)) / 2;
        const y1 = positions[selfId].y + NODE_R;
        const yBus = y1 + (Y2 - Y1 - NODE_R * 2) / 2;

        svg += `<line class="ft-bus" x1="${parentCenterX}" y1="${y1}" x2="${parentCenterX}" y2="${yBus}" stroke="${FAMILY_ACTIVE}" stroke-width="2"/>`;

        const childXs = children.map(cid => positions[cid].x);
        svg += `<line class="ft-bus" x1="${Math.min(...childXs)}" y1="${yBus}" x2="${Math.max(...childXs)}" y2="${yBus}" stroke="${FAMILY_ACTIVE}" stroke-width="2"/>`;

        children.forEach(cid => {
            const ce = familyEdges.find(e => e.subtype === 'parent' && e.to === cid && e.from === selfId);
            const cp = positions[cid];
            const st = ce ? edgeStyle(ce) : { color: FAMILY_ACTIVE, dash: null };
            const marker = st.color === FAMILY_ACTIVE ? 'url(#ft-arrow)' : 'url(#ft-arrow-gray)';
            svg += `<line class="ft-edge" data-child-id="${cid}" x1="${cp.x}" y1="${yBus}" x2="${cp.x}" y2="${cp.y - NODE_R}" stroke="${st.color}" stroke-width="2" marker-end="${marker}" ${st.dash ? `stroke-dasharray="${st.dash}"` : ''}/>`;
        });
    }

    Object.keys(positions).forEach(pid => {
        const n = data.nodes.find(x => x.id === pid);
        if (!n) return;
        const p = positions[pid];
        const isSelf = pid === selfId;
        const bc = isSelf ? '#9b3a2f' : '#b8a687';
        const bw = isSelf ? 3 : 2;
        svg += `<g class="ft-node" data-id="${pid}">
            <image href="${n.image}" x="${p.x - NODE_R}" y="${p.y - NODE_R}" width="${NODE_D}" height="${NODE_D}" clip-path="url(#ft-clip-${pid})" preserveAspectRatio="xMidYMid slice"/>
            <circle cx="${p.x}" cy="${p.y}" r="${NODE_R}" fill="none" stroke="${bc}" stroke-width="${bw}"/>
            <text x="${p.x}" y="${p.y + NODE_R + 20}" text-anchor="middle"
                  fill="#1a1208" font-size="13"
                  font-family="Lora, Georgia, serif" font-weight="500"
                  paint-order="stroke" stroke="#faf6ea" stroke-width="3" stroke-linejoin="round">${n.label}</text>
        </g>`;
    });

    svg += `</svg>`;
    container.innerHTML = svg;

    const svgEl = container.querySelector('.family-svg');

    svgEl.addEventListener('click', e => {
        const nodeG = e.target.closest('.ft-node');
        if (nodeG) {
            const nodeId = nodeG.dataset.id;
            const n = data.nodes.find(x => x.id === nodeId);
            if (!n) return;

            if (nodeId === selfId) {
                treeShowPopup(`
                    <h3>${n.label} (вы)</h3>
                    <img src="${n.image}" alt="${n.label}" style="max-width:100%;border-radius:2px;border:4px solid #fdfaf0;box-shadow:0 2px 6px rgba(80,55,25,0.18);margin-bottom:10px">
                    <p>${n.description || ''}</p>
                `, e.clientX, e.clientY);
                return;
            }

            const directEdge = data.edges.find(ed => ed.type === 'family' &&
                ((ed.from === selfId && ed.to === nodeId) || (ed.from === nodeId && ed.to === selfId)));

            let relationText = '';
            let feelingsHTML = '';

            if (directEdge) {
                const isFrom = directEdge.from === nodeId;
                let rLbl = edgeRelationLabel(directEdge);
                if (directEdge.subtype === 'parent') rLbl = isFrom ? 'Родитель / родственник' : 'Ребёнок / родственник';

                relationText = `${n.label} — ${rLbl}${directEdge.contact === 'no' ? ' (не общаются)' : ''}`;

                if (directEdge.feelings) {
                    feelingsHTML = `
                        <div class="feelings">
                            ${feelingBlockHTML(n, directEdge.feelings.fromMood || 'indifference', directEdge.feelings.from)}
                            ${feelingBlockHTML(data.nodes.find(x => x.id === selfId), directEdge.feelings.toMood || 'indifference', directEdge.feelings.to)}
                        </div>`;
                }
            } else {
                const selfParents = data.edges.filter(ed => ed.subtype === 'parent' && ed.to === selfId).map(ed => ed.from);
                let uncleEdge = null;
                let parentName = '';

                for (const pid of selfParents) {
                    const sib = data.edges.find(ed => ed.type === 'family' && ed.subtype === 'sibling' &&
                        ((ed.from === nodeId && ed.to === pid) || (ed.to === nodeId && ed.from === pid)));
                    if (sib) {
                        uncleEdge = sib;
                        parentName = data.nodes.find(x => x.id === pid)?.label || 'родителя';
                        break;
                    }
                }

                if (uncleEdge) {
                    relationText = `${n.label} — Родственник (брат/сестра ${parentName})${uncleEdge.contact === 'no' ? ' • не общаются' : ''}`;
                    if (uncleEdge.feelings) {
                        const pNode = data.nodes.find(x => x.id === (uncleEdge.from === nodeId ? uncleEdge.to : uncleEdge.from));
                        feelingsHTML = `
                            <div class="feelings">
                                ${feelingBlockHTML(n, uncleEdge.feelings.fromMood || 'indifference', uncleEdge.feelings.from)}
                                ${feelingBlockHTML(pNode, uncleEdge.feelings.toMood || 'indifference', uncleEdge.feelings.to)}
                            </div>`;
                    }
                } else {
                    relationText = `${n.label} — Родственник`;
                }
            }

            const content = `
                <h3>${n.label}</h3>
                ${relationText ? `<div class="popup-relation">${relationText}</div>` : ''}
                <img src="${n.image}" alt="${n.label}" style="max-width:100%;border-radius:2px;border:4px solid #fdfaf0;box-shadow:0 2px 6px rgba(80,55,25,0.18);margin-bottom:10px">
                <p>${n.description || ''}</p>
                ${feelingsHTML}
                <a href="character.html?id=${encodeURIComponent(nodeId)}" class="popup-link" style="margin-top:12px;display:inline-block">Перейти в профиль →</a>
            `;
            treeShowPopup(content, e.clientX, e.clientY);
            return;
        }

        const edgeEl = e.target.closest('.ft-edge');
        if (edgeEl) {
            if (edgeEl.dataset.childId) {
                const childId = edgeEl.dataset.childId;
                const childN = data.nodes.find(x => x.id === childId);
                if (!childN) return;

                const parentEdges = data.edges.filter(ed => ed.subtype === 'parent' && ed.to === childId);
                const parentNodes = parentEdges.map(pe => data.nodes.find(x => x.id === pe.from)).filter(Boolean);

                let feelingsHTML = '';
                parentEdges.forEach(pe => {
                    const pNode = data.nodes.find(x => x.id === pe.from);
                    if (pe.feelings) {
                        feelingsHTML += `
                            <div style="margin-bottom:10px">
                                <div class="feeling-who" style="color:var(--muted);margin-bottom:4px">Чувства ${pNode.label} к ${childN.label}:</div>
                                ${feelingBlockHTML(pNode, pe.feelings.fromMood || 'indifference', pe.feelings.from)}
                            </div>`;
                    }
                });

                const names = parentNodes.map(n => n.label).join(' и ');
                const content = `
                    <h3>${names} → ${childN.label}</h3>
                    <div class="popup-relation">Родительские чувства</div>
                    ${feelingsHTML || '<p>Чувства не описаны.</p>'}
                `;
                treeShowPopup(content, e.clientX, e.clientY);
                return;
            }

            if (edgeEl.dataset.edgeId) {
                const edge = data.edges.find(x => x.id === edgeEl.dataset.edgeId);
                if (!edge) return;
                const fromN = data.nodes.find(n => n.id === edge.from);
                const toN = data.nodes.find(n => n.id === edge.to);
                if (!fromN || !toN) return;

                let relationFull = `${fromN.label} и ${toN.label} — ${edgeRelationLabel(edge)}`;
                if (edge.contact === 'no') relationFull += ' • не общаются';
                else if (edge.contact === 'yes') relationFull += ' • общаются';

                let feelingsHTML = '';
                if (edge.feelings) {
                    feelingsHTML = `
                        <div class="feelings">
                            ${feelingBlockHTML(fromN, edge.feelings.fromMood, edge.feelings.from)}
                            ${feelingBlockHTML(toN, edge.feelings.toMood, edge.feelings.to)}
                        </div>`;
                }

                const content = `<h3>${fromN.label} ↔ ${toN.label}</h3><div class="popup-relation">${relationFull}</div>${feelingsHTML}`;
                treeShowPopup(content, e.clientX, e.clientY);
                return;
            }
        }

        treeHidePopup();
    });
}

function edgeStyle(edge) {
    const active = edge.contact !== 'no';
    const color = active ? FAMILY_ACTIVE : FAMILY_INACTIVE;
    let dash = null;
    if (edge.pseudo) dash = '5 5';
    else if (edge.divorced) dash = '10 5';
    return { color, dash };
}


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
        else lbAuthor.textContent = `🎨 Автор: ${img.author}`;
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