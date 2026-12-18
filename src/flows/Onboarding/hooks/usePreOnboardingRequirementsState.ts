import { useMemo } from 'react';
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

  const shouldFreezeEmploymentData = Boolean(
    requirements?.some((requirement) => requirement.freeze_employment_data),
  );

  const areFulfilled = useMemo(() => {
    if (isLoading) {
      return false;
    }
    if (!requirements || requirements.length === 0) {
      return true;
    }

    return requirements.every(
      (requirement) => requirement.status === 'finished',
    );
  }, [requirements, isLoading]);

  return {
    isLoading,
    shouldFreezeEmploymentData,
    areFulfilled,
  };
};
