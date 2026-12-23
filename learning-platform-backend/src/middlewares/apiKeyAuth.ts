import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { hashApiKey } from '../utils/apiKey';
import { asyncHandler } from '../utils/asyncHandler';

// Cache singkat (30 detik) untuk mengurangi roundtrip DB pada request beruntun dari game client.
const appKeyCache = new Map<
  string,
  {
    id: string;
    developerId: string;
    name: string;
    requestRetention: number;
    exp: number;
    lastTouch: number;
  }
>();

export function clearAppKeyCache(): void {
  appKeyCache.clear();
}

const DEMO_PUBLISHABLE_KEY = 'lp_live_demo_pet_battle_sd_2026_client_key';
const LEGACY_DEMO_ALIAS_KEY = 'lp_live_demo_pet_battle_sd_2026_secret_key';

function getLookupHashes(key: string): { cacheKey: string; hashes: string[] } {
  const primary = hashApiKey(key);
  if (key === DEMO_PUBLISHABLE_KEY) return { cacheKey: primary, hashes: [primary, hashApiKey(LEGACY_DEMO_ALIAS_KEY)] };
  if (key === LEGACY_DEMO_ALIAS_KEY) return { cacheKey: primary, hashes: [primary, hashApiKey(DEMO_PUBLISHABLE_KEY)] };
  return { cacheKey: primary, hashes: [primary] };
}

/**
 * Autentikasi aplikasi client: header `X-API-Key: <key>`.
 * Mengisi `req.clientApp` sehingga seluruh query downstream wajib difilter per appId (isolasi multi-client).
 */
export const apiKeyAuth = asyncHandler(async (req, _res, next) => {
  const key = req.header('x-api-key');
  if (!key) throw ApiError.unauthorized('Header X-API-Key diperlukan');

  const { cacheKey, hashes } = getLookupHashes(key);
  const now = Date.now();
  let cached = appKeyCache.get(cacheKey);

  if (!cached || cached.exp < now) {
    let app = null;
    for (const h of hashes) {
      app = await prisma.app.findUnique({ where: { apiKeyHash: h } });
      if (app) break;
    }
    if (!app || !app.isActive || app.revokedAt) throw ApiError.unauthorized('API Key tidak valid');
    cached = {
      id: app.id,
      developerId: app.developerId,
      name: app.name,
      requestRetention: app.requestRetention,
      exp: now + 30_000,
      lastTouch: cached?.lastTouch ?? 0,
    };
    appKeyCache.set(cacheKey, cached);
  }

  req.clientApp = {
    id: cached.id,
    developerId: cached.developerId,
    name: cached.name,
    requestRetention: cached.requestRetention,
  };

  // Perbarui lastUsedAt maksimal 1x per 60 detik agar tidak membebani pooler koneksi.
  if (now - cached.lastTouch > 60_000) {
    cached.lastTouch = now;
    prisma.app.update({ where: { id: cached.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
  }
  next();
});
