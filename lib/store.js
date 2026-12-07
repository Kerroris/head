'use strict';
// Picks the room store: Upstash when configured, memory for local development,
// and a 503 placeholder on Vercel when Redis is missing.
const { fail } = require('./errors');
const { createMemoryStore } = require('./store-memory');
const { createUpstashStore } = require('./store-upstash');

const ENV_PAIRS = [
  ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
  ['KV_REST_API_URL', 'KV_REST_API_TOKEN'],
];

function unavailableStore() {
  const missing = async () => fail(503, 'Servidor sin base de datos configurada.');
  return { read: missing, create: missing, cas: missing, hit: missing };
}

function selectStore(env = process.env) {
  const pair = ENV_PAIRS.find(([url, token]) => env[url] && env[token]);
  if (pair) return createUpstashStore({ url: env[pair[0]], token: env[pair[1]] });
  if (env.VERCEL) return unavailableStore();
  return createMemoryStore();
}

let store = null;
const getStore = () => store || (store = selectStore());

module.exports = { getStore, selectStore };
