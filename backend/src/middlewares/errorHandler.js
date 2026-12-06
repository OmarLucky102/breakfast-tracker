import { AppError } from '../utils/errors.js';

export function errorHandler(err, req, res, next) {
  console.error('Error occurred:', err);

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: err.message,
    });
  }

  // SQLite constraint error handling
  if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    return res.status(400).json({
      success: false,
      error: 'A record with this information already exists.',
    });
  }

  return res.status(500).json({
    success: false,
    error: 'Internal server error. Please try again.',
  });
}
