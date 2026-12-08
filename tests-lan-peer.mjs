import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import Motor from './engine.js';
import signalModule from './lib/lan-signal.js';
import memoryModule from './lib/store-memory.js';
import { localSdp } from './src/lib/lan-channel.js';

const peers = new Map();
const network = new AsyncLocalStorage();
let peerId = 0;
const event = (type, data) => Object.assign(new Event(type), data);

class Channel extends EventTarget {
  readyState = 'connecting';
  label = 'kill-engine';

  send(data) {
    assert.equal(this.readyState, 'open');
    queueMicrotask(() => this.remote.dispatchEvent(event('message', { data })));
  }

  close() {
    if (this.readyState === 'closed') return;
    this.readyState = 'closed';
    this.dispatchEvent(event('close'));
    this.remote?.close();
  }
}

class Peer extends EventTarget {
  connectionState = 'new';
  iceGatheringState = 'complete';

  constructor(config) {
    super();
    assert.deepEqual(config.iceServers, []);
    this.id = ++peerId;
    this.network = network.getStore() ?? 'main-network';
    peers.set(this.id, this);
  }

  createDataChannel() { return (this.channel = new Channel()); }
  createOffer() { return this.describe('offer'); }
  createAnswer() { return this.describe('answer'); }

  describe(type) {
    return { type, sdp: 'v=0\r\na=x-test-peer:' + this.id +
      '\r\na=candidate:1 1 udp 12 192.168.1.20 5000 typ host\r\n' };
  }

  async setLocalDescription(description) { this.localDescription = description; }

  async setRemoteDescription({ type, sdp }) {
    const id = Number(sdp.match(/a=x-test-peer:(\d+)/)[1]);
    if (type === 'offer') {
      this.requester = peers.get(id);
      return;
    }
    const host = peers.get(id);
    assert.equal(host.requester, this);
    if (host.network !== this.network) throw new Error('No direct route between devices');
    host.channel = new Channel();
    host.channel.remote = this.channel;
    this.channel.remote = host.channel;
    host.dispatchEvent(event('datachannel', { channel: host.channel }));
    for (const peer of [host, this]) {
      peer.connectionState = 'connected';
      peer.channel.readyState = 'open';
      peer.channel.dispatchEvent(event('open'));
    }
  }

  close() {
    if (this.connectionState === 'closed') return;
    this.connectionState = 'closed';
    this.channel?.close();
    this.dispatchEvent(event('connectionstatechange'));
    peers.delete(this.id);
  }
}

const values = new Map();
globalThis.sessionStorage = {
  getItem: (key) => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
  removeItem: (key) => values.delete(key),
};
globalThis.RTCPeerConnection = Peer;
const signal = signalModule.createSignalService(memoryModule.createMemoryStore());
let signalingOnline = true;
globalThis.fetch = async (path, options) => {
  assert.equal(path, '/api/lan-signal');
  if (!signalingOnline) throw new Error('Signal unavailable');
  try {
    return Response.json(await signal('192.168.1.1', JSON.parse(options.body)));
  } catch (error) {
    if (!error.status) throw error;
    return Response.json({ error: error.message }, { status: error.status, headers: error.headers });
  }
};

let host = await import('./src/lib/lan-peer.js?role=host');
const guest = await import('./src/lib/lan-peer.js?role=guest');
const created = await host.createPeerRoom({ name: 'Anfitrión', track: 0, count: 2, laps: 1 });
const { code } = created;
try {
  assert.doesNotMatch(localSdp('v=0\r\na=candidate:1 1 udp 12 192.168.1.20 5000 typ host\r\n' +
    'a=candidate:2 1 udp 12 203.0.113.20 5001 typ srflx\r\n'), /203\.0\.113/);
  const nearby = await guest.discoverPeerRooms();
  assert.deepEqual(nearby, [{ code, host: 'Anfitrión', seats: 1, capacity: 2, status: 'lobby', available: 1 }]);
  assert.deepEqual(await network.run('another-network', () => guest.discoverPeerRooms()), []);
  const chosenCode = nearby[0].code;
  await assert.rejects(guest.joinPeerRoom({ code: chosenCode, name: 'Invitado', team: 0 }), (error) => error.takenTeams.includes(0));
  const joined = await guest.joinPeerRoom({ code: chosenCode, name: 'Invitado', team: 2 });
  assert.equal(joined.seats.length, 2);
  assert.deepEqual(await guest.discoverPeerRooms(), []);
  const players = [[host, created], [guest, joined]];
  const action = (id, body) => players[id][0].peerRoomRequest(players[id][1], 'act', body);
  const view = (id) => players[id][0].peerRoomRequest(players[id][1], 'view');
  await assert.rejects(action(1, { type: 'start' }), (error) => error.status === 403);
  let { state } = await action(0, { type: 'start' });
  signalingOnline = false;
  let steps = 0;
  while (state.phase !== 'finished' && steps++ < 1200) {
    if (state.phase === 'planning') {
      for (const id of [0, 1]) {
        const snapshot = (await view(id)).state;
        assert.equal(snapshot.players[1 - id].hand, undefined);
        if (snapshot.players[id].finish === null && !snapshot.ready.includes(id)) {
          const plan = Motor.aiPlan(snapshot, snapshot.players[id]);
          ({ state } = await action(id, { type: 'plan', round: snapshot.round, plan }));
        }
      }
    } else {
      const command = state.phase === 'react' ? { type: 'finishReact' }
        : state.phase === 'slip' ? { type: 'slip', use: false } : { type: 'discard', cards: [] };
      ({ state } = await action(state.active, { type: 'action', revision: state.revision, action: command }));
    }
  }
  assert.equal(state.phase, 'finished');
  assert.equal(state.results.length, 2);

  const cachedHost = [...values.entries()];
  host.closePeerRoom(code);
  guest.closePeerRoom(code);
  for (const [key, value] of cachedHost) values.set(key, value);
  signalingOnline = true;
  host = await import('./src/lib/lan-peer.js?role=restored-host');
  assert.equal((await host.peerRoomRequest(created, 'view')).state.phase, 'finished');
  assert.equal((await guest.peerRoomRequest(joined, 'view')).state.phase, 'finished');
  console.log('OK descubrimiento LAN, conexión directa, sala llena, manos privadas y reconexión simuladas.');
} finally {
  host.closePeerRoom(code);
  guest.closePeerRoom(code);
}

const nextHost = await host.createPeerRoom({ name: 'Anfitrión', track: 0, count: 2, laps: 1, pace: 'mediano' });
const replacement = await import('./src/lib/lan-peer.js?role=replacement');
try {
  const nextGuest = await guest.joinPeerRoom({ code: nextHost.code, name: 'Invitado' });
  await guest.peerRoomRequest(nextGuest, 'act', { type: 'ready', ready: true });
  assert.equal((await host.peerRoomRequest(nextHost, 'view')).seats[1].ready, true);
  const start = await host.peerRoomRequest(nextHost, 'act', { type: 'start' });
  assert.equal(start.clock.deadline - start.serverNow, 60_000);
  await host.peerRoomRequest(nextHost, 'act', { type: 'leave' });
  host.closePeerRoom(nextHost.code, true);
  const { state } = await guest.peerRoomRequest(nextGuest, 'view');
  assert.equal(state.players[0].human, false);
  assert(state.ready.includes(0));
  const view = await guest.peerRoomRequest(nextGuest, 'act', {
    type: 'plan', round: state.round, plan: Motor.aiPlan(state, state.players[1]),
  });
  assert.equal(view.state.active, 1);
  assert.equal(view.clock.deadline - view.serverNow, 30_000);
  const races = await replacement.discoverPeerRooms();
  assert(races.some((listed) => listed.code === nextHost.code && listed.status === 'racing' && listed.available === 1));
  const late = await replacement.joinPeerRoom({ code: nextHost.code, name: 'Relevo' });
  assert.equal(late.me, 0);
  assert.equal(late.state.players[late.me].human, true);
  assert.equal(late.state.players[late.me].name, 'Relevo');
  assert.equal(late.state.players[late.me].pos, view.state.players[late.me].pos);
  console.log('OK Listo y relevo por IA en LAN, con ingreso a la carrera en curso.');
} finally {
  host.closePeerRoom(nextHost.code);
  guest.closePeerRoom(nextHost.code);
  replacement.closePeerRoom(nextHost.code);
}
