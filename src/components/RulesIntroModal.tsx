import {
  ArrowRight,
  BookOpen,
  Compass,
  RotateCcw,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  ALL_MECHANISM_ORDER,
  MECHANISM_GUIDES,
} from '../game/tutorials';
import { GARGOYLE_META, type GargoyleArchetype } from '../game/types';

interface RulesIntroModalProps {
  seenMechanisms: string[];
  hasSeenIntro: boolean;
  isOnTitle: boolean;
  onStartGame: () => void;
  onReplayTutorials: () => void;
  onClose: () => void;
}

const TABS: Array<{ id: 'basics' | 'gargoyles' | 'mechanisms'; label: string }> = [
  { id: 'basics', label: 'How to Play' },
  { id: 'gargoyles', label: 'Gargoyles' },
  { id: 'mechanisms', label: 'Mechanisms' },
];

const ARCHETYPE_LIST: GargoyleArchetype[] = [
  'stalker',
  'sentinel',
  'skitter',
  'echowing',
];

const ARCHETYPE_DETAILS: Record<GargoyleArchetype, string> = {
  stalker:
    'Always steps 1 tile away from the nearest open trap. Easy to read and great for learning walls, wind vents, and bells.',
  sentinel:
    'Patrols straight down corridors and flips 180° whenever it meets a hedge, wall, or edge. Block its sides to steer it straight in!',
  skitter:
    'Dashes 2 full tiles in a straight line when fleeing. Funnel its runway with wide barriers so it bolts right where you want.',
  echowing:
    'Orbits sideways around traps, glides cleanly over cracked holes, and rockets 2 tiles straight toward any Echo Chime you ring.',
};

export function RulesIntroModal({
  seenMechanisms,
  hasSeenIntro,
  isOnTitle,
  onStartGame,
  onReplayTutorials,
  onClose,
}: RulesIntroModalProps) {
  const [tab, setTab] = useState<'basics' | 'gargoyles' | 'mechanisms'>('basics');
  const seenSet = new Set(seenMechanisms);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0f1217]/74 p-3 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rules-intro-title"
        className="stone-panel flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-lg"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#c4baa8]/15 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#e6be72]/40 bg-[#e6be72]/12">
              <BookOpen className="h-4 w-4 text-[#e6be72]" />
            </div>
            <div>
              <h2
                id="rules-intro-title"
                className="font-display text-lg font-bold tracking-[0.08em] text-[#efe8d8] sm:text-xl"
              >
                Courtyard Guide
              </h2>
              <p className="text-[11px] text-[#a7a093]">
                Rules, gargoyles &amp; stone mechanisms
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close courtyard guide"
            onClick={onClose}
            className="stone-button flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-[#d9d2c4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab strip */}
        <div className="grid grid-cols-3 gap-1.5 border-b border-[#c4baa8]/15 bg-[#151920]/70 px-5 py-2.5">
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`cursor-pointer rounded-md py-1.5 text-xs font-semibold tracking-wide transition-colors ${
                  active
                    ? 'border border-[#e6be72] bg-[#e6be72]/18 text-[#f7dca2]'
                    : 'stone-button text-[#b8b1a4]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable content */}
        <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4 text-left">
          {tab === 'basics' && (
            <>
              <div className="rounded-md border border-[#e6be72]/25 bg-[#181d25] p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#e6be72]">
                  <Compass className="h-3.5 w-3.5" />
                  Objective
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#dfd8ca]">
                  Herd every stone gargoyle onto the glowing iron trap before you run out of moves.
                  Every courtyard is solved in a few clever turns—beat <span className="font-semibold text-[#f3dfb0]">Par</span> for bonus score and streaks.
                </p>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-md border border-[#c4baa8]/15 bg-[#171c23] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#f0c06c]">
                    <ArrowRight className="h-3.5 w-3.5" />
                    Turn Flow
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#c9c2b4]">
                    Slide a wall, fire a wind vent, ring a bell, flip a lever, turn a gear, or tap <strong className="text-[#efe8d8]">Wait</strong>. Then each gargoyle responds following its floating golden arrow.
                  </p>
                </div>

                <div className="rounded-md border border-[#c4baa8]/15 bg-[#171c23] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#76b9d8]">
                    <Shield className="h-3.5 w-3.5" />
                    Wall Rules
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#c9c2b4]">
                    Drag walls straight along their floor tracks. Walls can shove a gargoyle one open tile back—even straight into the trap—but they <strong className="text-[#efe8d8]">never crush</strong> it.
                  </p>
                </div>
              </div>

              <div className="rounded-md border border-[#e6be72]/20 bg-[#171c23] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#f0c06c]">
                  <Sparkles className="h-3.5 w-3.5" />
                  2-Layer Twin Trap
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#c9c2b4]">
                  When a courtyard has <strong className="text-[#efe8d8]">2 gargoyles</strong> and only one iron trap, that trap builds a stacked second cage above it. The first gargoyle caught floats safely up into the top tier while the bottom stays open for the second!
                </p>
              </div>

              <div className="rounded-md border border-[#c4baa8]/15 bg-[#151a21] px-3.5 py-2.5 text-[11px] text-[#afa89a]">
                <strong className="text-[#e6dfd1]">Controls:</strong> Tap mechanisms · Drag walls along rails · Drag background to rotate · Pinch/scroll to zoom · <span className="text-[#e6be72]">Preview</span>, <span className="text-[#e6be72]">Hint</span>, and <span className="text-[#e6be72]">Custom</span> are always one tap away.
              </div>
            </>
          )}

          {tab === 'gargoyles' && (
            <div className="space-y-2.5">
              {ARCHETYPE_LIST.map((arch) => {
                const meta = GARGOYLE_META[arch];
                return (
                  <div
                    key={arch}
                    className="rounded-md border border-[#c4baa8]/18 bg-[#171c24] p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: meta.accentCss }}
                        />
                        <h3 className="font-display text-sm font-bold tracking-[0.06em] text-[#efe8d8]">
                          {meta.label}
                        </h3>
                      </div>
                      <span
                        className="text-[11px] font-medium"
                        style={{ color: meta.accentCss }}
                      >
                        {meta.trait}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#c5beb0]">
                      {ARCHETYPE_DETAILS[arch]}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'mechanisms' && (
            <div className="grid gap-2 sm:grid-cols-2">
              {ALL_MECHANISM_ORDER.map((id) => {
                const guide = MECHANISM_GUIDES[id];
                const seen = seenSet.has(id);
                return (
                  <div
                    key={id}
                    className={`rounded-md border p-3 ${
                      seen
                        ? 'border-[#e6be72]/30 bg-[#191f28]'
                        : 'border-[#c4baa8]/14 bg-[#151a22]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-xs font-semibold"
                        style={{ color: guide.accent }}
                      >
                        {guide.title}
                      </span>
                      {seen && (
                        <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#9b9488]">
                          Seen
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#c7c0b2]">
                      {guide.summary}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center gap-2 border-t border-[#c4baa8]/15 px-5 py-3.5">
          {(hasSeenIntro || seenMechanisms.length > 0) && (
            <button
              type="button"
              onClick={onReplayTutorials}
              className="stone-button flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-2.5 text-xs font-medium text-[#d4cdc0]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Replay Tutorials
            </button>
          )}
          <button
            type="button"
            onClick={isOnTitle ? onStartGame : onClose}
            className="stone-cta flex-1 cursor-pointer rounded-md px-5 py-2.5 font-display text-sm font-bold tracking-[0.1em] uppercase"
          >
            {isOnTitle ? 'Start Playing' : 'Back to Board'}
          </button>
        </div>
      </div>
    </div>
  );
}
