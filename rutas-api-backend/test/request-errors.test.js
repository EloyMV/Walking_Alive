import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import app from '../src/app.js';

test('El JSON mal formado y los cuerpos excesivos devuelven 400 y 413 sin revelar el contenido', async () => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const url = `http://127.0.0.1:${server.address().port}/api/auth/login`;
    for (const [body, status] of [['{"password":"dato-privado",', 400], [JSON.stringify({ password: 'a'.repeat(110000) }), 413]]) {
      const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
      assert.equal(response.status, status);
      const result = await response.json();
      assert.equal(result.error, true);
      assert.doesNotMatch(JSON.stringify(result), /dato-privado|SyntaxError|stack|password/);
    }
  } finally {
    await new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); });
  }
});
