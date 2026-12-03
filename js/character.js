const params = new URLSearchParams(window.location.search);
const id = params.get('id');

let allGalleryData = [];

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

        // ---- связи ----
        const connections = data.edges.filter(e => e.from === id || e.to === id);

        // ---- родословная ----
        const family = buildFamily(data, id);

        // ---- галерея ----
        const myEdgeIds = connections.map(e => e.id);
        const myImages = allGalleryData.filter(g =>
            (g.characters || []).includes(id) ||
            (g.edges || []).some(eid => myEdgeIds.includes(eid))
        );

        // ---- плашка "Основное" ----
        const infoHTML = renderInfoPlate(node, labels);

        // ---- связи ----
        const connectionsHTML = connections.map(edge => {
            const otherId = edge.from === id ? edge.to : edge.from;
            const other = data.nodes.find(n => n.id === otherId);
            const otherName = other ? other.label : otherId;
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
                <div class="connection">
                    <div class="rel-label">
                        ${edge.label || 'Связь'} → <a href="character.html?id=${encodeURIComponent(otherId)}">${otherName}</a>
                    </div>
                    <div class="rel-desc">${edge.title || ''}</div>
                    ${edgeGalleryHTML}
                </div>
            `;
        }).join('') || '<p style="color:var(--muted)">Связи не найдены.</p>';

        // ---- галерея ----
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

        // ---- собираем всё ----
        profile.innerHTML = `
            <div class="left">
                <img src="${node.image}" alt="${node.label}" onerror="this.style.display='none'">
            </div>
            <div class="right">
                <h1>${node.label}</h1>
                <div class="description">${node.description || ''}</div>

                ${infoHTML}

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

        // ---- клики по галерее ----
        document.querySelectorAll('[data-gid]').forEach(el => {
            el.addEventListener('click', () => {
                const img = allGalleryData.find(g => g.id === el.dataset.gid);
                if (img) openLightbox(img);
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


// ---------- РОДОСЛОВНАЯ ----------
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

    // Имя файла для скачивания
    const ext = (img.src.split('.').pop() || 'jpg').split('?')[0];
    const safeName = (img.caption || 'image').replace(/[^\wа-яёА-ЯЁ]+/g, '_');
    lbDownload.href = img.src;
    lbDownload.download = `${safeName}.${ext}`;

    lb.classList.add('open');
}

function closeLightbox() {
    document.getElementById('lightbox').classList.remove('open');
}

// Закрытие: крестик, ESC, клик по фону
document.getElementById('lightbox').addEventListener('click', e => {
    if (e.target.id === 'lightbox' ||
        e.target.classList.contains('lightbox-close')) {
        closeLightbox();
    }
});

document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeLightbox();
});
