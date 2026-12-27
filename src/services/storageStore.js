import { createSeedDatabase } from '../data/mockData';
import { STORAGE_KEYS } from '../utils/constants';

/**
 * Single source of truth for mock-mode persistence.
 * Mirrors future MySQL tables via FastAPI + SQLAlchemy snake_case schemas.
 */
export function readMockDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DB_STATE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.patients) && Array.isArray(parsed.doctors)) {
        const seed = createSeedDatabase();
        return {
          ...seed,
          ...parsed,
          lab_orders: Array.isArray(parsed.lab_orders) ? parsed.lab_orders : seed.lab_orders,
          follow_ups: Array.isArray(parsed.follow_ups) ? parsed.follow_ups : [],
        };
      }
    }
  } catch {
    // Fallback to clean seed
  }
  const seed = createSeedDatabase();
  writeMockDb(seed);
  return seed;
}

export function writeMockDb(db) {
  try {
    localStorage.setItem(STORAGE_KEYS.DB_STATE, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors
  }
  return db;
}

export function deduplicateById(items = []) {
  const seen = new Set();
  return items.filter((item) => {
    if (!item?.id || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}
