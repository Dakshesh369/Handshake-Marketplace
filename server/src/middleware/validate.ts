import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodType } from 'zod';

interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

/**
 * Parses and validates request input. Successful data is stored in
 * req.validated so controllers never read raw client input.
 */
export const validate =
  (schemas: ValidationSchemas): RequestHandler =>
  (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.validated = {
        body: schemas.body ? schemas.body.parse(req.body ?? {}) : undefined,
        query: schemas.query ? schemas.query.parse(req.query ?? {}) : undefined,
        params: schemas.params ? schemas.params.parse(req.params ?? {}) : undefined,
      };
      next();
    } catch (error) {
      next(error);
    }
  };

export function bodyOf<T>(req: Request): T {
  return req.validated?.body as T;
}

export function queryOf<T>(req: Request): T {
  return req.validated?.query as T;
}

export function paramsOf<T>(req: Request): T {
  return req.validated?.params as T;
}
