import { HttpError } from '../utils/errors.js';
import { isProd } from '../config.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ error: 'not_found', path: req.path });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  if (!isProd) console.error(err);
  res.status(500).json({ error: 'internal_error' });
}
