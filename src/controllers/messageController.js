const db = require('../utils/db');
const { v4: uuidv4 } = require('uuid');

class MessageController {
  static getMessages(req, res) {
    const { chatId } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    db.all(`
      SELECT 
        m.id, m.chat_id, m.user_id, m.text, m.created_at,
        u.name as user_name
      FROM messages m
      JOIN users u ON m.user_id = u.id
      WHERE m.chat_id = ?
      ORDER BY m.created_at DESC
      LIMIT ? OFFSET ?
    `, [chatId, parseInt(limit), parseInt(offset)], (err, messages) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json((messages || []).reverse());
    });
  }

  static createMessage(req, res) {
    const { chatId } = req.params;
    const { userId, text } = req.body;

    if (!userId || !text || text.trim().length === 0) {
      return res.status(400).json({ error: 'userId и текст обязательны' });
    }

    const messageId = uuidv4();

    db.run(
      'INSERT INTO messages (id, chat_id, user_id, text) VALUES (?, ?, ?, ?)',
      [messageId, chatId, userId, text],
      function(err) {
        if (err) {
          res.status(500).json({ error: err.message });
          return;
        }

        // Получаем созданное сообщение
        db.get(`
          SELECT 
            m.id, m.chat_id, m.user_id, m.text, m.created_at,
            u.name as user_name
          FROM messages m
          JOIN users u ON m.user_id = u.id
          WHERE m.id = ?
        `, [messageId], (err2, message) => {
          if (err2) {
            res.status(500).json({ error: err2.message });
            return;
          }

          res.status(201).json(message);
        });
      }
    );
  }
}

module.exports = MessageController;
