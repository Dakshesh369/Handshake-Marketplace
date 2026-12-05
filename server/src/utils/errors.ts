export type FieldErrors = Record<string, string[]>;

export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: FieldErrors;
  readonly expose: boolean;

  constructor(status: number, code: string, message: string, fields?: FieldErrors) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.expose = status < 500;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export const badRequest = (message: string, fields?: FieldErrors) =>
  new AppError(400, 'VALIDATION_ERROR', message, fields);

export const unauthenticated = (message = 'Please log in to continue.') =>
  new AppError(401, 'UNAUTHENTICATED', message);

export const forbidden = (message = 'You do not have permission to do that.') =>
  new AppError(403, 'FORBIDDEN', message);

export const notFound = (message = 'The requested resource was not found.') =>
  new AppError(404, 'NOT_FOUND', message);

export const conflict = (message: string, fields?: FieldErrors) =>
  new AppError(409, 'CONFLICT', message, fields);
