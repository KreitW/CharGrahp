let allNodes = [];
let selectedTags = new Set();

fetch('data.json')
    .then(r => r.json())
    .then(data => {
        allNodes = data.nodes;
        const labels = data.tagLabels || {};

        // Собираем все уникальные теги
        const allTags = new Set();
        allNodes.forEach(n => (n.tags || []).forEach(t => allTags.add(t)));

        // Строим чипы фильтров
        const filtersBox = document.getElementById('tag-filters');
        allTags.forEach(tag => {
            const chip = document.createElement('button');
            chip.className = 'tag-chip';
            chip.dataset.tag = tag;
            chip.textContent = labels[tag] || tag;
            chip.addEventListener('click', () => {
                if (selectedTags.has(tag)) {
                    selectedTags.delete(tag);
                    chip.classList.remove('active');
                } else {
                    selectedTags.add(tag);
                    chip.classList.add('active');
                }
                render();
            });
            filtersBox.appendChild(chip);
        });

        // Поиск
        document.getElementById('search').addEventListener('input', render);

        // Сброс
        document.getElementById('clear-filters').addEventListener('click', () => {
            document.getElementById('search').value = '';
            selectedTags.clear();
            document.querySelectorAll('.tag-chip.active').forEach(c => c.classList.remove('active'));
            render();
        });

        render();
    });

function render() {
    const q = document.getElementById('search').value.trim().toLowerCase();
    const list = document.getElementById('list');
    list.innerHTML = '';

    const filtered = allNodes.filter(node => {
        // Поиск по имени
        if (q && !node.label.toLowerCase().includes(q)) return false;
        // Все выбранные теги должны быть у персонажа (AND)
        if (selectedTags.size > 0) {
            const nodeTags = node.tags || [];
            for (const t of selectedTags) {
                if (!nodeTags.includes(t)) return false;
            }
        }
        return true;
    });

    if (filtered.length === 0) {
        list.innerHTML = '<p style="color:var(--muted)">Ничего не найдено.</p>';
        return;
    }

    filtered.forEach(node => {
        const shortDesc = (node.description || '').slice(0, 120);
        const ellipsis = (node.description || '').length > 120 ? '…' : '';
        const row = document.createElement('div');
        row.className = 'character-row';
        row.innerHTML = `
            <img src="${node.image}" alt="${node.label}" onerror="this.style.opacity=0.2">
            <div class="info">
                <h3>${node.label}</h3>
                <p>${shortDesc}${ellipsis}</p>
            </div>
        `;
        row.addEventListener('click', () => {
            window.location.href = `character.html?id=${encodeURIComponent(node.id)}`;
        });
        list.appendChild(row);
    });
}
