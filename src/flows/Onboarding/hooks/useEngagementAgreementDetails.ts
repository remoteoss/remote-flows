import { useCallback, useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { employmentOptions } from '@remoteoss/remote-flows-core';
import { Employment } from '@/src/client';
import { Client } from '@/src/client/client';
import { useClient } from '@/src/context';
import {
  EngagementAgreementDetailsError,
  engagementAgreementDetailsOptions,
  useEmploymentEngagementAgreementDetails,
  useEngagementAgreementDetailsSchema,
} from '@/src/flows/Onboarding/api';
import { OnboardingFlowProps } from '@/src/flows/Onboarding/types';
import { getEngagementAgreementDetailsSchemaVersion } from '@/src/flows/Onboarding/utils';

type UseEngagementAgreementDetailsParams = {
  countryCode: string | null;
  employmentId?: string;
  employment?: Employment;
  options?: OnboardingFlowProps['options'];
  onboardingInitialValues?: OnboardingFlowProps['initialValues'];
  useDynamicSteps: boolean;
};

export const useEngagementAgreementDetails = ({
  countryCode,
  employmentId,
  employment,
  options,
  onboardingInitialValues,
  useDynamicSteps,
}: UseEngagementAgreementDetailsParams) => {
  const { client } = useClient();
  const queryClient = useQueryClient();

  const {
    data: employmentEngagementAgreementDetails,
    isLoading: isLoadingSavedValues,
  } = useEmploymentEngagementAgreementDetails(employmentId, {
    enabled: Boolean(!!employmentId && useDynamicSteps),
  });

  const savedValues = useMemo(
    () => ({
      ...onboardingInitialValues,
      ...employmentEngagementAgreementDetails,
    }),
    [onboardingInitialValues, employmentEngagementAgreementDetails],
  );

  const schemaEmploymentId =
    employment && employment.country?.code !== countryCode
      ? undefined
      : employmentId;

  const {
    data: schema,
    isLoading: isLoadingSchema,
    handleValidation,
    onValuesChange,
    parseFormValues,
  } = useEngagementAgreementDetailsSchema(countryCode as string, savedValues, {
    jsfModify: options?.jsfModify,
    queryOptions: {
      enabled: Boolean(
        !!countryCode &&
        !!schemaEmploymentId &&
        !!employment &&
        employment.requires_engagement_agreement_details !== false &&
        useDynamicSteps,
      ),
    },
    jsonSchemaVersion: getEngagementAgreementDetailsSchemaVersion(options),
    employmentId: schemaEmploymentId,
  });

  const includeStep = Boolean(schema?.fields && schema.fields.length > 0);
  const hasSchema = Boolean(schema);

  const warmedRef = useRef<ReturnType<
    typeof engagementAgreementDetailsOptions
  > | null>(null);

  const getLatestIncludeStep = useCallback(() => {
    if (hasSchema) {
      return includeStep;
    }
    const warmed = warmedRef.current;
    const cached = warmed
      ? queryClient.getQueryData(warmed.queryKey)
      : undefined;
    return Boolean(
      cached?.data?.data?.properties &&
      Object.keys(cached.data.data.properties).length,
    );
  }, [queryClient, hasSchema, includeStep]);

  const prefetch = useCallback(
    async (newEmploymentId: string) => {
      if (!useDynamicSteps || !countryCode) {
        return;
      }
      const queryOptions = engagementAgreementDetailsOptions(
        client as Client,
        countryCode,
        {
          jsonSchemaVersion:
            getEngagementAgreementDetailsSchemaVersion(options),
          employmentId: newEmploymentId,
        },
      );
      warmedRef.current = null;
      let requiresEngagementAgreementDetails = true;
      try {
        const createdEmployment = await queryClient.query(
          employmentOptions(client as Client, newEmploymentId, {
            exclude_files: true,
          }),
        );
        requiresEngagementAgreementDetails =
          createdEmployment.data?.data?.employment
            ?.requires_engagement_agreement_details !== false;
      } catch (error) {
        console.warn('Error fetching the created employment:', error);
      }
      if (!requiresEngagementAgreementDetails) {
        return;
      }
      warmedRef.current = queryOptions;
      try {
        await queryClient.query(queryOptions);
      } catch (error) {
        const isExpectedNotFound =
          error instanceof EngagementAgreementDetailsError &&
          error.status === 404;
        if (!isExpectedNotFound) {
          console.warn(
            'Error prefetching engagement agreement details:',
            error,
          );
        }
      }
    },
    [client, countryCode, options, queryClient, useDynamicSteps],
  );

  return {
    schema,
    savedValues,
    isLoadingSchema,
    isLoadingSavedValues,
    includeStep,
    getLatestIncludeStep,
    prefetch,
    handleValidation,
    onValuesChange,
    parseFormValues,
  };
};
