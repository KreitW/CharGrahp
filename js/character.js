const params = new URLSearchParams(window.location.search);
const id = params.get('id');

fetch('data.json')
    .then(r => r.json())
    .then(data => {
        const profile = document.getElementById('profile');
        const node = data.nodes.find(n => n.id === id);

        if (!node) {
            profile.innerHTML = '<p>Персонаж не найден. <a href="catalog.html">Вернуться в каталог</a></p>';
            return;
        }

        document.title = node.label + ' — Граф Персонажей';

        // Находим все связи, где персонаж участвует
        const connections = data.edges.filter(e => e.from === id || e.to === id);

        const connectionsHTML = connections.map(edge => {
            const otherId = edge.from === id ? edge.to : edge.from;
            const other = data.nodes.find(n => n.id === otherId);
            const otherName = other ? other.label : otherId;
            return `
                <div class="connection">
                    <div class="rel-label">
                        ${edge.label || 'Связь'} → <a href="character.html?id=${encodeURIComponent(otherId)}">${otherName}</a>
                    </div>
                    <div class="rel-desc">${edge.title || ''}</div>
                </div>
            `;
        }).join('') || '<p style="color:var(--muted)">Связи не найдены.</p>';

        profile.innerHTML = `
            <div class="left">
                <img src="${node.image}" alt="${node.label}" onerror="this.style.display='none'">
            </div>
            <div class="right">
                <h1>${node.label}</h1>
                <div class="description">${node.description || ''}</div>
                <div class="connections">
                    <h2>Связи (${connections.length})</h2>
                    ${connectionsHTML}
                </div>
            </div>
        `;
    });
