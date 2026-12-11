import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FREE_SPACE, FreeError, freeBody, freeFits, freeTryOn, readStream } from '../js/tryon-free.js';

const res = (status, body, type = 'application/json') => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': type } });

test('free try-on body follows the demo API', () => {
  const b = freeBody('data:image/jpeg;base64,AAA', 'https://x.test/a.jpg', 7);
  assert.equal(b.data.length, 8);
  assert.equal(b.data[0].url, 'data:image/jpeg;base64,AAA');
  assert.equal(b.data[1].url, 'https://x.test/a.jpg');
  assert.deepEqual(b.data.slice(2), ['tops', 'flat-lay', 50, 1.5, 7, true]);
  assert.ok(FREE_SPACE.startsWith('https://') && FREE_SPACE.endsWith('.hf.space'));
});

test('hats are not for the free model', () => {
  assert.equal(freeFits({ cat: 'hat' }), false);
  assert.equal(freeFits({ cat: 'top' }), true);
  assert.equal(freeFits({ cat: 'outer' }), true);
});

test('reads the answer stream', () => {
  assert.equal(readStream('event: heartbeat\ndata: null\n\nevent: complete\ndata: [{"path":"/tmp/a.png","url":"https://s.hf.space/file=a.png"}]\n\n'), 'https://s.hf.space/file=a.png');
  assert.throws(() => readStream('event: error\ndata: "You have exceeded your free GPU quota"\n\n'), e => e instanceof FreeError && e.kind === 'quota');
  assert.throws(() => readStream('event: error\ndata: null\n\n'), e => e.kind === 'failed');
  assert.throws(() => readStream(''), e => e.kind === 'failed');
});

test('full call: start, stream, picture', async () => {
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push([url, init?.method || 'GET']);
    if (url.endsWith('/call/try_on')) return res(200, { event_id: 'ev1' });
    if (url.endsWith('/call/try_on/ev1')) return res(200, 'event: complete\ndata: [{"url":"https://s.test/out.png"}]\n\n', 'text/event-stream');
    if (url === 'https://s.test/out.png') return new Response(new Uint8Array([137, 80, 78, 71]), { status: 200, headers: { 'content-type': 'image/png' } });
    throw new Error('unexpected ' + url);
  };
  const img = await freeTryOn({ photo: 'data:image/jpeg;base64,AA', garment: 'https://a.test/g.jpg', space: 'https://s.test/', fetchFn });
  assert.match(img, /^data:image\/png;base64,/);
  assert.deepEqual(calls.map(c => c[0]), ['https://s.test/gradio_api/call/try_on', 'https://s.test/gradio_api/call/try_on/ev1', 'https://s.test/out.png']);
  assert.equal(calls[0][1], 'POST');
});

test('a full queue is "busy", a network failure is "failed"', async () => {
  await assert.rejects(freeTryOn({ photo: 'p', garment: 'g', fetchFn: async () => res(503, { detail: 'Queue is full' }) }), e => e.kind === 'busy');
  await assert.rejects(freeTryOn({ photo: 'p', garment: 'g', fetchFn: async () => { throw new TypeError('x'); } }), e => e.kind === 'failed');
});

test('dresses go to the model as one-pieces', () => {
  assert.equal(freeBody('p', 'g', 1, 'dress').data[2], 'one-pieces');
  assert.equal(freeBody('p', 'g', 1, 'outer').data[2], 'tops');
});
