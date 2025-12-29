const db = require('../utils/db');
const { v4: uuidv4 } = require('uuid');

class UserController {
  
  // Создать пользователя
  static createUser(req, res) {
    try {
      const { name } = req.body;
      if (!name || name.trim().length === 0) {
        return res.status(400).json({ error: 'Имя обязательно' });
      }

      const id = uuidv4();
      db.run(
        'INSERT INTO users (id, name) VALUES (?, ?)',
        [id, name.trim()],
        function(err) {
          if (err) {
            if (err.message.includes('UNIQUE constraint failed')) {
              return res.status(409).json({ error: 'Это имя уже занято' });
            }
            throw err;
          }
          res.status(201).json({
            id,
            name: name.trim(),
            created_at: new Date().toISOString(),
          });
        }
      );
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }






  // Получить всех пользователей
  static getUsers(req, res) {
    db.all('SELECT id, name, created_at FROM users ORDER BY name', (err, users) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json(users);
    });
  }


  // Получить пользователя по ID
  static getUserById(req, res) {
    try {
      const { userId } = req.params;
      const stmt = db.prepare('SELECT id, name, created_at FROM users WHERE id = ?');
      const user = stmt.get(userId);


      if (!user) {
        return res.status(404).json({ error: 'Пользователь не найден' });
      }

      res.json(user);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }
}

module.exports = UserController;
