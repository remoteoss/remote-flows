import { useQuery } from '@tanstack/react-query';
import {
  gpLegalEntitiesOptions,
  gpOnboardingStepsOptions,
  selectGPLegalEntities,
  selectGPOnboardingSteps,
} from '@remoteoss/remote-flows-core';
import { Client } from '@/src/client/client';
import { useClient } from '@/src/context';

export const useGPOnboardingSteps = (employmentId: string | undefined) => {
  const { client } = useClient();
  return useQuery({
    ...gpOnboardingStepsOptions(client as Client, employmentId as string),
    enabled: !!employmentId,
    select: selectGPOnboardingSteps,
  });
};

export const useGPLegalEntities = (companyId: string | undefined) => {
  const { client } = useClient();
  return useQuery({
    ...gpLegalEntitiesOptions(client as Client, companyId as string),
    enabled: !!companyId,
    select: selectGPLegalEntities,
  });
};
