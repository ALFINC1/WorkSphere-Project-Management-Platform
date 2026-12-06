import pino from 'pino';

const logger = pino();

export const notFound = (req, res, next) => {
  res.status(404).json({ success: false, message: 'Route not found' });
};

export const errorHandler = (error, req, res, next) => {
  if (error?.code === 11000) {
    return res.status(409).json({ success: false, message: 'An account with this email already exists' });
  }
  if (error?.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: Object.values(error.errors).map((item) => ({ field: item.path, message: item.message }))
    });
  }
  const statusCode = error.statusCode || 500;
  if (statusCode >= 500) logger.error({ err: error, requestId: req.id }, 'Unhandled application error');
  res.status(statusCode).json({
    success: false,
    message: statusCode === 500 ? 'Internal server error' : error.message,
    ...(error.errors ? { errors: error.errors } : {})
  });
};
