const express = require('express');
const router = express.Router();
const gameController = require('../controllers/gameController');

// Создание новой игры (сервер начинает угадывать)
router.post('/', gameController.createGame);

// Отправка ответа пользователя (more/less/correct)
router.post('/:id/feedback', gameController.processFeedback);

// Получение состояния игры
router.get('/:id', gameController.getGameState);

// Получение статистики
router.get('/stats/all', gameController.getStats);

module.exports = router;