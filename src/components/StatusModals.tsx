import { Flame, Star } from 'lucide-react';
import type { LevelDef } from '../game/types';
import { CagedGargoylePreview } from './CagedGargoylePreview';

interface PauseModalProps {
  level: LevelDef;
  onResume: () => void;
  onRestart: () => void;
  onOpenGuide: () => void;
  onTitle: () => void;
}

export function PauseModal({ level, onResume, onRestart, onOpenGuide, onTitle }: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0f1217]/65 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="stone-panel w-full max-w-xs rounded-lg p-6 text-center"
      >
        <h2
          id="pause-title"
          className="font-display text-2xl font-bold tracking-[0.1em] text-[#efe8d8]"
        >
          Paused
        </h2>
        <p className="mt-1 text-xs text-[#a7a093]">
          Level {level.levelNumber} · {level.name}
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="stone-cta cursor-pointer rounded-md px-4 py-2.5 text-sm font-bold tracking-wide"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onOpenGuide}
            className="stone-button cursor-pointer rounded-md px-4 py-2.5 text-sm font-medium text-[#e6be72]"
          >
            How to Play
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="stone-button cursor-pointer rounded-md px-4 py-2.5 text-sm font-medium text-[#e6dfd1]"
          >
            Restart Level
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="stone-button cursor-pointer rounded-md px-4 py-2.5 text-sm font-medium text-[#c2bbb0]"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}

interface OutcomeModalProps {
  outcome: 'won' | 'lost';
  level: LevelDef;
  moves: number;
  stars: number;
  roundScore: number;
  bestScore: number;
  streak: number;
  bestStreak: number;
  totalStars: number;
  onNextLevel: () => void;
  onRetry: () => void;
  onNewBoard: () => void;
  onOpenCustom: () => void;
}

export function OutcomeModal({
  outcome,
  level,
  moves,
  stars,
  roundScore,
  bestScore,
  streak,
  bestStreak,
  totalStars,
  onNextLevel,
  onRetry,
  onNewBoard,
  onOpenCustom,
}: OutcomeModalProps) {
  const isWin = outcome === 'won';
  const parDiff = moves - level.par;
  const parText = parDiff <= 0 ? (parDiff === 0 ? 'Par' : `${Math.abs(parDiff)} under`) : `+${parDiff}`;
  const starNote =
    stars >= 3 ? 'Mastered · Par or better' : stars === 2 ? 'Sharp · Within 2 of par' : 'Courtyard Cleared';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0f1217]/65 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="outcome-title"
        className="stone-panel w-full max-w-sm rounded-lg p-5 text-center sm:p-6"
      >
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#b4ad9f]">
          Level {level.levelNumber} · {level.name}
        </p>
        <h2
          id="outcome-title"
          className={`mt-1 font-display text-3xl font-bold tracking-[0.08em] ${
            isWin ? 'text-[#f0c06c]' : 'text-[#e38678]'
          }`}
        >
          {isWin ? 'Caught!' : 'Out of Moves'}
        </h2>

        {isWin && (
          <div className="mt-2.5 flex flex-col items-center gap-1" aria-label={`${stars} out of 3 stars`}>
            <div className="flex items-center justify-center gap-2">
              {[1, 2, 3].map((n) => {
                const earned = n <= stars;
                return (
                  <Star
                    key={n}
                    className={`h-7 w-7 transition-transform ${
                      earned
                        ? stars >= 3
                          ? 'fill-[#ffd166] text-[#fff3cf] drop-shadow-[0_0_16px_rgba(255,209,102,0.8)]'
                          : 'fill-[#f0c06c] text-[#f7dca2] drop-shadow-[0_0_10px_rgba(240,192,108,0.45)]'
                        : 'fill-[#1e232b] text-[#5e594f]'
                    } ${n === 2 ? '-translate-y-0.5 scale-115' : ''}`}
                  />
                );
              })}
            </div>
            <span
              className={`text-[11px] font-medium tracking-wide ${
                stars >= 3 ? 'text-[#ffe08a]' : 'text-[#d8b976]'
              }`}
            >
              {starNote}
            </span>
          </div>
        )}

        {isWin && (
          <CagedGargoylePreview
            archetype={level.archetype}
            secondArchetype={level.secondGargoyle?.archetype}
          />
        )}

        <div className="mt-3.5 grid grid-cols-3 gap-2 border-y border-[#c4baa8]/15 py-3">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-[0.12em] text-[#9b9488]">
              Moves
            </span>
            <span className="font-display tabular-nums text-2xl font-bold text-[#efe8d8]">
              {moves}
            </span>
            <span className="text-[11px] text-[#e6be72]">{parText}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-[0.12em] text-[#9b9488]">
              {isWin ? 'Streak' : 'Par'}
            </span>
            <span className="font-display tabular-nums text-2xl font-bold text-[#efe8d8] inline-flex items-center justify-center gap-1">
              {isWin ? (
                <>
                  <Flame className="h-4 w-4 fill-[#f0a44c] text-[#f7dca2]" />
                  {streak}
                </>
              ) : (
                level.par
              )}
            </span>
            <span className="text-[11px] text-[#a7a093]">
              {isWin ? `Best ${bestStreak}` : `Max ${level.maxMoves}`}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-[0.12em] text-[#9b9488]">
              {isWin ? 'Earned' : 'Best'}
            </span>
            <span className="font-display tabular-nums text-2xl font-bold text-[#efe8d8]">
              {isWin ? `+${roundScore}` : bestScore}
            </span>
            <span className="text-[11px] text-[#a7a093]">
              {isWin ? `${totalStars}★ total` : `Best streak ${bestStreak}`}
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          {isWin ? (
            <button
              type="button"
              data-start="true"
              onClick={onNextLevel}
              className="stone-cta cursor-pointer rounded-md px-5 py-3 font-display text-sm font-bold tracking-[0.1em] uppercase"
            >
              Next Level
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRetry}
              className="stone-cta cursor-pointer rounded-md px-5 py-3 font-display text-sm font-bold tracking-[0.1em] uppercase"
            >
              Try Again
            </button>
          )}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onRetry}
              className="stone-button cursor-pointer rounded-md px-2.5 py-2 text-xs font-medium text-[#e6dfd1]"
            >
              Replay
            </button>
            <button
              type="button"
              onClick={onNewBoard}
              className="stone-button cursor-pointer rounded-md px-2.5 py-2 text-xs font-medium text-[#e6dfd1]"
            >
              New Board
            </button>
            <button
              type="button"
              onClick={onOpenCustom}
              className="stone-button cursor-pointer rounded-md px-2.5 py-2 text-xs font-medium text-[#e6be72]"
            >
              Custom
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
