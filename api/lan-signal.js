'use strict';
const { defaultSignalApi } = require('../lib/http');

module.exports = async (req, res) => defaultSignalApi()(req, res);
