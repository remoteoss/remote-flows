import { FieldValues } from 'react-hook-form';
import { Employment } from '@/src/client';
import { enableAckFields } from '@/src/components/form/utils';
import {
  disabledInviteButtonEmploymentStatus,
  reviewStepAllowedEmploymentStatus,
  StepKeys,
} from '@/src/flows/Onboarding/utils';
import { JSONSchemaFormResultWithFieldsets } from '@/src/flows/types';
import { JSFFields, JSFFieldset } from '@/src/types/remoteFlows';

type StepForm = JSONSchemaFormResultWithFieldsets | null | undefined;

type StepForms = {
  selectCountryForm?: StepForm;
  basicInformationForm?: StepForm;
  engagementAgreementDetailsSchema?: StepForm;
  contractDetailsForm?: StepForm;
  benefitOffersSchema?: StepForm;
};

export const getLoadingStates = ({
  isLoadingBasicInformationForm,
  isLoadingContractDetailsForm,
  isLoadingEngagementAgreementDetails,
  isLoadingEmploymentAgreementPreview,
  isLoadingEmploymentEngagementAgreementDetails,
  isLoadingEmployment,
  isLoadingBenefitsOffersSchema,
  isLoadingBenefitOffers,
  isLoadingCompany,
  isLoadingCountries,
  employmentStatus,
  employmentId,
  currentStepName,
  hasBasicInformationForm,
  hasContractDetailsForm,
  arePreOnboardingRequirementsFulfilled,
  isLoadingOnboardingReservesStatus,
  isLoadingPreOnboardingRequirements,
  shouldFreezeEmploymentData,
  shouldResumeOnReview = false,
  hasSchemaError = false,
}: {
  isLoadingBasicInformationForm: boolean;
  isLoadingContractDetailsForm: boolean;
  isLoadingEngagementAgreementDetails: boolean;
  isLoadingEmploymentEngagementAgreementDetails: boolean;
  isLoadingEmployment: boolean;
  isLoadingBenefitsOffersSchema: boolean;
  isLoadingBenefitOffers: boolean;
  isLoadingCompany: boolean;
  isLoadingCountries: boolean;
  isLoadingEmploymentAgreementPreview: boolean;
  isLoadingPreOnboardingRequirements: boolean;
  employmentStatus?: Employment['status'];
  employmentId?: string;
  currentStepName: string;
  hasBasicInformationForm: boolean;
  hasContractDetailsForm: boolean;
  arePreOnboardingRequirementsFulfilled: boolean;
  isLoadingOnboardingReservesStatus: boolean;
  shouldFreezeEmploymentData: boolean;
  shouldResumeOnReview?: boolean;
  hasSchemaError?: boolean;
}) => {
  const initialLoading =
    isLoadingBasicInformationForm ||
    isLoadingContractDetailsForm ||
    isLoadingEngagementAgreementDetails ||
    isLoadingEmploymentEngagementAgreementDetails ||
    isLoadingEmployment ||
    isLoadingBenefitsOffersSchema ||
    isLoadingBenefitOffers ||
    isLoadingCompany ||
    isLoadingCountries ||
    isLoadingEmploymentAgreementPreview ||
    isLoadingPreOnboardingRequirements ||
    isLoadingOnboardingReservesStatus;

  const isEmploymentReadOnly =
    (employmentStatus &&
      reviewStepAllowedEmploymentStatus.includes(employmentStatus)) ||
    shouldFreezeEmploymentData;

  const canInvite =
    employmentStatus &&
    !disabledInviteButtonEmploymentStatus.includes(employmentStatus) &&
    arePreOnboardingRequirementsFulfilled;

  const shouldNavigateToReview = Boolean(
    employmentId &&
    (isEmploymentReadOnly || (shouldResumeOnReview && !hasSchemaError)) &&
    currentStepName !== 'review',
  );

  const isLoading = initialLoading || shouldNavigateToReview;

  const isNavigatingToReview = Boolean(
    shouldNavigateToReview &&
    !initialLoading &&
    hasBasicInformationForm &&
    hasContractDetailsForm,
  );

  return {
    isLoading,
    isNavigatingToReview,
    isEmploymentReadOnly,
    canInvite,
  };
};

export const buildStepMetadata = ({
  selectCountryForm,
  basicInformationForm,
  engagementAgreementDetailsSchema,
  contractDetailsForm,
  benefitOffersSchema,
}: StepForms): {
  fields: Record<StepKeys, JSFFields>;
  fieldsets: Record<StepKeys, JSFFieldset | null | undefined>;
  presentation: Record<StepKeys, Record<string, unknown> | null | undefined>;
} => ({
  fields: {
    select_country: selectCountryForm?.fields || [],
    basic_information: basicInformationForm?.fields || [],
    engagement_agreement_details:
      engagementAgreementDetailsSchema?.fields || [],
    contract_details: contractDetailsForm?.fields || [],
    benefits: benefitOffersSchema?.fields || [],
    employment_agreement_preview: [],
    review: [],
  },
  fieldsets: {
    select_country: null,
    basic_information: basicInformationForm?.meta['x-jsf-fieldsets'],
    engagement_agreement_details:
      engagementAgreementDetailsSchema?.meta['x-jsf-fieldsets'],
    contract_details: contractDetailsForm?.meta['x-jsf-fieldsets'],
    benefits: null,
    employment_agreement_preview: null,
    review: null,
  },
  presentation: {
    select_country: selectCountryForm?.meta?.['x-jsf-presentation'],
    basic_information: basicInformationForm?.meta?.['x-jsf-presentation'],
    engagement_agreement_details:
      engagementAgreementDetailsSchema?.meta?.['x-jsf-presentation'],
    contract_details: contractDetailsForm?.meta?.['x-jsf-presentation'],
    benefits: benefitOffersSchema?.meta?.['x-jsf-presentation'],
    employment_agreement_preview: null,
    review: null,
  },
});

export const buildStepInitialValues = ({
  employment,
  stepFields,
  selectCountryInitialValues,
  basicInformationInitialValues,
  engagementAgreementDetailsInitialValues,
  contractDetailsInitialValues,
  benefitsInitialValues,
}: {
  employment?: Employment;
  stepFields: Record<StepKeys, JSFFields>;
  selectCountryInitialValues: FieldValues;
  basicInformationInitialValues: FieldValues;
  engagementAgreementDetailsInitialValues: FieldValues;
  contractDetailsInitialValues: FieldValues;
  benefitsInitialValues: FieldValues;
}) => {
  if (employment) {
    return {
      select_country: selectCountryInitialValues,
      // Ack fields are not stored in the DB, so enable them when reopening an existing employment
      basic_information: enableAckFields(
        stepFields.basic_information,
        basicInformationInitialValues,
      ),
      engagement_agreement_details: engagementAgreementDetailsInitialValues,
      contract_details:
        employment.contract_details !== null
          ? enableAckFields(
              stepFields.contract_details,
              contractDetailsInitialValues,
            )
          : contractDetailsInitialValues,
      benefits: benefitsInitialValues,
      employment_agreement_preview: {},
    };
  }
  return {
    select_country: selectCountryInitialValues,
    basic_information: basicInformationInitialValues,
    contract_details: contractDetailsInitialValues,
    benefits: benefitsInitialValues,
    employment_agreement_preview: {},
  };
};
