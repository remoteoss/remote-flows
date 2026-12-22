import { useMemo } from 'react';
import { getPreOnboardingRequirementsState } from '@remoteoss/remote-flows-core';
import { useGetPreOnboardingRequirements } from '@/src/flows/Onboarding/api';
import { OnboardingFlowProps } from '@/src/flows/Onboarding/types';

type UsePreOnboardingRequirementsStateParams = {
  employmentId?: string;
  options?: OnboardingFlowProps['options'];
};

export const usePreOnboardingRequirementsState = ({
  employmentId,
  options,
}: UsePreOnboardingRequirementsStateParams) => {
  const isEnabled = Boolean(
    options?.features?.includes('pre_onboarding_requirements') &&
    !!employmentId,
  );

  const { data: requirements, isLoading } = useGetPreOnboardingRequirements(
    employmentId as string,
    {
      queryOptions: {
        enabled: isEnabled,
      },
    },
  );

  const { shouldFreezeEmploymentData, areFulfilled } = useMemo(
    () => getPreOnboardingRequirementsState(requirements, isLoading),
    [requirements, isLoading],
  );

  return {
    isLoading,
    shouldFreezeEmploymentData,
    areFulfilled,
  };
};
