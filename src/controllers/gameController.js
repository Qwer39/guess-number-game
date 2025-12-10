// Хранилище активных игр
const games = new Map();
let gameIdCounter = 1;

// Создание новой игры (сервер начинает угадывать)
exports.createGame = (req, res) => {
  try {
    const { min = 1, max = 100 } = req.body;
    
    if (min >= max) {
      return res.status(400).json({ 
        error: 'Минимальное значение должно быть меньше максимального' 
      });
    }

    const gameId = gameIdCounter++;
    
    // Рассчитываем максимальное число попыток по формуле бинарного поиска
    const rangeSize = max - min + 1;
    const maxPossibleAttempts = Math.ceil(Math.log2(rangeSize));
    
    // Первое предположение — середина диапазона
    const firstGuess = Math.floor((min + max) / 2);
    
    const game = {
      id: gameId,
      userNumber: null, // Число, которое загадал пользователь (нам неизвестно)
      min: parseInt(min),
      max: parseInt(max),
      currentGuess: firstGuess,
      attempts: 1,
      maxPossibleAttempts: maxPossibleAttempts,
      isFinished: false,
      isGuessed: false,
      history: [{
        guess: firstGuess,
        response: null,
        attemptNumber: 1
      }],
      lastAction: 'start',
      createdAt: new Date().toISOString()
    };
    
    games.set(gameId, game);
    
    res.status(201).json({
      message: 'Игра началась! Я буду угадывать ваше число с помощью бинарного поиска.',
      gameId: gameId,
      range: `${min}-${max}`,
      maxPossibleAttempts: maxPossibleAttempts,
      myFirstGuess: firstGuess,
      question: `Ваше число ${firstGuess}? (ответьте: more, less или correct)`
    });
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при создании игры' });
  }
};

// Отправка ответа пользователя (more/less/correct)
exports.processFeedback = (req, res) => {
  try {
    const gameId = parseInt(req.params.id);
    const { feedback } = req.body; // 'more', 'less', 'correct'
    
    if (!games.has(gameId)) {
      return res.status(404).json({ error: 'Игра не найдена' });
    }
    
    const game = games.get(gameId);
    
    if (game.isFinished) {
      return res.status(400).json({ 
        error: 'Игра уже завершена', 
        guessedNumber: game.currentGuess 
      });
    }
    
    // Валидация ответа
    const validFeedbacks = ['more', 'less', 'correct'];
    if (!validFeedbacks.includes(feedback)) {
      return res.status(400).json({ 
        error: 'Неверный ответ. Используйте: more, less или correct' 
      });
    }
    
    // Обновляем историю последней попытки
    const lastAttempt = game.history[game.history.length - 1];
    lastAttempt.response = feedback;
    
    // Если угадал
    if (feedback === 'correct') {
      game.isFinished = true;
      game.isGuessed = true;
      game.userNumber = game.currentGuess;
      
      games.set(gameId, game);
      
      return res.json({
        result: `🎉 Ура! Я угадал ваше число ${game.currentGuess} за ${game.attempts} попыток!`,
        attempts: game.attempts,
        isFinished: true,
        history: game.history
      });
    }
    
    // Если не угадал — обновляем границы и делаем новое предположение
    if (feedback === 'more') {
      // Число больше текущей догадки
      game.min = game.currentGuess + 1;
      game.lastAction = 'more';
    } else if (feedback === 'less') {
      // Число меньше текущей догадки
      game.max = game.currentGuess - 1;
      game.lastAction = 'less';
    }
    
    // Проверяем, не противоречат ли новые границы
    if (game.min > game.max) {
      game.isFinished = true;
      games.set(gameId, game);
      return res.json({
        result: 'Что-то пошло не так... Вы противоречите себе! 😉',
        isFinished: true,
        history: game.history
      });
    }
    
    // Делаем новое предположение (середина нового диапазона)
    game.currentGuess = Math.floor((game.min + game.max) / 2);
    game.attempts++;
    
    // Фиксируем новую попытку в истории
    game.history.push({
      guess: game.currentGuess,
      response: null,
      attemptNumber: game.attempts
    });
    
    // Проверяем, не исчерпаны ли попытки
    if (game.attempts >= game.maxPossibleAttempts + 3) { // +3 как запас
      game.isFinished = true;
      games.set(gameId, game);
      return res.json({
        result: `Я сдаюсь! Не смог угадать за ${game.attempts} попыток. Ваше число между ${game.min} и ${game.max}`,
        isFinished: true,
        remainingRange: `${game.min}-${game.max}`,
        history: game.history
      });
    }
    
    // Сохраняем обновленную игру
    games.set(gameId, game);
    
    // Формируем следующий вопрос
    res.json({
      question: `Попытка ${game.attempts}. Ваше число ${game.currentGuess}?`,
      myGuess: game.currentGuess,
      attempts: game.attempts,
      remainingRange: `${game.min}-${game.max}`,
      isFinished: false,
      lastFeedback: feedback,
      hint: `(Диапазон поиска сужен до: ${game.min}-${game.max})`
    });
    
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Ошибка при обработке ответа' });
  }
};

// Получение текущего состояния игры
exports.getGameState = (req, res) => {
  try {
    const gameId = parseInt(req.params.id);
    
    if (!games.has(gameId)) {
      return res.status(404).json({ error: 'Игра не найдена' });
    }
    
    const game = games.get(gameId);
    
    res.json({
      gameId: game.id,
      range: `${game.min}-${game.max}`,
      currentGuess: game.currentGuess,
      attempts: game.attempts,
      maxPossibleAttempts: game.maxPossibleAttempts,
      isFinished: game.isFinished,
      isGuessed: game.isGuessed,
      history: game.history,
      lastAction: game.lastAction
    });
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при получении состояния игры' });
  }
};

// Получение статистики по всем играм
exports.getStats = (req, res) => {
  try {
    const allGames = Array.from(games.values());
    const finishedGames = allGames.filter(game => game.isFinished);
    
    const stats = {
      totalGames: allGames.length,
      activeGames: allGames.filter(game => !game.isFinished).length,
      finishedGames: finishedGames.length,
      guessedSuccessfully: finishedGames.filter(game => game.isGuessed).length,
      averageAttempts: finishedGames.length > 0 
        ? (finishedGames.reduce((sum, game) => sum + game.attempts, 0) / finishedGames.length).toFixed(2)
        : 0,
      algorithmEfficiency: finishedGames.length > 0 
        ? (finishedGames.filter(game => game.attempts <= game.maxPossibleAttempts).length / finishedGames.length * 100).toFixed(1)
        : 0
    };
    
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при получении статистики' });
  }
};