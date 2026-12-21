import {
  Check,
  Clock,
  Eye,
  Flame,
  HelpCircle,
  Lightbulb,
  Pause,
  RotateCcw,
  RotateCw,
  Shuffle,
  SlidersHorizontal,
  Star,
  Volume2,
  VolumeX,
  RefreshCw,
  X,
} from 'lucide-react';
import { GARGOYLE_META, type DynamicState, type LevelDef } from '../game/types';

interface HudOverlayProps {
  level: LevelDef;
  state: DynamicState;
  totalScore: number;
  totalStars: number;
  streak: number;
  muted: boolean;
  hoverHint: string | null;
  previewMode: boolean;
  previewCount: number;
  maxPreviewCount: number;
  previewSummary: string | null;
  previewOutcome: 'playing' | 'won' | 'lost' | null;
  onWait: () => void;
  onHint: () => void;
  onTogglePreviewMode: () => void;
  onStepBackPreview: () => void;
  onConfirmPreview: () => void;
  onCancelPreview: () => void;
  onRotateLeft: () => void;
  onRotateRight: () => void;
  onReset: () => void;
  onNewBoard: () => void;
  onOpenCustom: () => void;
  onOpenGuide: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

export function HudOverlay({
  level,
  state,
  totalScore,
  totalStars,
  streak,
  muted,
  hoverHint,
  previewMode,
  previewCount,
  maxPreviewCount,
  previewSummary,
  previewOutcome,
  onWait,
  onHint,
  onTogglePreviewMode,
  onStepBackPreview,
  onConfirmPreview,
  onCancelPreview,
  onRotateLeft,
  onRotateRight,
  onReset,
  onNewBoard,
  onOpenCustom,
  onOpenGuide,
  onToggleMute,
  onPause,
}: HudOverlayProps) {
  const meta = GARGOYLE_META[level.archetype];
  const movesLeft = Math.max(0, level.maxMoves - state.moves);
  const lowMoves = movesLeft <= 2 && state.status === 'playing';
  const totalGargoyles = 1 + (level.secondGargoyle ? 1 : 0);
  const caughtCount =
    (state.primaryCaught ? 1 : 0) +
    (state.extraGargoyles?.filter((g) => g.caught).length ?? 0);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2 sm:p-4">
      {/* Compact Top Perimeter Bar (unboxed carved stone strip, <= 12% mobile height) */}
      <div className="flex items-start justify-between gap-1.5 sm:gap-2">
        {/* Left: Level & Gargoyle Readout */}
        <div className="stone-panel pointer-events-auto flex items-center gap-2 rounded-md px-2 py-1 sm:gap-4 sm:px-4 sm:py-2">
          <div className="flex flex-col leading-none">
            <span className="text-[9px] font-medium uppercase tracking-[0.12em] text-[#a7a093] sm:text-[10px] sm:tracking-[0.14em]">
              Level
            </span>
            <span className="font-display tabular-nums text-base font-bold text-[#efe8d8] sm:text-2xl">
              {level.levelNumber}
            </span>
          </div>

          <div className="h-6 w-px bg-[#c4baa8]/20 sm:h-7" aria-hidden="true" />

          <div className="hidden sm:flex flex-col leading-tight">
            <span className="text-xs font-semibold text-[#e6dfd1] whitespace-nowrap">
              {totalGargoyles > 1 && level.secondGargoyle
                ? `${meta.label} + ${GARGOYLE_META[level.secondGargoyle.archetype].label}`
                : meta.label}
            </span>
            <span className="text-[11px] text-[#a7a093] whitespace-nowrap">
              {totalGargoyles > 1 ? `${caughtCount}/${totalGargoyles} caught` : meta.trait}
            </span>
          </div>

          <div className="hidden sm:block h-7 w-px bg-[#c4baa8]/20" aria-hidden="true" />

          <div className="flex items-baseline gap-2 sm:gap-4">
            {totalGargoyles > 1 && (
              <div className="flex flex-col leading-none sm:hidden">
                <span className="text-[9px] font-medium uppercase tracking-[0.12em] text-[#a7a093]">
                  Caught
                </span>
                <span className="font-display tabular-nums text-base font-bold text-[#e6be72]">
                  {caughtCount}/{totalGargoyles}
                </span>
              </div>
            )}

            <div className="flex flex-col leading-none">
              <span className="text-[9px] font-medium uppercase tracking-[0.12em] text-[#a7a093] sm:text-[10px] sm:tracking-[0.14em]">
                Moves
              </span>
              <span
                className={`font-display tabular-nums text-base font-bold sm:text-2xl ${
                  lowMoves ? 'text-[#e8796b]' : 'text-[#efe8d8]'
                }`}
              >
                {state.moves}
                <span className="text-xs font-semibold text-[#8f897d] sm:text-sm">
                  /{level.maxMoves}
                </span>
              </span>
            </div>

            <div className="flex flex-col leading-none">
              <span className="text-[9px] font-medium uppercase tracking-[0.12em] text-[#a7a093] sm:text-[10px] sm:tracking-[0.14em]">
                Par
              </span>
              <span className="font-display tabular-nums text-base font-bold text-[#e6be72] sm:text-2xl">
                {level.par}
              </span>
            </div>

            <div className="hidden md:flex flex-col leading-none">
              <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#a7a093]">
                Score
              </span>
              <span className="font-display tabular-nums text-xl font-bold text-[#efe8d8]">
                {totalScore}
              </span>
            </div>

            <div className="hidden lg:flex flex-col leading-none">
              <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#a7a093]">
                Stars
              </span>
              <span className="font-display tabular-nums text-xl font-bold text-[#f0c06c] inline-flex items-center gap-1">
                <Star className="h-3.5 w-3.5 fill-[#f0c06c] text-[#f7dca2]" />
                {totalStars}
              </span>
            </div>

            {streak > 0 && (
              <div className="hidden md:flex flex-col leading-none">
                <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#a7a093]">
                  Streak
                </span>
                <span className="font-display tabular-nums text-xl font-bold text-[#f0a44c] inline-flex items-center gap-0.5">
                  <Flame className="h-3.5 w-3.5 fill-[#f0a44c] text-[#f7dca2]" />
                  {streak}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Compact Utility Square Icon Buttons */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            aria-label="How to play"
            title="Guide [G]"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenGuide();
            }}
            className="stone-button flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#e2dbce] sm:h-10 sm:w-10"
          >
            <HelpCircle className="h-3.5 w-3.5 text-[#e6be72] sm:h-4 sm:w-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Custom level"
            title="Custom Level [C]"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenCustom();
            }}
            className="stone-button flex h-8 w-8 cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-medium text-[#e2dbce] sm:h-10 sm:w-auto sm:px-2.5"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#e6be72] sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Custom</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Reset level"
            title="Reset [R]"
            onClick={(e) => {
              e.currentTarget.blur();
              onReset();
            }}
            className="stone-button flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#e2dbce] sm:h-10 sm:w-10"
          >
            <RefreshCw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title="Mute [M]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="stone-button flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#e2dbce] sm:h-10 sm:w-10"
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause game"
            title="Pause [P]"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="stone-button flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#e2dbce] sm:h-10 sm:w-10"
          >
            <Pause className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>
      </div>

      {/* Bottom Unified Action Dock */}
      <div className="flex flex-col items-center gap-1.5 sm:gap-2">
        {previewCount > 0 ? (
          <div
            className="stone-panel pointer-events-auto flex max-w-[calc(100vw-1rem)] flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 rounded-lg border border-[#e6be72]/45 px-2.5 py-1.5 shadow-xl sm:flex-nowrap sm:px-3 sm:py-2"
            role="region"
            aria-label="Preview move confirmation"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="shrink-0 font-display text-xs font-bold tabular-nums tracking-wider text-[#f0c06c]">
                {previewCount}/{maxPreviewCount}
              </span>
              <span
                className={`truncate text-xs font-semibold tracking-wide sm:text-sm ${
                  previewOutcome === 'won'
                    ? 'text-[#ffcf66]'
                    : previewOutcome === 'lost'
                      ? 'text-[#e8796b]'
                      : 'text-[#efe8d8]'
                }`}
              >
                {previewSummary ?? 'Previewing chain'}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {previewCount > 1 && (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Remove last previewed move"
                  title="Step Back [Backspace]"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onStepBackPreview();
                  }}
                  className="stone-button flex h-9 cursor-pointer items-center justify-center rounded-md px-2.5 text-xs font-medium text-[#e6dfd1]"
                >
                  Back
                </button>
              )}
              <button
                type="button"
                tabIndex={-1}
                aria-label="Cancel previewed moves"
                title="Cancel [Esc]"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCancelPreview();
                }}
                className="stone-button flex h-9 cursor-pointer items-center justify-center gap-1 rounded-md px-2.5 text-xs font-medium text-[#e6dfd1]"
              >
                <X className="h-3.5 w-3.5 text-[#d98476]" />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label={previewCount > 1 ? `Accept ${previewCount} previewed moves` : 'Accept previewed move'}
                title="Accept Move [Enter]"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onConfirmPreview();
                }}
                className="flex h-9 cursor-pointer items-center justify-center gap-1 rounded-md border border-[#f2c872]/60 bg-[#9b6f26] px-3 text-xs font-bold tracking-wide text-[#fff7e2] transition-colors hover:bg-[#b5832e]"
              >
                <Check className="h-3.5 w-3.5" />
                <span>{previewCount > 1 ? `Accept ${previewCount}` : 'Accept'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="min-h-[22px] text-center">
            {hoverHint ? (
              <span className="rounded bg-[#181c22]/90 px-2.5 py-0.5 text-xs font-medium tracking-wide text-[#f0dca8]">
                {hoverHint}
              </span>
            ) : previewMode ? (
              <span className="rounded border border-[#e6be72]/35 bg-[#181c22]/90 px-2.5 py-0.5 text-xs font-medium tracking-wide text-[#f0c06c]">
                Preview on · Chain up to {maxPreviewCount} moves
              </span>
            ) : (
              <span className="rounded bg-[#181c22]/80 px-2 py-0.5 text-[11px] text-[#c7c0b2] sm:hidden">
                {totalGargoyles > 1 && level.secondGargoyle
                  ? `Twin: ${meta.label} + ${GARGOYLE_META[level.secondGargoyle.archetype].label}`
                  : `${meta.label} · ${meta.trait}`}
              </span>
            )}
          </div>
        )}

        <div
          className="stone-panel pointer-events-auto flex max-w-[calc(100vw-0.75rem)] items-center gap-1 rounded-lg p-1 sm:gap-1.5 sm:p-1.5"
          role="toolbar"
          aria-label="Board controls"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-label="Rotate board left"
            title="Rotate Left [Q]"
            onClick={(e) => {
              e.currentTarget.blur();
              onRotateLeft();
            }}
            className="stone-button flex h-11 min-w-10 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium text-[#e6dfd1] whitespace-nowrap shrink-0 sm:min-w-11 sm:px-2.5"
          >
            <RotateCcw className="h-4 w-4" />
            <span className="hidden sm:inline">Left</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Wait one turn"
            title="Wait [Space]"
            onClick={(e) => {
              e.currentTarget.blur();
              onWait();
            }}
            className="stone-button flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-semibold text-[#f3dfb0] whitespace-nowrap shrink-0 sm:px-3"
          >
            <Clock className="h-4 w-4" />
            <span>Wait</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={previewMode ? 'Disable move preview mode' : 'Enable move preview mode'}
            aria-pressed={previewMode}
            title="Preview Mode [V]"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePreviewMode();
            }}
            className={`stone-button flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap shrink-0 sm:px-3 ${
              previewMode
                ? 'border-[#e6be72]/75 bg-[#5c4820]/90 text-[#ffe6a8]'
                : 'text-[#e6dfd1]'
            }`}
          >
            <Eye className={`h-4 w-4 ${previewMode ? 'text-[#ffd069]' : 'text-[#a8c4d9]'}`} />
            <span>Preview</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Show hint"
            title="Hint [H]"
            onClick={(e) => {
              e.currentTarget.blur();
              onHint();
            }}
            className="stone-button flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-[#e6dfd1] whitespace-nowrap shrink-0 sm:px-3"
          >
            <Lightbulb className="h-4 w-4 text-[#e6be72]" />
            <span>Hint</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Generate new board"
            title="New Board [N]"
            onClick={(e) => {
              e.currentTarget.blur();
              onNewBoard();
            }}
            className="stone-button flex h-11 min-w-10 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium text-[#e6dfd1] whitespace-nowrap shrink-0 sm:min-w-11 sm:px-2.5"
          >
            <Shuffle className="h-4 w-4" />
            <span className="hidden sm:inline">Shuffle</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Rotate board right"
            title="Rotate Right [E]"
            onClick={(e) => {
              e.currentTarget.blur();
              onRotateRight();
            }}
            className="stone-button flex h-11 min-w-10 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium text-[#e6dfd1] whitespace-nowrap shrink-0 sm:min-w-11 sm:px-2.5"
          >
            <span className="hidden sm:inline">Right</span>
            <RotateCw className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
