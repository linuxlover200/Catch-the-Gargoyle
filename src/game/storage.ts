const STORAGE_KEY = 'catch_the_gargoyle_save_v1';

export interface SaveData {
  highestLevel: number;
  bestScore: number;
  totalScore: number;
  streak: number;
  bestStreak: number;
  totalStars: number;
  levelStars: Record<number, number>;
  muted: boolean;
  hasSeenIntro: boolean;
  seenMechanisms: string[];
}

const DEFAULT_SAVE: SaveData = {
  highestLevel: 1,
  bestScore: 0,
  totalScore: 0,
  streak: 0,
  bestStreak: 0,
  totalStars: 0,
  levelStars: {},
  muted: false,
  hasSeenIntro: false,
  seenMechanisms: [],
};

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, seenMechanisms: [], levelStars: {} };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const streak = Math.max(0, Math.floor(Number(parsed.streak) || 0));
    const rawStars =
      parsed.levelStars && typeof parsed.levelStars === 'object' ? parsed.levelStars : {};
    const levelStars: Record<number, number> = {};
    for (const [k, v] of Object.entries(rawStars)) {
      const lv = Math.floor(Number(k));
      const st = Math.max(0, Math.min(3, Math.floor(Number(v) || 0)));
      if (lv > 0 && st > 0) levelStars[lv] = st;
    }
    const sumStars = Object.values(levelStars).reduce((a, b) => a + b, 0);
    return {
      highestLevel: Math.max(1, Math.floor(Number(parsed.highestLevel) || 1)),
      bestScore: Math.max(0, Math.floor(Number(parsed.bestScore) || 0)),
      totalScore: Math.max(0, Math.floor(Number(parsed.totalScore) || 0)),
      streak,
      bestStreak: Math.max(streak, Math.floor(Number(parsed.bestStreak) || 0)),
      totalStars: Math.max(sumStars, Math.floor(Number(parsed.totalStars) || 0)),
      levelStars,
      muted: Boolean(parsed.muted),
      hasSeenIntro: Boolean(parsed.hasSeenIntro),
      seenMechanisms: Array.isArray(parsed.seenMechanisms)
        ? parsed.seenMechanisms.filter((x): x is string => typeof x === 'string')
        : [],
    };
  } catch {
    return { ...DEFAULT_SAVE, seenMechanisms: [], levelStars: {} };
  }
}

export function persistSave(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
