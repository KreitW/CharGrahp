fetch('data.json')
    .then(r => r.json())
    .then(data => {
        const list = document.getElementById('list');
        list.innerHTML = '';
        data.nodes.forEach(node => {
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
    });
