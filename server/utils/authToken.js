import crypto from 'node:crypto';
import { SiteConfig } from '../models/SiteConfig.js';

// If ADMIN_TOKEN_SECRET is not set in env, use a cryptographically random per-boot secret
// so nobody can forge tokens using a hardcoded string from public source code.
const TOKEN_SECRET =
  process.env.ADMIN_TOKEN_SECRET || crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

let authEnabledCache = { value: true, checkedAt: 0 };

async function isAuthEnabled() {
  const now = Date.now();
  if (now - authEnabledCache.checkedAt < 5000) {
    return authEnabledCache.value;
  }
  try {
    const doc = await SiteConfig.findOne({ key: 'main' }).select('authEnabled').lean();
    const enabled = doc ? doc.authEnabled !== false : true;
    authEnabledCache = { value: enabled, checkedAt: now };
    return enabled;
  } catch {
    return true;
  }
}

export function invalidateAuthEnabledCache() {
  authEnabledCache.checkedAt = 0;
}

export function signAuthToken({ id = '', username = 'admin', displayName = 'Admin', role = 'admin' }) {
  const payload = Buffer.from(
    JSON.stringify({
      id,
      sub: username,
      displayName,
      role: role === 'viewer' ? 'viewer' : 'admin',
      exp: Date.now() + TOKEN_TTL_MS,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyAuthToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearer(req) {
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) return h.slice(7).trim();
  return '';
}

/**
 * Blocks mutation attempts when an authenticated session carries the read-only (`viewer`) role.
 */
export function rejectReadOnlyViewer(req, res, next) {
  const token = extractBearer(req);
  if (!token) return next();
  const decoded = verifyAuthToken(token);
  if (decoded && decoded.role === 'viewer') {
    return res.status(403).json({
      error: 'Mode Read-Only: akun Anda hanya diperbolehkan melihat data & mengunduh laporan.',
    });
  }
  return next();
}

/**
 * Requires a valid Admin token (when authEnabled is true) for sensitive mutations (PUT/DELETE).
 * Prevents unauthorized requests from Browser Console or curl without logging in.
 */
export async function requireAdminAuth(req, res, next) {
  const enabled = await isAuthEnabled();
  if (!enabled) return next();

  const token = extractBearer(req);
  const decoded = verifyAuthToken(token);
  if (!decoded) {
    return res.status(401).json({
      error: 'Sesi admin tidak valid atau belum login. Silakan login terlebih dahulu.',
    });
  }
  if (decoded.role !== 'admin') {
    return res.status(403).json({
      error: 'Mode Read-Only: akun Anda tidak diizinkan mengubah atau menghapus data.',
    });
  }
  req.authUser = decoded;
  return next();
}
