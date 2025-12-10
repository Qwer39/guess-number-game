document.addEventListener('DOMContentLoaded', function() {
    // Элементы DOM
    const setupSection = document.getElementById('setup-section');
    const gameSection = document.getElementById('game-section');
    const statsSection = document.getElementById('stats-section');
    
    const startGameBtn = document.getElementById('start-game');
    const feedbackLessBtn = document.getElementById('feedback-less');
    const feedbackCorrectBtn = document.getElementById('feedback-correct');
    const feedbackMoreBtn = document.getElementById('feedback-more');
    const restartGameBtn = document.getElementById('restart-game');
    const viewStatsBtn = document.getElementById('view-stats');
    const backToGameBtn = document.getElementById('back-to-game');
    
    const minRangeInput = document.getElementById('min-range');
    const maxRangeInput = document.getElementById('max-range');
    const rangePreview = document.getElementById('range-preview');
    const maxAttemptsPreview = document.getElementById('max-attempts-preview');
    
    const gameRange = document.getElementById('game-range');
    const attemptCount = document.getElementById('attempt-count');
    const maxAttemptsDisplay = document.getElementById('max-attempts-display');
    const currentGameId = document.getElementById('current-game-id');
    const currentRange = document.getElementById('current-range');
    const currentGuess = document.getElementById('current-guess');
    const guessQuestion = document.getElementById('guess-question');
    const historyContainer = document.getElementById('history');
    
    const statsContent = document.getElementById('stats-content');
    
    // Текущее состояние
    let currentGame = null;
    
    // Обновление предпросмотра диапазона
    function updateRangePreview() {
        const min = parseInt(minRangeInput.value);
        const max = parseInt(maxRangeInput.value);
        
        rangePreview.textContent = `${min}-${max}`;
        
        // Рассчитываем максимальное число попыток по формуле бинарного поиска
        if (min < max) {
            const rangeSize = max - min + 1;
            const maxAttempts = Math.ceil(Math.log2(rangeSize));
            maxAttemptsPreview.textContent = maxAttempts;
        }
    }
    
    minRangeInput.addEventListener('input', updateRangePreview);
    maxRangeInput.addEventListener('input', updateRangePreview);
    
    // Инициализация предпросмотра
    updateRangePreview();
    
    // Создание новой игры (сервер начинает угадывать)
    async function createNewGame() {
        const min = parseInt(minRangeInput.value);
        const max = parseInt(maxRangeInput.value);
        
        if (min >= max) {
            alert('Минимальное число должно быть меньше максимального');
            return;
        }
        
        const gameData = { min, max };
        
        try {
            const response = await fetch('/api/game', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(gameData)
            });
            
            const data = await response.json();
            
            if (response.ok) {
                currentGame = data;
                currentGameId.textContent = currentGame.gameId;
                gameRange.textContent = currentGame.range;
                maxAttemptsDisplay.textContent = currentGame.maxPossibleAttempts;
                attemptCount.textContent = '1';
                currentRange.textContent = currentGame.range;
                currentGuess.textContent = currentGame.myFirstGuess;
                guessQuestion.textContent = currentGame.question;
                
                // Очистка истории
                historyContainer.innerHTML = '';
                
                // Добавление первой попытки в историю
                addHistoryItem(
                    currentGame.myFirstGuess,
                    'Первая попытка',
                    1,
                    'start'
                );
                
                // Переключение на игровой экран
                setupSection.style.display = 'none';
                gameSection.style.display = 'block';
                statsSection.style.display = 'none';
            } else {
                alert(`Ошибка: ${data.error}`);
            }
        } catch (error) {
            console.error('Ошибка при создании игры:', error);
            alert('Не удалось создать игру. Проверьте подключение к серверу.');
        }
    }
    
    // Отправка ответа пользователя
    async function sendFeedback(feedback) {
        if (!currentGame) return;
        
        try {
            const response = await fetch(`/api/game/${currentGame.gameId}/feedback`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ feedback })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                // Обновление состояния
                attemptCount.textContent = data.attempts || currentGame.attempts;
                
                // Добавление в историю
                const lastItem = document.querySelector('.history-item:first-child');
                if (lastItem) {
                    const feedbackText = 
                        feedback === 'more' ? 'Больше' : 
                        feedback === 'less' ? 'Меньше' : 'Угадал!';
                    lastItem.querySelector('.history-feedback').textContent = 
                        `Ваш ответ: ${feedbackText}`;
                }
                
                // Если игра завершена
                if (data.isFinished) {
                    addHistoryMessage(data.result, 
                        data.isGuessed ? 'success' : 'error');
                    
                    // Блокировка кнопок
                    feedbackLessBtn.disabled = true;
                    feedbackCorrectBtn.disabled = true;
                    feedbackMoreBtn.disabled = true;
                } else {
                    // Обновление текущего предположения
                    currentGuess.textContent = data.myGuess;
                    guessQuestion.textContent = data.question;
                    currentRange.textContent = data.remainingRange;
                    
                    // Добавление новой попытки в историю
                    addHistoryItem(
                        data.myGuess,
                        `Попытка ${data.attempts}`,
                        data.attempts,
                        'guess'
                    );
                }
            } else {
                alert(`Ошибка: ${data.error}`);
            }
        } catch (error) {
            console.error('Ошибка при отправке ответа:', error);
            alert('Не удалось отправить ответ. Проверьте подключение к серверу.');
        }
    }
    
    // Добавление элемента в историю
    function addHistoryItem(guess, label, attemptNumber, type = 'guess') {
        const historyItem = document.createElement('div');
        historyItem.className = `history-item ${type}`;
        
        const feedbackSpan = type === 'start' 
            ? '<span class="history-feedback">Ожидаю ответа...</span>' 
            : '<span class="history-feedback"></span>';
        
        historyItem.innerHTML = `
            <div class="history-item-header">
                <span>${label}</span>
                <span>Число: <strong>${guess}</strong></span>
            </div>
            ${feedbackSpan}
        `;
        
        historyContainer.prepend(historyItem);
    }
    
    // Добавление сообщения в историю
    function addHistoryMessage(message, type = 'info') {
        const messageElement = document.createElement('div');
        messageElement.className = `message ${type}`;
        messageElement.textContent = message;
        
        historyContainer.prepend(messageElement);
    }
    
    // Получение статистики
    async function getStats() {
        try {
            const response = await fetch('/api/game/stats/all');
            const data = await response.json();
            
            if (response.ok) {
                displayStats(data);
            } else {
                statsContent.innerHTML = `<p class="error">Ошибка: ${data.error}</p>`;
            }
        } catch (error) {
            console.error('Ошибка при получении статистики:', error);
            statsContent.innerHTML = '<p class="error">Не удалось загрузить статистику</p>';
        }
    }
    
    // Отображение статистики
    function displayStats(stats) {
        statsContent.innerHTML = `
            <div class="stat-item">
                <span>Всего игр:</span>
                <strong>${stats.totalGames}</strong>
            </div>
            <div class="stat-item">
                <span>Активных игр:</span>
                <strong>${stats.activeGames}</strong>
            </div>
            <div class="stat-item">
                <span>Завершенных игр:</span>
                <strong>${stats.finishedGames}</strong>
            </div>
            <div class="stat-item">
                <span>Угадано успешно:</span>
                <strong>${stats.guessedSuccessfully}</strong>
            </div>
            <div class="stat-item">
                <span>Среднее число попыток:</span>
                <strong>${stats.averageAttempts}</strong>
            </div>
            <div class="stat-item">
                <span>Эффективность алгоритма:</span>
                <strong>${stats.algorithmEfficiency}%</strong>
            </div>
        `;
    }
    
    // Переключение на экран статистики
    function showStats() {
        getStats();
        gameSection.style.display = 'none';
        statsSection.style.display = 'block';
    }
    
    // Переключение на игровой экран
    function showGame() {
        statsSection.style.display = 'none';
        gameSection.style.display = 'block';
    }
    
    // Сброс игры
    function resetGame() {
        currentGame = null;
        feedbackLessBtn.disabled = false;
        feedbackCorrectBtn.disabled = false;
        feedbackMoreBtn.disabled = false;
        
        gameSection.style.display = 'none';
        statsSection.style.display = 'none';
        setupSection.style.display = 'block';
    }
    
    // Обработчики событий
    startGameBtn.addEventListener('click', createNewGame);
    
    feedbackLessBtn.addEventListener('click', () => sendFeedback('less'));
    feedbackCorrectBtn.addEventListener('click', () => sendFeedback('correct'));
    feedbackMoreBtn.addEventListener('click', () => sendFeedback('more'));
    
    restartGameBtn.addEventListener('click', resetGame);
    viewStatsBtn.addEventListener('click', showStats);
    backToGameBtn.addEventListener('click', showGame);
    
    // Горячие клавиши
    document.addEventListener('keydown', (e) => {
        if (!currentGame) return;
        
        switch(e.key) {
            case 'ArrowDown':
            case '1':
                sendFeedback('less');
                break;
            case 'Enter':
            case '2':
                sendFeedback('correct');
                break;
            case 'ArrowUp':
            case '3':
                sendFeedback('more');
                break;
        }
    });
});