import { useEffect, useState } from 'react';
import axios from 'axios';

// Same defaults as backend/config/gymSettings.js, used until the real ones load.
export const DEFAULT_SETTINGS = { graceDays: 3, lapsedAfterDays: 30, admissionFee: 0, freezeMaxDays: 30 };

let cached = null;
let inflight = null;
const listeners = new Set();

// On logout, so the next gym signing in on this phone doesn't see these.
export const clearGymSettingsCache = () => {
  cached = null;
};

export const setGymSettingsCache = (settings) => {
  cached = settings;
  listeners.forEach((fn) => fn(settings));
};

// The gym's policies (grace days, admission fee…), fetched once and shared.
export const useGymSettings = () => {
  const [settings, setSettings] = useState(cached || DEFAULT_SETTINGS);

  useEffect(() => {
    listeners.add(setSettings);
    if (!cached) {
      inflight =
        inflight ||
        axios
          .get('/api/settings')
          .then((res) => setGymSettingsCache(res.data.settings))
          .catch(() => {})
          .finally(() => {
            inflight = null;
          });
    }
    return () => listeners.delete(setSettings);
  }, []);

  return settings;
};
