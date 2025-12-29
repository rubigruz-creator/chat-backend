const app = require('./app');
const { createServer } = require('http');
const { Server } = require('socket.io');
const db = require('./utils/db');

const PORT = process.env.PORT || 3000;
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const connectedUsers = new Map();
const userSockets = new Map();

io.on('connection', (socket) => {
  console.log(`[Socket] Новое подключение: ${socket.id}`);

  socket.on('join_chat', (data) => {
    const { userId, chatId } = data;
    
    if (!userId || !chatId) {
      console.error('[Socket] Ошибка: отсутствует userId или chatId');
      return;
    }

    userSockets.set(socket.id, userId);

    if (!connectedUsers.has(userId)) {
      connectedUsers.set(userId, new Set());
    }
    connectedUsers.get(userId).add(socket.id);

    socket.join(`chat_${chatId}`);
    console.log(`[Socket] ${userId} присоединился к чату ${chatId}`);
  });

  socket.on('send_message', (data) => {
    const { chatId, userId, text } = data;

    if (!chatId || !userId || !text) {
      socket.emit('error', { message: 'Неполные данные' });
      return;
    }

    try {
      const messageId = require('uuid').v4();
      
      db.run(
        'INSERT INTO messages (id, chat_id, user_id, text) VALUES (?, ?, ?, ?)',
        [messageId, chatId, userId, text],
        function(err) {
          if (err) {
            socket.emit('error', { message: 'Ошибка сохранения' });
            return;
          }

          db.get('SELECT name FROM users WHERE id = ?', [userId], (err2, user) => {
            const messageData = {
              id: messageId,
              chat_id: chatId,
              user_id: userId,
              user_name: user?.name || 'Unknown',
              text,
              created_at: new Date().toISOString(),
            };

            io.to(`chat_${chatId}`).emit('new_message', messageData);
            console.log(`[Socket] ✓ Сообщение в чат ${chatId}`);

            io.emit('chat_updated', {
              chatId,
              lastMessage: text,
              lastMessageTime: new Date().toISOString(),
              lastMessageSender: user?.name || 'Unknown',
            });
            console.log(`[Socket] ✓ chat_updated отправлен`);
          });
        }
      );
    } catch (error) {
      console.error('[Socket] Ошибка:', error);
    }
  });

  socket.on('leave_chat', (data) => {
    const { chatId } = data;
    socket.leave(`chat_${chatId}`);
    const userId = userSockets.get(socket.id);
    console.log(`[Socket] ${userId} покинул чат ${chatId}`);
  });

  socket.on('disconnect', () => {
    const userId = userSockets.get(socket.id);
    if (userId) {
      connectedUsers.get(userId)?.delete(socket.id);
      if (connectedUsers.get(userId)?.size === 0) {
        connectedUsers.delete(userId);
      }
      userSockets.delete(socket.id);
      console.log(`[Socket] ${userId} отключился`);
    }
  });

  socket.on('error', (error) => {
    console.error(`[Socket] Ошибка ${socket.id}:`, error);
  });
});

httpServer.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════╗
║   Chat Backend запущен успешно!    ║
║   Адрес: http://localhost:3000      ║
╚════════════════════════════════════╝
  `);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Необработанное отклонение Promise:', reason);
});
