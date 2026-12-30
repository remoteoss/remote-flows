import {
  selectIsGPOnboardingComplete,
  type GPOnboardingStep,
} from '../../api/gpAdminOnboarding';
import type { GPEmployeeLocation } from './location';

export type GPEmployeeOnboardingStatus =
  | { kind: 'pending' }
  | { kind: 'error'; error: unknown }
  | { kind: 'ready'; steps: GPOnboardingStep[] };

export type GPEmployeeStepContext = GPEmployeeLocation & {
  onboardingStatus: GPEmployeeOnboardingStatus;
};

export function isGPEmployeeEnrolled(status: GPEmployeeOnboardingStatus) {
  return status.kind === 'ready' && selectIsGPOnboardingComplete(status.steps);
}
