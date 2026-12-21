/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { CustomLevelModal } from './components/CustomLevelModal';
import { HudOverlay } from './components/HudOverlay';
import { OfflineIndicator } from './components/OfflineIndicator';
import { RulesIntroModal } from './components/RulesIntroModal';
import { OutcomeModal, PauseModal } from './components/StatusModals';
import { TitleOverlay } from './components/TitleOverlay';
import { TutorialCard } from './components/TutorialCard';
import {
  DEFAULT_CUSTOM_OPTIONS,
  generateCustomLevelAsync,
  generateLevel,
  type CustomLevelGenerationProgress,
  type CustomLevelOptions,
} from './game/generator';
import {
  applyPlayerAction,
  calculateLevelScore,
  calculateStars,
  canWallEjectOnDelta,
  createInitialState,
} from './game/rules';
import { CatchTheGargoyleScene } from './game/scene';
import { solveLevel } from './game/solver';
import { loadSave, persistSave, type SaveData } from './game/storage';
import { getMechanismsInLevel, INTRO_STEPS, type MechanismId } from './game/tutorials';
import type { DynamicState, LevelDef, PlayerAction } from './game/types';

type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
const MAX_PREVIEW_CHAIN = 3;

interface PreviewStep {
  action: PlayerAction;
  before: DynamicState;
  after: DynamicState;
  summary: string;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CatchTheGargoyleScene | null>(null);
  const outcomeTimerRef = useRef<number | null>(null);
  const customGenerationControllerRef = useRef<AbortController | null>(null);

  const clearOutcomeTimer = useCallback(() => {
    if (outcomeTimerRef.current !== null) {
      window.clearTimeout(outcomeTimerRef.current);
      outcomeTimerRef.current = null;
    }
  }, []);

  const initialSave = useRef<SaveData>(loadSave()).current;
  const initialLevel = useRef<LevelDef>(generateLevel(initialSave.highestLevel > 1 ? initialSave.highestLevel : 1, 0)).current;
  const initialDyn = useRef<DynamicState>(createInitialState(initialLevel)).current;

  const [phase, setPhase] = useState<GamePhase>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'playing' : 'title';
  });
  const [level, setLevel] = useState<LevelDef>(initialLevel);
  const [gameState, setGameState] = useState<DynamicState>(initialDyn);
  const [save, setSave] = useState<SaveData>(initialSave);
  const [salt, setSalt] = useState(0);
  const [hoverHint, setHoverHint] = useState<string | null>(null);
  const [lastRoundScore, setLastRoundScore] = useState(0);
  const [lastRoundStars, setLastRoundStars] = useState<1 | 2 | 3>(1);
  const [outcome, setOutcome] = useState<'won' | 'lost'>('won');
  const [webglError, setWebglError] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [customOptions, setCustomOptions] = useState<CustomLevelOptions>(DEFAULT_CUSTOM_OPTIONS);
  const [customGenerationProgress, setCustomGenerationProgress] =
    useState<CustomLevelGenerationProgress | null>(null);
  const [customGenerationError, setCustomGenerationError] = useState<string | null>(null);
  const [isCustomActive, setIsCustomActive] = useState(false);
  const [introActive, setIntroActive] = useState(false);
  const [introStepIndex, setIntroStepIndex] = useState(0);
  const [mechanismQueue, setMechanismQueue] = useState<MechanismId[]>([]);
  const [previewMode, setPreviewMode] = useState(false);
  const [previewChain, setPreviewChain] = useState<PreviewStep[]>([]);

  // Refs for stable callbacks inside the Three.js mount effect
  const phaseRef = useRef<GamePhase>(phase);
  const levelRef = useRef<LevelDef>(level);
  const stateRef = useRef<DynamicState>(gameState);
  const saveRef = useRef<SaveData>(save);
  const saltRef = useRef<number>(salt);
  const customOpenRef = useRef<boolean>(customOpen);
  const guideOpenRef = useRef<boolean>(guideOpen);
  const customOptsRef = useRef<CustomLevelOptions>(customOptions);
  const isCustomRef = useRef<boolean>(isCustomActive);
  const previewModeRef = useRef<boolean>(previewMode);
  const previewChainRef = useRef<PreviewStep[]>(previewChain);

  phaseRef.current = phase;
  levelRef.current = level;
  stateRef.current = gameState;
  saveRef.current = save;
  saltRef.current = salt;
  customOpenRef.current = customOpen;
  guideOpenRef.current = guideOpen;
  customOptsRef.current = customOptions;
  isCustomRef.current = isCustomActive;
  previewModeRef.current = previewMode;
  previewChainRef.current = previewChain;

  const markMechanismsSeen = useCallback((ids: MechanismId[]) => {
    if (ids.length === 0) return;
    setSave((prev) => {
      const nextSet = new Set(prev.seenMechanisms);
      let changed = false;
      for (const id of ids) {
        if (!nextSet.has(id)) {
          nextSet.add(id);
          changed = true;
        }
      }
      if (!changed) return prev;
      const updated = { ...prev, seenMechanisms: Array.from(nextSet) };
      persistSave(updated);
      return updated;
    });
  }, []);

  const triggerTutorialsForLevel = useCallback((lvl: LevelDef, forceIntro = false) => {
    const curSave = saveRef.current;
    const seen = new Set(curSave.seenMechanisms);
    const unseen = getMechanismsInLevel(lvl).filter((id) => !seen.has(id));
    if (forceIntro || (!curSave.hasSeenIntro && lvl.levelNumber === 1)) {
      setIntroStepIndex(0);
      setIntroActive(true);
      // Queue only non-basic mechanisms after the intro walkthrough finishes
      setMechanismQueue(unseen.filter((id) => id !== 'slidingWall' && id !== 'windVent' && id !== 'echoChime'));
    } else {
      setIntroActive(false);
      setMechanismQueue(unseen);
    }
  }, []);

  const handleDismissIntro = useCallback(() => {
    setIntroActive(false);
    setSave((prev) => {
      const nextSet = new Set(prev.seenMechanisms);
      nextSet.add('slidingWall');
      nextSet.add('windVent');
      nextSet.add('echoChime');
      const updated: SaveData = {
        ...prev,
        hasSeenIntro: true,
        seenMechanisms: Array.from(nextSet),
      };
      persistSave(updated);
      return updated;
    });
  }, []);

  const handleAcknowledgeMechanism = useCallback(() => {
    setMechanismQueue((prev) => {
      if (prev.length === 0) return prev;
      const [first, ...rest] = prev;
      markMechanismsSeen([first]);
      return rest;
    });
  }, [markMechanismsSeen]);

  const handleSkipMechanisms = useCallback(() => {
    setMechanismQueue((prev) => {
      if (prev.length > 0) markMechanismsSeen(prev);
      return [];
    });
  }, [markMechanismsSeen]);

  const handleReplayTutorials = useCallback(() => {
    setSave((prev) => {
      const updated: SaveData = { ...prev, hasSeenIntro: false, seenMechanisms: [] };
      persistSave(updated);
      saveRef.current = updated;
      return updated;
    });
    setGuideOpen(false);
    if (phaseRef.current === 'title') {
      sceneRef.current?.setTitleMode(false);
      setPhase('playing');
    }
    triggerTutorialsForLevel(levelRef.current, true);
  }, [triggerTutorialsForLevel]);

  // Mirror state machine to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = phase;
  }, [phase]);

  const describePreview = useCallback((before: DynamicState, after: DynamicState): string => {
    if (after.status === 'won') {
      return before.extraGargoyles?.length ? 'Catches all gargoyles!' : 'Catches gargoyle!';
    }
    if (after.lastEvent.some((ev) => ev.kind === 'caught')) return 'Catches a gargoyle!';
    if (after.status === 'lost') return 'Runs out of moves';
    if (after.lastEvent.some((ev) => ev.kind === 'decoyBounce')) return 'Bounces off decoy pit';
    if (after.lastEvent.some((ev) => ev.kind === 'stickyHold')) return 'Held by sticky moss (1 turn)';
    if (after.lastEvent.some((ev) => ev.kind === 'springLaunch')) return 'Vaulted by spring launcher';
    if (after.lastEvent.some((ev) => ev.kind === 'mossSlide')) return 'Slides across wet moss';
    if (after.lastEvent.some((ev) => ev.kind === 'gargoyleMove' && ev.teleported)) return 'Warps through portal';
    if (after.lastEvent.some((ev) => ev.kind === 'windGust' && ev.hit)) return 'Blown by wind gust';
    if (after.lastEvent.some((ev) => ev.kind === 'gargoyleMove')) return 'Previewing gargoyle path';
    return 'Gargoyle stays put';
  }, []);

  const commitTurnState = useCallback(
    (curLevel: LevelDef, next: DynamicState, combinedEvents?: DynamicState['lastEvent']) => {
      setPreviewChain([]);
      setGameState(next);
      const stars = next.status === 'won' ? calculateStars(next.moves, curLevel.par) : undefined;
      sceneRef.current?.syncState(next, { events: combinedEvents, stars });

    if (next.status === 'won') {
      const prevSave = saveRef.current;
      const newStreak = prevSave.streak + 1;
      const stars = calculateStars(next.moves, curLevel.par);
      const roundScore = calculateLevelScore(
        curLevel.levelNumber,
        next.moves,
        curLevel.par,
        newStreak
      );
      const newTotal = prevSave.totalScore + roundScore;
      const nextLevelStars = { ...prevSave.levelStars };
      if (!isCustomRef.current) {
        nextLevelStars[curLevel.levelNumber] = Math.max(
          nextLevelStars[curLevel.levelNumber] ?? 0,
          stars
        );
      }
      const campaignTotalStars = Object.values(nextLevelStars).reduce((a, b) => a + b, 0);
      const updatedSave: SaveData = {
        ...prevSave,
        highestLevel: Math.max(prevSave.highestLevel, curLevel.levelNumber + 1),
        totalScore: newTotal,
        bestScore: Math.max(prevSave.bestScore, newTotal),
        streak: newStreak,
        bestStreak: Math.max(prevSave.bestStreak, newStreak),
        levelStars: nextLevelStars,
        totalStars: Math.max(prevSave.totalStars, campaignTotalStars),
      };
      setLastRoundScore(roundScore);
      setLastRoundStars(stars);
      setSave(updatedSave);
      persistSave(updatedSave);
      setHoverHint(null);
      setOutcome('won');
      clearOutcomeTimer();
      outcomeTimerRef.current = window.setTimeout(() => {
        outcomeTimerRef.current = null;
        setPhase('gameover');
      }, 2150);
    } else if (next.status === 'lost') {
      const updatedSave: SaveData = {
        ...saveRef.current,
        streak: 0,
      };
      setLastRoundScore(0);
      setSave(updatedSave);
      persistSave(updatedSave);
      setHoverHint(null);
      setOutcome('lost');
      clearOutcomeTimer();
      outcomeTimerRef.current = window.setTimeout(() => {
        outcomeTimerRef.current = null;
        setPhase('gameover');
      }, 950);
    }
  }, [clearOutcomeTimer]);

  const handlePlayerAction = useCallback((action: PlayerAction) => {
    if (phaseRef.current !== 'playing') return;
    const curLevel = levelRef.current;

    if (previewModeRef.current) {
      const chain = previewChainRef.current;
      const tipState = chain.length > 0 ? chain[chain.length - 1].after : stateRef.current;
      if (tipState.status !== 'playing') {
        setHoverHint('Move ends the courtyard · Accept, Back, or Cancel');
        return;
      }
      if (chain.length >= MAX_PREVIEW_CHAIN) {
        setHoverHint(`Preview chain full (${MAX_PREVIEW_CHAIN} moves) · Accept, Back, or Cancel`);
        return;
      }
      const next = applyPlayerAction(curLevel, tipState, action);
      if (!next) return;
      const step: PreviewStep = {
        action,
        before: tipState,
        after: next,
        summary: describePreview(tipState, next),
      };
      const nextChain = [...chain, step];
      setPreviewChain(nextChain);
      setHoverHint(null);
      sceneRef.current?.setMovePreview(nextChain);
      return;
    }

    const next = applyPlayerAction(curLevel, stateRef.current, action);
    if (!next) return;
    commitTurnState(curLevel, next);
  }, [commitTurnState, describePreview]);

  const handleConfirmPreview = useCallback(() => {
    const chain = previewChainRef.current;
    if (chain.length === 0 || phaseRef.current !== 'playing') return;
    const finalAfter = chain[chain.length - 1].after;
    const combinedEvents = chain.flatMap((s) => s.after.lastEvent);
    commitTurnState(levelRef.current, finalAfter, combinedEvents);
  }, [commitTurnState]);

  const handlePreviewStepBack = useCallback(() => {
    const chain = previewChainRef.current;
    if (chain.length === 0) return;
    const nextChain = chain.slice(0, -1);
    setPreviewChain(nextChain);
    setHoverHint(null);
    sceneRef.current?.setMovePreview(nextChain.length > 0 ? nextChain : null);
  }, []);

  const handleCancelPreview = useCallback(() => {
    setPreviewChain([]);
    setHoverHint(null);
    sceneRef.current?.setMovePreview(null);
  }, []);

  const handleTogglePreviewMode = useCallback(() => {
    setPreviewMode((prev) => {
      const next = !prev;
      if (!next) {
        setPreviewChain([]);
        sceneRef.current?.setMovePreview(null);
      }
      return next;
    });
  }, []);

  const loadSpecificLevel = useCallback((levelNumber: number, newSalt = 0, enterPlaying = true) => {
    clearOutcomeTimer();
    const generated = generateLevel(levelNumber, newSalt);
    const fresh = createInitialState(generated);
    setPreviewChain([]);
    setIsCustomActive(false);
    setSalt(newSalt);
    setLevel(generated);
    setGameState(fresh);
    setHoverHint(null);
    sceneRef.current?.loadLevel(generated, fresh);
    if (enterPlaying) {
      sceneRef.current?.setTitleMode(false);
      setPhase('playing');
      triggerTutorialsForLevel(generated);
    }
  }, [clearOutcomeTimer, triggerTutorialsForLevel]);

  const loadCustomLevel = useCallback(async (opts: CustomLevelOptions, newSalt = 0) => {
    customGenerationControllerRef.current?.abort();
    const controller = new AbortController();
    customGenerationControllerRef.current = controller;
    setCustomGenerationError(null);
    setCustomGenerationProgress({ tried: 0, total: 66, phase: 'searching' });
    try {
      const generated = await generateCustomLevelAsync(
        opts,
        levelRef.current.levelNumber,
        newSalt,
        setCustomGenerationProgress,
        controller.signal
      );
      if (!generated || controller.signal.aborted) return;
      clearOutcomeTimer();
      const fresh = createInitialState(generated);
      setPreviewChain([]);
      setCustomOptions(opts);
      setIsCustomActive(true);
      setCustomOpen(false);
      setSalt(newSalt);
      setLevel(generated);
      setGameState(fresh);
      setHoverHint(null);
      sceneRef.current?.loadLevel(generated, fresh);
      sceneRef.current?.setTitleMode(false);
      setPhase('playing');
      triggerTutorialsForLevel(generated);
    } catch (error) {
      console.error('Custom level generation failed:', error);
      setCustomGenerationError('Could not generate a level. Please try again.');
    } finally {
      if (customGenerationControllerRef.current === controller) {
        customGenerationControllerRef.current = null;
        setCustomGenerationProgress(null);
      }
    }
  }, [clearOutcomeTimer, triggerTutorialsForLevel]);

  const cancelCustomGeneration = useCallback(() => {
    customGenerationControllerRef.current?.abort();
    customGenerationControllerRef.current = null;
    setCustomGenerationProgress(null);
    setCustomOpen(false);
  }, []);

  const handleRestart = useCallback(() => {
    clearOutcomeTimer();
    const fresh = createInitialState(levelRef.current);
    setPreviewChain([]);
    setGameState(fresh);
    setHoverHint(null);
    sceneRef.current?.loadLevel(levelRef.current, fresh);
    sceneRef.current?.setTitleMode(false);
    setPhase('playing');
  }, [clearOutcomeTimer]);

  const handleHint = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    const curLevel = levelRef.current;
    const curState = stateRef.current;
    const fromHere = solveLevel(curLevel, {
      maxDepth: 7,
      maxNodes: 4000,
      startState: curState,
    });
    const describeHint = (act: PlayerAction) => {
      if (act.type === 'wait') return 'Hint: Wait one turn to let the gargoyle step';
      if (act.type === 'slideWall') {
        const w = curLevel.walls[act.wallIndex];
        const curSlot = curState.wallSlots[act.wallIndex];
        if (w && canWallEjectOnDelta(w, curSlot, act.delta)) {
          return 'Hint: Slide the glowing wall off the edge chute';
        }
        return 'Hint: Drag the wall to its highlighted track position';
      }
      return 'Hint: Tap the glowing amber mechanism';
    };
    if (fromHere.solvable && fromHere.solution.length > 0) {
      sceneRef.current?.setHintAction(fromHere.solution[0]);
      setHoverHint(describeHint(fromHere.solution[0]));
    } else if (curState.moves === 0 && curLevel.solution.length > 0) {
      sceneRef.current?.setHintAction(curLevel.solution[0]);
      setHoverHint(describeHint(curLevel.solution[0]));
    } else {
      setHoverHint('Hint: Try Preview mode or Restart to rethink the path');
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    setSave((prev) => {
      const next = { ...prev, muted: !prev.muted };
      sceneRef.current?.audio.setMuted(next.muted);
      persistSave(next);
      return next;
    });
  }, []);

  // Mount Three.js scene ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const engine = new CatchTheGargoyleScene(container, {
      onAction: (action) => handlePlayerAction(action),
      onHoverChange: (hint) => setHoverHint(hint),
      onWebglError: () => setWebglError(true),
    });
    engine.audio.setMuted(saveRef.current.muted);
    engine.loadLevel(levelRef.current, stateRef.current);
    engine.setTitleMode(phaseRef.current === 'title');
    engine.start();
    sceneRef.current = engine;

    return () => {
      clearOutcomeTimer();
      engine.dispose();
      sceneRef.current = null;
    };
  }, [clearOutcomeTimer, handlePlayerAction]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (guideOpenRef.current) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setGuideOpen(false);
        }
        return;
      }
      if (customOpenRef.current) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setCustomOpen(false);
        }
        return;
      }

      if (phaseRef.current === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          sceneRef.current?.setTitleMode(false);
          setPhase('playing');
          triggerTutorialsForLevel(levelRef.current);
        }
        return;
      }

      if (phaseRef.current === 'gameover') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (stateRef.current.status === 'won') {
            loadSpecificLevel(levelRef.current.levelNumber + 1, 0, true);
          } else {
            handleRestart();
          }
        }
        return;
      }

      if (key === 'p' || e.key === 'Escape') {
        e.preventDefault();
        if (e.key === 'Escape' && previewChainRef.current.length > 0 && phaseRef.current === 'playing') {
          handleCancelPreview();
          return;
        }
        setPhase((prev) => (prev === 'playing' ? 'paused' : prev === 'paused' ? 'playing' : prev));
        return;
      }

      if (e.key === 'Backspace' && previewChainRef.current.length > 0 && phaseRef.current === 'playing') {
        e.preventDefault();
        handlePreviewStepBack();
        return;
      }

      if (key === 'm') {
        handleToggleMute();
        return;
      }

      if (phaseRef.current !== 'playing') return;

      if (previewChainRef.current.length > 0 && e.key === 'Enter') {
        e.preventDefault();
        handleConfirmPreview();
        return;
      }

      if (stateRef.current.status !== 'playing' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        clearOutcomeTimer();
        setPhase('gameover');
        return;
      }

      if (key === 'c') {
        e.preventDefault();
        setCustomOpen(true);
      } else if (key === 'g') {
        e.preventDefault();
        setGuideOpen(true);
      } else if (key === 'v') {
        e.preventDefault();
        handleTogglePreviewMode();
      } else if (key === 'q' || e.key === 'ArrowLeft') {
        e.preventDefault();
        sceneRef.current?.rotateBoardBy(-1);
      } else if (key === 'e' || e.key === 'ArrowRight') {
        e.preventDefault();
        sceneRef.current?.rotateBoardBy(1);
      } else if (key === 'r') {
        handleRestart();
      } else if (key === 'h') {
        handleHint();
      } else if (key === 'n') {
        if (isCustomRef.current) {
          loadCustomLevel(customOptsRef.current, saltRef.current + 1);
        } else {
          loadSpecificLevel(levelRef.current.levelNumber, saltRef.current + 1, true);
        }
      } else if (e.key === ' ') {
        e.preventDefault();
        handlePlayerAction({ type: 'wait' });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clearOutcomeTimer, handleCancelPreview, handleConfirmPreview, handleHint, handlePlayerAction, handlePreviewStepBack, handleRestart, handleToggleMute, handleTogglePreviewMode, loadCustomLevel, loadSpecificLevel, triggerTutorialsForLevel]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#1e232c]">
      {/* Dedicated isolated WebGL canvas container */}
      <div
        ref={mountRef}
        data-testid="game-canvas-host"
        className="absolute inset-0 h-full w-full"
      />

      {webglError && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#1e232c] p-6 text-center">
          <div className="stone-panel max-w-sm rounded-lg p-6">
            <h1 className="font-display text-2xl font-bold text-[#efe8d8]">
              WebGL Unavailable
            </h1>
            <p className="mt-2 text-sm text-[#c4baa8]">
              This 3D stone board requires WebGL graphics support. Please enable hardware acceleration or refresh the page.
            </p>
          </div>
        </div>
      )}

      {phase === 'title' && (
        <TitleOverlay
          highestLevel={save.highestLevel}
          bestScore={save.bestScore}
          onStart={(lv) => {
            if (lv !== level.levelNumber) {
              loadSpecificLevel(lv, 0, true);
            } else {
              sceneRef.current?.setTitleMode(false);
              setPhase('playing');
              triggerTutorialsForLevel(level);
            }
          }}
          onOpenCustom={() => setCustomOpen(true)}
          onOpenGuide={() => setGuideOpen(true)}
        />
      )}

      {phase === 'playing' && (
        <HudOverlay
          level={level}
          state={gameState}
          totalScore={save.totalScore}
          totalStars={save.totalStars}
          streak={save.streak}
          muted={save.muted}
          hoverHint={gameState.status === 'playing' ? hoverHint : null}
          previewMode={previewMode}
          previewCount={previewChain.length}
          maxPreviewCount={MAX_PREVIEW_CHAIN}
          previewSummary={previewChain.length > 0 ? previewChain[previewChain.length - 1].summary : null}
          previewOutcome={previewChain.length > 0 ? previewChain[previewChain.length - 1].after.status : null}
          onWait={() => handlePlayerAction({ type: 'wait' })}
          onHint={handleHint}
          onTogglePreviewMode={handleTogglePreviewMode}
          onStepBackPreview={handlePreviewStepBack}
          onConfirmPreview={handleConfirmPreview}
          onCancelPreview={handleCancelPreview}
          onRotateLeft={() => sceneRef.current?.rotateBoardBy(-1)}
          onRotateRight={() => sceneRef.current?.rotateBoardBy(1)}
          onReset={handleRestart}
          onOpenCustom={() => setCustomOpen(true)}
          onOpenGuide={() => setGuideOpen(true)}
          onToggleMute={handleToggleMute}
          onPause={() => setPhase('paused')}
        />
      )}

      {phase === 'playing' && gameState.status === 'playing' && !customOpen && !guideOpen && (introActive || mechanismQueue.length > 0) && (
        <TutorialCard
          mode={introActive ? 'intro' : 'mechanism'}
          introStepIndex={introStepIndex}
          mechanismQueue={mechanismQueue}
          onNextIntro={() => setIntroStepIndex((i) => Math.min(INTRO_STEPS.length - 1, i + 1))}
          onDismissIntro={handleDismissIntro}
          onAcknowledgeMechanism={handleAcknowledgeMechanism}
          onSkipMechanisms={handleSkipMechanisms}
        />
      )}

      {phase === 'playing' && gameState.status === 'won' && (
        <button
          type="button"
          onClick={() => {
            clearOutcomeTimer();
            setPhase('gameover');
          }}
          className="fixed bottom-20 left-1/2 z-20 -translate-x-1/2 cursor-pointer whitespace-nowrap rounded-md border border-[#e6be72]/45 bg-[#12161d]/92 px-4 py-2 font-display text-sm font-bold tracking-[0.12em] text-[#f0c06c] uppercase shadow-lg sm:bottom-22"
        >
          Caught! · Tap to view
        </button>
      )}

      {phase === 'paused' && (
        <PauseModal
          level={level}
          onResume={() => setPhase('playing')}
          onOpenGuide={() => setGuideOpen(true)}
          onRestart={handleRestart}
          onTitle={() => {
            clearOutcomeTimer();
            sceneRef.current?.setTitleMode(true);
            setPhase('title');
          }}
        />
      )}

      {phase === 'gameover' && (
        <OutcomeModal
          outcome={outcome}
          level={level}
          moves={gameState.moves}
          stars={lastRoundStars}
          roundScore={lastRoundScore}
          bestScore={save.bestScore}
          streak={save.streak}
          bestStreak={save.bestStreak}
          totalStars={save.totalStars}
          onNextLevel={() => loadSpecificLevel(level.levelNumber + 1, 0, true)}
          onRetry={handleRestart}
          onNewBoard={() => {
            if (isCustomActive) {
              loadCustomLevel(customOptions, salt + 1);
            } else {
              loadSpecificLevel(level.levelNumber, salt + 1, true);
            }
          }}
          onOpenCustom={() => setCustomOpen(true)}
        />
      )}

      {guideOpen && (
        <RulesIntroModal
          seenMechanisms={save.seenMechanisms}
          hasSeenIntro={save.hasSeenIntro}
          isOnTitle={phase === 'title'}
          onStartGame={() => {
            setGuideOpen(false);
            sceneRef.current?.setTitleMode(false);
            setPhase('playing');
            triggerTutorialsForLevel(level);
          }}
          onReplayTutorials={handleReplayTutorials}
          onClose={() => setGuideOpen(false)}
        />
      )}

      {customOpen && (
        <CustomLevelModal
          initialOptions={customOptions}
          generationError={customGenerationError}
          generationProgress={customGenerationProgress}
          onGenerate={(opts) => void loadCustomLevel(opts, salt + 1)}
          onCancelGeneration={cancelCustomGeneration}
          onClose={cancelCustomGeneration}
        />
      )}

      <OfflineIndicator />
    </main>
  );
}
