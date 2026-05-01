import { ZodError } from 'zod';
import { badRequest } from './errors.js';

export const validate = (schema, where = 'body') => (req, _res, next) => {
  try {
    req[where] = schema.parse(req[where]);
    next();
  } catch (err) {
    if (err instanceof ZodError) {
      return next(badRequest('validation_error', err.flatten()));
    }
    next(err);
  }
};
