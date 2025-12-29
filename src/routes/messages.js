const express = require('express');
const MessageController = require('../controllers/messageController');

const router = express.Router({ mergeParams: true });

router.get('/:chatId/messages', MessageController.getMessages);
router.post('/:chatId/messages', MessageController.createMessage);

module.exports = router;
