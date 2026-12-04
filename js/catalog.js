/* ==========================================================
   КАТАЛОГ ПЕРСОНАЖЕЙ
   ==========================================================
   Файл отвечает за:
   1. Загрузку data.json
   2. Построение кнопок-фильтров по тегам (из data.tagLabels)
   3. Фильтрацию: поиск по имени + теги (все выбранные теги должны совпасть)
   4. Отрисовку карточек списка и переход на страницу персонажа

   ГДЕ ЧТО МЕНЯТЬ:
   - Сколько символов показывать в карточке -> cutLength (сейчас 120)
   - Фильтр по тегам работает как И (нужны все выбранные теги).
     Чтобы было ИЛИ, поменяй условие в render() на 'some'
   ========================================================== */

/* Все узлы из data.json — кэш, по нему фильтруем */
let allNodes = [];
/* Теги, по которым сейчас идёт фильтрация */
let selectedTags = new Set();

fetch('data.json')
    .then(r => r.json())
    .then(data => {
        allNodes = data.nodes;
        const labels = data.tagLabels || {};

        /* Собираем все уникальные теги, встречающиеся у персонажей */
        const allTags = new Set();
        allNodes.forEach(n => (n.tags || []).forEach(t => allTags.add(t)));

        /* Создаём кнопки-чипы фильтров */
        const filtersBox = document.getElementById('tag-filters');
        allTags.forEach(tag => {
            const chip = document.createElement('button');
            chip.className = 'tag-chip';
            chip.dataset.tag = tag;
            /* Подпись тега берётся из data.tagLabels, иначе — сам тег */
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

        /* Поиск по имени -> перерисовка списка */
        document.getElementById('search').addEventListener('input', render);

        /* Кнопка «Сбросить» -> чистим поиск и фильтры */
        document.getElementById('clear-filters').addEventListener('click', () => {
            document.getElementById('search').value = '';
            selectedTags.clear();
            document.querySelectorAll('.tag-chip.active')
                .forEach(c => c.classList.remove('active'));
            render();
        });

        render();
    });

/* Перерисовывает список по текущему поиску и выбранным тегам.
   Длина обрезаемого описания — cutLength символов. */
const cutLength = 120;

function render() {
    const q = document.getElementById('search').value.trim().toLowerCase();
    const list = document.getElementById('list');
    list.innerHTML = '';

    /* Фильтруем: по имени И по всем выбранным тегам */
    const filtered = allNodes.filter(node => {
        if (q && !node.label.toLowerCase().includes(q)) return false;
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
        const shortDesc = (node.description || '').slice(0, cutLength);
        const ellipsis = (node.description || '').length > cutLength ? '…' : '';

        /* Карточка персонажа в списке */
        const row = document.createElement('div');
        row.className = 'character-row';
        row.innerHTML = `
            <img src="${node.image}" alt="${node.label}" onerror="this.style.opacity=0.2">
            <div class="info">
                <h3>${node.label}</h3>
                <p>${shortDesc}${ellipsis}</p>
            </div>
        `;
        /* Клик по карточке -> страница персонажа с его id в адресе */
        row.addEventListener('click', () => {
            window.location.href = `character.html?id=${encodeURIComponent(node.id)}`;
        });
        list.appendChild(row);
    });
}
