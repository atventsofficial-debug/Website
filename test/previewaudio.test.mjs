import test from 'node:test';
import assert from 'node:assert/strict';
import { previewAudio } from '../worker/preview.mjs';

const req = (u, range) => [new Request('https://atvents.com/api/preview-audio', { headers: range ? { range } : {} }), new URL(`https://atvents.com/api/preview-audio?u=${encodeURIComponent(u)}`)];

test('preview audio: only Apple and Deezer clips, with ranges passed through', async () => {
  let asked = null;
  const fetchFn = async (u, init) => { asked = { u, init }; return new Response('abc', { status: 206, headers: { 'content-type': 'audio/x-m4a', 'content-range': 'bytes 0-2/3', 'content-length': '3' } }); };
  assert.equal((await previewAudio(...req('https://evil.example/x.m4a'), fetchFn)).status, 400);
  assert.equal(asked, null);
  const r = await previewAudio(...req('https://audio-ssl.itunes.apple.com/a.m4a', 'bytes=0-'), fetchFn);
  assert.equal(r.status, 206);
  assert.equal(asked.init.headers.range, 'bytes=0-');
  assert.equal(r.headers.get('content-range'), 'bytes 0-2/3');
  assert.equal(r.headers.get('content-type'), 'audio/x-m4a');
});
