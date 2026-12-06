import { AppError } from '../errors/AppError.js';
import { User } from '../modules/users/user.model.js';
import { verifyAccessToken } from '../services/token.service.js';

export const authenticate = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new AppError('Authentication required', 401);
    const payload = verifyAccessToken(header.slice(7));
    const user = await User.findById(payload.sub);
    if (!user || user.status !== 'active') throw new AppError('Authentication required', 401);
    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return next(new AppError('Invalid or expired access token', 401));
    }
    next(error);
  }
};
