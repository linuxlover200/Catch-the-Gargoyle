// Safe mobile vibration haptics utility (no-op on desktop/unsupported browsers)
export type HapticPattern =
  | 'tap'
  | 'slide'
  | 'eject'
  | 'spring'
  | 'boulder'
  | 'shatter'
  | 'lightning'
  | 'catch'
  | 'defeat';

const PATTERNS: Record<HapticPattern, number | number[]> = {
  tap: 12,
  slide: 18,
  eject: [24, 30, 18],
  spring: [16, 20, 32],
  boulder: [30, 22, 42],
  shatter: [20, 16, 38],
  lightning: [14, 18, 14, 24],
  catch: [45, 35, 70],
  defeat: [40, 60, 40],
};

export function triggerHaptic(pattern: HapticPattern): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(PATTERNS[pattern]);
    }
  } catch {
    // Ignore restricted iframe / browser vibration denials
  }
}
