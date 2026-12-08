'use strict';
const { fail } = require('./errors');
const createMemoryStore = require('./memory-store')(fail);
module.exports = { createMemoryStore };
