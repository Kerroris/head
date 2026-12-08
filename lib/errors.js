(function () {
'use strict';
// Error with an HTTP status; `message` is user-facing Spanish text.
class HttpError extends Error {
  constructor(status, message, headers = {}) {
    super(message);
    this.status = status;
    this.headers = headers;
  }
}

const fail = (status, message, headers) => { throw new HttpError(status, message, headers); };

const errors = { HttpError, fail };
if (typeof module !== 'undefined' && module.exports) module.exports = errors;
globalThis.KillEngineErrors = errors;
})();
