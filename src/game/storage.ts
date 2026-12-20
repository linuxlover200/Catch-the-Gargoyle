const STORAGE_KEY = 'catch_the_gargoyle_save_v1';

export interface SaveData {
  highestLevel: number;
  bestScore: number;
  totalScore: number;
  streak: number;
  muted: boolean;
}

const DEFAULT_SAVE: SaveData = {
  highestLevel: 1,
  bestScore: 0,
  totalScore: 0,
  streak: 0,
  muted: false,
};

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      highestLevel: Math.max(1, Math.floor(Number(parsed.highestLevel) || 1)),
      bestScore: Math.max(0, Math.floor(Number(parsed.bestScore) || 0)),
      totalScore: Math.max(0, Math.floor(Number(parsed.totalScore) || 0)),
      streak: Math.max(0, Math.floor(Number(parsed.streak) || 0)),
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function persistSave(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
