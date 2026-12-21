import { LoaderCircle, X } from 'lucide-react';
import { useState } from 'react';
import {
  DEFAULT_CUSTOM_OPTIONS,
  type CustomLevelGenerationProgress,
  type CustomLevelOptions,
} from '../game/generator';
import { GARGOYLE_META, type GargoyleArchetype } from '../game/types';

interface CustomLevelModalProps {
  initialOptions?: CustomLevelOptions;
  onGenerate: (options: CustomLevelOptions) => void;
  generationProgress: CustomLevelGenerationProgress | null;
  generationError: string | null;
  onCancelGeneration: () => void;
  onClose: () => void;
}

const ARCHETYPES: GargoyleArchetype[] = [
  'stalker',
  'sentinel',
  'skitter',
  'echowing',
];

const BOARD_SIZES: Array<5 | 6 | 7 | 8> = [5, 6, 7, 8];

const DENSITY_OPTIONS: Array<{ value: 'none' | 'few' | 'normal' | 'many'; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'few', label: 'Few' },
  { value: 'normal', label: 'Normal' },
  { value: 'many', label: 'Many' },
];

const WALL_DENSITY: Array<{ value: 'few' | 'normal' | 'many'; label: string }> = [
  { value: 'few', label: '1' },
  { value: 'normal', label: '2' },
  { value: 'many', label: '3+' },
];

type MechKey =
  | 'includeVents'
  | 'includeDeflectors'
  | 'includeChimes'
  | 'includeTurnstiles'
  | 'includeGates'
  | 'includeTrapDoors'
  | 'includeSprings'
  | 'includePortals'
  | 'includeMoss'
  | 'includeStickyMoss'
  | 'includeCracked'
  | 'includeDecoy';

const MECHANISMS: Array<{ key: MechKey; label: string }> = [
  { key: 'includeVents', label: 'Wind Vents' },
  { key: 'includeDeflectors', label: 'Wind Deflectors' },
  { key: 'includeChimes', label: 'Echo Chimes' },
  { key: 'includeTurnstiles', label: 'Turnstiles' },
  { key: 'includeGates', label: 'Gates & Levers' },
  { key: 'includeTrapDoors', label: 'Trap Doors' },
  { key: 'includeSprings', label: 'Spring Launchers' },
  { key: 'includePortals', label: 'Portals' },
  { key: 'includeMoss', label: 'Wet Moss' },
  { key: 'includeStickyMoss', label: 'Sticky Moss' },
  { key: 'includeCracked', label: 'Cracked Slabs' },
  { key: 'includeDecoy', label: 'Decoy Pit' },
];

export function CustomLevelModal({
  initialOptions,
  onGenerate,
  generationProgress,
  generationError,
  onCancelGeneration,
  onClose,
}: CustomLevelModalProps) {
  const [opts, setOpts] = useState<CustomLevelOptions>(
    initialOptions ?? DEFAULT_CUSTOM_OPTIONS
  );

  const toggle = (key: keyof CustomLevelOptions) => {
    setOpts((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0f1217]/72 p-3 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="custom-level-title"
        className="stone-panel flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-lg"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#c4baa8]/15 px-5 py-3.5">
          <div>
            <h2
              id="custom-level-title"
              className="font-display text-xl font-bold tracking-[0.08em] text-[#efe8d8]"
            >
              {generationProgress ? 'Crafting Your Courtyard' : 'Custom Level'}
            </h2>
            <p className="text-[11px] text-[#a7a093]">
              {generationProgress
                ? 'Testing layouts and tuning a solvable challenge'
                : 'Choose courtyard layout & mechanisms'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close custom level settings"
            onClick={onClose}
            disabled={Boolean(generationProgress)}
            className="stone-button flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-[#d9d2c4] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {generationProgress ? (
          <div
            className="flex flex-1 flex-col items-center justify-center px-7 py-12 text-center"
            role="status"
            aria-live="polite"
          >
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-[#e6be72]/35 bg-[#e6be72]/10 text-[#f0c06c]">
              <LoaderCircle className="h-9 w-9 animate-spin" />
            </div>
            <h3 className="font-display text-lg font-bold tracking-wide text-[#efe8d8]">
              Finding a great layout
            </h3>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#b8b1a4]">
              {generationProgress.phase === 'searching'
                ? 'Trying varied courtyards and checking that each one can be solved.'
                : generationProgress.phase === 'simplifying'
                  ? 'Testing simpler obstacle patterns to keep the puzzle fair.'
                  : 'Finishing a verified fallback layout.'}
            </p>
            <div className="mt-7 w-full max-w-sm">
              <div className="mb-2 flex justify-between text-xs font-semibold text-[#d7cdb9]">
                <span>Layouts tested</span>
                <span>
                  {generationProgress.tried} / {generationProgress.total}
                </span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-[#2a2d32]"
                role="progressbar"
                aria-label="Layouts tested"
                aria-valuemin={0}
                aria-valuemax={generationProgress.total}
                aria-valuenow={generationProgress.tried}
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#c38b3c] to-[#f0c06c] transition-[width] duration-300"
                  style={{
                    width: `${Math.min(
                      100,
                      (generationProgress.tried / generationProgress.total) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>
        ) : (
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-left">
          {generationError && (
            <p
              className="rounded-md border border-[#d77868]/35 bg-[#642e2a]/25 px-3 py-2 text-sm text-[#ffc0b2]"
              role="alert"
            >
              {generationError}
            </p>
          )}
          {/* Board size */}
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a7a093]">
              Board Size
            </label>
            <div className="mt-1.5 grid grid-cols-4 gap-1.5">
              {BOARD_SIZES.map((sz) => {
                const active = opts.boardSize === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setOpts((p) => ({ ...p, boardSize: sz }))}
                    className={`cursor-pointer rounded-md py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'border border-[#e6be72] bg-[#e6be72]/18 text-[#f7dca2]'
                        : 'stone-button text-[#c7c0b2]'
                    }`}
                  >
                    {sz}×{sz}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Gargoyle archetype + Twin toggle */}
          <div>
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a7a093]">
                Gargoyle
              </label>
              <button
                type="button"
                onClick={() => toggle('twinGargoyles')}
                className={`cursor-pointer rounded px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                  opts.twinGargoyles
                    ? 'border border-[#e6be72] bg-[#e6be72]/20 text-[#f7dca2]'
                    : 'border border-[#c4baa8]/25 bg-[#1b2028] text-[#b8b1a4]'
                }`}
              >
                {opts.twinGargoyles ? 'Twin Gargoyles: On' : 'Twin Gargoyles: Off'}
              </button>
            </div>
            <div className="mt-1.5 grid grid-cols-4 gap-1.5">
              {ARCHETYPES.map((arch) => {
                const active = opts.archetype === arch;
                const shortName =
                  arch === 'echowing'
                    ? 'Echo'
                    : GARGOYLE_META[arch].label.split(' ')[1];
                return (
                  <button
                    key={arch}
                    type="button"
                    onClick={() => setOpts((p) => ({ ...p, archetype: arch }))}
                    className={`cursor-pointer whitespace-nowrap rounded-md px-1.5 py-2 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'border border-[#e6be72] bg-[#e6be72]/18 text-[#f7dca2]'
                        : 'stone-button text-[#c7c0b2]'
                    }`}
                    title={GARGOYLE_META[arch].trait}
                  >
                    {shortName}
                  </button>
                );
              })}
            </div>
            <p className="mt-1 text-[11px] text-[#9b9488]">
              {GARGOYLE_META[opts.archetype].label}: {GARGOYLE_META[opts.archetype].trait}
            </p>
          </div>

          {/* Bushes & Hedges */}
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a7a093]">
              Bushes &amp; Hedges
            </label>
            <div className="mt-1.5 grid grid-cols-4 gap-1.5">
              {DENSITY_OPTIONS.map((d) => {
                const active = opts.hedges === d.value;
                return (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => setOpts((p) => ({ ...p, hedges: d.value }))}
                    className={`cursor-pointer rounded-md py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border border-[#76b072] bg-[#558c52]/28 text-[#d4f0cf]'
                        : 'stone-button text-[#c7c0b2]'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sliding Walls */}
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a7a093]">
              Sliding Walls
            </label>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {WALL_DENSITY.map((d) => {
                const active = opts.walls === d.value;
                return (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => setOpts((p) => ({ ...p, walls: d.value }))}
                    className={`cursor-pointer rounded-md py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border border-[#e6be72] bg-[#e6be72]/18 text-[#f7dca2]'
                        : 'stone-button text-[#c7c0b2]'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => toggle('includeWideWalls')}
                className={`cursor-pointer rounded-md py-1.5 text-[11px] font-medium transition-colors ${
                  opts.includeWideWalls
                    ? 'border border-[#e6be72]/80 bg-[#e6be72]/16 text-[#f7dca2]'
                    : 'stone-button text-[#9e978a]'
                }`}
              >
                Wide 2-Tile Barriers
              </button>
              <button
                type="button"
                onClick={() => toggle('includeEjectable')}
                className={`cursor-pointer rounded-md py-1.5 text-[11px] font-medium transition-colors ${
                  opts.includeEjectable
                    ? 'border border-[#e6be72]/80 bg-[#e6be72]/16 text-[#f7dca2]'
                    : 'stone-button text-[#9e978a]'
                }`}
              >
                Ejectable Rim Chutes
              </button>
            </div>
          </div>

          {/* Mechanisms */}
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a7a093]">
              Mechanisms
            </label>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {MECHANISMS.map(({ key, label }, idx) => {
                const active = opts[key];
                const spanFull = idx === MECHANISMS.length - 1 && MECHANISMS.length % 2 === 1;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggle(key)}
                    className={`cursor-pointer rounded-md px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                      spanFull ? 'col-span-2 text-center' : 'text-left'
                    } ${
                      active
                        ? 'border border-[#e6be72]/80 bg-[#e6be72]/16 text-[#f3dfb0]'
                        : 'stone-button text-[#9a9387]'
                    }`}
                  >
                    {active ? '✓ ' : ''}
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        )}

        {/* Footer actions */}
        <div className="flex items-center gap-2 border-t border-[#c4baa8]/15 px-5 py-3.5">
          {generationProgress ? (
            <button
              type="button"
              onClick={onCancelGeneration}
              className="stone-button flex-1 cursor-pointer rounded-md px-4 py-2.5 text-xs font-medium text-[#d4cdc0]"
            >
              Cancel Generation
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="stone-button cursor-pointer rounded-md px-4 py-2.5 text-xs font-medium text-[#d4cdc0]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onGenerate(opts)}
                className="stone-cta flex-1 cursor-pointer rounded-md px-5 py-2.5 font-display text-sm font-bold tracking-[0.1em] uppercase"
              >
                Generate Level
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
