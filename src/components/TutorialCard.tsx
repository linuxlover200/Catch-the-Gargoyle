import { Sparkles, X } from 'lucide-react';
import {
  INTRO_STEPS,
  MECHANISM_GUIDES,
  type MechanismId,
} from '../game/tutorials';

interface TutorialCardProps {
  mode: 'intro' | 'mechanism';
  introStepIndex: number;
  mechanismQueue: MechanismId[];
  onNextIntro: () => void;
  onDismissIntro: () => void;
  onAcknowledgeMechanism: () => void;
  onSkipMechanisms: () => void;
}

export function TutorialCard({
  mode,
  introStepIndex,
  mechanismQueue,
  onNextIntro,
  onDismissIntro,
  onAcknowledgeMechanism,
  onSkipMechanisms,
}: TutorialCardProps) {
  if (mode === 'intro') {
    const step = INTRO_STEPS[Math.min(introStepIndex, INTRO_STEPS.length - 1)];
    const isLast = introStepIndex >= INTRO_STEPS.length - 1;
    return (
      <div
        role="region"
        aria-label="Intro tutorial"
        className="pointer-events-auto fixed bottom-28 left-1/2 z-20 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 sm:bottom-24"
      >
        <div className="stone-panel rounded-lg border border-[#e6be72]/45 px-4 py-3.5 shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#e6be72]">
                <Sparkles className="h-3 w-3" />
                Tutorial · Step {introStepIndex + 1}/{INTRO_STEPS.length}
              </div>
              <h3 className="mt-0.5 font-display text-base font-bold tracking-[0.04em] text-[#efe8d8]">
                {step.title}
              </h3>
            </div>
            <button
              type="button"
              aria-label="Skip intro tutorial"
              onClick={onDismissIntro}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[#a7a093] hover:bg-[#ffffff]/10 hover:text-[#efe8d8]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#d7d0c2]">
            {step.body}
          </p>
          <p className="mt-1 text-[11px] text-[#e6be72]/90">
            {step.tip}
          </p>
          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onDismissIntro}
              className="cursor-pointer text-[11px] font-medium text-[#a7a093] hover:text-[#e6dfd1]"
            >
              Skip
            </button>
            <button
              type="button"
              onClick={isLast ? onDismissIntro : onNextIntro}
              className="stone-cta cursor-pointer rounded-md px-4 py-1.5 text-xs font-bold tracking-wider uppercase"
            >
              {isLast ? 'Start Playing' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const mechId = mechanismQueue[0];
  if (!mechId) return null;
  const guide = MECHANISM_GUIDES[mechId];

  return (
    <div
      role="region"
      aria-label={`New mechanism: ${guide.title}`}
      className="pointer-events-auto fixed bottom-28 left-1/2 z-20 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 sm:bottom-24"
    >
      <div
        className="stone-panel rounded-lg border px-4 py-3.5 shadow-2xl"
        style={{ borderColor: `${guide.accent}66` }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div
              className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em]"
              style={{ color: guide.accent }}
            >
              <Sparkles className="h-3 w-3" />
              New {guide.category === 'gargoyle' ? 'Gargoyle' : 'Mechanism'}
              {mechanismQueue.length > 1 ? ` · 1 of ${mechanismQueue.length}` : ''}
            </div>
            <h3 className="mt-0.5 font-display text-base font-bold tracking-[0.04em] text-[#efe8d8]">
              {guide.title}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close tutorial tip"
            onClick={onAcknowledgeMechanism}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[#a7a093] hover:bg-[#ffffff]/10 hover:text-[#efe8d8]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[#d7d0c2]">
          {guide.summary}
        </p>
        <p className="mt-1 text-[11px]" style={{ color: guide.accent }}>
          Tip: {guide.tip}
        </p>
        <div className="mt-3 flex items-center justify-between gap-2">
          {mechanismQueue.length > 1 ? (
            <button
              type="button"
              onClick={onSkipMechanisms}
              className="cursor-pointer text-[11px] font-medium text-[#a7a093] hover:text-[#e6dfd1]"
            >
              Skip all
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onAcknowledgeMechanism}
            className="stone-cta cursor-pointer rounded-md px-4 py-1.5 text-xs font-bold tracking-wider uppercase"
          >
            {mechanismQueue.length > 1 ? 'Next' : 'Got it'}
          </button>
        </div>
      </div>
    </div>
  );
}
