// Загружаем данные из JSON-файла
fetch('data.json')
    .then(response => response.json())
    .then(data => {
        // Преобразуем данные для vis-network
        const nodes = new vis.DataSet(data.nodes.map(node => ({
            ...node,
            shape: 'image', // Используем картинку как форму узла
            image: node.image, // Путь к картинке
            size: 30 // Размер узла
        })));

        const edges = new vis.DataSet(data.edges);

        const container = document.getElementById('network-container');
        const graphData = { nodes: nodes, edges: edges };
        const options = {
            // Опции для "плавающей доски"
            physics: {
                enabled: true,
                barnesHut: { gravitationalConstant: -3000, springLength: 150 }
            },
            // Настройки взаимодействия
            interaction: { hover: true, dragNodes: true, dragView: true, zoomView: true }
        };

        const network = new vis.Network(container, graphData, options);

        const infoPanel = document.getElementById('info-panel');

        // Обработчик клика по узлу (персонажу)
        network.on("click", function (params) {
            if (params.nodes.length > 0) {
                const nodeId = params.nodes[0];
                const node = nodes.get(nodeId);
                // Выводим информацию о персонаже в панель
                infoPanel.innerHTML = `
                    <h3>${node.label}</h3>
                    <img src="${node.image}" style="max-width: 150px; border-radius: 8px;">
                    <p>${node.description}</p>
                `;
                // Здесь можно добавить логику для "затемнения" остальных узлов
                // highlightNodeAndConnections(network, nodes, edges, nodeId);
            }
        });

        // Обработчик клика по связи (линии)
        network.on("click", function (params) {
            if (params.edges.length > 0) {
                const edgeId = params.edges[0];
                const edge = edges.get(edgeId);
                // Выводим информацию о связи
                infoPanel.innerHTML = `
                    <h3>Связь: ${edge.label || 'Без названия'}</h3>
                    <p>${edge.title || 'Описание отношений не добавлено.'}</p>
                `;
                // Здесь можно добавить логику для "затемнения" всех, кроме этих двух персонажей
                // highlightEdgeAndNodes(network, nodes, edgeId);
            }
        });
    })
    .catch(error => console.error('Ошибка загрузки данных:', error));
