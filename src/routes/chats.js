const express = require('express');
const ChatController = require('../controllers/chatController');

const router = express.Router();

router.get('/', ChatController.getUserChats);
router.post('/group', ChatController.createGroupChat);
router.post('/private', ChatController.getOrCreatePrivateChat);
router.get('/:chatId', ChatController.getChatInfo);

module.exports = router;
