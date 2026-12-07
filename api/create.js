'use strict';
const { defaultApi } = require('../lib/http');

module.exports = async (req, res) => defaultApi().create(req, res);
