import { useMemo } from 'react';
import mergeWith from 'lodash.mergewith';
import { FieldValues } from 'react-hook-form';
import { getInitialValues } from '@remoteoss/remote-flows-core';
import {
  useBenefitOffers,
  useBenefitOffersSchema,
} from '@/src/flows/Onboarding/api';
import { OnboardingFlowProps } from '@/src/flows/Onboarding/types';
import { StepKeys } from '@/src/flows/Onboarding/utils';

type UseBenefitsStepParams = {
  employmentId?: string;
  stepValues?: Partial<Record<StepKeys, FieldValues>> | null;
  onboardingInitialValues?: OnboardingFlowProps['initialValues'];
  options?: OnboardingFlowProps['options'];
};

export const useBenefitsStep = ({
  employmentId,
  stepValues,
  onboardingInitialValues,
  options,
}: UseBenefitsStepParams) => {
  const { data: benefitOffers, isLoading: isLoadingOffers } =
    useBenefitOffers(employmentId);

  const savedValues = useMemo(
    () => ({
      ...onboardingInitialValues,
      ...benefitOffers,
    }),
    [onboardingInitialValues, benefitOffers],
  );

  const {
    data: schema,
    isLoading: isLoadingSchema,
    handleValidation,
    onValuesChange,
    parseFormValues,
  } = useBenefitOffersSchema(employmentId as string, savedValues, options);

  const initialValuesBenefitOffers = useMemo(
    () => mergeWith({}, benefitOffers, stepValues?.benefits),
    [benefitOffers, stepValues?.benefits],
  );

  const fields = useMemo(() => schema?.fields || [], [schema?.fields]);

  const initialValues = useMemo(() => {
    const mergedInitialValues = {
      ...onboardingInitialValues,
      ...initialValuesBenefitOffers,
    };

    return getInitialValues(fields, mergedInitialValues);
  }, [fields, initialValuesBenefitOffers, onboardingInitialValues]);

  return {
    schema,
    isLoadingOffers,
    isLoadingSchema,
    initialValues,
    handleValidation,
    onValuesChange,
    parseFormValues,
  };
};
