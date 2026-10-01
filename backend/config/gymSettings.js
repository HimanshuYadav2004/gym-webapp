import prisma from './db.js';

// Per-gym policies, stored as JSON on GymOwner.settings. Anything missing
// falls back to these defaults, so new keys never need a data migration.
export const DEFAULT_SETTINGS = {
  graceDays: 3, // days after a plan ends that still count as "just ended" (late renewals back-date into this window)
  lapsedAfterDays: 30, // ended longer than this = lapsed: off the fees-due list, onto "bring them back"
  admissionFee: 0, // one-time joining fee suggested when adding a member (0 = none)
  freezeMaxDays: 30 // most days one plan can be paused in total
};

const LIMITS = {
  graceDays: [0, 60],
  lapsedAfterDays: [1, 365],
  admissionFee: [0, 100000],
  freezeMaxDays: [0, 365]
};

// Merge stored values over the defaults, dropping unknown keys and clamping numbers.
export const normalizeSettings = (raw) => {
  const out = { ...DEFAULT_SETTINGS };
  if (raw && typeof raw === 'object') {
    for (const [key, [min, max]] of Object.entries(LIMITS)) {
      const n = Number(raw[key]);
      if (raw[key] !== undefined && raw[key] !== '' && Number.isFinite(n)) {
        out[key] = Math.min(Math.max(Math.round(n), min), max);
      }
    }
  }
  return out;
};

export const getGymSettings = async (gymOwnerId) => {
  const owner = await prisma.gymOwner.findUnique({ where: { id: gymOwnerId }, select: { settings: true } });
  return normalizeSettings(owner?.settings);
};
