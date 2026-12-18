import { ReactNode } from 'react';
import { render, RenderOptions, RenderResult } from '@testing-library/react';
import type { Mock } from 'vitest';

import { OnboardingFlow } from '@/src/flows/Onboarding/OnboardingFlow';
import { employmentDefaultResponse } from '@/src/flows/Onboarding/tests/fixtures';
import {
  OnboardingFlowProps,
  OnboardingRenderProps,
} from '@/src/flows/Onboarding/types';
import { StepKeys } from '@/src/flows/Onboarding/utils';
import { PrettifiedValuesRenderer } from '@/src/tests/components/PrettifiedValuesRenderer';
import { TestProviders } from '@/src/tests/testHelpers';

export const STEP_TITLES: Record<StepKeys, string> = {
  select_country: 'Select Country',
  basic_information: 'Basic Information',
  engagement_agreement_details: 'Engagement Agreement Details',
  contract_details: 'Contract Details',
  benefits: 'Benefits',
  employment_agreement_preview: 'Preview Employment Agreement',
  review: 'Review',
};

type StepCallback = (...args: unknown[]) => void;

type OnboardingTestHarnessProps = OnboardingRenderProps & {
  onSubmit?: StepCallback;
  onSuccess?: StepCallback;
  onError?: StepCallback;
  extraControls?: (props: OnboardingRenderProps) => ReactNode;
};

export function OnboardingTestHarness({
  components,
  onboardingBag,
  onSubmit,
  onSuccess,
  onError,
  extraControls,
}: OnboardingTestHarnessProps) {
  const {
    SelectCountryStep,
    BasicInformationStep,
    EngagementAgreementDetailsStep,
    ContractDetailsStep,
    BenefitsStep,
    PreviewEmploymentAgreementStep,
    SubmitButton,
    BackButton,
    OnboardingInvite,
  } = components;

  if (onboardingBag.isLoading) {
    return <div data-testid='spinner'>Loading...</div>;
  }

  const currentStep = onboardingBag.stepState.currentStep;
  const stepName = currentStep.name;
  const showBack = currentStep.index > 0;

  let stepContent: ReactNode = null;

  switch (stepName) {
    case 'select_country':
      stepContent = (
        <>
          <SelectCountryStep
            onSubmit={onSubmit}
            onSuccess={onSuccess}
            onError={onError}
          />
          <div className='buttons-container'>
            <SubmitButton
              className='submit-button'
              disabled={onboardingBag.isSubmitting}
            >
              Continue
            </SubmitButton>
          </div>
        </>
      );
      break;
    case 'basic_information':
      stepContent = (
        <>
          <BasicInformationStep
            onSubmit={onSubmit}
            onSuccess={onSuccess}
            onError={onError}
          />
          {showBack && <BackButton>Back</BackButton>}
          <SubmitButton>Next Step</SubmitButton>
        </>
      );
      break;
    case 'engagement_agreement_details':
      stepContent = (
        <>
          <EngagementAgreementDetailsStep
            onSubmit={onSubmit}
            onSuccess={onSuccess}
            onError={onError}
          />
          {showBack && <BackButton>Back</BackButton>}
          <SubmitButton>Next Step</SubmitButton>
        </>
      );
      break;
    case 'contract_details':
      stepContent = (
        <>
          <ContractDetailsStep
            onSubmit={onSubmit}
            onSuccess={onSuccess}
            onError={onError}
          />
          {showBack && <BackButton>Back</BackButton>}
          <SubmitButton>Next Step</SubmitButton>
        </>
      );
      break;
    case 'benefits':
      stepContent = (
        <>
          <BenefitsStep
            components={{}}
            onSubmit={onSubmit}
            onSuccess={onSuccess}
            onError={onError}
          />
          {showBack && <BackButton>Back</BackButton>}
          <SubmitButton>Next Step</SubmitButton>
        </>
      );
      break;
    case 'employment_agreement_preview':
      stepContent = (
        <>
          <PreviewEmploymentAgreementStep />
          {showBack && <BackButton>Back</BackButton>}
          <SubmitButton>Next Step</SubmitButton>
        </>
      );
      break;
    case 'review':
      stepContent = (
        <div className='onboarding-review'>
          <h2 className='title'>Basic Information</h2>
          <PrettifiedValuesRenderer
            values={onboardingBag.meta.fields?.basic_information || {}}
          />
          {onboardingBag.meta.fields?.engagement_agreement_details && (
            <>
              <h2 className='title'>Engagement Agreement Details</h2>
              <PrettifiedValuesRenderer
                values={onboardingBag.meta.fields.engagement_agreement_details}
              />
            </>
          )}
          <h2 className='title'>Contract Details</h2>
          <PrettifiedValuesRenderer
            values={onboardingBag.meta.fields?.contract_details || {}}
          />
          <h2 className='title'>Benefits</h2>
          <PrettifiedValuesRenderer
            values={onboardingBag.meta.fields?.benefits || {}}
          />
          <BackButton>Back</BackButton>
          <OnboardingInvite
            render={({ employmentStatus }) =>
              employmentStatus === 'created_awaiting_reserve'
                ? 'Create Reserve'
                : 'Invite Employee'
            }
            onSuccess={onSuccess}
            onError={onError}
          />
        </div>
      );
      break;
  }

  return (
    <>
      <h1>Step: {STEP_TITLES[stepName]}</h1>
      {extraControls?.({ onboardingBag, components })}
      {stepContent}
    </>
  );
}

type RenderOnboardingFlowOptions = Omit<
  Partial<OnboardingFlowProps>,
  'render'
> & {
  onSubmit?: Mock;
  onSuccess?: Mock;
  onError?: Mock;
  onRender?: (props: OnboardingRenderProps) => void;
  extraControls?: (props: OnboardingRenderProps) => ReactNode;
  render?: OnboardingFlowProps['render'];
  renderOptions?: Omit<RenderOptions, 'wrapper'>;
};

type RenderOnboardingFlowResult = RenderResult & {
  getBag: () => OnboardingRenderProps['onboardingBag'] | undefined;
  mocks: {
    onSubmit: Mock;
    onSuccess: Mock;
    onError: Mock;
  };
};

export function renderOnboardingFlow({
  companyId = '1234',
  options = {},
  onSubmit,
  onSuccess,
  onError,
  onRender,
  extraControls,
  render: customRender,
  renderOptions,
  ...flowProps
}: RenderOnboardingFlowOptions = {}): RenderOnboardingFlowResult {
  const mocks = {
    onSubmit: onSubmit ?? vi.fn(),
    onSuccess: onSuccess ?? vi.fn(),
    onError: onError ?? vi.fn(),
  };

  let latestBag: OnboardingRenderProps['onboardingBag'] | undefined;

  const renderFn: OnboardingFlowProps['render'] = (props) => {
    latestBag = props.onboardingBag;
    onRender?.(props);

    if (customRender) {
      return customRender(props);
    }

    return (
      <OnboardingTestHarness
        {...props}
        onSubmit={mocks.onSubmit}
        onSuccess={mocks.onSuccess}
        onError={mocks.onError}
        extraControls={extraControls}
      />
    );
  };

  const result = render(
    <OnboardingFlow
      companyId={companyId}
      options={options}
      render={renderFn}
      {...flowProps}
    />,
    { wrapper: TestProviders, ...renderOptions },
  );

  return {
    ...result,
    getBag: () => latestBag,
    mocks,
  };
}

type EmploymentFixture = typeof employmentDefaultResponse.data.employment;

export function createEmploymentResponse(
  overrides: Partial<Record<keyof EmploymentFixture, unknown>> = {},
) {
  return {
    ...employmentDefaultResponse,
    data: {
      ...employmentDefaultResponse.data,
      employment: {
        ...employmentDefaultResponse.data.employment,
        ...overrides,
      },
    },
  };
}
