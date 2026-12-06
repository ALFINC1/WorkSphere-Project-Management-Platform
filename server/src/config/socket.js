import { Server } from 'socket.io';
import { verifyAccessToken } from '../services/token.service.js';
import { User } from '../modules/users/user.model.js';

export const createSocketServer = (httpServer, clientUrl) => {
  const io = new Server(httpServer, { cors: { origin: clientUrl, credentials: true } });
  io.use(async (socket, next) => {
    try {
      const payload = verifyAccessToken(socket.handshake.auth?.token);
      const user = await User.findById(payload.sub);
      if (!user || user.status !== 'active') return next(new Error('Unauthorized'));
      socket.data.userId = user.id;
      socket.join(`user:${user.id}`);
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });
  io.on('connection', (socket) => {
    socket.emit('connected', { userId: socket.data.userId });
  });
  return io;
};
