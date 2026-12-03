const params = new URLSearchParams(window.location.search);
const id = params.get('id');

fetch('data.json')
    .then(r => r.json())
    .then(data => {
        const profile = document.getElementById('profile');
        const node = data.nodes.find(n => n.id === id);
        if (!node) {
            profile.innerHTML = '<p>Персонаж не найден. <a href="catalog.html">В каталог</a></p>';
            return;
        }
        document.title = node.label + ' — Граф Персонажей';

        const labels = data.tagLabels || {};

        // ---- СВЯЗИ ----
        const connections = data.edges.filter(e => e.from === id || e.to === id);

        // ---- РОДОСЛОВНАЯ ----
        const family = buildFamily(data, id);

        // ---- ГАЛЕРЕЯ ----
        const myEdgeIds = connections.map(e => e.id);
        const myImages = (data.gallery || []).filter(g =>
            (g.characters || []).includes(id) ||
            (g.edges || []).some(eid => myEdgeIds.includes(eid))
        );

        // Собираем HTML
        const tagsHTML = (node.tags || []).map(t =>
            `<span class="tag-chip active" style="cursor:default">${labels[t] || t}</span>`
        ).join(' ');

        const connectionsHTML = connections.map(edge => {
            const otherId = edge.from === id ? edge.to : edge.from;
            const other = data.nodes.find(n => n.id === otherId);
            const otherName = other ? other.label : otherId;
            // Картинки, привязанные именно к этой связи
            const edgeImages = (data.gallery || []).filter(g => (g.edges || []).includes(edge.id));
            const edgeGalleryHTML = edgeImages.length ? `
                <div class="edge-gallery">
                    ${edgeImages.map(img => `
                        <figure>
                            <img src="${img.src}" alt="${img.caption || ''}">
                            <figcaption>${img.caption || ''}</figcaption>
                        </figure>
                    `).join('')}
                </div>` : '';
            return `
                <div class="connection">
                    <div class="rel-label">
                        ${edge.label || 'Связь'} → <a href="character.html?id=${encodeURIComponent(otherId)}">${otherName}</a>
                    </div>
                    <div class="rel-desc">${edge.title || ''}</div>
                    ${edgeGalleryHTML}
                </div>
            `;
        }).join('') || '<p style="color:var(--muted)">Связи не найдены.</p>';

        const galleryHTML = myImages.length ? `
            <div class="gallery">
                ${myImages.map(img => `
                    <figure>
                        <img src="${img.src}" alt="${img.caption || ''}">
                        <figcaption>${img.caption || ''}</figcaption>
                    </figure>
                `).join('')}
            </div>
        ` : '<p style="color:var(--muted)">Картинок пока нет.</p>';

        profile.innerHTML = `
            <div class="left">
                <img src="${node.image}" alt="${node.label}" onerror="this.style.display='none'">
                <div style="margin-top:10px">${tagsHTML}</div>
            </div>
            <div class="right">
                <h1>${node.label}</h1>
                <div class="description">${node.description || ''}</div>

                <div class="family-section">
                    <h2>Родословная</h2>
                    ${renderFamily(family, data)}
                </div>

                <div class="connections">
                    <h2>Связи (${connections.length})</h2>
                    ${connectionsHTML}
                </div>

                <div class="gallery-section">
                    <h2>Галерея</h2>
                    ${galleryHTML}
                </div>
            </div>
        `;
    });

// ---------- ВСПОМОГАТЕЛЬНЫЕ ----------

function buildFamily(data, id) {
    const familyEdges = data.edges.filter(e => e.type === 'family');
    const parents = familyEdges
        .filter(e => e.to === id && e.subtype === 'parent')
        .map(e => e.from);
    const children = familyEdges
        .filter(e => e.from === id && e.subtype === 'parent')
        .map(e => e.to);
    const siblings = familyEdges
        .filter(e => e.subtype === 'sibling' && (e.from === id || e.to === id))
        .map(e => e.from === id ? e.to : e.from);
    const spouses = familyEdges
        .filter(e => e.subtype === 'spouse' && (e.from === id || e.to === id))
        .map(e => e.from === id ? e.to : e.from);

    // Дяди/тёти — siblings родителей
    const uncles = [];
    parents.forEach(pid => {
        familyEdges.forEach(e => {
            if (e.subtype === 'sibling' && (e.from === pid || e.to === pid)) {
                const other = e.from === pid ? e.to : e.from;
                if (other !== id && !uncles.includes(other)) uncles.push(other);
            }
        });
    });

    return { parents, children, siblings, spouses, uncles };
}

function miniCard(data, personId) {
    const p = data.nodes.find(n => n.id === personId);
    if (!p) return '';
    return `
        <a href="character.html?id=${encodeURIComponent(p.id)}" class="family-card">
            <img src="${p.image}" alt="${p.label}" onerror="this.style.opacity=0.2">
            <span>${p.label}</span>
        </a>
    `;
}

function renderFamily(family, data) {
    const row = (title, ids) => ids.length ? `
        <div class="family-row">
            <div class="family-row-title">${title}</div>
            <div class="family-row-cards">${ids.map(i => miniCard(data, i)).join('')}</div>
        </div>` : '';

    const html = [
        row('Родители', family.parents),
        row('Дяди и тёти', family.uncles),
        row('Супруг(а)', family.spouses),
        row('Братья и сёстры', family.siblings),
        row('Дети', family.children)
    ].join('');

    return html || '<p style="color:var(--muted)">Родственные связи не заданы.</p>';
}
