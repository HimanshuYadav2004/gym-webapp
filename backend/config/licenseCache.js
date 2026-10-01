// In-memory cache of each gym's license status, so the license gate in
// authMiddleware doesn't cost a database round trip on every request.
// Anything that changes a license must call forgetLicense() right after.
const TTL_MS = 60 * 1000;
const cache = new Map();

export const getCachedLicense = (gymOwnerId) => {
  const hit = cache.get(gymOwnerId);
  if (!hit) return null;
  if (Date.now() - hit.at > TTL_MS) {
    cache.delete(gymOwnerId);
    return null;
  }
  return hit.license;
};

export const setCachedLicense = (gymOwnerId, license) => {
  cache.set(gymOwnerId, { license, at: Date.now() });
};

export const forgetLicense = (gymOwnerId) => {
  cache.delete(gymOwnerId);
};
