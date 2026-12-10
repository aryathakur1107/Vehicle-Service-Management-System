import { DEFAULT_WORKSHOP_SETTINGS } from './constants.js';

const SETTINGS_STORAGE_KEY = 'autocare_pro_workshop_settings_v1';

export function loadWorkshopSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_WORKSHOP_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // Use defaults if storage is unavailable
  }
  return DEFAULT_WORKSHOP_SETTINGS;
}

export function saveWorkshopSettings(settings) {
  const merged = { ...DEFAULT_WORKSHOP_SETTINGS, ...settings };
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
  return merged;
}
