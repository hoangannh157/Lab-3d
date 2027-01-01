import type { ExperimentFSM, ExperimentStep } from '../types/lab';

export interface FsmActionInput {
  action: ExperimentStep['expectedAction'];
  chemicalId?: string;
}

export interface FsmState {
  experimentId: string;
  currentStepIndex: number;
  completed: boolean;
  safetyViolations: string[];
  score: number;
}

export function createInitialFsmState(experiment: ExperimentFSM): FsmState {
  return {
    experimentId: experiment.id,
    currentStepIndex: 0,
    completed: experiment.steps.length === 0,
    safetyViolations: [],
    score: 100,
  };
}

export function advanceExperimentFsm(
  experiment: ExperimentFSM,
  state: FsmState,
  input: FsmActionInput
): FsmState {
  if (state.completed) return state;

  const expected = experiment.steps[state.currentStepIndex];
  if (!expected) {
    return { ...state, completed: true };
  }

  const actionMatches =
    expected.expectedAction === input.action &&
    (!expected.targetChemicalId || expected.targetChemicalId === input.chemicalId);

  if (actionMatches) {
    const nextIndex = state.currentStepIndex + 1;
    return {
      ...state,
      currentStepIndex: nextIndex,
      completed: nextIndex >= experiment.steps.length,
    };
  }

  const violation =
    expected.safetyRuleViolatedIfSkipped ??
    `Thao tác chưa đúng thứ tự bước ${expected.stepIndex + 1}: ${expected.instructionVi}`;

  return {
    ...state,
    safetyViolations: [...state.safetyViolations, violation],
    score: Math.max(0, state.score - 15),
  };
}
