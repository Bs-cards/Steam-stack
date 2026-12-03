// Cloudflare Worker de STEAM STACK.
// Rutas (todas exigen un ID token de Firebase Authentication):
//   POST /api/upload-url  -> URL prefirmada de AWS S3 para subir la imagen de un producto
//   POST /api/ai          -> proxy hacia la API de IA (la clave nunca llega al navegador)
//   POST /api/notify      -> reenvía alertas a un webhook de Activepieces
// Todo lo demás lo sirve el binding ASSETS (la app React compilada).

const enc = new TextEncoder();
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

/* ---------- Verificación del ID token de Firebase (RS256) ---------- */
const b64uToBytes = (s) => {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  s += '='.repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
};
let jwksCache = { at: 0, keys: [] };
async function getJwks() {
  if (Date.now() - jwksCache.at < 3600_000 && jwksCache.keys.length) return jwksCache.keys;
  const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  const { keys } = await r.json();
  jwksCache = { at: Date.now(), keys };
  return keys;
}
async function verifyFirebaseToken(token, projectId) {
  const parts = (token || '').split('.');
  if (parts.length !== 3) throw new Error('token');
  const header = JSON.parse(new TextDecoder().decode(b64uToBytes(parts[0])));
  const payload = JSON.parse(new TextDecoder().decode(b64uToBytes(parts[1])));
  const now = Math.floor(Date.now() / 1000);
  if (header.alg !== 'RS256') throw new Error('alg');
  if (payload.aud !== projectId || payload.iss !== `https://securetoken.google.com/${projectId}`) throw new Error('aud');
  if (!payload.sub || payload.exp < now || payload.iat > now + 60) throw new Error('exp');
  const jwk = (await getJwks()).find((k) => k.kid === header.kid);
  if (!jwk) throw new Error('kid');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64uToBytes(parts[2]), enc.encode(parts[0] + '.' + parts[1]));
  if (!ok) throw new Error('firma');
  return payload;
}

/* ---------- AWS Signature V4: URL prefirmada PUT para S3 ---------- */
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
async function hmac(key, msg) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}
const uriEnc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());

async function presignPut({ bucket, region, key, accessKey, secretKey, expires = 300 }) {
  const host = `${bucket}.s3.${region}.amazonaws.com`;
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, ''); // 20261202T184500Z
  const date = amzDate.slice(0, 8);
  const scope = `${date}/${region}/s3/aws4_request`;
  const path = '/' + key.split('/').map(uriEnc).join('/');
  const query = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${accessKey}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': 'host',
  };
  const canonicalQuery = Object.keys(query).sort().map((k) => `${uriEnc(k)}=${uriEnc(query[k])}`).join('&');
  const canonical = ['PUT', path, canonicalQuery, `host:${host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, await sha256(canonical)].join('\n');
  let k = await hmac(enc.encode('AWS4' + secretKey), date);
  k = await hmac(k, region);
  k = await hmac(k, 's3');
  k = await hmac(k, 'aws4_request');
  const signature = hex(await hmac(k, toSign));
  return `https://${host}${path}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

/* ---------- Handlers ---------- */
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

async function uploadUrl(req, env, user) {
  const { contentType } = await req.json();
  const ext = EXT[contentType];
  if (!ext) return json({ error: 'Solo se permiten imágenes JPG, PNG o WebP.' }, 400);
  const key = `productos/${user.sub}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const url = await presignPut({
    bucket: env.S3_BUCKET, region: env.AWS_REGION, key,
    accessKey: env.AWS_ACCESS_KEY_ID, secretKey: env.AWS_SECRET_ACCESS_KEY,
  });
  return json({ uploadUrl: url, publicUrl: `${env.S3_PUBLIC_BASE}/${key}`, key });
}

async function ai(req, env) {
  const { system = '', messages = [], maxTokens = 2000 } = await req.json();
  if (!Array.isArray(messages) || !messages.length) return json({ error: 'Faltan mensajes.' }, 400);
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: env.AI_MODEL || 'claude-sonnet-5-5',
      max_tokens: Math.min(maxTokens, 4000),
      system,
      messages: messages.slice(-20).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content).slice(0, 20000) })),
    }),
  });
  const data = await r.json();
  if (!r.ok) return json({ error: data?.error?.message || 'Error de la API de IA.' }, 502);
  return json({ text: (data.content || []).map((c) => c.text || '').join('') });
}

async function notify(req, env) {
  if (!env.ACTIVEPIECES_WEBHOOK_URL) return json({ sent: false, reason: 'webhook no configurado' });
  const body = await req.json();
  const r = await fetch(env.ACTIVEPIECES_WEBHOOK_URL, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ source: 'steam-stack', at: new Date().toISOString(), ...body }),
  });
  return json({ sent: r.ok, status: r.status });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
    let user;
    try {
      user = await verifyFirebaseToken((req.headers.get('authorization') || '').replace(/^Bearer /, ''), env.FIREBASE_PROJECT_ID);
    } catch {
      return json({ error: 'No autorizado' }, 401);
    }
    try {
      if (url.pathname === '/api/upload-url') return await uploadUrl(req, env, user);
      if (url.pathname === '/api/ai') return await ai(req, env);
      if (url.pathname === '/api/notify') return await notify(req, env);
    } catch (e) {
      return json({ error: 'Error interno' }, 500);
    }
    return json({ error: 'No encontrado' }, 404);
  },
};
