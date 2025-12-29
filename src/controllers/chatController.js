const db = require('../utils/db');
const { v4: uuidv4 } = require('uuid');

class ChatController {


  // Получить чаты пользователя
  static getUserChats(req, res) {
    try {
      const { userId } = req.query;
      if (!userId) return res.status(400).json({ error: 'userId обязателен' });

      db.all(`
        SELECT 
          c.id, c.title, c.is_group, c.created_at,
          (SELECT COUNT(*) FROM chat_users WHERE chat_id = c.id) as member_count,
          (SELECT m.text FROM messages m WHERE m.chat_id = c.id ORDER BY m.created_at DESC LIMIT 1) as last_message,
          (SELECT m.created_at FROM messages m WHERE m.chat_id = c.id ORDER BY m.created_at DESC LIMIT 1) as last_message_time,
          (SELECT u.name FROM users u JOIN messages m ON u.id = m.user_id WHERE m.chat_id = c.id ORDER BY m.created_at DESC LIMIT 1) as last_message_sender
        FROM chats c
        JOIN chat_users cu ON c.id = cu.chat_id
        WHERE cu.user_id = ?
        GROUP BY c.id
        ORDER BY 
          COALESCE(last_message_time, c.created_at) DESC
      `, [userId], (err, chats) => {
        if (err) throw err;
        res.json(chats);
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }


  // Создать групповой чат
  static createGroupChat(req, res) {
    const { title, memberIds } = req.body;

    if (!title || !memberIds || memberIds.length === 0) {
      return res.status(400).json({ error: 'Название и члены обязательны' });
    }

    const chatId = require('uuid').v4();

    db.run('INSERT INTO chats (id, title, is_group) VALUES (?, ?, 1)', [chatId, title], function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }

      // Добавляем участников по очереди
      const stmt = db.prepare('INSERT INTO chat_users (chat_id, user_id) VALUES (?, ?)');
      
      memberIds.forEach((memberId) => {
        stmt.run(chatId, memberId);
      });
      
      stmt.finalize();

      res.status(201).json({
        id: chatId,
        title,
        is_group: true,
        member_count: memberIds.length,
        created_at: new Date().toISOString(),
      });
    });
  }

  // Создать или получить личный чат
static getOrCreatePrivateChat(req, res) {
  const { userId1, userId2 } = req.body;
  
  if (!userId1 || !userId2) {
    return res.status(400).json({ error: 'userId1 и userId2 обязательны' });
  }
  if (userId1 === userId2) {
    return res.status(400).json({ error: 'Нельзя создать чат с самим собой' });
  }

  db.get(`
    SELECT c.id FROM chats c
    JOIN chat_users cu1 ON c.id = cu1.chat_id
    JOIN chat_users cu2 ON c.id = cu2.chat_id
    WHERE c.is_group = 0 
      AND cu1.user_id = ? AND cu2.user_id = ?
  `, [userId1, userId2], (err, chat) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }

    if (chat) {
      // Существующий чат
      db.get(`
        SELECT c.*, 
          (SELECT COUNT(*) FROM chat_users WHERE chat_id = c.id) as member_count
        FROM chats c WHERE c.id = ?
      `, [chat.id], (err2, chatInfo) => {
        if (err2) throw err2;
        res.json(chatInfo);
      });
      return;
    }

    // Создаём новый
    const chatId = require('uuid').v4();
    db.run('INSERT INTO chats (id, is_group) VALUES (?, 0)', [chatId], function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      
      db.run('INSERT INTO chat_users (chat_id, user_id) VALUES (?, ?)', [chatId, userId1]);
      db.run('INSERT INTO chat_users (chat_id, user_id) VALUES (?, ?)', [chatId, userId2]);
      
      res.status(201).json({
        id: chatId,
        title: null,
        is_group: 0,
        member_count: 2,
        created_at: new Date().toISOString(),
      });
    });
  });
}


  // Получить информацию о чате с участниками
  static getChatInfo(req, res) {
    try {
      const { chatId } = req.params;

      const getChatStmt = db.prepare(`
        SELECT id, title, is_group, created_at FROM chats WHERE id = ?
      `);
      const chat = getChatStmt.get(chatId);

      if (!chat) {
        return res.status(404).json({ error: 'Чат не найден' });
      }

      const getMembersStmt = db.prepare(`
        SELECT u.id, u.name FROM users u
        WHERE u.id IN (SELECT user_id FROM chat_users WHERE chat_id = ?)
        ORDER BY u.name
      `);
      const members = getMembersStmt.all(chatId);

      res.json({
        ...chat,
        members,
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }
}

module.exports = ChatController;
