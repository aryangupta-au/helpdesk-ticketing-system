'use strict';
class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status; this.code = code; this.details = details;
  }
}
const badRequest = (m, d) => new HttpError(400, 'bad_request', m, d);
const unauthorized = (m = 'Authentication required') => new HttpError(401, 'unauthorized', m);
const forbidden = (m = 'You do not have permission to do that') => new HttpError(403, 'forbidden', m);
const notFound = (m = 'Resource not found') => new HttpError(404, 'not_found', m);
const conflict = (m) => new HttpError(409, 'conflict', m);
const unprocessable = (m, d) => new HttpError(422, 'unprocessable', m, d);
module.exports = { HttpError, badRequest, unauthorized, forbidden, notFound, conflict, unprocessable };
