// Throwaway prototype. One loopback process per conversation, no model or project access.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fork } from 'node:child_process';
import { once } from 'node:events';

const [, script, action, address, id] = process.argv;

async function read(stream) {
  let text = '';
  for await (const chunk of stream.setEncoding('utf8')) {
    text += chunk;
    if (text.length > 64_000) throw new Error('内容过长');
  }
  return text;
}

async function agent() {
  const [port, key] = (address ?? '').split(':');
  if (!['wait', 'reply', 'stop'].includes(action) || !/^\d{1,5}$/.test(port) || !key) {
    throw new Error('使用 node bridge.mjs start 启动，等待和回复见 README.md');
  }
  const body = action === 'reply' ? JSON.stringify({ id: Number(id), answer: await read(process.stdin) }) : '';
  const result = await fetch('http://127.0.0.1:' + port + '/' + action, {
    method: 'POST', headers: { 'X-Session': key }, redirect: 'error',
    body, signal: action === 'wait' ? undefined : AbortSignal.timeout(10_000),
  });
  const text = await result.text();
  if (!result.ok) throw new Error(text);
  console.log(text.trim());
}

async function start(mode = 'background') {
  if (!['foreground', 'background'].includes(mode)) throw new Error('请选择 foreground 或 background');
  const child = fork(script, ['serve', mode], { detached: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
  try {
    const [ready] = await Promise.race([
      once(child, 'message', { signal: AbortSignal.timeout(5000) }),
      once(child, 'exit').then(() => { throw new Error('未能启动本机讨论服务'); }),
    ]);
    console.log(JSON.stringify(ready));
    child.unref();
  } catch (error) {
    child.kill();
    throw error;
  }
}

function serve(mode) {
  const page = readFileSync(new URL('./index.html', import.meta.url));
  const webKey = randomUUID();
  const agentKey = randomUUID();
  const turns = [];
  let origin, waiting, ended = false;
  const disconnected = setTimeout(end, 15 * 60_000);

  function end() {
    if (ended) return;
    ended = true;
    clearTimeout(disconnected);
    deliver();
    // Allow an in-flight answer or the next browser refresh to observe the end.
    setTimeout(() => server.close(), 5000);
  }

  function deliver() {
    if (!waiting) return;
    if (ended) return waiting({ event: 'ended' });
    const turn = turns.at(-1);
    if (!turn || turn.answer) return;
    turn.readAt ??= Date.now();
    waiting({ event: 'question', ...turn });
  }

  const server = createServer(async (req, res) => {
    const send = (body, code = 200) => {
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(body));
    };
    res.setHeader('Cache-Control', 'no-store');
    if ('http://' + req.headers.host !== origin) return send('无效地址', 403);
    if (req.method === 'GET' && req.url === '/') {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': "default-src 'none'; connect-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      });
      return res.end(page);
    }
    const cli = ['/wait', '/reply', '/stop'].includes(req.url);
    if (req.method !== 'POST' || req.headers['x-session'] !== (cli ? agentKey : webKey)
        || (cli ? req.headers.origin : req.headers.origin !== origin)) return send('无权访问', 403);
    let data;
    try { data = JSON.parse(await read(req) || '{}'); }
    catch { return send('无效请求或内容过长', 400); }
    if (req.url === '/state') {
      if (!ended) disconnected.refresh();
      const after = Number.isSafeInteger(data?.after) && data.after >= 0 ? data.after : 0;
      return send({ ended, waiting: Boolean(waiting), turns: turns.slice(after) });
    }
    if (ended) return send({ event: 'ended' });
    const last = turns.at(-1);
    const valid = (value, max) => typeof value === 'string' && value.trim() && value.length <= max;
    switch (req.url) {
      case '/ask': {
        if (last && !last.answer) return send('请等上一条回复', 409);
        const { quote, paragraph, question } = data ?? {};
        if (!valid(question, 1500) || !valid(paragraph, 6000) || !valid(quote, 6000) || !paragraph.includes(quote)) {
          return send('请选择同一段内的文字，每段限 6000 字', 400);
        }
        disconnected.refresh();
        turns.push({ id: turns.length + 1, quote, paragraph, question, sentAt: Date.now() });
        deliver();
        return send({ event: 'queued' });
      }
      case '/wait': {
        if (waiting) return send('已有等待中的命令', 409);
        // JSON whitespace keeps the local HTTP stream alive without waking the Agent.
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        const keepAlive = setInterval(() => res.write(' '), 60_000);
        const finish = (event) => {
          clearInterval(keepAlive);
          if (waiting === finish) waiting = undefined;
          if (event) res.end(JSON.stringify(event));
        };
        res.once('close', () => finish());
        waiting = finish;
        return deliver();
      }
      case '/reply':
        if (!last?.readAt || last.id !== data?.id || last.answer) return send('问题编号不匹配或已回答', 409);
        if (!valid(data.answer, 12000)) return send('回复不能为空，最多 12000 字', 400);
        last.answer = data.answer.trim();
        last.answeredAt = Date.now();
        return send({ event: 'saved', id: last.id });
      case '/stop':
      case '/end':
        end();
        return send({ event: 'ended' });
      default: return send('未知操作', 404);
    }
  });
  server.listen(0, '127.0.0.1', () => {
    const port = server.address().port;
    origin = 'http://127.0.0.1:' + port;
    process.send({ event: 'ready', mode, url: origin + '/#' + webKey, session: port + ':' + agentKey });
    process.disconnect();
  });
}

try {
  if (action === 'start') await start(address);
  else if (action === 'serve' && process.send) serve(address);
  else await agent();
} catch (error) { console.error(error.message); process.exitCode = 1; }
