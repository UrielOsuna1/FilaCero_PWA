import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {apiBaseUrl} from '../server/api-client.mjs';

const freePort = () => new Promise((resolve, reject) => {
  const server = createServer();
  server.once('error', reject);
  server.listen(0, '127.0.0.1', () => {
    const port=server.address().port;
    server.close(() => resolve(port));
  });
});

test('configuración Railway: API pública por defecto y posibilidad de reemplazarla', () => {
  const previousEnv = process.env.NODE_ENV;
  const previousUrl = process.env.API_BASE_URL;
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.API_BASE_URL;
    assert.equal(apiBaseUrl(), 'https://filacero-api-production.up.railway.app');
    process.env.API_BASE_URL='https://otra-api.example.com/';
    assert.equal(apiBaseUrl(), 'https://otra-api.example.com');
  } finally {
    if (previousEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnv;
    if (previousUrl === undefined) delete process.env.API_BASE_URL;
    else process.env.API_BASE_URL = previousUrl;
  }
});

test('producción: puerto dinámico, healthcheck y PWA sirven sin API disponible', {timeout: 10000}, async () => {
  const port = await freePort();
  const child = spawn(process.execPath, ['server/index.mjs'], {
    cwd: new URL('..', import.meta.url).pathname,
    env: {...process.env, NODE_ENV:'production', PORT:String(port), HOST:'0.0.0.0', API_BASE_URL:'https://filacero-api-production.up.railway.app'},
    stdio:'ignore'
  });
  try {
    let result;
    for(let i=0;i<80;i++) {
      if(child.exitCode!==null)throw new Error('La PWA se cerró antes del healthcheck');
      try { result=await fetch(`http://127.0.0.1:${port}/healthz`); if(result.ok) break; } catch {}
      await new Promise(r=>setTimeout(r,60));
    }
    assert.equal(result?.status,200);
    assert.deepEqual(await result.json(), {ok:true,service:'filacero-pwa'});
    const page=await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(page.status,200);
    assert.match(await page.text(), /FilaCero/);
    const sw=await fetch(`http://127.0.0.1:${port}/sw.js`);
    assert.equal(sw.status,200);
  } finally {
    child.kill('SIGTERM');
  }
});
