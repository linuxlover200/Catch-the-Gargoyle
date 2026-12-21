import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  highestLevel: number;
  bestScore: number;
  onStart: (levelNumber: number) => void;
  onOpenCustom: () => void;
  onOpenGuide: () => void;
}

export function TitleOverlay({
  highestLevel,
  bestScore,
  onStart,
  onOpenCustom,
  onOpenGuide,
}: TitleOverlayProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between px-4 py-6 sm:py-8">
      {/* Upper calm negative-space lockup over live rotating 3D courtyard */}
      <div className="flex flex-col items-center text-center">
        {/* Bespoke carved stone gargoyle emblem */}
        <svg
          viewBox="0 0 120 44"
          className="mb-2 h-10 w-28 sm:h-12 sm:w-32 drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]"
          aria-hidden="true"
        >
          <path
            d="M60 6 L46 22 L12 10 L26 28 L42 30 L52 38 L68 38 L78 30 L94 28 L108 10 L74 22 Z"
            fill="#2b3038"
            stroke="#c8b89a"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M60 12 L52 24 L60 32 L68 24 Z"
            fill="#3a3f48"
            stroke="#e0aa52"
            strokeWidth="1.5"
          />
          <rect x="54" y="21" width="4" height="2.4" fill="#f4a63a" />
          <rect x="62" y="21" width="4" height="2.4" fill="#f4a63a" />
        </svg>

        <h1
          className="font-display text-3xl font-bold tracking-[0.12em] text-[#efe8d8] sm:text-5xl"
          style={{
            textShadow: '0 3px 0 rgba(16,18,22,0.95), 0 10px 28px rgba(0,0,0,0.75)',
            textWrap: 'balance',
          }}
        >
          Catch the Gargoyle
        </h1>
      </div>

      {/* Lower CTA cluster keeping center 3D stone board unobstructed */}
      <div className="pointer-events-auto flex flex-col items-center gap-3 pb-1">
        <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart(highestLevel > 1 ? highestLevel : 1);
            }}
            className="stone-cta cursor-pointer rounded-md px-8 py-3 font-display text-base font-bold tracking-[0.12em] uppercase sm:px-9 sm:text-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd069]"
          >
            {highestLevel > 1 ? `Play Level ${highestLevel}` : 'Play'}
          </button>

          {highestLevel > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart(1);
              }}
              className="stone-button cursor-pointer rounded-md px-4 py-3 text-sm font-medium text-[#d9d2c4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd069]"
            >
              Level 1
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenGuide();
            }}
            className="stone-button cursor-pointer rounded-md px-4 py-3 text-sm font-medium text-[#dfd8ca] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd069]"
          >
            How to Play
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenCustom();
            }}
            className="stone-button cursor-pointer rounded-md px-4 py-3 text-sm font-medium text-[#e6be72] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd069]"
          >
            Custom
          </button>

          <PWAInstallButton variant="default" />
        </div>

        <p
          className="text-xs tracking-wide text-[#c7c0b2] sm:text-sm"
          style={{ textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}
        >
          Drag to rotate · Tap mechanisms to herd into the trap ·{' '}
          <span className="tabular-nums text-[#e6be72]">
            {bestScore > 0 ? `Best ${bestScore}` : 'Endless Stone Puzzles'}
          </span>
        </p>
      </div>
    </div>
  );
}
