import type { Employment } from '../../client/types.gen';

export const statusesWithReserveAlreadyHandled: Employment['status'][] = [
  'created_awaiting_reserve',
  'created_reserve_paid',
  'invited',
  'active',
];

export type OnboardingInviteModeParams = {
  creditRiskStatus?: string | null;
  onboardingReservesStatus?: string | null;
  employmentStatus?: Employment['status'];
  canInvite?: boolean;
};

export function getOnboardingInviteMode({
  creditRiskStatus,
  onboardingReservesStatus,
  employmentStatus,
  canInvite,
}: OnboardingInviteModeParams) {
  const isDepositRequired =
    creditRiskStatus === 'deposit_required' ||
    onboardingReservesStatus === 'deposit_required';

  const isReserveFlow = Boolean(
    isDepositRequired &&
    employmentStatus &&
    !statusesWithReserveAlreadyHandled.includes(employmentStatus),
  );

  const shouldCreateReserve = Boolean(isReserveFlow && canInvite);

  return {
    isDepositRequired,
    isReserveFlow,
    shouldCreateReserve,
  };
}

export type PreOnboardingRequirementLike = {
  freeze_employment_data?: boolean | null;
  status?: string | null;
};

export function getPreOnboardingRequirementsState(
  requirements: PreOnboardingRequirementLike[] | undefined,
  isLoading: boolean,
) {
  const shouldFreezeEmploymentData = Boolean(
    requirements?.some((requirement) => requirement.freeze_employment_data),
  );

  const areFulfilled = isLoading
    ? false
    : !requirements ||
      requirements.length === 0 ||
      requirements.every((requirement) => requirement.status === 'finished');

  return {
    shouldFreezeEmploymentData,
    areFulfilled,
  };
}
