'use strict';
const { defaultApi } = require('../../lib/http');

// Vercel passes the dynamic segment as req.query.code.
module.exports = async (req, res) => defaultApi().room(req, res);
