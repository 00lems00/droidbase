const encoder = new TextEncoder();

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

function toHex(buffer) {
  return [...new Uint8Array(buffer)]
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

async function hashPassword(password, saltHex) {
  const salt = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return { saltHex: toHex(salt), hashHex: toHex(bits) };
}

async function signToken(username, secret) {
  const exp = Date.now() + 30 * 24 * 60 * 60 * 1000; // 30 dias
  const payload = btoa(`${username}:${exp}`);
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return `${payload}.${toHex(sig)}`;
}

async function verifyToken(token, secret) {
  if (!token || !token.includes('.')) return null;
  const [payload, sigHex] = token.split('.');
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    fromHex(sigHex),
    encoder.encode(payload)
  );
  if (!valid) return null;
  const decoded = atob(payload);
  const [username, expStr] = decoded.split(':');
  if (!username || Date.now() > Number(expStr)) return null;
  return username;
}

function normalizeUser(raw) {
  return String(raw || '').trim().toLowerCase();
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const secret = env.AUTH_SECRET || 'troque-esse-segredo-no-cloudflare';

    // 1. Criar conta
    if (url.pathname === '/api/register' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const username = normalizeUser(body.username);
      const password = String(body.password || '');

      if (!/^[a-z0-9_-]{3,24}$/.test(username)) {
        return jsonResponse({ error: 'Usuário deve ter 3 a 24 caracteres (letras, números, _ ou -).' }, 400);
      }
      if (password.length < 6) {
        return jsonResponse({ error: 'A senha precisa ter pelo menos 6 caracteres.' }, 400);
      }

      const existing = await env.droidbase_sync.get(`user:${username}`);
      if (existing) {
        return jsonResponse({ error: 'Esse usuário já existe. Tente entrar.' }, 409);
      }

      const { saltHex, hashHex } = await hashPassword(password);
      await env.droidbase_sync.put(
        `user:${username}`,
        JSON.stringify({ saltHex, hashHex, createdAt: Date.now() })
      );

      const token = await signToken(username, secret);
      return jsonResponse({ ok: true, username, token });
    }

    // 2. Entrar
    if (url.pathname === '/api/login' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const username = normalizeUser(body.username);
      const password = String(body.password || '');

      const rawUser = await env.droidbase_sync.get(`user:${username}`);
      if (!rawUser) {
        return jsonResponse({ error: 'Usuário ou senha inválidos.' }, 401);
      }

      const user = JSON.parse(rawUser);
      const { hashHex } = await hashPassword(password, user.saltHex);
      if (hashHex !== user.hashHex) {
        return jsonResponse({ error: 'Usuário ou senha inválidos.' }, 401);
      }

      const token = await signToken(username, secret);
      return jsonResponse({ ok: true, username, token });
    }

    // 3. Buscar ou salvar progresso na nuvem
    if (url.pathname === '/api/sync') {
      const auth = request.headers.get('Authorization') || '';
      const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
      const username = await verifyToken(token, secret);
      if (!username) {
        return jsonResponse({ error: 'Sessão expirada. Entre novamente.' }, 401);
      }

      if (request.method === 'GET') {
        const rawSave = await env.droidbase_sync.get(`save:${username}`);
        if (!rawSave) return jsonResponse({ empty: true });
        return jsonResponse(JSON.parse(rawSave));
      }

      if (request.method === 'POST') {
        const payload = await request.json().catch(() => null);
        if (!payload || typeof payload !== 'object') {
          return jsonResponse({ error: 'Dados inválidos.' }, 400);
        }
        const record = {
          updatedAt: Date.now(),
          payload
        };
        await env.droidbase_sync.put(`save:${username}`, JSON.stringify(record));
        return jsonResponse({ ok: true, updatedAt: record.updatedAt });
      }
    }

    // 4. Arquivos estáticos (index.html + imagens)
    return env.ASSETS.fetch(request);
  }
};
