import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { runInNewContext } from 'node:vm';

const publicDir = new URL('./public/', import.meta.url);
const railway = Boolean(process.env.RAILWAY_ENVIRONMENT_ID);
const mountedDir = process.env.RAILWAY_VOLUME_MOUNT_PATH;
const editorPassword = process.env.EDITOR_PASSWORD ?? '';
const viewerPassword = process.env.VIEWER_PASSWORD ?? '';
if (editorPassword.length < 16 || viewerPassword.length < 16 || editorPassword === viewerPassword) {
  throw new Error('Set two different passwords of at least 16 characters in EDITOR_PASSWORD and VIEWER_PASSWORD.');
}
if (railway && !mountedDir) throw new Error('Attach a persistent Railway volume before deploying.');
const dataDir = mountedDir || process.env.STUDIO_DATA_DIR || '.studio-data';
mkdirSync(dataDir, { recursive: true });

const db = new DatabaseSync(join(dataDir, 'studio.sqlite'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS records (
    game TEXT, collection TEXT, id TEXT, value TEXT NOT NULL, visible INTEGER NOT NULL,
    PRIMARY KEY (game, collection, id)
  );
  CREATE TABLE IF NOT EXISTS images (
    game TEXT, collection TEXT, id TEXT, slot TEXT, hash TEXT NOT NULL, type TEXT NOT NULL, data BLOB NOT NULL,
    PRIMARY KEY (game, collection, id, slot)
  );
`);

const games = new Map(['skeeboost', 'two-dots', 'pixel-flow', 'screw-guru', 'animals-and-coins'].map(game => {
  const context = { window: {} };
  runInNewContext(readFileSync(new URL(game + '/catalog.js', publicDir), 'utf8'), context);
  const options = runInNewContext(readFileSync(new URL(game + '/creative.js', publicDir), 'utf8') +
    '\n({ format: Object.keys(formats), mechanic: Object.keys(mechanics), image: Object.keys(imageTypes) })', context);
  return [game, { ...options, ids: new Set(context.window.IDEATION_CATALOG.concepts.map(item => item.id)) }];
}));

const getRecord = db.prepare('SELECT value FROM records WHERE game=? AND collection=? AND id=?');
const listRecords = db.prepare('SELECT value FROM records WHERE game=? AND collection=? AND (?=1 OR visible=1) ORDER BY id');
const saveRecord = db.prepare(`
  INSERT INTO records VALUES (?, ?, ?, ?, ?) ON CONFLICT(game, collection, id)
  DO UPDATE SET value=excluded.value, visible=excluded.visible
`);
const getImage = db.prepare(`
  SELECT image.type, image.data FROM images AS image
  JOIN records AS record USING (game, collection, id)
  WHERE image.game=? AND image.collection=? AND image.id=? AND image.slot=? AND image.hash=?
    AND (?=1 OR record.visible=1)
`);
const hasImage = db.prepare('SELECT 1 FROM images WHERE game=? AND collection=? AND id=? AND slot=? AND hash=?');
const saveImage = db.prepare(`
  INSERT INTO images VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(game, collection, id, slot)
  DO UPDATE SET hash=excluded.hash, type=excluded.type, data=excluded.data WHERE hash<>excluded.hash
`);
const dropImage = db.prepare('DELETE FROM images WHERE game=? AND collection=? AND id=? AND slot=?');

const sessionKey = createHash('sha256').update(JSON.stringify(['ideation-session-v1', editorPassword, viewerPassword])).digest();
const cookieFlags = '; Path=/; HttpOnly; SameSite=Lax' + (railway || process.env.NODE_ENV === 'production' ? '; Secure' : '');
const sessionSeconds = 12 * 60 * 60;
const sign = value => createHmac('sha256', sessionKey).update(value).digest('hex');
function equal(left, right) {
  return timingSafeEqual(createHash('sha256').update(left).digest(), createHash('sha256').update(right).digest());
}

function session(req) {
  const cookie = /(?:^|;\s*)studio_session=([^;]+)/.exec(req.headers.cookie ?? '')?.[1] ?? '';
  const parsed = /^(editor|viewer)\.(\d{1,12})\.([a-f0-9]{64})$/.exec(cookie);
  if (!parsed) return null;
  const [, role, expires, signature] = parsed;
  return Number(expires) > Date.now() / 1000 && equal(signature, sign(role + '.' + expires)) ? role : null;
}

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function requireCondition(condition, message = 'Invalid record.', status = 400) {
  if (!condition) throw new HttpError(status, message);
}
function readText(value, max) {
  requireCondition(typeof value === 'string' && value.length <= max);
  return value;
}
function readObject(value) {
  requireCondition(value && typeof value === 'object' && !Array.isArray(value));
  return value;
}
function timestamp(value) {
  requireCondition(Number.isSafeInteger(value) && value > 0 && value <= 8.64e15);
  return value;
}
function imageType(bytes) {
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png';
  if (bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return 'jpeg';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

const maxImageBytes = 8 * 1024 * 1024;
function storeImage(value, key, slot) {
  const path = '/media/' + [...key, slot].join('/') + '/';
  const url = value?.url;
  requireCondition(typeof url === 'string', 'An image could not be read.');
  if (url.startsWith(path)) {
    const hash = url.slice(path.length);
    requireCondition(/^[a-f0-9]{64}$/.test(hash) && hasImage.get(...key, slot, hash), 'This image was changed. Reload before editing it.');
    return url;
  }
  const match = /^data:image\/(png|jpeg|webp);base64,([a-z0-9+/]+={0,2})$/i.exec(url);
  requireCondition(match, 'Choose a PNG, JPEG, or WebP image.');
  const bytes = Buffer.from(match[2], 'base64');
  requireCondition(bytes.length <= maxImageBytes, 'Images must be 8 MB or smaller.', 413);
  const type = imageType(bytes);
  requireCondition(type === match[1].toLowerCase(), 'The image does not match its file format.');
  const hash = createHash('sha256').update(bytes).digest('hex');
  saveImage.run(...key, slot, hash, 'image/' + type, bytes);
  return path + hash;
}

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
function normalizeDraft(input, key) {
  const [game, , id] = key;
  const options = games.get(game);
  const source = readObject(input.fields);
  const fields = {};
  for (const [name, max] of Object.entries({title:160, mondayTask:4096, deliveryUrl:4096, angle:1800, productionStatus:32, format:32, mechanic:80, image:32, duration:2})) {
    fields[name] = readText(source[name] ?? '', max);
  }
  requireCondition(options.format.includes(fields.format) && options.mechanic.includes(fields.mechanic) && options.image.includes(fields.image));
  const reference = readText(input.reference ?? '', 100);
  const value = { id, fields, reference, updated: timestamp(input.updated), outputs: null };
  if (input.outputs) {
    const outputs = readObject(input.outputs);
    value.outputs = Object.fromEntries(['draft', 'image', 'prompt'].map(name => [name, readText(outputs[name] ?? '', 100000)]));
  }
  if (input.approved) {
    requireCondition(value.outputs?.draft.trim(), 'Build your brief before approving it.');
    value.approved = timestamp(input.approved);
  }
  if (input.deleted) value.deleted = timestamp(input.deleted);
  value.images = {};
  for (const slot of ['start', 'middle']) {
    if (input.images?.[slot]) {
      const image = input.images[slot];
      value.images[slot] = { url: storeImage(image, key, slot), name: readText(image.name ?? '', 300) };
    } else dropImage.run(...key, slot);
  }
  if (input.generated) {
    value.generated = { url: storeImage(input.generated, key, 'generated'), name: readText(input.generated.name ?? '', 300) };
  } else dropImage.run(...key, 'generated');
  return value;
}

function normalizeFrames(input, key, previous) {
  const value = { ...previous, id: key[2], overridesPack: true };
  for (const slot of ['start', 'middle']) {
    if (!input[slot]) continue;
    const frame = readObject(input[slot]);
    requireCondition(frame.time == null || (Number.isFinite(frame.time) && frame.time >= 0));
    value[slot] = { url: storeImage(frame, key, slot), time: frame.time ?? null, source: readText(frame.source ?? '', 300) };
  }
  requireCondition(value.start || value.middle, 'Choose a frame to save.');
  return value;
}

function updateRecord(input, key, importing) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const previous = getRecord.get(...key);
    if (previous && importing) {
      db.exec('COMMIT');
      return { skipped: true };
    }
    const draft = key[1] === 'drafts';
    const value = draft ? normalizeDraft(input, key) : normalizeFrames(input, key, previous ? JSON.parse(previous.value) : {});
    saveRecord.run(...key, JSON.stringify(value), Number(!draft || Boolean(value.approved && !value.deleted)));
    db.exec('COMMIT');
    return value;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
};

function reply(res, code, content, type = 'text/plain; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type });
  res.end(content);
}
function json(res, code, value) {
  reply(res, code, JSON.stringify(value), 'application/json; charset=utf-8');
}
function redirect(res, location) {
  res.writeHead(303, { Location: location }).end();
}
function sameOrigin(req) {
  const origin = req.headers.origin;
  return (req.headers['sec-fetch-site'] ?? 'same-origin') === 'same-origin' &&
    (!origin || origin === 'https://' + req.headers.host || origin === 'http://' + req.headers.host);
}
async function body(req, limit) {
  requireCondition(Number(req.headers['content-length'] ?? 0) <= limit, 'Upload is too large.', 413);
  let size = 0;
  const parts = [];
  for await (const chunk of req) {
    size += chunk.length;
    requireCondition(size <= limit, 'Upload is too large.', 413);
    parts.push(chunk);
  }
  return Buffer.concat(parts).toString('utf8');
}

const attempts = new Map();
function loginPage(res, code = 200) {
  const page = readFileSync(new URL('login.html', publicDir), 'utf8');
  reply(res, code, page.replace('<!--login-error-->', code === 401 ? '<p role="alert">Incorrect password.</p>' : ''), mime['.html']);
}
async function login(req, res) {
  requireCondition(sameOrigin(req), 'Open the sign-in page again.', 403);
  const now = Date.now();
  const remote = req.socket.remoteAddress;
  for (const [ip, limit] of attempts) if (limit.until <= now) attempts.delete(ip);
  const limit = attempts.get(remote) ?? { count: 0, until: now + 600000 };
  requireCondition(limit.count < 50, 'Too many sign-in attempts. Try again in a few minutes.', 429);
  const password = new URLSearchParams(await body(req, 4096)).get('password') ?? '';
  const role = equal(password, editorPassword) ? 'editor' : equal(password, viewerPassword) ? 'viewer' : null;
  if (!role) {
    limit.count++;
    attempts.set(remote, limit);
    return loginPage(res, 401);
  }
  attempts.delete(remote);
  const value = role + '.' + (Math.floor(now / 1000) + sessionSeconds);
  res.setHeader('Set-Cookie', 'studio_session=' + value + '.' + sign(value) + cookieFlags + '; Max-Age=' + sessionSeconds);
  redirect(res, '/');
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;
  const method = req.method;
  if (method === 'GET' && pathname === '/health') return reply(res, 200, 'OK');
  if (method === 'GET' && pathname === '/login') return loginPage(res);
  if (method === 'GET' && pathname === '/catalog-home.css') return reply(res, 200, readFileSync(new URL('catalog-home.css', publicDir)), mime['.css']);
  if (method === 'POST' && pathname === '/login') return login(req, res);

  const role = session(req);
  if (!role) {
    if (method === 'GET' && !pathname.startsWith('/api/') && !pathname.startsWith('/media/')) return redirect(res, '/login');
    return json(res, 401, { error: 'Your session has expired. Sign in again.' });
  }
  const editor = role === 'editor';
  if (method === 'POST' && pathname === '/logout') {
    requireCondition(sameOrigin(req), 'Open the site again.', 403);
    res.setHeader('Set-Cookie', 'studio_session=' + cookieFlags + '; Max-Age=0');
    return redirect(res, '/login');
  }
  const media = /^\/media\/([a-z-]+)\/(drafts|frames)\/([a-z0-9-]+)\/(start|middle|generated)\/([a-f0-9]{64})$/i.exec(pathname);
  if (media && games.has(media[1]) && method === 'GET') {
    const entry = getImage.get(...media.slice(1), Number(editor));
    if (entry) return reply(res, 200, entry.data, entry.type);
    throw new HttpError(404, 'Image not found.');
  }

  const api = /^\/api\/([a-z-]+)\/(drafts|frames)(?:\/([a-z0-9-]+))?$/.exec(pathname);
  if (api && games.has(api[1])) {
    const [, game, collection, id] = api;
    if (method === 'GET' && !id) {
      return json(res, 200, listRecords.all(game, collection, Number(editor)).map(row => JSON.parse(row.value)));
    }
    if (method === 'DELETE' && collection === 'drafts' && id) {
      requireCondition(editor && sameOrigin(req) && req.headers['x-ideation-studio'] === '1', 'Editor access required.', 403);
      requireCondition(uuid.test(id), 'Unknown draft.');
      const key = [game, collection, id];
      db.exec('BEGIN IMMEDIATE');
      try {
        const row = getRecord.get(...key);
        if (row) {
          requireCondition(JSON.parse(row.value).deleted, 'Move this item to Deleted Drafts first.', 409);
          db.prepare('DELETE FROM images WHERE game=? AND collection=? AND id=?').run(...key);
          db.prepare('DELETE FROM records WHERE game=? AND collection=? AND id=?').run(...key);
        }
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      return json(res, 200, { deleted: true });
    }
    if (method === 'PUT' && id) {
      requireCondition(editor && sameOrigin(req) && req.headers['x-ideation-studio'] === '1', 'Editor access required.', 403);
      requireCondition(collection === 'drafts' ? uuid.test(id) : games.get(game).ids.has(id), 'Unknown record.');
      requireCondition(req.headers['content-type']?.startsWith('application/json'), 'Expected JSON.', 415);
      let input;
      const raw = await body(req, 34 * 1024 * 1024);
      try { input = readObject(JSON.parse(raw)); }
      catch { throw new HttpError(400, 'Invalid record.'); }
      return json(res, 200, updateRecord(input, [game, collection, id], url.searchParams.has('import')));
    }
  }
  if (method !== 'GET') throw new HttpError(405, 'Method not allowed.');
  const file = pathname === '/' ? 'index.html' : pathname.slice(1);
  const gameFile = /^([a-z-]+)\/(?:[a-z-]+\.(?:html|css|js)|(?:frames|mockups)\/[a-z0-9._-]+\.(?:jpg|png|webp))$/.exec(file);
  requireCondition(/^(?:index\.html|[a-z-]+\.js)$/.test(file) || (gameFile && games.has(gameFile[1])), 'Page not found.', 404);
  let content;
  try { content = readFileSync(new URL(file, publicDir)); }
  catch (error) { if (error.code === 'ENOENT') throw new HttpError(404, 'Page not found.'); throw error; }
  if (extname(file) === '.html') content = content.toString('utf8').replace('<html lang="en">', '<html lang="en" data-access="' + role + '">');
  reply(res, 200, content, mime[extname(file)]);
}

const server = createServer((req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
  handle(req, res).catch(error => {
    if (!error.status) console.error(error);
    if (!res.headersSent && !res.destroyed) json(res, error.status ?? 500, { error: error.status ? error.message : 'Could not save or load data. Please try again.' });
  });
});
server.listen(Number(process.env.PORT ?? 3000), railway ? '0.0.0.0' : '127.0.0.1', () => {
  console.log('Ideation Studio listening on port ' + server.address().port);
});
