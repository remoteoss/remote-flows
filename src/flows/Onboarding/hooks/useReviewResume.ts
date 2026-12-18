import { RefObject, useEffect } from 'react';
import { FieldValues } from 'react-hook-form';
import { StepKeys } from '@/src/flows/Onboarding/utils';
import { prettifyFormValues } from '@/src/lib/utils';
import { JSFFields, NestedMeta } from '@/src/types/remoteFlows';

export type OnboardingFieldsMeta = {
  select_country: NestedMeta;
  basic_information: NestedMeta;
  contract_details: NestedMeta;
  benefits: NestedMeta;
  engagement_agreement_details: NestedMeta;
  employment_agreement_preview: NestedMeta;
};

type UseReviewResumeParams = {
  isNavigatingToReview: boolean;
  fieldsMetaRef: RefObject<OnboardingFieldsMeta>;
  stepFields: Record<StepKeys, JSFFields>;
  selectCountryInitialValues: FieldValues;
  basicInformationInitialValues: FieldValues;
  engagementAgreementDetailsInitialValues: FieldValues;
  contractDetailsInitialValues: FieldValues;
  benefitsInitialValues: FieldValues;
  setStepValues: (values: Record<StepKeys, FieldValues>) => void;
  goToStep: (step: StepKeys) => void;
};

export const useReviewResume = ({
  isNavigatingToReview,
  fieldsMetaRef,
  stepFields,
  selectCountryInitialValues,
  basicInformationInitialValues,
  engagementAgreementDetailsInitialValues,
  contractDetailsInitialValues,
  benefitsInitialValues,
  setStepValues,
  goToStep,
}: UseReviewResumeParams) => {
  useEffect(() => {
    if (!isNavigatingToReview) {
      return;
    }

    fieldsMetaRef.current = {
      select_country: prettifyFormValues(
        selectCountryInitialValues,
        stepFields.select_country,
        { skipMoneyConversion: true },
      ),
      basic_information: prettifyFormValues(
        basicInformationInitialValues,
        stepFields.basic_information,
        { skipMoneyConversion: true },
      ),
      engagement_agreement_details: prettifyFormValues(
        engagementAgreementDetailsInitialValues,
        stepFields.engagement_agreement_details,
        { skipMoneyConversion: true },
      ),
      contract_details: prettifyFormValues(
        contractDetailsInitialValues,
        stepFields.contract_details,
        { skipMoneyConversion: true },
      ),
      benefits: prettifyFormValues(benefitsInitialValues, stepFields.benefits, {
        skipMoneyConversion: true,
      }),
      employment_agreement_preview: {},
    };

    setStepValues({
      select_country: selectCountryInitialValues,
      basic_information: basicInformationInitialValues,
      contract_details: contractDetailsInitialValues,
      benefits: benefitsInitialValues,
      engagement_agreement_details: engagementAgreementDetailsInitialValues,
      employment_agreement_preview: {},
      review: {},
    });

    goToStep('review');
  }, [
    basicInformationInitialValues,
    benefitsInitialValues,
    contractDetailsInitialValues,
    engagementAgreementDetailsInitialValues,
    fieldsMetaRef,
    goToStep,
    isNavigatingToReview,
    selectCountryInitialValues,
    setStepValues,
    stepFields.basic_information,
    stepFields.benefits,
    stepFields.contract_details,
    stepFields.engagement_agreement_details,
    stepFields.select_country,
  ]);
};
