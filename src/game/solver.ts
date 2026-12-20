import {
  applyPlayerAction,
  createInitialState,
  encodeStateKey,
  listLegalActions,
} from './rules';
import type { DynamicState, LevelDef, PlayerAction } from './types';

export interface SolveResult {
  solvable: boolean;
  par: number;
  solution: PlayerAction[];
  explored: number;
}

interface QueueNode {
  state: DynamicState;
  parent: number;
  action: PlayerAction | null;
}

export function solveLevel(
  level: LevelDef,
  options?: { maxDepth?: number; maxNodes?: number; startState?: DynamicState }
): SolveResult {
  const maxDepth = options?.maxDepth ?? 10;
  const maxNodes = options?.maxNodes ?? 7500;

  // Use a temporary generous maxMoves so BFS isn't cut off prematurely
  const searchLevel: LevelDef = { ...level, maxMoves: maxDepth + 4 };
  const start = options?.startState
    ? { ...options.startState, moves: 0, status: 'playing' as const, lastEvent: [] }
    : createInitialState(searchLevel);
  if (start.status === 'won') {
    return { solvable: true, par: 0, solution: [], explored: 1 };
  }

  const visited = new Set<string>();
  visited.add(encodeStateKey(start, searchLevel));

  const queue: QueueNode[] = [{ state: start, parent: -1, action: null }];
  let head = 0;

  while (head < queue.length && head < maxNodes) {
    const node = queue[head];
    const currentIdx = head;
    head++;

    if (node.state.moves >= maxDepth) continue;

    const actions = listLegalActions(searchLevel, node.state);
    // Try active mechanisms before 'wait' so equal-length ties prefer active play
    actions.sort((a, b) => (a.type === 'wait' ? 1 : 0) - (b.type === 'wait' ? 1 : 0));

    for (const action of actions) {
      const next = applyPlayerAction(searchLevel, node.state, action);
      if (!next) continue;

      if (next.status === 'won') {
        const solution: PlayerAction[] = [action];
        let ptr = currentIdx;
        while (ptr >= 0 && queue[ptr].action !== null) {
          solution.push(queue[ptr].action!);
          ptr = queue[ptr].parent;
        }
        solution.reverse();
        return {
          solvable: true,
          par: solution.length,
          solution,
          explored: head,
        };
      }

      if (next.status !== 'playing') continue;
      const key = encodeStateKey(next, searchLevel);
      if (visited.has(key)) continue;
      visited.add(key);

      if (queue.length < maxNodes) {
        queue.push({ state: next, parent: currentIdx, action });
      }
    }
  }

  return { solvable: false, par: -1, solution: [], explored: head };
}

export function solutionUsesMechanism(solution: PlayerAction[]): boolean {
  return solution.some((a) => a.type !== 'wait');
}
