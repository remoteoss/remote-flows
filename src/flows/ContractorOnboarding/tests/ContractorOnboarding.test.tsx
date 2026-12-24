import { server } from '@/src/tests/server';
import {
  render,
  screen,
  waitFor,
  waitForElementToBeRemoved,
} from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { $TSFixMe } from '@/src/types/remoteFlows';
import { ContractorOnboardingFlow } from '@/src/flows/ContractorOnboarding/ContractorOnboarding';
import {
  mockContractorContractDetailsSchema,
  mockContractorEmploymentResponse,
  mockContractDocumentCreatedResponse,
  mockContractDocumentSignedResponse,
  mockContractDocumentPreviewResponse,
  inviteResponse,
  filesResponseWithoutIR35,
  filesResponseWithIR35,
  fileResponseWithIR35,
  contractDocumentsResponse,
} from '@/src/flows/ContractorOnboarding/tests/fixtures';
import {
  assertRadioValue,
  fillDatePickerByTestId,
  fillSelect,
  queryClient,
  TestProviders,
} from '@/src/tests/testHelpers';
import { ContractorOnboardingRenderProps } from '@/src/flows/ContractorOnboarding/types';
import { fireEvent } from '@testing-library/react';
import {
  fillBasicInformation,
  fillContractDetails,
  fillContractorSubscription,
  fillContractOrigin,
  fillEligibilityQuestionnaire,
  fillSignature,
  fillCreateInvoiceSchedule,
  generateUniqueEmploymentId,
} from '@/src/flows/ContractorOnboarding/tests/helpers';
import { employmentUpdatedResponse } from '@/src/flows/Onboarding/tests/fixtures';
import { mockBaseResponse } from '@/src/common/api/fixtures/base';
import { getYearMonthDate } from '@/src/common/dates';
import {
  mockContractorSubscriptionResponse,
  mockContractorSubscriptionWithBlockedEligibilityResponse,
  mockContractorSubscriptionWithEligibilityResponse,
  mockCOROnlyResponse,
  mockCMOnlyResponse,
} from '@/src/common/api/fixtures/contractors-subscriptions';
import { mockBlockedEligibilityQuestionnaireResponse } from '@/src/common/api/fixtures/eligibility-questionnaire';
import { mockContractorBasicInformationSchema } from '@/src/common/api/fixtures/contractors';
import { PrettifiedValuesRenderer } from '@/src/tests/components/PrettifiedValuesRenderer';
import { mockBasicInformationResponse } from '@/src/common/api/fixtures/employments';
import {
  mockContractDocumentResponse,
  mockContractDocumentsResponse,
} from '@/src/common/api/fixtures/contract-documents';

const mockOnSubmit = vi.fn();
const mockOnSuccess = vi.fn();
const mockOnError = vi.fn();

const CONTRACTOR_ONBOARDING_STEPS: Record<number, string> = {
  [0]: 'Select Country',
  [1]: 'Basic Information',
  [2]: 'Pricing Plan',
  [3]: 'Eligibility Questionnaire',
  [4]: 'Contract Origin',
  [5]: 'Contract Details',
  [6]: 'Contract Preview',
  [7]: 'Invoice schedule',
  [8]: 'Create Invoice Schedule',
  [9]: 'Review',
};

function createMockRenderImplementation(
  FormComponent: $TSFixMe,
  stepsMap: Record<number, string> = CONTRACTOR_ONBOARDING_STEPS,
) {
  return ({
    contractorOnboardingBag,
    components,
  }: ContractorOnboardingRenderProps) => {
    const currentStepIndex =
      contractorOnboardingBag.stepState.currentStep.index;

    return (
      <>
        <h1>Step: {stepsMap[currentStepIndex]}</h1>
        <div data-testid='visible-steps'>
          {contractorOnboardingBag.steps
            .filter((step) => step.visible !== false)
            .map((step) => step.name)
            .join(' ')}
        </div>
        <FormComponent
          contractorOnboardingBag={contractorOnboardingBag}
          components={components}
        />
      </>
    );
  };
}

describe('ContractorOnboardingFlow', () => {
  const MultiStepFormWithCountry = ({
    components,
    contractorOnboardingBag,
  }: $TSFixMe) => {
    const {
      BasicInformationStep,
      ContractDetailsStep,
      ContractPreviewStep,
      PricingPlanStep,
      ContractOriginStep,
      SubmitButton,
      BackButton,
      OnboardingInvite,
      SelectCountryStep,
      ContractReviewButton,
    } = components;

    if (contractorOnboardingBag.isLoading) {
      return <div data-testid='spinner'>Loading...</div>;
    }

    switch (contractorOnboardingBag.stepState.currentStep.name) {
      case 'select_country':
        return (
          <>
            <SelectCountryStep
              onSubmit={mockOnSubmit}
              onSuccess={mockOnSuccess}
              onError={mockOnError}
            />
            <div className='buttons-container'>
              <SubmitButton className='submit-button'>Continue</SubmitButton>
            </div>
          </>
        );
      case 'basic_information':
        return (
          <>
            <BasicInformationStep
              onSubmit={mockOnSubmit}
              onSuccess={mockOnSuccess}
              onError={mockOnError}
            />
            <BackButton>Back</BackButton>
            <SubmitButton>Next Step</SubmitButton>
          </>
        );
      case 'contract_details':
        return (
          <>
            <ContractDetailsStep
              onSubmit={mockOnSubmit}
              onSuccess={mockOnSuccess}
              onError={mockOnError}
            />
            <BackButton>Back</BackButton>
            <SubmitButton>Next Step</SubmitButton>
          </>
        );
      case 'contract_preview':
        return (
          <>
            <ContractPreviewStep
              onSubmit={mockOnSubmit}
              onSuccess={mockOnSuccess}
              onError={mockOnError}
            />
            <BackButton>Back</BackButton>
            <ContractReviewButton
              render={({ reviewCompleted }: { reviewCompleted: boolean }) =>
                reviewCompleted ? 'Continue' : 'Review'
              }
            />
          </>
        );
      case 'pricing_plan':
        return (
          <>
            <PricingPlanStep
              onSubmit={mockOnSubmit}
              onSuccess={mockOnSuccess}
              onError={mockOnError}
            />
            <BackButton>Back</BackButton>
            <SubmitButton>Next Step</SubmitButton>
          </>
        );
      case 'contract_origin':
        return (
          <>
            <ContractOriginStep
              onSubmit={mockOnSubmit}
              onSuccess={mockOnSuccess}
              onError={mockOnError}
            />
            <BackButton>Back</BackButton>
            <SubmitButton>Next Step</SubmitButton>
          </>
        );
      case 'review':
        return (
          <div className='contractor-onboarding-review'>
            <h2 className='title'>Review</h2>
            <h2 className='title'>Basic Information</h2>
            <PrettifiedValuesRenderer
              values={
                contractorOnboardingBag.meta.fields?.basic_information || {}
              }
            />
            <h2 className='title'>Pricing Plan</h2>
            <PrettifiedValuesRenderer
              values={
                contractorOnboardingBag.meta.fields?.pricing_plan_details || {}
              }
            />
            <h2 className='title'>Contract Details</h2>
            <PrettifiedValuesRenderer
              values={
                contractorOnboardingBag.meta.fields?.contract_details || {}
              }
            />
            <BackButton>Back</BackButton>
            <OnboardingInvite
              render={() => 'Invite Contractor'}
              onSuccess={mockOnSuccess}
            />
          </div>
        );
    }

    return null;
  };

  const MultiStepFormWithoutCountry = ({
    components,
    contractorOnboardingBag,
  }: $TSFixMe) => {
    const {
      BasicInformationStep,
      ContractDetailsStep,
      ContractPreviewStep,
      PricingPlanStep,
      EligibilityQuestionnaireStep,
      ContractOriginStep,
      InvoiceScheduleStep,
      CreateInvoiceScheduleStep,
      SubmitButton,
      BackButton,
      OnboardingInvite,
      ContractReviewButton,
      SkipInvoiceScheduleButton,
      PreviewInvoiceButton,
    } = components;

    if (contractorOnboardingBag.isLoading) {
      return <div data-testid='spinner'>Loading...</div>;
    }

    switch (contractorOnboardingBag.stepState.currentStep.name) {
      case 'basic_information':
        return (
          <>
            <BasicInformationStep
              onSubmit={mockOnSubmit}
              onSuccess={mockOnSuccess}
              onError={mockOnError}
            />
            <SubmitButton>Next Step</SubmitButton>
          </>
        );
      case 'pricing_plan':
        return (
          <>
            <PricingPlanStep
              onSubmit={mockOnSubmit}
              onSuccess={mockOnSuccess}
              onError={mockOnError}
            />
            <BackButton>Back</BackButton>
            <SubmitButton>Next Step</SubmitButton>
          </>
        );
      case 'contract_origin':
        return (
          <>
            <ContractOriginStep
              onSubmit={mockOnSubmit}
              onSuccess={mockOnSuccess}
              onError={mockOnError}
            />
            <BackButton>Back</BackButton>
            <SubmitButton>Next Step</SubmitButton>
          </>
        );
      case 'eligibility_questionnaire':
        return (
          <>
            <EligibilityQuestionnaireStep
              onSubmit={mockOnSubmit}
              onSuccess={mockOnSuccess}
              onError={mockOnError}
            />
            <BackButton>Back</BackButton>
            <SubmitButton>Next Step</SubmitButton>
          </>
        );
      case 'contract_details':
        return (
          <>
            <div
              data-testid='contract-details-container'
              data-can-skip-ai-validation={
                contractorOnboardingBag.canSkipAiValidation
              }
            >
              <ContractDetailsStep
                onSubmit={mockOnSubmit}
                onSuccess={mockOnSuccess}
                onError={mockOnError}
              />
              <BackButton>Back</BackButton>
              <SubmitButton>Next Step</SubmitButton>
            </div>
          </>
        );
      case 'contract_preview':
        return (
          <>
            <ContractPreviewStep
              onSubmit={mockOnSubmit}
              onSuccess={mockOnSuccess}
              onError={mockOnError}
            />
            <BackButton>Back</BackButton>
            <ContractReviewButton
              render={({ reviewCompleted }: { reviewCompleted: boolean }) =>
                reviewCompleted ? 'Continue' : 'Review'
              }
            />
            <button
              onClick={() => contractorOnboardingBag.markContractAsReviewed()}
            >
              Mark as reviewed
            </button>
          </>
        );

      case 'invoice_schedule':
        return (
          <>
            <InvoiceScheduleStep
              onSubmit={mockOnSubmit}
              onSuccess={mockOnSuccess}
              onError={mockOnError}
            />
            <BackButton>Back</BackButton>
            <SubmitButton>Continue</SubmitButton>
          </>
        );

      case 'create_invoice_schedule':
        return (
          <>
            <CreateInvoiceScheduleStep
              onSubmit={mockOnSubmit}
              onSuccess={mockOnSuccess}
              onError={mockOnError}
            />
            <BackButton>Back</BackButton>
            <SubmitButton>Continue</SubmitButton>
            <SkipInvoiceScheduleButton
              onSuccess={mockOnSuccess}
              onError={mockOnError}
            >
              Skip
            </SkipInvoiceScheduleButton>
            <PreviewInvoiceButton
              onSuccess={mockOnSuccess}
              onError={mockOnError}
            >
              Preview
            </PreviewInvoiceButton>
          </>
        );

      case 'review':
        return (
          <div className='contractor-onboarding-review'>
            <h2 className='title'>Review</h2>
            <h2 className='title'>Basic Information</h2>
            <PrettifiedValuesRenderer
              values={
                contractorOnboardingBag.stepState.values?.basic_information ||
                {}
              }
            />
            <h2 className='title'>Pricing Plan</h2>
            <PrettifiedValuesRenderer
              values={
                contractorOnboardingBag.stepState.values
                  ?.pricing_plan_details || {}
              }
            />
            <h2 className='title'>Contract Details</h2>
            <PrettifiedValuesRenderer
              values={
                contractorOnboardingBag.stepState.values?.contract_details || {}
              }
            />
            <h2 className='title'>Invoice Schedule</h2>
            <PrettifiedValuesRenderer
              values={
                contractorOnboardingBag.stepState.values?.invoice_schedule || {}
              }
            />
            <h2 className='title'>Create Invoice Schedule</h2>
            <PrettifiedValuesRenderer
              values={
                contractorOnboardingBag.stepState.values
                  ?.create_invoice_schedule || {}
              }
            />
            <BackButton>Back</BackButton>
            <OnboardingInvite
              render={() => 'Invite Contractor'}
              onSuccess={mockOnSuccess}
            />
          </div>
        );
    }

    return null;
  };

  const mockRender = vi.fn(
    createMockRenderImplementation(MultiStepFormWithCountry),
  );

  const defaultProps = {
    render: mockRender,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient.clear();
    mockRender.mockReset();

    server.use(
      http.get('*/v1/countries/*/employment_basic_information*', () => {
        return HttpResponse.json(mockContractorBasicInformationSchema);
      }),
      http.get('*/v1/employments/:id', ({ params }) => {
        const employmentId = params?.id;

        if (!employmentId) {
          return HttpResponse.json(
            { error: 'Employment not found' },
            { status: 404 },
          );
        }

        return HttpResponse.json({
          ...mockContractorEmploymentResponse,
          data: {
            ...mockContractorEmploymentResponse.data,
            employment: {
              ...mockContractorEmploymentResponse.data.employment,
              id: employmentId,
            },
          },
        });
      }),
      http.get('*/v1/countries/*/contractor-contract-details*', () => {
        return HttpResponse.json(mockContractorContractDetailsSchema);
      }),
      http.get('*/v1/contractors/employments/*/contract-documents/*', () => {
        return HttpResponse.json(mockContractDocumentPreviewResponse);
      }),
      http.post('*/v1/employments', () => {
        return HttpResponse.json(mockContractorEmploymentResponse);
      }),
      http.post('*/v1/contractors/employments/*/contract-documents', () => {
        return HttpResponse.json(mockContractDocumentCreatedResponse);
      }),
      http.post(
        '*/v1/contractors/employments/*/contract-documents/*/sign',
        () => {
          return HttpResponse.json(mockContractDocumentSignedResponse);
        },
      ),
      http.post('*/v1/employments/*/invite', () => {
        return HttpResponse.json(inviteResponse);
      }),
      http.patch('*/v1/employments/*', async () => {
        return HttpResponse.json(employmentUpdatedResponse);
      }),
      // Mock the files list endpoint
      http.get(`*/v1/employments/*/files`, ({ request }) => {
        const url = new URL(request.url);
        const subType = url.searchParams.get('sub_type');

        if (subType === 'ir_35') {
          return HttpResponse.json(filesResponseWithIR35);
        }
        return HttpResponse.json(filesResponseWithoutIR35);
      }),

      // Mock the individual file fetch endpoint
      http.get(`*/v1/files/*`, () => {
        return HttpResponse.json(fileResponseWithIR35);
      }),

      http.get('*/v1/employments/*/contract-documents', () => {
        return HttpResponse.json(contractDocumentsResponse);
      }),
    );
  });

  async function fillCountry(country: string) {
    await screen.findByText(/Step: Select Country/i);

    await fillSelect('Country', country);

    const nextButton = screen.getByText(/Continue/i);
    expect(nextButton).toBeInTheDocument();

    nextButton.click();

    await screen.findByText(/Step: Basic Information/i);
  }

  it('should skip rendering the select country step when skipSteps is provided', async () => {
    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        employmentId={generateUniqueEmploymentId()}
        skipSteps={['select_country']}
        {...defaultProps}
      />,
      { wrapper: TestProviders },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    const nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();

    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);

    const backButton = screen.getByText(/Back/i);
    expect(backButton).toBeInTheDocument();

    backButton.click();

    await screen.findByText(/Step: Basic Information/i);
  });

  it('should select a country and advance to the next step', async () => {
    render(<ContractorOnboardingFlow {...defaultProps} />, {
      wrapper: TestProviders,
    });
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));
    await fillCountry('PRT');
  });

  it('should require a country and still offer the countries after a failed submission', async () => {
    render(<ContractorOnboardingFlow {...defaultProps} />, {
      wrapper: TestProviders,
    });
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await screen.findByText(/Step: Select Country/i);

    screen.getByText(/Continue/i).click();

    await waitFor(() => {
      expect(screen.getByText(/required/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Step: Select Country/i)).toBeInTheDocument();

    await fillCountry('PRT');
  });

  it('should set provisional_start_date in the statement of work when using the form for the first time', async () => {
    render(<ContractorOnboardingFlow {...defaultProps} />, {
      wrapper: TestProviders,
    });

    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillCountry('PRT');

    // setting same value that the mock receives
    await fillBasicInformation({
      provisionalStartDate: '2025-11-26',
    });

    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillContractorSubscription();

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    const serviceDurationInput = await screen.findByTestId(
      'service_duration.provisional_start_date',
    );
    // this value comes from the HTTP mocked call
    expect(serviceDurationInput).toHaveValue('2025-11-26');
  });

  it('should call POST /employments when country is changed and basic information is resubmitted', async () => {
    const postSpy = vi.fn();

    server.use(
      http.post('*/v1/employments', async ({ request }) => {
        const requestBody = await request.json();
        postSpy(requestBody);
        return HttpResponse.json(mockContractorEmploymentResponse);
      }),
    );

    render(<ContractorOnboardingFlow {...defaultProps} />, {
      wrapper: TestProviders,
    });

    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));
    await fillCountry('PRT');

    await screen.findByText(/Step: Basic Information/i);

    await fillBasicInformation({
      fullName: 'John Doe Portugal',
      personalEmail: 'john.portugal@example.com',
      workEmail: 'john.portugal@remote.com',
      jobTitle: 'Software Engineer',
    });

    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillContractorSubscription();

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledTimes(1);
    });
    expect(postSpy.mock.calls[0][0]).toMatchObject({
      country_code: 'PRT',
      type: 'contractor', // ✅ Verify contractor type
    });

    let backButton = screen.getByRole('button', { name: 'Back' });
    backButton.click();
    await screen.findByText(/Step: Pricing Plan/i);

    backButton = screen.getByRole('button', { name: 'Back' });
    backButton.click();
    await screen.findByText(/Step: Basic Information/i);

    await fillCountry('ESP');

    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);

    // Verify second POST was called with Spain
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledTimes(2);
    });
    expect(postSpy.mock.calls[1][0]).toMatchObject({
      country_code: 'ESP',
      type: 'contractor',
    });
  });

  it('should call PATCH when resubmitting basic information', async () => {
    const patchSpy = vi.fn();

    server.use(
      http.patch('*/v1/employments/*', () => {
        patchSpy();
        return HttpResponse.json(employmentUpdatedResponse);
      }),
    );

    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        {...defaultProps}
        employmentId={generateUniqueEmploymentId()}
        skipSteps={['select_country']}
      />,
      { wrapper: TestProviders },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    const nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledTimes(1);
    });

    await screen.findByText(/Step: Pricing Plan/i);
  });

  it('should send external_id and partner_external_id when resubmitting basic information', async () => {
    const patchSpy = vi.fn();
    const testExternalId = 'test-contractor-external-id-123';
    const testPartnerExternalId = 'test-contractor-partner-external-id-123';

    server.use(
      http.patch('*/v1/employments/*', async ({ request }) => {
        const requestBody = await request.json();
        patchSpy(requestBody);
        return HttpResponse.json(employmentUpdatedResponse);
      }),
    );

    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        {...defaultProps}
        employmentId={generateUniqueEmploymentId()}
        skipSteps={['select_country']}
        externalId={testExternalId}
        partnerExternalId={testPartnerExternalId}
      />,
      { wrapper: TestProviders },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    const nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledTimes(1);
    });

    expect(patchSpy.mock.calls[0][0]).toMatchObject({
      basic_information: expect.any(Object),
      external_id: testExternalId,
      partner_external_id: testPartnerExternalId,
    });

    await screen.findByText(/Step: Pricing Plan/i);
  });

  it('should create contract document when submitting contract details', async () => {
    const postContractDocumentSpy = vi.fn();

    server.use(
      http.post(
        '*/v1/contractors/employments/*/contract-documents',
        async ({ request }) => {
          const requestBody = await request.json();
          postContractDocumentSpy(requestBody);
          return HttpResponse.json(mockContractDocumentCreatedResponse);
        },
      ),
    );

    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        {...defaultProps}
        countryCode='PRT'
        skipSteps={['select_country']}
      />,
      { wrapper: TestProviders },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillBasicInformation();

    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillContractorSubscription();

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    await fillContractDetails();

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Preview/i);

    // Verify contract document was created
    await waitFor(() => {
      expect(postContractDocumentSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('continuing from contract details with details saved on the employment', () => {
    const savedContractDetails = {
      payment_terms: {
        compensation_currency_code: 'USD',
        compensation_gross_amount: 100000,
        invoicing_frequency: 'bi_weekly',
        payment_terms_type: 'pay_period',
        period_unit: 'hourly',
      },
      service_duration: {
        provisional_start_date: '2030-01-15',
      },
      services_and_deliverables:
        'Service and Deliverables project manager role',
      termination: {
        company_notice_period_amount: 15,
        contractor_notice_period_amount: 15,
      },
    };

    const continueFromContractDetails = async (
      countryCode: string,
      {
        savedDetails = savedContractDetails as Record<string, unknown>,
        initialValues,
        documentOverrides = {},
        patchStatus = 200,
      }: {
        savedDetails?: Record<string, unknown>;
        initialValues?: Record<string, unknown>;
        documentOverrides?: Record<string, unknown>;
        patchStatus?: number;
      } = {},
    ) => {
      const employmentId = generateUniqueEmploymentId();
      const createSpy = vi.fn();
      const patchSpy = vi.fn();

      server.use(
        http.get(`*/v1/employments/${employmentId}`, () =>
          HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                id: employmentId,
                country: { code: countryCode, name: countryCode },
                contract_details: savedDetails,
              },
            },
          }),
        ),
        http.get('*/v1/employments/*/contract-documents', () =>
          HttpResponse.json({
            data: {
              ...mockContractDocumentsResponse.data,
              contract_documents: [
                {
                  ...mockContractDocumentsResponse.data.contract_documents[0],
                  id: 'draft-contract-document',
                  status: 'draft',
                  ...documentOverrides,
                },
              ],
            },
          }),
        ),
        http.post(
          '*/v1/contractors/employments/*/contract-documents',
          async ({ request }) => {
            createSpy(await request.json());
            return HttpResponse.json(mockContractDocumentCreatedResponse);
          },
        ),
        http.patch(
          '*/v1/contractors/employments/*/contract-documents/:contractDocumentId',
          async ({ request, params }) => {
            patchSpy(params.contractDocumentId, await request.json());
            if (patchStatus !== 200) {
              return HttpResponse.json(
                { message: 'Unprocessable' },
                { status: patchStatus },
              );
            }
            return HttpResponse.json({
              data: { contract_document: { id: 'draft-contract-document' } },
            });
          },
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          countryCode={countryCode}
          skipSteps={['select_country']}
          initialValues={initialValues}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitFor(() => {
        expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
      });
      await waitFor(() => {
        expect(screen.getByText(/Next Step/i)).toBeEnabled();
      });
      screen.getByText(/Next Step/i).click();

      await screen.findByText(/Step: Pricing Plan/i);
      await fillContractorSubscription();
      screen.getByText(/Next Step/i).click();

      await screen.findByText(/Step: Contract Details/i);
      await waitFor(() => {
        expect(screen.getByLabelText(/Services and Deliverables/i)).toHaveValue(
          'Service and Deliverables project manager role',
        );
      });
      patchSpy.mockClear();
      createSpy.mockClear();
      screen.getByText(/Next Step/i).click();

      await screen.findByText(/Step: Contract Preview/i);

      return { createSpy, patchSpy };
    };

    it('should not send the contract details again when nothing changed in a country with a full form', async () => {
      const { createSpy, patchSpy } = await continueFromContractDetails('PRT');

      expect(patchSpy).not.toHaveBeenCalled();
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('should not send the contract details again when the company already signed the document', async () => {
      const { createSpy, patchSpy } = await continueFromContractDetails('PRT', {
        documentOverrides: {
          status: 'awaiting_signatures',
          signatories: [{ type: 'company', signed_at: '2026-09-16T10:00:00Z' }],
        },
        patchStatus: 422,
      });

      expect(patchSpy).not.toHaveBeenCalled();
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('should send the contract details that were only filled in through initialValues', async () => {
      const { services_and_deliverables, ...prefilledDetails } =
        savedContractDetails;
      const { createSpy, patchSpy } = await continueFromContractDetails('PRT', {
        savedDetails: { services_and_deliverables },
        initialValues: prefilledDetails,
      });

      expect(patchSpy).toHaveBeenCalledWith('draft-contract-document', {
        contract_document: savedContractDetails,
        skip_ai_checks: false,
      });
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('should show the signature field immediately when review_completed is prefilled through initialValues', async () => {
      await continueFromContractDetails('PRT', {
        initialValues: { review_completed: true },
      });

      await screen.findByText(/Step: Contract Preview/i);

      const signatureField = await screen.findByLabelText(/Enter full name/i);
      expect(signatureField).toBeEnabled();
    });

    it('should send the contract details when only part of them is saved on the employment', async () => {
      const { createSpy, patchSpy } = await continueFromContractDetails('SAU', {
        savedDetails: { ...savedContractDetails, nationality: 'national' },
      });

      expect(patchSpy).toHaveBeenCalledWith('draft-contract-document', {
        contract_document: savedContractDetails,
        skip_ai_checks: false,
      });
      expect(createSpy).not.toHaveBeenCalled();
    });

    it.each([
      ['GBR', { ir_35: 'exempt' }],
      ['SAU', { nationality: 'national' }],
    ])(
      'should not recreate the contract document in %s when the company already signed it and nothing changed',
      async (countryCode, extraFields) => {
        const { createSpy, patchSpy } = await continueFromContractDetails(
          countryCode,
          {
            savedDetails: { ...savedContractDetails, ...extraFields },
            documentOverrides: {
              status: 'awaiting_signatures',
              signatories: [
                { type: 'company', signed_at: '2026-09-16T10:00:00Z' },
              ],
            },
          },
        );

        expect(patchSpy).not.toHaveBeenCalled();
        expect(createSpy).not.toHaveBeenCalled();
      },
    );
  });

  describe('submitting contract details with an existing contract document', () => {
    const usableContractDocument = {
      ...mockContractDocumentsResponse.data.contract_documents[0],
      id: 'draft-contract-document',
      status: 'draft',
    };

    const expectedContractDetailsPayload = {
      contract_document: {
        payment_terms: {
          compensation_currency_code: 'USD',
          compensation_gross_amount: 100000,
          invoicing_frequency: 'bi_weekly',
          payment_terms_type: 'pay_period',
          period_unit: 'hourly',
        },
        service_duration: {
          provisional_start_date: '2030-01-15',
        },
        services_and_deliverables:
          'Service and Deliverables project manager role',
        termination: {
          company_notice_period_amount: 15,
          contractor_notice_period_amount: 15,
        },
      },
      skip_ai_checks: false,
    };

    const submitContractDetails = async (
      patchResponse: () => Response | Promise<Response>,
      listGate?: Promise<void>,
      contractDocuments = [usableContractDocument],
    ) => {
      const createSpy = vi.fn();
      const patchSpy = vi.fn();
      const heldListSpy = vi.fn();

      server.use(
        http.get('*/v1/employments/*/contract-documents', async () => {
          if (listGate && patchSpy.mock.calls.length > 0) {
            heldListSpy();
            await listGate;
          }
          return HttpResponse.json({
            data: {
              ...mockContractDocumentsResponse.data,
              contract_documents: contractDocuments,
            },
          });
        }),
        http.post(
          '*/v1/contractors/employments/*/contract-documents',
          async ({ request }) => {
            createSpy(await request.json());
            return HttpResponse.json(mockContractDocumentCreatedResponse);
          },
        ),
        http.patch(
          '*/v1/contractors/employments/*/contract-documents/:contractDocumentId',
          async ({ request, params }) => {
            patchSpy(params.contractDocumentId, await request.json());
            return patchResponse();
          },
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          {...defaultProps}
          countryCode='PRT'
          skipSteps={['select_country']}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));
      await fillBasicInformation();
      screen.getByText(/Next Step/i).click();

      await screen.findByText(/Step: Pricing Plan/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));
      await fillContractorSubscription();
      screen.getByText(/Next Step/i).click();

      await screen.findByText(/Step: Contract Details/i);
      await fillContractDetails({ serviceStartDate: '2030-01-15' });
      screen.getByText(/Next Step/i).click();

      return { createSpy, patchSpy, heldListSpy };
    };

    it('should update the existing contract document instead of creating another one', async () => {
      const { createSpy, patchSpy } = await submitContractDetails(() =>
        HttpResponse.json(mockContractDocumentCreatedResponse),
      );

      await screen.findByText(/Step: Contract Preview/i);

      expect(patchSpy).toHaveBeenCalledWith(
        'draft-contract-document',
        expectedContractDetailsPayload,
      );
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('should fetch the contract preview again after updating the same contract document', async () => {
      const previewSpy = vi.fn();
      server.use(
        http.get(
          '*/v1/contractors/employments/*/contract-documents/:contractDocumentId',
          ({ params }) => {
            previewSpy(params.contractDocumentId);
            return HttpResponse.json(mockContractDocumentPreviewResponse);
          },
        ),
      );

      await submitContractDetails(() =>
        HttpResponse.json({
          data: { contract_document: { id: 'draft-contract-document' } },
        }),
      );

      await screen.findByText(/Step: Contract Preview/i);

      await waitFor(() => {
        expect(previewSpy).toHaveBeenCalledTimes(2);
      });
      expect(previewSpy).toHaveBeenNthCalledWith(1, 'draft-contract-document');
      expect(previewSpy).toHaveBeenNthCalledWith(2, 'draft-contract-document');
    });

    it('should keep the flow submitting until the contract documents are refreshed', async () => {
      let releaseList: () => void = () => {};
      const listGate = new Promise<void>((resolve) => {
        releaseList = resolve;
      });

      const { createSpy, patchSpy, heldListSpy } = await submitContractDetails(
        () => HttpResponse.json(mockContractDocumentCreatedResponse),
        listGate,
      );

      await waitFor(() => {
        expect(heldListSpy).toHaveBeenCalledTimes(1);
      });
      expect(screen.getByText(/Next Step/i).closest('button')).toBeDisabled();

      releaseList();

      await screen.findByText(/Step: Contract Preview/i);
      expect(patchSpy).toHaveBeenCalledTimes(1);
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('should load the newest usable contract document when the list is not ordered by creation', async () => {
      const previewSpy = vi.fn();
      server.use(
        http.get(
          '*/v1/contractors/employments/*/contract-documents/:contractDocumentId',
          ({ params }) => {
            previewSpy(params.contractDocumentId);
            return HttpResponse.json(mockContractDocumentPreviewResponse);
          },
        ),
      );

      const { patchSpy } = await submitContractDetails(
        () => HttpResponse.json(mockContractDocumentCreatedResponse),
        undefined,
        [
          {
            ...usableContractDocument,
            id: 'older-draft-contract-document',
            inserted_at: '2025-01-01T10:00:00Z',
          },
          {
            ...usableContractDocument,
            id: 'newer-draft-contract-document',
            inserted_at: '2025-02-01T10:00:00Z',
          },
        ],
      );

      await screen.findByText(/Step: Contract Preview/i);

      expect(patchSpy).toHaveBeenCalledWith(
        'newer-draft-contract-document',
        expectedContractDetailsPayload,
      );
      expect(previewSpy).toHaveBeenCalledWith('newer-draft-contract-document');
      expect(previewSpy).not.toHaveBeenCalledWith(
        'older-draft-contract-document',
      );
    });

    it('should not update nor create a contract document when going back and continuing without changes', async () => {
      const { createSpy, patchSpy } = await submitContractDetails(() =>
        HttpResponse.json({
          data: { contract_document: { id: 'draft-contract-document' } },
        }),
      );

      await screen.findByText(/Step: Contract Preview/i);
      expect(patchSpy).toHaveBeenCalledTimes(1);

      (await screen.findByText(/^Back$/)).click();
      await screen.findByText(/Step: Contract Details/i);
      screen.getByText(/Next Step/i).click();

      await screen.findByText(/Step: Contract Preview/i);

      expect(patchSpy).toHaveBeenCalledTimes(1);
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('should show the saved signature read-only and continue without signing again when the company already signed', async () => {
      const signSpy = vi.fn();
      server.use(
        http.get('*/v1/contractors/employments/*/contract-documents/:id', () =>
          HttpResponse.json({
            data: {
              contract_document: {
                ...mockContractDocumentPreviewResponse.data.contract_document,
                status: 'awaiting_signatures',
                signatories: [
                  {
                    type: 'company',
                    status: 'signed',
                    signature: 'Grace Hopper',
                  },
                ],
              },
            },
          }),
        ),
        http.post(
          '*/v1/contractors/employments/*/contract-documents/*/sign',
          () => {
            signSpy();
            return HttpResponse.json(mockContractDocumentSignedResponse);
          },
        ),
      );

      await submitContractDetails(() =>
        HttpResponse.json({
          data: { contract_document: { id: 'draft-contract-document' } },
        }),
      );

      await screen.findByText(/Step: Contract Preview/i);

      const signatureField = await screen.findByLabelText(/Enter full name/i);
      await waitFor(() => {
        expect(signatureField).toHaveValue('Grace Hopper');
      });
      expect(signatureField).toBeDisabled();

      screen.getByText(/^Continue$/).click();

      await waitFor(() => {
        expect(screen.getByText(/Step: Review/i)).toBeInTheDocument();
      });
      expect(signSpy).not.toHaveBeenCalled();
    });

    it('should save again when going back and continuing without changes if the list still shows another document than the one saved', async () => {
      const { createSpy, patchSpy } = await submitContractDetails(() =>
        HttpResponse.json(
          { errors: { base: ['Document already signed'] } },
          { status: 422 },
        ),
      );

      await screen.findByText(/Step: Contract Preview/i);
      expect(createSpy).toHaveBeenCalledTimes(1);

      (await screen.findByText(/^Back$/)).click();
      await screen.findByText(/Step: Contract Details/i);
      screen.getByText(/Next Step/i).click();

      await screen.findByText(/Step: Contract Preview/i);

      expect(patchSpy).toHaveBeenCalledTimes(2);
      expect(createSpy).toHaveBeenCalledTimes(2);
    });

    it('should create a contract document when the update is rejected with a 422', async () => {
      const { createSpy, patchSpy } = await submitContractDetails(() =>
        HttpResponse.json(
          { errors: { base: ['Document already signed'] } },
          { status: 422 },
        ),
      );

      await screen.findByText(/Step: Contract Preview/i);

      expect(patchSpy).toHaveBeenCalledTimes(1);
      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(patchSpy).toHaveBeenCalledWith(
        'draft-contract-document',
        expectedContractDetailsPayload,
      );
      expect(createSpy).toHaveBeenCalledWith(expectedContractDetailsPayload);
    });

    it('should not create a contract document nor advance when the update fails with a 500', async () => {
      const { createSpy, patchSpy } = await submitContractDetails(() =>
        HttpResponse.json(
          { message: 'Internal Server Error' },
          { status: 500 },
        ),
      );

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledTimes(1);
      });

      expect(patchSpy).toHaveBeenCalledTimes(1);
      expect(createSpy).not.toHaveBeenCalled();
      expect(screen.getByText(/Step: Contract Details/i)).toBeInTheDocument();
      expect(
        screen.queryByText(/Step: Contract Preview/i),
      ).not.toBeInTheDocument();
    });

    it('should show the AI warning and not create a contract document when the update fails the AI check', async () => {
      const { createSpy, patchSpy } = await submitContractDetails(() =>
        HttpResponse.json(
          {
            errors: {
              services_and_deliverables: [
                {
                  error: ['Possible misclassification risk'],
                  source: 'REMOTE_AI',
                  skippable: true,
                },
              ],
            },
            message: 'Unprocessable Entity',
          },
          { status: 422 },
        ),
      );

      await screen.findByText(/Possible misclassification risk/i);

      expect(patchSpy).toHaveBeenCalledTimes(1);
      expect(createSpy).not.toHaveBeenCalled();
    });
  });

  it('should exclude AI warning fields from payload even after navigation', async () => {
    const postContractDocumentSpy = vi.fn();

    server.use(
      http.post(
        '*/v1/contractors/employments/*/contract-documents',
        async ({ request }) => {
          const requestBody = await request.json();
          postContractDocumentSpy(requestBody);

          if (postContractDocumentSpy.mock.calls.length === 1) {
            return HttpResponse.json(
              {
                errors: {
                  services_and_deliverables: [
                    {
                      error: ['Possible misclassification risk'],
                      source: 'REMOTE_AI',
                      skippable: true,
                    },
                  ],
                },
                message: 'Unprocessable Entity',
              },
              { status: 422 },
            );
          }

          return HttpResponse.json(mockContractDocumentCreatedResponse);
        },
      ),
    );

    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        {...defaultProps}
        countryCode='PRT'
        skipSteps={['select_country']}
      />,
      { wrapper: TestProviders },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));
    await fillBasicInformation();

    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));
    await fillContractorSubscription();

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);
    await fillContractDetails();

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);
    await waitFor(() => {
      expect(
        screen.getByText(/Possible misclassification risk/i),
      ).toBeInTheDocument();
    });

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();
    await screen.findByText(/Step: Contract Preview/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    const previousButton = screen.getByText(/Back/i);
    previousButton.click();
    await screen.findByText(/Step: Contract Details/i);

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await waitFor(() => {
      expect(postContractDocumentSpy).toHaveBeenCalledTimes(3);

      const thirdPayload = postContractDocumentSpy.mock.calls[2][0];

      expect(thirdPayload.contract_document).not.toHaveProperty(
        'services_and_deliverables_ai_warning',
      );
      expect(thirdPayload.contract_document).not.toHaveProperty(
        'services_and_deliverables_error_skippable',
      );

      expect(thirdPayload.contract_document).toHaveProperty(
        'services_and_deliverables',
      );

      // skip_ai_checks flag should work correctly (still true from previous error)
      expect(thirdPayload.skip_ai_checks).toBe(true);
    });
  });

  it('should sign contract document when submitting contract preview', async () => {
    const signContractDocumentSpy = vi.fn();

    server.use(
      http.post(
        '*/v1/contractors/employments/*/contract-documents/*/sign',
        async ({ request }) => {
          const requestBody = await request.json();
          signContractDocumentSpy(requestBody);
          return HttpResponse.json(mockContractDocumentSignedResponse);
        },
      ),
    );

    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        {...defaultProps}
        countryCode='PRT'
        skipSteps={['select_country']}
      />,
      { wrapper: TestProviders },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillBasicInformation();

    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillContractorSubscription();

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    await fillContractDetails();

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Preview/i);

    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillSignature();

    // Mock signature field would be here in real scenario
    nextButton = screen.getByText(/Continue/i);
    nextButton.click();

    // Verify contract was signed
    await waitFor(() => {
      expect(signContractDocumentSpy).toHaveBeenCalledTimes(1);
    });
  });

  it.each([
    'invited',
    'created_awaiting_reserve',
    'created_reserve_paid',
    'initiated',
    'active',
  ])(
    'should automatically navigate to review step when employment status is %s and display employment data',
    async (status) => {
      const employmentId = generateUniqueEmploymentId();
      server.use(
        http.get(`*/v1/employments/${employmentId}`, () => {
          return HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                id: employmentId,
                status: status,
              },
            },
          });
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        {
          wrapper: TestProviders,
        },
      );

      // Should automatically go to review step
      await screen.findByText(/Step: Review/i);

      // Verify basic information data is displayed in the Review component
      expect(screen.getByText('name: Gabriel')).toBeInTheDocument();

      // Verify email is displayed
      expect(
        screen.getByText('email: john.doe@example.com'),
      ).toBeInTheDocument();

      // Verify job title is displayed
      expect(screen.getByText('job_title: pm')).toBeInTheDocument();
    },
  );

  it('should not show intermediate steps when automatically navigating to review (no flickering)', async () => {
    const renderSequence: Array<{ isLoading: boolean; step?: string }> = [];
    const employmentId = generateUniqueEmploymentId();
    server.use(
      http.get(`*/v1/employments/${employmentId}`, () => {
        return HttpResponse.json({
          ...mockContractorEmploymentResponse,
          data: {
            ...mockContractorEmploymentResponse.data,
            employment: {
              ...mockContractorEmploymentResponse.data.employment,
              id: employmentId,
              status: 'invited', // This should trigger auto-navigation to review
              contract_details: {
                service_duration: {
                  provisional_start_date: '2025-11-26',
                },
                payment_terms: {
                  compensation_currency_code: 'USD',
                  rate: 5000,
                  rate_unit: 'monthly',
                },
              },
            },
          },
        });
      }),
    );

    mockRender.mockImplementation(
      ({
        contractorOnboardingBag,
        components,
      }: ContractorOnboardingRenderProps) => {
        const currentStepIndex =
          contractorOnboardingBag.stepState.currentStep.index;

        const currentStepName = CONTRACTOR_ONBOARDING_STEPS[currentStepIndex];

        // Track every step that gets rendered
        if (!contractorOnboardingBag.isLoading && currentStepName) {
          renderSequence.push({
            isLoading: contractorOnboardingBag.isLoading,
            step: contractorOnboardingBag.isLoading
              ? undefined
              : currentStepName,
          });
        }

        // Return the current step or loading state
        if (contractorOnboardingBag.isLoading) {
          return <div data-testid='spinner'>Loading...</div>;
        }

        return (
          <>
            <h1>Step: {currentStepName}</h1>
            <MultiStepFormWithoutCountry
              contractorOnboardingBag={contractorOnboardingBag}
              components={components}
            />
          </>
        );
      },
    );

    render(
      <ContractorOnboardingFlow
        employmentId={employmentId}
        skipSteps={['select_country']}
        {...defaultProps}
      />,
      {
        wrapper: TestProviders,
      },
    );

    // Should go directly to review step
    await screen.findByText(/Step: Review/i);

    // Filter out just the non-loading renders to see what steps were actually shown
    const nonLoadingRenders = renderSequence
      .filter((render) => !render.isLoading)
      .map((render) => render.step);

    // Should only show Review step, never any intermediate steps
    expect(nonLoadingRenders).toEqual(['Review']);

    // Verify the sequence: should be loading states followed by Review only
    const hasIntermediateSteps = renderSequence.some(
      (render) => !render.isLoading && render.step !== 'Review',
    );

    expect(hasIntermediateSteps).toBe(false);
  });

  it('should send external_id when creating employment for the first time', async () => {
    const postSpy = vi.fn();
    const testExternalId = 'test-contractor-external-id-123';

    server.use(
      http.post('*/v1/employments', async ({ request }) => {
        const requestBody = await request.json();
        postSpy(requestBody);
        return HttpResponse.json(mockContractorEmploymentResponse);
      }),
    );

    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        {...defaultProps}
        countryCode='PRT'
        skipSteps={['select_country']}
        externalId={testExternalId}
      />,
      { wrapper: TestProviders },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillBasicInformation();

    const nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);

    // Verify POST was called with external_id
    expect(postSpy).toHaveBeenCalledTimes(1);
    const requestPayload = postSpy.mock.calls[0][0];

    expect(requestPayload).toMatchObject({
      basic_information: expect.any(Object),
      type: 'contractor',
      country_code: 'PRT',
      external_id: testExternalId,
    });
  });

  it('should send partner_external_id when creating employment for the first time', async () => {
    const postSpy = vi.fn();
    const testPartnerExternalId = 'test-contractor-partner-external-id-123';

    server.use(
      http.post('*/v1/employments', async ({ request }) => {
        const requestBody = await request.json();
        postSpy(requestBody);
        return HttpResponse.json(mockContractorEmploymentResponse);
      }),
    );

    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        {...defaultProps}
        countryCode='PRT'
        skipSteps={['select_country']}
        partnerExternalId={testPartnerExternalId}
      />,
      { wrapper: TestProviders },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillBasicInformation();

    const nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);

    // Verify POST was called with partner_external_id
    expect(postSpy).toHaveBeenCalledTimes(1);
    const requestPayload = postSpy.mock.calls[0][0];

    expect(requestPayload).toMatchObject({
      basic_information: expect.any(Object),
      type: 'contractor',
      country_code: 'PRT',
      partner_external_id: testPartnerExternalId,
    });
  });

  it('should handle 422 validation errors with field errors when creating employment', async () => {
    server.use(
      http.post('*/v1/employments', () => {
        return HttpResponse.json(
          {
            errors: {
              email: ['has already been taken'],
            },
          },
          { status: 422 },
        );
      }),
    );

    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        countryCode='PRT'
        skipSteps={['select_country']}
        {...defaultProps}
      />,
      { wrapper: TestProviders },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillBasicInformation();

    const nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();

    nextButton.click();

    // Wait for the error to be called
    await waitFor(() => {
      expect(mockOnError).toHaveBeenCalledTimes(1);
    });

    // Verify we stay on the same step (don't advance)
    await screen.findByText(/Step: Basic Information/i);
  });

  it("should invite the contractor when the user clicks on the 'Invite Contractor' button", async () => {
    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        countryCode='PRT'
        skipSteps={['select_country']}
        {...defaultProps}
      />,
      { wrapper: TestProviders },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillBasicInformation();

    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillContractorSubscription();

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    await fillContractDetails();

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Preview/i);

    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillSignature();

    nextButton = screen.getByText(/Continue/i);
    nextButton.click();

    await screen.findByText(/Step: Review/i);

    const inviteContractorButton = screen.getByText(/Invite Contractor/i);
    expect(inviteContractorButton).toBeInTheDocument();

    fireEvent.click(inviteContractorButton);

    // Wait for success callback
    await waitFor(() => {
      expect(mockOnSuccess).toHaveBeenCalledWith({
        data: inviteResponse,
        employmentStatus: 'invited',
      });
    });
  });

  it('should override field labels using jsfModify options', async () => {
    const customLabel = 'Custom Contractor Field Label';

    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        countryCode='PRT'
        skipSteps={['select_country']}
        {...defaultProps}
        options={{
          jsfModify: {
            basic_information: {
              fields: {
                name: {
                  title: customLabel,
                },
              },
            },
          },
        }}
      />,
      {
        wrapper: TestProviders,
      },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitFor(() => {
      const labelElement = screen.getByLabelText(customLabel);
      expect(labelElement).toBeInTheDocument();
    });
  });

  it('should override contract_origin field title using jsfModify options', async () => {
    const customTitle = 'Choose how the contract is provided';

    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        {...defaultProps}
        countryCode='PRT'
        skipSteps={['select_country']}
        options={{
          jsfModify: {
            contract_origin: {
              fields: {
                contract_origin: {
                  title: customTitle,
                },
              },
            },
          },
        }}
      />,
      { wrapper: TestProviders },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillBasicInformation();

    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillContractorSubscription('Contractor Management');

    await waitFor(() => {
      expect(screen.getByTestId('visible-steps')).toHaveTextContent(
        'contract_origin',
      );
    });

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Origin/i);

    // The default schema title for this field is "Contract options"; jsfModify
    // should replace it with our custom title.
    await waitFor(() => {
      expect(screen.getByText(customTitle)).toBeInTheDocument();
      expect(screen.queryByText('Contract options')).not.toBeInTheDocument();
    });
  });

  it('should preselect contract_origin when defined in basic information response', async () => {
    const employmentId = generateUniqueEmploymentId();

    server.use(
      http.get(`*/v2/employments/${employmentId}/basic-information`, () => {
        return HttpResponse.json({
          ...mockBasicInformationResponse,
          data: {
            ...mockBasicInformationResponse.data,
            employment: {
              ...mockBasicInformationResponse.data.employment,
              contract_origin: 'remote_contract',
            },
          },
        });
      }),
    );

    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        employmentId={employmentId}
        skipSteps={['select_country']}
        {...defaultProps}
      />,
      { wrapper: TestProviders },
    );

    await screen.findByText(/Step: Basic Information/i);

    await fillBasicInformation();

    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);

    await fillContractorSubscription('Contractor Management');

    await waitFor(() => {
      expect(screen.getByTestId('visible-steps')).toHaveTextContent(
        'contract_origin',
      );
    });

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Origin/i);

    // Verify the "Contractor services agreement" option is pre-selected
    await waitFor(() => {
      const remoteContractRadio = screen.getByRole('radio', {
        name: /Contractor services agreement/i,
      });
      expect(remoteContractRadio).toBeChecked();
    });
  });

  it('should display description message when service_duration.provisional_start_date differs from employment provisional_start_date', async () => {
    const employmentId = generateUniqueEmploymentId();

    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        employmentId={employmentId}
        skipSteps={['select_country']}
        {...defaultProps}
      />,
      {
        wrapper: TestProviders,
      },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillBasicInformation();

    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);
    await fillContractorSubscription();

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    // Verify the field is pre-filled with the value from the mock (2025-11-26)
    const serviceStartDateInput = await screen.findByTestId(
      'service_duration.provisional_start_date',
    );
    expect(serviceStartDateInput).toHaveValue('2025-11-26');

    // Change the date to a different value
    await fillDatePickerByTestId(
      '2025-12-01',
      'service_duration.provisional_start_date',
    );

    // Verify the description message appears
    await waitFor(() => {
      const description = screen.getByText(
        /This date does not match the date you provided in the Basic Information step - 2025-11-26 - and will override it only when both parties have signed the contract/i,
      );
      expect(description).toBeInTheDocument();
    });
  });

  it('should customize multiple contract preview fields simultaneously using jsfModify options', async () => {
    const customHeaderTitle = 'Sign the Agreement';
    const customStatementTitle = 'Please review the document';
    const customSignatureTitle = 'Digital Signature';

    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        countryCode='PRT'
        skipSteps={['select_country']}
        {...defaultProps}
        options={{
          jsfModify: {
            contract_preview: {
              fields: {
                contract_preview_header: {
                  title: customHeaderTitle,
                },
                contract_preview_statement: {
                  title: customStatementTitle,
                },
                signature: {
                  title: customSignatureTitle,
                },
              },
            },
          },
        }}
      />,
      {
        wrapper: TestProviders,
      },
    );

    await screen.findByText(/Step: Basic Information/i);

    await fillBasicInformation();

    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillContractorSubscription();

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    await fillContractDetails();

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Preview/i);

    // Verify all custom titles are displayed
    await waitFor(() => {
      expect(screen.getByText(customHeaderTitle)).toBeInTheDocument();
      expect(screen.getByText(customStatementTitle)).toBeInTheDocument();
    });

    await fillSignature(undefined, customSignatureTitle);

    // After completing the review, signature field should be visible with custom title
    await waitFor(() => {
      expect(screen.getByLabelText(customSignatureTitle)).toBeInTheDocument();
    });
  });

  it('should display standard CSA disclaimer in contract details step when subscription is standard', async () => {
    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        countryCode='PRT'
        skipSteps={['select_country']}
        {...defaultProps}
      />,
      { wrapper: TestProviders },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillBasicInformation();

    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillContractorSubscription('Contractor Management');

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Origin/i);
    await fillContractOrigin();
    screen.getByText(/Next Step/i).click();

    await screen.findByText(/Step: Contract Details/i);

    // TODO: It seems we don't need it anymore but strange
    // await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await waitFor(() => {
      const elements = screen.getAllByText(/Contractor Services Agreement/i);
      expect(elements.length).toBeGreaterThan(0);
    });
  });

  it('should pre-select Contractor Management Plus when employment has contractor_type plus', async () => {
    const employmentId = generateUniqueEmploymentId();

    server.use(
      http.get(`*/v1/employments/${employmentId}`, () => {
        return HttpResponse.json({
          ...mockContractorEmploymentResponse,
          data: {
            ...mockContractorEmploymentResponse.data,
            employment: {
              ...mockContractorEmploymentResponse.data.employment,
              id: employmentId,
              contractor_type: 'plus',
            },
          },
        });
      }),
    );

    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        employmentId={employmentId}
        skipSteps={['select_country']}
        {...defaultProps}
      />,
      { wrapper: TestProviders },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    const nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);

    // Verify that Contractor Management Plus is pre-selected
    await waitFor(() => {
      const plusRadio = screen.getByRole('radio', {
        name: /Contractor Management Plus/i,
      });
      expect(plusRadio).toBeChecked();
    });
  });

  it('should navigate back to pricing_plan when eligibility questionnaire is blocked, then allow selecting CM and continue to contract_details', async () => {
    server.use(
      http.post('*/v1/contractors/eligibility-questionnaire', async () => {
        return HttpResponse.json(mockBlockedEligibilityQuestionnaireResponse);
      }),
    );

    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        countryCode='PRT'
        skipSteps={['select_country']}
        employmentId='test-employment-id'
        {...defaultProps}
      />,
      { wrapper: TestProviders },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    await fillBasicInformation();

    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);

    await fillContractorSubscription('Contractor of Record');

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Eligibility Questionnaire/i);

    await fillEligibilityQuestionnaire();

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    // Should navigate back to pricing_plan
    await screen.findByText(/Step: Pricing Plan/i);

    // Wait for the pricing plan form to be ready
    await waitFor(() => {
      const cmRadio = screen.getByLabelText(/^Contractor Management$/i);
      expect(cmRadio).toBeInTheDocument();
    });

    // Select Contractor Management plan
    const cmRadio = screen.getByLabelText(/^Contractor Management$/i);
    cmRadio.click();

    await waitFor(() => {
      expect(cmRadio).toBeChecked();
    });

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    // Assert that we navigate to contract_details step
    await screen.findByText(/Step: Contract Origin/i);
    await fillContractOrigin();
    screen.getByText(/Next Step/i).click();

    await screen.findByText(/Step: Contract Details/i);

    // Optionally verify form fields are present
    await waitFor(() => {
      expect(
        screen.getByTestId('service_duration.provisional_start_date'),
      ).toBeInTheDocument();
    });
  });

  it('should drop the contract origin step when switching from Contractor Management to Contractor Management Plus mid-session', async () => {
    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        countryCode='PRT'
        skipSteps={['select_country']}
        employmentId='test-employment-id'
        {...defaultProps}
      />,
      { wrapper: TestProviders },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    await fillBasicInformation();

    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);

    // Standard plan keeps the contract origin step visible
    await fillContractorSubscription('Contractor Management');

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Origin/i);

    // Go back and switch to Contractor Management Plus
    screen.getByText('Back').click();

    await screen.findByText(/Step: Pricing Plan/i);

    await fillContractorSubscription('Contractor Management Plus');

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    // Contract origin must be skipped for Plus: we land straight on contract details
    await screen.findByText(/Step: Contract Details/i);
    expect(
      screen.queryByText(/Step: Contract Origin/i),
    ).not.toBeInTheDocument();
  });

  it('should skip the contract steps and go straight to review when choosing "Without an agreement"', async () => {
    const setContractOriginSpy = vi.fn();

    server.use(
      http.post('*/v1/employments/*/contract-origin', async ({ request }) => {
        const requestBody = await request.json();
        setContractOriginSpy(requestBody);
        return HttpResponse.json({
          data: { contract_origin: 'provided_by_customer' },
        });
      }),
    );

    mockRender.mockImplementation(
      createMockRenderImplementation(MultiStepFormWithoutCountry),
    );

    render(
      <ContractorOnboardingFlow
        countryCode='PRT'
        skipSteps={['select_country']}
        employmentId='test-employment-id'
        {...defaultProps}
      />,
      { wrapper: TestProviders },
    );

    await screen.findByText(/Step: Basic Information/i);
    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    await fillBasicInformation();

    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Pricing Plan/i);

    await fillContractorSubscription('Contractor Management');

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    // Choose "Without an agreement" (contract provided by the customer)
    await screen.findByText(/Step: Contract Origin/i);
    await fillContractOrigin('Without an agreement');

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    // Should jump straight to review, skipping the contract details / preview steps
    await screen.findByText(/Step: Review/i);

    // The contract origin was persisted as provided_by_customer
    await waitFor(() => {
      expect(setContractOriginSpy).toHaveBeenCalledTimes(1);
    });
    expect(setContractOriginSpy.mock.calls[0][0]).toMatchObject({
      contract_origin: 'provided_by_customer',
    });

    // The contract details and preview steps are not part of the flow anymore
    expect(
      screen.queryByText(/Step: Contract Details/i),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Step: Contract Preview/i),
    ).not.toBeInTheDocument();
  });

  describe('contract origin step', () => {
    const goToContractOriginStep = async (employmentId: string) => {
      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);

      await fillBasicInformation();

      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      await fillContractorSubscription('Contractor Management');

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Contract Origin/i);
    };

    const mockSavedContractOrigin = (
      employmentId: string,
      contractOrigin: string,
    ) =>
      http.get(`*/v2/employments/${employmentId}/basic-information`, () => {
        return HttpResponse.json({
          ...mockBasicInformationResponse,
          data: {
            ...mockBasicInformationResponse.data,
            employment: {
              ...mockBasicInformationResponse.data.employment,
              contract_origin: contractOrigin,
            },
          },
        });
      });

    it('should require a contract origin before advancing', async () => {
      const employmentId = generateUniqueEmploymentId();
      const setContractOriginSpy = vi.fn();

      server.use(
        mockSavedContractOrigin(employmentId, ''),
        http.post('*/v1/employments/*/contract-origin', () => {
          setContractOriginSpy();
          return HttpResponse.json({ data: {} });
        }),
      );

      await goToContractOriginStep(employmentId);

      screen.getByText(/Next Step/i).click();

      expect(await screen.findByText(/required/i)).toBeInTheDocument();
      expect(screen.getByText(/Step: Contract Origin/i)).toBeInTheDocument();
      expect(setContractOriginSpy).not.toHaveBeenCalled();
    });

    it.each([
      [
        'Contractor services agreement',
        'Without an agreement',
        'Contract Details',
      ],
      ['Without an agreement', 'Contractor services agreement', 'Review'],
    ])(
      'should retain %s after changing selections and navigating back',
      async (selection, otherSelection, nextStep) => {
        const employmentId = generateUniqueEmploymentId();
        server.use(mockSavedContractOrigin(employmentId, ''));

        await goToContractOriginStep(employmentId);

        await fillContractOrigin(selection);
        await fillContractOrigin(otherSelection);
        await fillContractOrigin(selection);

        screen.getByText('Back').click();
        await screen.findByText(/Step: Pricing Plan/i);
        screen.getByText(/Next Step/i).click();
        await screen.findByText(/Step: Contract Origin/i);

        expect(
          screen.getByRole('radio', { name: new RegExp(selection, 'i') }),
        ).toBeChecked();
        expect(
          screen.getByRole('radio', { name: new RegExp(otherSelection, 'i') }),
        ).not.toBeChecked();

        screen.getByText(/Next Step/i).click();
        await screen.findByText(new RegExp(`Step: ${nextStep}`, 'i'));
      },
    );

    it('should not set the contract origin again when it did not change', async () => {
      const employmentId = generateUniqueEmploymentId();
      const setContractOriginSpy = vi.fn();

      server.use(
        mockSavedContractOrigin(employmentId, 'remote_contract'),
        http.post('*/v1/employments/*/contract-origin', async ({ request }) => {
          setContractOriginSpy(await request.json());
          return HttpResponse.json({
            data: { contract_origin: 'remote_contract' },
          });
        }),
      );

      await goToContractOriginStep(employmentId);

      await waitFor(() => {
        expect(
          screen.getByRole('radio', {
            name: /Contractor services agreement/i,
          }),
        ).toBeChecked();
      });

      screen.getByText(/Next Step/i).click();

      await screen.findByText(/Step: Contract Details/i);
      expect(setContractOriginSpy).not.toHaveBeenCalled();
    });

    it('should set the contract origin and use the new contract document when it changed', async () => {
      const employmentId = generateUniqueEmploymentId();
      const olderContractDocument = {
        ...mockContractDocumentsResponse.data.contract_documents[0],
        id: 'older-contract-document',
        inserted_at: '2026-09-16T09:00:00Z',
      };
      const newContractDocumentId = 'new-contract-document';
      const newerContractDocument = {
        ...mockContractDocumentsResponse.data.contract_documents[0],
        id: newContractDocumentId,
        inserted_at: '2026-09-17T09:00:00Z',
      };
      const setContractOriginSpy = vi.fn();
      const requestedContractDocumentIds: string[] = [];
      let contractOriginWasSet = false;

      server.use(
        mockSavedContractOrigin(employmentId, 'provided_by_customer'),
        http.post('*/v1/employments/*/contract-origin', async ({ request }) => {
          setContractOriginSpy(await request.json());
          contractOriginWasSet = true;
          return HttpResponse.json({
            data: { contract_origin: 'remote_contract' },
          });
        }),
        http.get('*/v1/employments/*/contract-documents', () => {
          return HttpResponse.json({
            data: {
              ...mockContractDocumentsResponse.data,
              contract_documents: contractOriginWasSet
                ? [olderContractDocument, newerContractDocument]
                : [olderContractDocument],
            },
          });
        }),
        http.get(
          '*/v1/contractors/employments/*/contract-documents/:contractDocumentId',
          ({ params }) => {
            requestedContractDocumentIds.push(
              params.contractDocumentId as string,
            );
            return HttpResponse.json(mockContractDocumentResponse);
          },
        ),
      );

      await goToContractOriginStep(employmentId);

      await fillContractOrigin('Contractor services agreement');

      screen.getByText(/Next Step/i).click();

      await screen.findByText(/Step: Contract Details/i);

      expect(setContractOriginSpy).toHaveBeenCalledTimes(1);
      expect(setContractOriginSpy).toHaveBeenCalledWith({
        contract_origin: 'remote_contract',
        template_type: 'contractor_services_agreement',
      });
      await waitFor(() => {
        expect(requestedContractDocumentIds).toContain(newContractDocumentId);
      });
    });

    it('should not advance when the contract documents cannot be refreshed after the origin changed', async () => {
      const employmentId = generateUniqueEmploymentId();
      let contractOriginWasSet = false;

      server.use(
        mockSavedContractOrigin(employmentId, 'provided_by_customer'),
        http.post('*/v1/employments/*/contract-origin', () => {
          contractOriginWasSet = true;
          return HttpResponse.json({
            data: { contract_origin: 'remote_contract' },
          });
        }),
        http.get('*/v1/employments/*/contract-documents', () => {
          if (contractOriginWasSet) {
            return HttpResponse.json({ message: 'boom' }, { status: 500 });
          }
          return HttpResponse.json(mockContractDocumentsResponse);
        }),
      );

      await goToContractOriginStep(employmentId);

      await fillContractOrigin('Contractor services agreement');

      screen.getByText(/Next Step/i).click();

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalled();
      });
      expect(screen.getByText(/Step: Contract Origin/i)).toBeInTheDocument();
    });

    it('should keep the submit button disabled until the refreshed contract document is selected', async () => {
      const employmentId = generateUniqueEmploymentId();
      let contractOriginWasSet = false;
      let releaseDocumentsRefetch: () => void = () => {};
      const documentsRefetchGate = new Promise<void>((resolve) => {
        releaseDocumentsRefetch = resolve;
      });
      let documentsRefetchStarted = false;

      server.use(
        mockSavedContractOrigin(employmentId, 'provided_by_customer'),
        http.post('*/v1/employments/*/contract-origin', () => {
          contractOriginWasSet = true;
          return HttpResponse.json({
            data: { contract_origin: 'remote_contract' },
          });
        }),
        http.get('*/v1/employments/*/contract-documents', async () => {
          if (contractOriginWasSet) {
            documentsRefetchStarted = true;
            await documentsRefetchGate;
          }
          return HttpResponse.json(mockContractDocumentsResponse);
        }),
      );

      await goToContractOriginStep(employmentId);

      await fillContractOrigin('Contractor services agreement');

      screen.getByText(/Next Step/i).click();

      await waitFor(() => {
        expect(documentsRefetchStarted).toBe(true);
      });
      expect(screen.getByText(/Next Step/i)).toBeDisabled();

      releaseDocumentsRefetch();

      await screen.findByText(/Step: Contract Details/i);
    });
  });

  describe('Saudi Arabia edge case', () => {
    it('should correctly retrieve saudi nationality status from employment.contract_details.nationality', async () => {
      const employmentId = generateUniqueEmploymentId();

      server.use(
        http.get(`*/v1/employments/${employmentId}`, () => {
          return HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                id: employmentId,
                country: {
                  code: 'SAU',
                  name: 'Saudi Arabia',
                },
                contract_details: {
                  nationality: 'national',
                },
              },
            },
          });
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          countryCode='SAU'
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);

      await waitFor(() => {
        expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
      });

      await assertRadioValue(
        'Is your contractor a Saudi Arabia national',
        'Yes',
      );
    });
  });

  describe('UK edge case', () => {
    it('should show file upload field when ir35 status is inside or outside', async () => {
      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          countryCode='GBR'
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      await waitFor(() => {
        expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
      });

      // Select 'inside' IR35 status using fillSelect helper
      await fillSelect('ir35', 'inside');

      // Verify file upload field appears
      await waitFor(() => {
        const fileUploadField = screen.getByLabelText(/Upload SDS/i);
        expect(fileUploadField).toBeInTheDocument();
      });
    });

    it('should call createContractorContractDocumentMutationAsync and uploadFileMutationAsync with correct payload when submitting with ir35', async () => {
      const postSpy = vi.fn();
      const contractDocumentSpy = vi.fn();
      const uploadSpy = vi.fn();

      server.use(
        http.post('*/v1/employments', async ({ request }) => {
          const requestBody = await request.json();
          postSpy(requestBody);
          return HttpResponse.json(mockContractorEmploymentResponse);
        }),
        http.post(
          '*/v1/contractors/employments/*/contract-documents',
          async ({ request }) => {
            const requestBody = await request.json();
            contractDocumentSpy(requestBody);
            return HttpResponse.json(mockContractDocumentCreatedResponse);
          },
        ),
        http.post('*/v1/documents', async () => {
          uploadSpy();
          return HttpResponse.json({
            data: {
              file: {
                id: 'ad8a15a5-88a5-4fb6-9225-2c4ec3e9a809',
                name: 'Juan Carlos de Espana - Laurence Debray.pdf',
                type: 'other',
                inserted_at: '2026-01-16T15:33:28Z',
              },
            },
          });
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          countryCode='GBR'
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      // Fill basic information with IR35
      await fillBasicInformation();

      // Select IR35 status
      const ir35Select = screen.getByLabelText(/IR35 Status/i);
      fireEvent.change(ir35Select, { target: { value: 'inside' } });

      // Upload file
      const file = new File(['test content'], 'test-sds.pdf', {
        type: 'application/pdf',
      });
      const fileInput = screen.getByLabelText(/Upload SDS/i);
      fireEvent.change(fileInput, { target: { files: [file] } });

      const nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await waitFor(() => {
        expect(uploadSpy).toHaveBeenCalled();
        expect(contractDocumentSpy).toHaveBeenCalled();
        expect(contractDocumentSpy.mock.calls[0][0]).toMatchObject({
          contract_document: {
            ir_35: 'inside',
          },
        });
      });

      await screen.findByText(/Step: Pricing Plan/i);
    });

    it('should correctly retrieve ir35 data from employment.contract_details.ir_35', async () => {
      const employmentId = generateUniqueEmploymentId();

      server.use(
        http.get(`*/v1/employments/${employmentId}`, () => {
          return HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                id: employmentId,
                country: {
                  code: 'GBR',
                  name: 'United Kingdom',
                },
                contract_details: {
                  ir_35: 'inside',
                },
              },
            },
          });
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          countryCode='GBR'
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      // Verify IR35 field is pre-filled with the value from employment
      await waitFor(() => {
        const ir35Select = screen.getByLabelText(
          /IR35 Status/i,
        ) as HTMLSelectElement;
        expect(ir35Select).toBeInTheDocument();
        expect(ir35Select.value).toBe('inside');
      });
    });

    it('should not show file upload field when ir35 status is exempt', async () => {
      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          countryCode='GBR'
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      await waitFor(() => {
        expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
      });

      // Select 'exempt' IR35 status
      const ir35Select = screen.getByLabelText(/IR35 Status/i);
      fireEvent.change(ir35Select, { target: { value: 'exempt' } });

      // Verify file upload field does NOT appear
      await waitFor(() => {
        const fileUploadField = screen.queryByLabelText(/Upload SDS/i);
        expect(fileUploadField).not.toBeInTheDocument();
      });
    });

    it('should correctly retrieve and display ir35 file from employment when editing', async () => {
      const employmentId = 'e54e2ab8-291b-4406-9aa0-6e720bdefbbb';
      const fileName = 'test-sds.pdf';

      // Mock the employment response
      server.use(
        http.get(`*/v1/employments/${employmentId}`, () => {
          return HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                id: employmentId,
                country: {
                  code: 'GBR',
                  name: 'United Kingdom',
                },
                contract_details: {
                  ir_35: 'inside',
                },
              },
            },
          });
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          countryCode='GBR'
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      // Verify IR35 field is pre-filled
      await waitFor(() => {
        const ir35Select = screen.getByLabelText(
          /IR35 Status/i,
        ) as HTMLSelectElement;
        expect(ir35Select.value).toBe('inside');
      });

      // Verify file upload field shows the existing file
      await waitFor(() => {
        const fileDisplay = screen.getByText(new RegExp(fileName, 'i'));
        expect(fileDisplay).toBeInTheDocument();
      });
    });

    describe('re-entering basic information', () => {
      const submitBasicInformationWithIr35 = async (
        contractDocuments: unknown[],
        savedIr35?: string,
        patchStatus = 200,
        ir35Status = 'exempt',
      ) => {
        const employmentId = generateUniqueEmploymentId();
        const createSpy = vi.fn();
        const patchSpy = vi.fn();

        server.use(
          http.get(`*/v1/employments/${employmentId}`, () => {
            return HttpResponse.json({
              ...mockContractorEmploymentResponse,
              data: {
                ...mockContractorEmploymentResponse.data,
                employment: {
                  ...mockContractorEmploymentResponse.data.employment,
                  id: employmentId,
                  country: { code: 'GBR', name: 'United Kingdom' },
                  ...(savedIr35 && { contract_details: { ir_35: savedIr35 } }),
                },
              },
            });
          }),
          http.get('*/v1/employments/*/contract-documents', () => {
            return HttpResponse.json({
              data: {
                ...mockContractDocumentsResponse.data,
                contract_documents: contractDocuments,
              },
            });
          }),
          http.patch('*/v1/employments/*', () => {
            return HttpResponse.json(employmentUpdatedResponse);
          }),
          http.post(
            '*/v1/contractors/employments/*/contract-documents',
            async ({ request }) => {
              createSpy(await request.json());
              contractDocuments.push({
                ...mockContractDocumentsResponse.data.contract_documents[0],
                id: 'created-contract-document',
                status: 'draft',
              });
              return HttpResponse.json(mockContractDocumentCreatedResponse);
            },
          ),
          http.post('*/v1/documents', () => {
            return HttpResponse.json({
              data: {
                file: {
                  id: 'ad8a15a5-88a5-4fb6-9225-2c4ec3e9a809',
                  name: 'test-sds.pdf',
                  type: 'other',
                  inserted_at: '2026-01-16T15:33:28Z',
                },
              },
            });
          }),
          http.patch(
            '*/v1/contractors/employments/*/contract-documents/:contractDocumentId',
            async ({ request, params }) => {
              patchSpy(params.contractDocumentId, await request.json());
              if (patchStatus !== 200) {
                return HttpResponse.json(
                  { message: 'Unprocessable' },
                  { status: patchStatus },
                );
              }
              return HttpResponse.json(mockContractDocumentCreatedResponse);
            },
          ),
        );

        mockRender.mockImplementation(
          createMockRenderImplementation(MultiStepFormWithoutCountry),
        );

        render(
          <ContractorOnboardingFlow
            employmentId={employmentId}
            countryCode='GBR'
            skipSteps={['select_country']}
            {...defaultProps}
          />,
          { wrapper: TestProviders },
        );

        await screen.findByText(/Step: Basic Information/i);
        await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));
        await fillBasicInformation();
        fireEvent.change(screen.getByLabelText(/IR35 Status/i), {
          target: { value: ir35Status },
        });
        screen.getByText(/Next Step/i).click();
        await screen.findByText(/Step: Pricing Plan/i);

        return { createSpy, patchSpy };
      };

      it('should update the existing contract document instead of creating another one', async () => {
        const { createSpy, patchSpy } = await submitBasicInformationWithIr35([
          {
            ...mockContractDocumentsResponse.data.contract_documents[0],
            id: 'draft-contract-document',
            status: 'draft',
          },
        ]);

        expect(patchSpy).toHaveBeenCalledWith('draft-contract-document', {
          contract_document: { ir_35: 'exempt' },
        });
        expect(createSpy).not.toHaveBeenCalled();
      });

      const companySignedDocument = {
        ...mockContractDocumentsResponse.data.contract_documents[0],
        id: 'company-signed-contract-document',
        status: 'awaiting_signatures',
        signatories: [
          {
            type: 'company',
            signed_at: '2026-09-16T10:00:00Z',
          },
        ],
      };

      it('should create a new document when the company signed the existing one and the IR35 status changed', async () => {
        const { createSpy, patchSpy } = await submitBasicInformationWithIr35(
          [{ ...companySignedDocument }],
          'inside',
        );

        expect(createSpy).toHaveBeenCalledWith({
          contract_document: { ir_35: 'exempt' },
        });
        expect(patchSpy).not.toHaveBeenCalled();
      });

      it('should leave a signed document alone when the IR35 status did not change', async () => {
        const { createSpy, patchSpy } = await submitBasicInformationWithIr35(
          [{ ...companySignedDocument }],
          'exempt',
        );

        expect(createSpy).not.toHaveBeenCalled();
        expect(patchSpy).not.toHaveBeenCalled();
      });

      it('should leave a signed document alone when the IR35 status and the saved SDS file did not change', async () => {
        const { createSpy, patchSpy } = await submitBasicInformationWithIr35(
          [{ ...companySignedDocument }],
          'inside',
          200,
          'inside',
        );

        expect(createSpy).not.toHaveBeenCalled();
        expect(patchSpy).not.toHaveBeenCalled();
      });

      it('should not update an unsigned document when the IR35 status did not change', async () => {
        const { createSpy, patchSpy } = await submitBasicInformationWithIr35(
          [
            {
              ...mockContractDocumentsResponse.data.contract_documents[0],
              id: 'draft-contract-document',
              status: 'draft',
            },
          ],
          'exempt',
        );

        expect(createSpy).not.toHaveBeenCalled();
        expect(patchSpy).not.toHaveBeenCalled();
      });

      it('should create a document when updating the existing one is rejected with a 422', async () => {
        const { createSpy, patchSpy } = await submitBasicInformationWithIr35(
          [
            {
              ...mockContractDocumentsResponse.data.contract_documents[0],
              id: 'draft-contract-document',
              status: 'draft',
            },
          ],
          undefined,
          422,
        );

        expect(patchSpy).toHaveBeenCalledWith('draft-contract-document', {
          contract_document: { ir_35: 'exempt' },
        });
        expect(createSpy).toHaveBeenCalledWith({
          contract_document: { ir_35: 'exempt' },
        });
      });

      it('should update the document it created when the user goes back and saves again', async () => {
        const { createSpy, patchSpy } = await submitBasicInformationWithIr35(
          [],
        );
        expect(createSpy).toHaveBeenCalledTimes(1);

        await waitFor(() => {
          expect(screen.getByText(/Next Step/i)).toBeEnabled();
        });
        (await screen.findByRole('button', { name: /Back/i })).click();
        await screen.findByText(/Step: Basic Information/i);
        await waitFor(() => {
          expect(screen.getByText(/Next Step/i)).toBeEnabled();
        });
        screen.getByText(/Next Step/i).click();
        await screen.findByText(/Step: Pricing Plan/i);

        expect(patchSpy).toHaveBeenCalledWith('created-contract-document', {
          contract_document: { ir_35: 'exempt' },
        });
        expect(createSpy).toHaveBeenCalledTimes(1);
      });

      it.each(['finished', 'deadline_passed'])(
        'should create a contract document when the existing one is %s',
        async (status) => {
          const { createSpy, patchSpy } = await submitBasicInformationWithIr35([
            {
              ...mockContractDocumentsResponse.data.contract_documents[0],
              id: 'closed-contract-document',
              status,
            },
          ]);

          expect(createSpy).toHaveBeenCalledWith({
            contract_document: { ir_35: 'exempt' },
          });
          expect(patchSpy).not.toHaveBeenCalled();
        },
      );
    });

    it('should not call uploadFileMutationAsync when ir35 status is exempt', async () => {
      const postSpy = vi.fn();
      const contractDocumentSpy = vi.fn();
      const uploadSpy = vi.fn();

      server.use(
        http.post('*/v1/employments', async ({ request }) => {
          const requestBody = await request.json();
          postSpy(requestBody);
          return HttpResponse.json(mockContractorEmploymentResponse);
        }),
        http.post(
          '*/v1/contractors/employments/*/contract-documents',
          async ({ request }) => {
            const requestBody = await request.json();
            contractDocumentSpy(requestBody);
            return HttpResponse.json(mockContractDocumentCreatedResponse);
          },
        ),
        http.post('*/v1/documents', async () => {
          uploadSpy();
          return HttpResponse.json({
            data: {
              file: {
                id: 'ad8a15a5-88a5-4fb6-9225-2c4ec3e9a809',
                name: 'test-file.pdf',
                type: 'other',
                inserted_at: '2026-01-16T15:33:28Z',
              },
            },
          });
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          countryCode='GBR'
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      // Fill basic information
      await fillBasicInformation();

      // Select IR35 status as 'exempt' (no file upload required)
      const ir35Select = screen.getByLabelText(/IR35 Status/i);
      fireEvent.change(ir35Select, { target: { value: 'exempt' } });

      // Verify file upload field does NOT appear
      await waitFor(() => {
        const fileUploadField = screen.queryByLabelText(/Upload SDS/i);
        expect(fileUploadField).not.toBeInTheDocument();
      });

      const nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await waitFor(() => {
        // Verify contract document was created with exempt status
        expect(contractDocumentSpy).toHaveBeenCalled();

        // Verify file upload was NOT called
        expect(uploadSpy).not.toHaveBeenCalled();
      });

      await screen.findByText(/Step: Pricing Plan/i);
    });

    it('should persist prefilled ir35 when creating an employment with no edits', async () => {
      const contractDocumentSpy = vi.fn();
      const currentDate = getYearMonthDate(new Date());

      server.use(
        http.post('*/v1/employments', () =>
          HttpResponse.json(mockContractorEmploymentResponse),
        ),
        http.post(
          '*/v1/contractors/employments/*/contract-documents',
          async ({ request }) => {
            const requestBody = await request.json();
            contractDocumentSpy(requestBody);
            return HttpResponse.json(mockContractDocumentCreatedResponse);
          },
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          countryCode='GBR'
          skipSteps={['select_country']}
          initialValues={{
            name: 'John Doe',
            email: 'john.doe@gmail.com',
            work_email: 'john.doe@remote.com',
            job_title: 'Software Engineer',
            provisional_start_date: `${currentDate.year}-${currentDate.month}-${currentDate.day}`,
            has_seniority_date: 'no',
            ir35: 'exempt',
          }}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      screen.getByText(/Next Step/i).click();

      await screen.findByText(/Step: Pricing Plan/i);

      expect(contractDocumentSpy).toHaveBeenCalledTimes(1);
      expect(contractDocumentSpy).toHaveBeenCalledWith({
        contract_document: {
          ir_35: 'exempt',
        },
      });
    });

    it('should keep the built basic information form stable across rerenders and conditional IR35 changes', async () => {
      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      const { rerender } = render(
        <ContractorOnboardingFlow
          countryCode='GBR'
          skipSteps={['select_country']}
          options={{}}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      const initialFields =
        mockRender.mock.lastCall?.[0].contractorOnboardingBag.fields;
      expect(initialFields?.length).toBeGreaterThan(0);

      rerender(
        <ContractorOnboardingFlow
          countryCode='GBR'
          skipSteps={['select_country']}
          options={{}}
          {...defaultProps}
        />,
      );

      const ir35Select = screen.getByLabelText(/IR35 Status/i);
      fireEvent.change(ir35Select, { target: { value: 'exempt' } });
      await waitFor(() => {
        expect(screen.queryByLabelText(/Upload SDS/i)).not.toBeInTheDocument();
      });

      fireEvent.change(ir35Select, { target: { value: 'inside' } });
      await screen.findByLabelText(/Upload SDS/i);

      expect(mockRender.mock.lastCall?.[0].contractorOnboardingBag.fields).toBe(
        initialFields,
      );
    });
  });

  describe('COR Eligibility Questionnaire', () => {
    it('should show eligibility questionnaire step when COR is selected', async () => {
      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          skipSteps={['select_country']}
          countryCode='PRT'
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      await fillBasicInformation();

      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      await fillContractorSubscription('Contractor of Record');

      nextButton = screen.getByText(/Next Step/i);

      nextButton.click();

      await screen.findByText(/Step: Eligibility Questionnaire/i);
    });

    it('should submit eligibility form and advance to contract details', async () => {
      const eligibilitySpy = vi.fn();

      server.use(
        http.post(
          '*/v1/contractors/eligibility-questionnaire',
          async ({ request }) => {
            const requestBody = await request.json();
            eligibilitySpy(requestBody);
            return HttpResponse.json(mockBaseResponse);
          },
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          skipSteps={['select_country']}
          countryCode='PRT'
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      await fillBasicInformation();

      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      await fillContractorSubscription('Contractor of Record');

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Eligibility Questionnaire/i);

      await fillEligibilityQuestionnaire();

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await waitFor(() => {
        expect(eligibilitySpy).toHaveBeenCalled();
        expect(eligibilitySpy).toHaveBeenCalledWith({
          employment_slug: mockContractorEmploymentResponse.data.employment.id,
          responses: {
            control_the_way_contractors_work: 'no',
            previously_hired_contractors_as_employees: 'no',
            treating_contractors_as_employees: 'no',
          },
          type: 'contractor_of_record',
        });
      });

      await screen.findByText(/Step: Contract Details/i);
    });

    it('should pre-fill eligibility form when data exists from backend', async () => {
      server.use(
        http.get(
          '*/v1/contractors/employments/*/contractor-subscriptions',
          async () => {
            return HttpResponse.json(
              mockContractorSubscriptionWithEligibilityResponse,
            );
          },
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          countryCode='PRT'
          skipSteps={['select_country']}
          employmentId='test-employment-id'
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);

      await waitFor(() => {
        expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
      });

      await fillBasicInformation();

      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Contract Details/i);
    });

    it('should call DELETE when changing from COR to different plan', async () => {
      const deleteSpy = vi.fn();

      server.use(
        http.get(
          '*/v1/contractors/employments/*/contractor-subscriptions',
          async () => {
            return HttpResponse.json(
              mockContractorSubscriptionWithEligibilityResponse,
            );
          },
        ),
        http.delete(
          '*/v1/contractors/employments/*/contractor-cor-subscription',
          async () => {
            deleteSpy();
            return HttpResponse.json({ data: { status: 'ok' } });
          },
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          countryCode='PRT'
          skipSteps={['select_country']}
          employmentId='test-employment-id'
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitFor(() => {
        expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
      });

      await fillBasicInformation();

      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      await fillContractorSubscription('Contractor Management Plus');

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await waitFor(() => {
        expect(deleteSpy).toHaveBeenCalled();
      });

      await screen.findByText(/Step: Contract Details/i);

      expect(
        screen.queryByText(/Step: Eligibility Questionnaire/i),
      ).not.toBeInTheDocument();
    });

    it('should auto-select Contractor Standard and disable other plans when eligibility is blocked', async () => {
      server.use(
        http.get(
          '*/v1/contractors/employments/*/contractor-subscriptions',
          async () => {
            return HttpResponse.json(
              mockContractorSubscriptionWithBlockedEligibilityResponse,
            );
          },
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          countryCode='PRT'
          skipSteps={['select_country']}
          employmentId='test-employment-id'
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitFor(() => {
        expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
      });

      await fillBasicInformation();

      const nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      // Or check all three states explicitly
      const cmRadio = screen.getByRole('radio', {
        name: /^Contractor Management$/,
      });
      const cmPlusRadio = screen.getByRole('radio', {
        name: /^Contractor Management Plus$/,
      });
      const corRadio = screen.getByRole('radio', {
        name: /^Contractor of Record$/,
      });

      expect(cmRadio).toBeChecked();
      expect(cmPlusRadio).toBeDisabled();
      expect(corRadio).toBeDisabled();
    });

    it('should navigate back to pricing_plan and emit onError when eligibility questionnaire is blocked', async () => {
      let eligibilitySubmitted = false;

      server.use(
        http.post('*/v1/contractors/eligibility-questionnaire', async () => {
          eligibilitySubmitted = true; // Mark as submitted
          return HttpResponse.json(mockBlockedEligibilityQuestionnaireResponse);
        }),
        http.get(
          '*/v1/contractors/employments/*/contractor-subscriptions',
          async () => {
            // Return different response based on whether eligibility was submitted
            if (eligibilitySubmitted) {
              return HttpResponse.json(
                mockContractorSubscriptionWithBlockedEligibilityResponse,
              );
            }
            return HttpResponse.json(mockContractorSubscriptionResponse);
          },
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          countryCode='PRT'
          skipSteps={['select_country']}
          employmentId='test-employment-id'
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitFor(() => {
        expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
      });

      await fillBasicInformation();

      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      await fillContractorSubscription('Contractor of Record');

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Eligibility Questionnaire/i);

      await fillEligibilityQuestionnaire();

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      // Should navigate back to pricing_plan
      await screen.findByText(/Step: Pricing Plan/i);

      // Verify CoR and CM+ are disabled
      await waitFor(() => {
        const cmRadio = screen.getByRole('radio', {
          name: /^Contractor Management$/,
        });
        const corRadio = screen.getByRole('radio', {
          name: /^Contractor of Record$/,
        });
        expect(cmRadio).toBeInTheDocument();
        expect(corRadio).toBeDisabled();
      });
    });
  });

  describe('excludeProducts', () => {
    it('should hide COR option when excludeProducts includes "cor" in pricing plan', async () => {
      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          countryCode='PRT'
          skipSteps={['select_country']}
          employmentId='test-employment-id'
          options={{ excludeProducts: ['cor'] }}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitFor(() => {
        expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
      });

      await fillBasicInformation();

      const nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      const corOption = screen.queryByRole('radio', {
        name: /^Contractor of Record$/,
      });
      expect(corOption).not.toBeInTheDocument();

      const cmOption = screen.getByRole('radio', {
        name: /^Contractor Management$/,
      });
      expect(cmOption).toBeInTheDocument();
    });

    it('should hide multiple products when excludeProducts includes multiple values', async () => {
      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          countryCode='PRT'
          skipSteps={['select_country']}
          employmentId='test-employment-id'
          options={{ excludeProducts: ['cor', 'cm+'] }}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitFor(() => {
        expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
      });

      await fillBasicInformation();

      const nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      const corOption = screen.queryByRole('radio', {
        name: /^Contractor of Record$/,
      });
      expect(corOption).not.toBeInTheDocument();

      const cmPlusOption = screen.queryByRole('radio', {
        name: /Contractor Management Plus/i,
      });
      expect(cmPlusOption).not.toBeInTheDocument();

      const cmOption = screen.getByRole('radio', {
        name: /^Contractor Management$/,
      });
      expect(cmOption).toBeInTheDocument();
    });

    it('should prevent progression when all products are excluded', async () => {
      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          countryCode='PRT'
          skipSteps={['select_country']}
          employmentId='test-employment-id'
          options={{ excludeProducts: ['eor', 'cor', 'cm+', 'cm'] }}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitFor(() => {
        expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
      });

      await fillBasicInformation();

      const nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      // Verify no subscription radio options are visible
      const cmOption = screen.queryByRole('radio', {
        name: /^Contractor Management$/,
      });
      const cmPlusOption = screen.queryByRole('radio', {
        name: /Contractor Management Plus/i,
      });
      const corOption = screen.queryByRole('radio', {
        name: /^Contractor of Record$/,
      });
      const eorOption = screen.queryByRole('radio', {
        name: /Employer of Record/i,
      });

      expect(cmOption).not.toBeInTheDocument();
      expect(cmPlusOption).not.toBeInTheDocument();
      expect(corOption).not.toBeInTheDocument();
      expect(eorOption).not.toBeInTheDocument();

      // Try to submit with no selection
      const submitButton = screen.getByText(/Next Step/i);
      submitButton.click();

      // Verify error callback was called
      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalled();
      });

      // Verify we stay on pricing plan step (cannot progress)
      await waitFor(() => {
        expect(screen.getByText(/Step: Pricing Plan/i)).toBeInTheDocument();
      });

      // Verify we did NOT advance to subsequent steps
      expect(
        screen.queryByText(/Step: Eligibility Questionnaire/i),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText(/Step: Contract Details/i),
      ).not.toBeInTheDocument();
    });

    it('should show all products when excludeProducts is not provided', async () => {
      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          countryCode='PRT'
          skipSteps={['select_country']}
          employmentId='test-employment-id'
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitFor(() => {
        expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
      });

      await fillBasicInformation();

      const nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      const corOption = screen.getByRole('radio', {
        name: /^Contractor of Record$/,
      });
      expect(corOption).toBeInTheDocument();

      const cmPlusOption = screen.getByRole('radio', {
        name: /Contractor Management Plus/i,
      });
      expect(cmPlusOption).toBeInTheDocument();

      const cmOption = screen.getByRole('radio', {
        name: /^Contractor Management$/,
      });
      expect(cmOption).toBeInTheDocument();

      const eorOption = screen.queryByRole('radio', {
        name: /Employer of Record/i,
      });
      expect(eorOption).not.toBeInTheDocument();
    });

    it('should show Employer of Record option when only COR subscription is available', async () => {
      server.use(
        http.get(
          '*/v1/contractors/employments/*/contractor-subscriptions',
          () => {
            return HttpResponse.json(mockCOROnlyResponse);
          },
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          {...defaultProps}
          countryCode='PRT'
          skipSteps={['select_country']}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await fillBasicInformation();

      const nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      await waitFor(() => {
        const eorOption = screen.getByLabelText(/Employer of Record/i);
        expect(eorOption).toBeInTheDocument();
      });
    });

    it('should show Employer of Record option when contractor subscriptions are empty', async () => {
      server.use(
        http.get(
          '*/v1/contractors/employments/*/contractor-subscriptions',
          () => {
            return HttpResponse.json({
              data: [],
            });
          },
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          {...defaultProps}
          countryCode='PRT'
          skipSteps={['select_country']}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await fillBasicInformation();

      const nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      await waitFor(() => {
        const eorOption = screen.getByRole('radio', {
          name: /Employer of Record/i,
        });
        expect(eorOption).toBeInTheDocument();
      });
    });

    it('should show Employer of Record option when only CM subscription is available', async () => {
      server.use(
        http.get(
          '*/v1/contractors/employments/*/contractor-subscriptions',
          () => {
            return HttpResponse.json(mockCMOnlyResponse);
          },
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          {...defaultProps}
          countryCode='PRT'
          skipSteps={['select_country']}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await fillBasicInformation();

      const nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      await waitFor(() => {
        const eorOption = screen.getByRole('radio', {
          name: /Employer of Record/i,
        });
        expect(eorOption).toBeInTheDocument();
      });
    });

    it('should NOT show Employer of Record option when eor_onboarding is false', async () => {
      server.use(
        http.get('*/v1/countries', () => {
          return HttpResponse.json({
            data: [
              {
                code: 'PRT',
                name: 'Portugal',
                eor_onboarding: false, // Key change!
              },
            ],
          });
        }),
        http.get(
          '*/v1/contractors/employments/*/contractor-subscriptions',
          () => {
            return HttpResponse.json(mockCOROnlyResponse);
          },
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          {...defaultProps}
          countryCode='PRT'
          skipSteps={['select_country']}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await fillBasicInformation();

      const nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      await waitFor(() => {
        const corOption = screen.getByLabelText(/Contractor of Record/i);
        expect(corOption).toBeInTheDocument();
      });

      const eorOption = screen.queryByLabelText(/Employer of Record/i);
      expect(eorOption).not.toBeInTheDocument();
    });

    it('should show Employer of Record option in Pricing Plan when eor_onboarding is true', async () => {
      server.use(
        http.get('*/v1/countries', () => {
          return HttpResponse.json({
            data: [
              {
                code: 'PRT',
                name: 'Portugal',
                eor_onboarding: true,
              },
            ],
          });
        }),
        http.get(
          '*/v1/contractors/employments/*/contractor-subscriptions',
          () => {
            return HttpResponse.json(mockCOROnlyResponse);
          },
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          {...defaultProps}
          countryCode='PRT'
          skipSteps={['select_country']}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await fillBasicInformation();

      const nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      await waitFor(() => {
        const eorOption = screen.getByRole('radio', {
          name: /Employer of Record/i,
        });
        expect(eorOption).toBeInTheDocument();
      });

      // Verify it can be selected
      const eorOption = screen.getByRole('radio', {
        name: /Employer of Record/i,
      });
      eorOption.click();

      await waitFor(() => {
        expect(eorOption).toBeChecked();
      });
    });

    it('should not show Employer of Record option when pricing plans is empty', async () => {
      server.use(
        http.get('*/v1/countries', () => {
          return HttpResponse.json({
            data: [
              {
                code: 'PRT',
                name: 'Portugal',
                eor_onboarding: true,
              },
            ],
          });
        }),
        http.get(
          '*/v1/contractors/employments/*/contractor-subscriptions',
          () => {
            return HttpResponse.json(mockCMOnlyResponse);
          },
        ),
        http.get('*/v1/companies/*/pricing-plans', () => {
          return HttpResponse.json({
            data: {
              pricing_plans: [],
            },
          });
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          {...defaultProps}
          countryCode='PRT'
          skipSteps={['select_country']}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await fillBasicInformation();

      const nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      const eorOption = screen.queryByRole('radio', {
        name: /Employer of Record/i,
      });
      expect(eorOption).not.toBeInTheDocument();
    });
  });

  describe('COR Contract Preview Skip', () => {
    it('should skip contract_preview step when COR is selected', async () => {
      const contractDocumentSpy = vi.fn();

      server.use(
        http.post(
          '*/v1/contractors/employments/*/contract-documents',
          async ({ request }) => {
            const requestBody = await request.json();
            contractDocumentSpy(requestBody);
            return HttpResponse.json(mockContractDocumentCreatedResponse);
          },
        ),
        http.get('*/v1/employments/*', () => {
          return HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                contractor_type: 'cor',
              },
            },
          });
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          skipSteps={['select_country']}
          countryCode='PRT'
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await fillBasicInformation();

      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);
      await fillContractorSubscription('Contractor of Record');

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Eligibility Questionnaire/i);
      await fillEligibilityQuestionnaire();

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Contract Details/i);
      await fillContractDetails();

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Review/i);
    });

    it('should navigate to review for read-only COR employment without contract_preview step', async () => {
      const employmentId = generateUniqueEmploymentId();

      server.use(
        http.get(`*/v1/employments/${employmentId}`, () => {
          return HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                id: employmentId,
                status: 'invited',
                contractor_type: 'cor',
                contract_details: {
                  service_duration: {
                    provisional_start_date: '2025-11-26',
                  },
                  payment_terms: {
                    compensation_currency_code: 'USD',
                    rate: 5000,
                    rate_unit: 'monthly',
                  },
                },
              },
            },
          });
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        {
          wrapper: TestProviders,
        },
      );

      await screen.findByText(/Step: Review/i);

      expect(
        screen.queryByText(/Step: Contract Preview/i),
      ).not.toBeInTheDocument();

      expect(screen.getByText('name: Gabriel')).toBeInTheDocument();
    });
  });

  describe('Contract Details 422 Errors', () => {
    it('should highlight fields and show error message when contract details submission fails with 422', async () => {
      const employmentId = generateUniqueEmploymentId();

      // Mock the contract document creation to fail with 422
      server.use(
        http.post('*/v1/contractors/employments/*/contract-documents', () => {
          return HttpResponse.json(
            {
              errors: {
                'service_duration.expiration_date': [
                  'date must be after start date',
                ],
              },
            },
            { status: 422 },
          );
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          countryCode='PRT'
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      // Navigate to contract details step
      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      await fillBasicInformation();

      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      await fillContractorSubscription();

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Contract Details/i);

      // Fill contract details
      await fillContractDetails();

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      // Wait for the error callback
      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalled();
      });

      // Verify we stay on the contract details step
      await screen.findByText(/Step: Contract Details/i);

      // Assert the field is highlighted (has aria-invalid attribute)
      const serviceEndDateField = screen.getByTestId(
        'service_duration.expiration_date',
      );
      expect(serviceEndDateField).toBeInTheDocument();
      expect(serviceEndDateField).toHaveAttribute('aria-invalid', 'true');
      expect(
        screen.getByText(/date must be after start date/i),
      ).toBeInTheDocument();
    });
  });

  describe('AI Validation Errors', () => {
    it('should display AI validation warning statement when contract document creation fails with non-skippable error for COR', async () => {
      const employmentId = generateUniqueEmploymentId();

      // Mock the contract document creation to fail with AI error
      server.use(
        http.post('*/v1/contractors/employments/*/contract-documents', () => {
          return HttpResponse.json(
            {
              errors: {
                services_and_deliverables: [
                  {
                    error: [
                      "The description of the services and deliverables is not clear or detailed enough to determine compliance with Remote's hiring criteria. It lacks any contextual clues or keywords related to the non-compliant categories.",
                    ],
                    source: 'REMOTE_AI',
                    skippable: false,
                  },
                ],
              },
              message: 'Unprocessable Entity',
            },
            { status: 422 },
          );
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          countryCode='PRT'
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      // Navigate through the flow
      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      await fillBasicInformation();

      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      // Select Contractor of Record (COR)
      await fillContractorSubscription('Contractor of Record');

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      // Fill eligibility questionnaire (required for COR)
      await screen.findByText(/Step: Eligibility Questionnaire/i);
      await fillEligibilityQuestionnaire();

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Contract Details/i);

      // Fill contract details
      await fillContractDetails();

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      // Should stay on contract details step due to non-skippable error
      await screen.findByText(/Step: Contract Details/i);

      // Assert the warning statement appears with COR-specific message
      await waitFor(() => {
        expect(
          screen.getByText(/Possible misclassification risk/i),
        ).toBeInTheDocument();
        expect(
          screen.getByText(
            /may not be consistent with the Contractor of Record terms/i,
          ),
        ).toBeInTheDocument();
      });

      // Assert canSkipAiValidation is false
      await waitFor(() => {
        const container = screen.getByTestId('contract-details-container');
        expect(container).toHaveAttribute(
          'data-can-skip-ai-validation',
          'false',
        );
      });

      // Verify onError was called
      expect(mockOnError).toHaveBeenCalled();
    });

    it('should set canSkipAiValidation to true when contract document creation fails with skippable error for COR', async () => {
      const employmentId = generateUniqueEmploymentId();

      // Mock the contract document creation to fail with skippable AI error
      server.use(
        http.post('*/v1/contractors/employments/*/contract-documents', () => {
          return HttpResponse.json(
            {
              errors: {
                services_and_deliverables: [
                  {
                    error: [
                      "The description of the services and deliverables is not clear or detailed enough to determine compliance with Remote's hiring criteria.",
                    ],
                    source: 'REMOTE_AI',
                    skippable: true,
                  },
                ],
              },
              message: 'Unprocessable Entity',
            },
            { status: 422 },
          );
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          countryCode='PRT'
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      // Navigate through the flow
      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      await fillBasicInformation();

      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);
      await fillContractorSubscription('Contractor of Record');

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Eligibility Questionnaire/i);
      await fillEligibilityQuestionnaire();

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Contract Details/i);
      await fillContractDetails();

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      // Should stay on contract details step
      await screen.findByText(/Step: Contract Details/i);

      // Assert canSkipAiValidation is true via data attribute
      await waitFor(() => {
        const container = screen.getByTestId('contract-details-container');
        expect(container).toHaveAttribute(
          'data-can-skip-ai-validation',
          'true',
        );
      });

      expect(mockOnError).toHaveBeenCalled();
    });

    it('should clear canSkipAiValidation when user modifies services_and_deliverables after skippable error', async () => {
      const employmentId = generateUniqueEmploymentId();

      // Mock the contract document creation to fail with skippable AI error
      server.use(
        http.post('*/v1/contractors/employments/*/contract-documents', () => {
          return HttpResponse.json(
            {
              errors: {
                services_and_deliverables: [
                  {
                    error: [
                      "The description of the services and deliverables is not clear or detailed enough to determine compliance with Remote's hiring criteria.",
                    ],
                    source: 'REMOTE_AI',
                    skippable: true,
                  },
                ],
              },
              message: 'Unprocessable Entity',
            },
            { status: 422 },
          );
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          countryCode='PRT'
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      // Navigate through the flow to contract details
      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      await fillBasicInformation();

      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);
      await fillContractorSubscription('Contractor of Record');

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Eligibility Questionnaire/i);
      await fillEligibilityQuestionnaire();

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Contract Details/i);
      await fillContractDetails();

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      // Should stay on contract details step with skippable error
      await screen.findByText(/Step: Contract Details/i);

      // Assert warning appears and canSkipAiValidation is true
      await waitFor(() => {
        expect(
          screen.getByText(/Possible misclassification risk/i),
        ).toBeInTheDocument();
        const container = screen.getByTestId('contract-details-container');
        expect(container).toHaveAttribute(
          'data-can-skip-ai-validation',
          'true',
        );
      });

      // Now modify the services_and_deliverables field
      const servicesField = screen.getByLabelText(/Services and Deliverables/i);
      fireEvent.change(servicesField, {
        target: {
          value:
            'Updated service description with more details about the project scope and deliverables',
        },
      });

      // Assert canSkipAiValidation is now false after modification
      await waitFor(() => {
        const container = screen.getByTestId('contract-details-container');
        expect(container).toHaveAttribute(
          'data-can-skip-ai-validation',
          'false',
        );
      });
    });

    it('should keep signature field visible when typing after marking contract as reviewed', async () => {
      const employmentId = generateUniqueEmploymentId();

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          countryCode='PRT'
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      // Navigate through all previous steps
      await fillBasicInformation();
      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);
      await fillContractorSubscription();
      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Contract Details/i);
      await fillContractDetails();
      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      // Now at contract preview step
      await screen.findByText(/Step: Contract Preview/i);
      await screen.findByText(/Sign contractor services agreement/i);

      // Wait for form to be fully mounted
      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: /Mark as reviewed/i }),
        ).toBeInTheDocument();
      });

      // Click the "Mark as reviewed" button
      const markAsReviewedButton = screen.getByText(/Mark as reviewed/i);
      fireEvent.click(markAsReviewedButton);

      // Wait for signature field to appear
      await waitFor(() => {
        expect(screen.getByLabelText(/Enter full name/i)).toBeInTheDocument();
      });

      // Get the signature field
      const signatureField = screen.getByLabelText(/Enter full name/i);

      // Type character by character to test that field doesn't disappear
      fireEvent.change(signatureField, { target: { value: 'J' } });

      // Field should still be visible after first character
      await waitFor(() => {
        expect(screen.getByLabelText(/Enter full name/i)).toBeInTheDocument();
      });
      expect(signatureField).toHaveValue('J');

      // Continue typing more characters
      fireEvent.change(signatureField, { target: { value: 'Jo' } });
      expect(screen.getByLabelText(/Enter full name/i)).toBeInTheDocument();
      expect(signatureField).toHaveValue('Jo');

      fireEvent.change(signatureField, { target: { value: 'John Doe' } });

      // Final check - field is still visible and has the full value
      expect(screen.getByLabelText(/Enter full name/i)).toBeInTheDocument();
      expect(signatureField).toHaveValue('John Doe');
    });

    it('should refetch contract document after signing and allow navigation back without errors', async () => {
      const employmentId = generateUniqueEmploymentId();
      const contractDocumentId = 'f4f32dbf-4d15-42ef-a960-fea60ab3b68c';
      let getContractDocumentCallCount = 0;
      const signContractSpy = vi.fn();

      server.use(
        http.post(
          '*/v1/contractors/employments/*/contract-documents',
          async () => {
            return HttpResponse.json({
              data: {
                contract_document: {
                  id: contractDocumentId,
                },
              },
            });
          },
        ),
        http.get(
          '*/v1/contractors/employments/*/contract-documents/*',
          async () => {
            getContractDocumentCallCount++;
            return HttpResponse.json({
              data: {
                contract_document: {
                  name: '2025-10-23_TestContract.pdf',
                  content: 'data:application/pdf;base64,JVBERi0xLjQ=',
                  signatories: [
                    {
                      type: 'company',
                      status:
                        getContractDocumentCallCount > 2 ? 'signed' : 'pending',
                    },
                  ],
                },
              },
            });
          },
        ),
        http.post(
          '*/v1/contractors/employments/*/contract-documents/*/sign',
          async ({ request }) => {
            const requestBody = await request.json();
            signContractSpy(requestBody);
            return HttpResponse.json(mockContractDocumentSignedResponse);
          },
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          countryCode='PRT'
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      await fillBasicInformation();
      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);

      await fillContractorSubscription();
      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Contract Details/i);
      await fillContractDetails();

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Contract Preview/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));
      const countBeforeSigning = getContractDocumentCallCount;

      await fillSignature();

      nextButton = screen.getByText(/Continue/i);
      nextButton.click();

      // Wait for navigation to review step, which means signing AND refetching completed
      await screen.findByText(/Step: Review/i);

      // Verify signing happened
      expect(signContractSpy).toHaveBeenCalledTimes(1);

      // After signing, the refetch should have happened
      expect(getContractDocumentCallCount).toBe(countBeforeSigning + 1);

      // Now navigate back to contract preview
      const backButton = screen.getByText(/Back/i);
      backButton.click();

      await screen.findByText(/Step: Contract Preview/i);

      // Verify no errors occurred during navigation back
      expect(mockOnError).not.toHaveBeenCalled();

      // Count might be 3 now if going back triggers another fetch,
      // or still 2 if it uses cached data
      expect(getContractDocumentCallCount).toBeGreaterThanOrEqual(2);
    });

    it('should handle production error format (without intermediate error wrapper) for AI validation', async () => {
      const employmentId = generateUniqueEmploymentId();

      // Mock the contract document creation to fail with production-format AI error
      // Production format: errors.services_and_deliverables is an array (normalize_errors wraps non-list values)
      server.use(
        http.post('*/v1/contractors/employments/*/contract-documents', () => {
          return HttpResponse.json(
            {
              errors: {
                services_and_deliverables: [
                  {
                    error: [
                      "The text is non-compliant because it includes language that implies weekly progress reviews, which can be interpreted as a form of day-to-day supervision or control over the Contractor's work.",
                    ],
                    source: 'REMOTE_AI',
                    skippable: true,
                  },
                ],
              },
              message: 'Unprocessable Entity',
            },
            { status: 422 },
          );
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          countryCode='PRT'
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      // Navigate through the flow
      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      await fillBasicInformation();

      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);
      await fillContractorSubscription();

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Contract Details/i);
      await fillContractDetails();

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      // Should stay on contract details step
      await screen.findByText(/Step: Contract Details/i);

      // Assert canSkipAiValidation is true (production format should be handled correctly)
      await waitFor(() => {
        const container = screen.getByTestId('contract-details-container');
        expect(container).toHaveAttribute(
          'data-can-skip-ai-validation',
          'true',
        );
      });

      // Verify the AI warning message appears
      await waitFor(() => {
        expect(
          screen.getByText(/Possible misclassification risk/i),
        ).toBeInTheDocument();
      });

      expect(mockOnError).toHaveBeenCalled();
    });
  });

  describe('COR Contract Duration MaxDate', () => {
    it('should set maxDate to 12 months after provisional_start_date for COR', async () => {
      const employmentId = generateUniqueEmploymentId();

      server.use(
        http.get(`*/v1/employments/${employmentId}`, () => {
          return HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                id: employmentId,
                contractor_type: 'cor',
              },
            },
          });
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          countryCode='PRT'
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      await fillBasicInformation();

      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);
      await fillContractorSubscription('Contractor of Record');

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Eligibility Questionnaire/i);
      await fillEligibilityQuestionnaire();

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Contract Details/i);

      // Fill the provisional start date
      const startDate = '2025-01-15';
      await fillDatePickerByTestId(
        startDate,
        'service_duration.provisional_start_date',
      );

      // Get the expiration date field
      const expirationDateField = screen.getByTestId(
        'service_duration.expiration_date',
      );
      expect(expirationDateField).toBeInTheDocument();

      // Verify maxDate is set (12 months after start date = 2026-01-15)
      await waitFor(() => {
        expect(expirationDateField).toHaveAttribute('max', '2026-01-15');
      });
    });

    it('should not set maxDate for non-COR contractor types', async () => {
      const employmentId = generateUniqueEmploymentId();

      server.use(
        http.get(`*/v1/employments/${employmentId}`, () => {
          return HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                id: employmentId,
                contractor_type: 'cm',
              },
            },
          });
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          countryCode='PRT'
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      // Navigate to contract details step
      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      await fillBasicInformation();

      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Pricing Plan/i);
      await fillContractorSubscription('Contractor Management Plus');

      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText(/Step: Contract Details/i);

      // Fill the provisional start date
      const startDate = '2025-01-15';
      await fillDatePickerByTestId(
        startDate,
        'service_duration.provisional_start_date',
      );

      // Get the expiration date field
      const expirationDateField = screen.getByTestId(
        'service_duration.expiration_date',
      );
      expect(expirationDateField).toBeInTheDocument();

      // Verify maxDate is NOT set for non-COR types
      await waitFor(() => {
        expect(expirationDateField).not.toHaveAttribute('max');
      });
    });
  });

  describe('company open tasks flags', () => {
    const COMPANY_ID = '754a654a-a442-469a-a5ec-267c9db3b268';

    function OpenTasksFlagsForm({
      components,
      contractorOnboardingBag,
    }: $TSFixMe) {
      const { OnboardingInvite, BackButton } = components;

      if (contractorOnboardingBag.isLoading) {
        return <div data-testid='spinner'>Loading...</div>;
      }

      switch (contractorOnboardingBag.stepState.currentStep.name) {
        case 'basic_information':
          return <h2>Step: Basic Information</h2>;
        case 'review':
          return (
            <div data-testid='open-tasks-review'>
              <span data-testid='needs-company-verification'>
                {String(contractorOnboardingBag.needsCompanyVerification)}
              </span>
              <span data-testid='needs-remote-payments-setup'>
                {String(contractorOnboardingBag.needsRemotePaymentsSetup)}
              </span>
              <BackButton>Back</BackButton>
              <OnboardingInvite
                render={() => 'Invite Contractor'}
                onSuccess={mockOnSuccess}
              />
            </div>
          );
        default:
          return null;
      }
    }

    function renderWithInvitedEmployment(employmentId: string) {
      server.use(
        http.get(`*/v1/employments/${employmentId}`, () => {
          return HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                id: employmentId,
                status: 'invited',
              },
            },
          });
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(OpenTasksFlagsForm),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );
    }

    it('should not call /actions on non-review steps', async () => {
      const employmentId = generateUniqueEmploymentId();
      const actionsSpy = vi.fn();

      server.use(
        http.get(`*/v1/employments/${employmentId}`, () => {
          return HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                id: employmentId,
                status: 'pending',
              },
            },
          });
        }),
        http.get(`*/v1/companies/${COMPANY_ID}/actions`, () => {
          actionsSpy();
          return HttpResponse.json({ data: { actions: [] } });
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(OpenTasksFlagsForm),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          skipSteps={['select_country']}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText(/Step: Basic Information/i);
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

      expect(actionsSpy).not.toHaveBeenCalled();
    });

    it('should call /actions once when the review step loads', async () => {
      const employmentId = generateUniqueEmploymentId();
      const actionsSpy = vi.fn();

      server.use(
        http.get(`*/v1/companies/${COMPANY_ID}/actions`, () => {
          actionsSpy();
          return HttpResponse.json({ data: { actions: [] } });
        }),
      );

      renderWithInvitedEmployment(employmentId);

      await screen.findByTestId('open-tasks-review');

      await waitFor(() => {
        expect(actionsSpy).toHaveBeenCalledTimes(1);
      });
    });

    it.each([
      {
        label: 'verify_company only',
        actions: [{ type: 'verify_company', required: true }],
        expectVerification: true,
        expectPayments: false,
      },
      {
        label: 'setup_remote_payments only',
        actions: [{ type: 'setup_remote_payments', required: true }],
        expectVerification: false,
        expectPayments: true,
      },
      {
        label: 'both tasks',
        actions: [
          { type: 'verify_company', required: true },
          { type: 'setup_remote_payments', required: true },
        ],
        expectVerification: true,
        expectPayments: true,
      },
      {
        label: 'no open tasks',
        actions: [],
        expectVerification: false,
        expectPayments: false,
      },
    ])(
      'should set flags correctly for $label',
      async ({ actions, expectVerification, expectPayments }) => {
        const employmentId = generateUniqueEmploymentId();

        server.use(
          http.get(`*/v1/companies/${COMPANY_ID}/actions`, () => {
            return HttpResponse.json({ data: { actions } });
          }),
        );

        renderWithInvitedEmployment(employmentId);

        await screen.findByTestId('open-tasks-review');

        await waitFor(() => {
          expect(
            screen.getByTestId('needs-company-verification').textContent,
          ).toBe(String(expectVerification));
          expect(
            screen.getByTestId('needs-remote-payments-setup').textContent,
          ).toBe(String(expectPayments));
        });
      },
    );
  });

  describe('Invoice Schedule', () => {
    /**
     * Renders the flow and walks it up to a filled-in create_invoice_schedule
     * step, ready for the preview / skip buttons to be exercised.
     */
    const goToFilledCreateInvoiceSchedule = async (
      employmentId: string,
      values?: Parameters<typeof fillCreateInvoiceSchedule>[0],
    ) => {
      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          skipSteps={['select_country']}
          options={{
            features: ['create_invoice_schedule'],
          }}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText('Step: Basic Information');

      await fillBasicInformation();
      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Pricing Plan');
      await fillContractorSubscription('Contractor Management');
      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Contract Origin');
      await fillContractOrigin('Without an agreement');
      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Invoice schedule');
      const createScheduleRadio = await screen.findByRole('radio', {
        name: /create invoice schedule now/i,
      });
      fireEvent.click(createScheduleRadio);
      fireEvent.click(screen.getByRole('button', { name: /continue/i }));

      await screen.findByText('Step: Create Invoice Schedule');
      await fillCreateInvoiceSchedule(values);
    };

    const signContract = async () => {
      await waitFor(() => {
        expect(
          screen.queryByRole('button', { name: /^Review$/i }) ??
            screen.queryByLabelText(/Enter full name/i),
        ).toBeInTheDocument();
      });
      if (screen.queryByRole('button', { name: /^Review$/i })) {
        await fillSignature();
      }
    };

    const continueFromContractPreview = async () => {
      await signContract();
      (await screen.findByText(/Continue/i)).click();
    };

    const continueToCreateInvoiceSchedule = async () => {
      await screen.findByText('Step: Invoice schedule');
      fireEvent.click(
        await screen.findByRole('radio', {
          name: /create invoice schedule now/i,
        }),
      );
      fireEvent.click(screen.getByRole('button', { name: /continue/i }));

      await screen.findByText('Step: Create Invoice Schedule');
    };

    const goBackToContractDetails = async () => {
      screen.getByRole('button', { name: 'Back' }).click();
      await screen.findByText('Step: Invoice schedule');
      screen.getByRole('button', { name: 'Back' }).click();
      await screen.findByText('Step: Contract Preview');
      screen.getByRole('button', { name: 'Back' }).click();
      await screen.findByText('Step: Contract Details');
    };

    const goToEmptyCreateInvoiceSchedule = async (
      paymentTerms: Record<string, unknown>,
    ) => {
      const employmentId = generateUniqueEmploymentId();

      server.use(
        http.get(`*/v1/employments/${employmentId}`, () =>
          HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                id: employmentId,
                status: 'created',
                contract_details: { payment_terms: paymentTerms },
              },
            },
          }),
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          skipSteps={['select_country']}
          options={{ features: ['create_invoice_schedule'] }}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText('Step: Basic Information');
      await fillBasicInformation();
      screen.getByText(/Next Step/i).click();

      await screen.findByText('Step: Pricing Plan');
      await fillContractorSubscription('Contractor Management');
      screen.getByText(/Next Step/i).click();

      await screen.findByText('Step: Contract Origin');
      await fillContractOrigin('Without an agreement');
      screen.getByText(/Next Step/i).click();

      await continueToCreateInvoiceSchedule();
      await waitFor(() => {
        expect(screen.getByLabelText(/Invoice currency/i)).toBeInTheDocument();
      });
    };

    it('prefills the invoice currency and frequency from the contract details', async () => {
      await goToEmptyCreateInvoiceSchedule({
        invoicing_frequency: 'weekly',
        compensation_currency_code: 'EUR',
      });

      expect(screen.getByLabelText(/Invoice currency/i)).toHaveValue('EUR');
      expect(screen.getByLabelText(/Frequency/i)).toHaveValue('weekly');
    });

    it('leaves the currency and frequency empty when the contract details values are not offered', async () => {
      await goToEmptyCreateInvoiceSchedule({
        invoicing_frequency: 'yearly',
        compensation_currency_code: 'ZZZ',
      });

      expect(screen.getByLabelText(/Invoice currency/i)).toHaveValue('');
      expect(screen.getByLabelText(/Frequency/i)).toHaveValue('');
    });

    const fillContractDetailsAndGoToCreateInvoiceSchedule = async (
      employmentContractDetails:
        | Record<string, unknown>
        | null
        | (() => Record<string, unknown> | null),
      { completionOfServices = false, compensationCurrencyCode = 'EUR' } = {},
    ) => {
      const employmentId = generateUniqueEmploymentId();

      server.use(
        http.get(`*/v1/employments/${employmentId}`, () =>
          HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                id: employmentId,
                status: 'created',
                contract_details:
                  typeof employmentContractDetails === 'function'
                    ? employmentContractDetails()
                    : employmentContractDetails,
              },
            },
          }),
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          skipSteps={['select_country']}
          options={{ features: ['create_invoice_schedule'] }}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText('Step: Basic Information');
      await fillBasicInformation();
      screen.getByText(/Next Step/i).click();

      await screen.findByText('Step: Pricing Plan');
      await fillContractorSubscription('Contractor Management');
      screen.getByText(/Next Step/i).click();

      await screen.findByText('Step: Contract Origin');
      await fillContractOrigin();
      screen.getByText(/Next Step/i).click();

      await screen.findByText('Step: Contract Details');
      await fillContractDetails({
        invoicingFrequency: 'weekly',
        compensationCurrencyCode,
      });
      if (completionOfServices) {
        fireEvent.click(
          screen.getByRole('radio', { name: /completion of services/i }),
        );
      }
      screen.getByText(/Next Step/i).click();

      await screen.findByText('Step: Contract Preview');
      await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));
      await continueFromContractPreview();

      await continueToCreateInvoiceSchedule();
      await waitFor(() => {
        expect(screen.getByLabelText(/Invoice currency/i)).not.toHaveValue('');
      });
    };

    it('prefills the invoice currency and frequency chosen in this session when the employment does not carry them yet', async () => {
      await fillContractDetailsAndGoToCreateInvoiceSchedule(null);

      expect(screen.getByLabelText(/Invoice currency/i)).toHaveValue('EUR');
      expect(screen.getByLabelText(/Frequency/i)).toHaveValue('weekly');
    });

    it('prefers the invoice currency and frequency chosen in this session over the ones saved on the employment', async () => {
      await fillContractDetailsAndGoToCreateInvoiceSchedule({
        payment_terms: {
          invoicing_frequency: 'monthly',
          compensation_currency_code: 'USD',
        },
      });

      expect(screen.getByLabelText(/Invoice currency/i)).toHaveValue('EUR');
      expect(screen.getByLabelText(/Frequency/i)).toHaveValue('weekly');
    });

    it('does not prefill the invoice frequency when the contract is paid on completion of services', async () => {
      await fillContractDetailsAndGoToCreateInvoiceSchedule(null, {
        completionOfServices: true,
      });

      expect(screen.getByLabelText(/Invoice currency/i)).toHaveValue('EUR');
      expect(screen.getByLabelText(/Frequency/i)).toHaveValue('');
    });

    it('prefills the invoice currency changed in the contract details after leaving the create invoice schedule step', async () => {
      await fillContractDetailsAndGoToCreateInvoiceSchedule(null);

      await goBackToContractDetails();

      await fillContractDetails({
        invoicingFrequency: 'weekly',
        compensationCurrencyCode: 'USD',
      });
      screen.getByText(/Next Step/i).click();

      await screen.findByText('Step: Contract Preview');
      await continueFromContractPreview();

      await continueToCreateInvoiceSchedule();
      await waitFor(() => {
        expect(screen.getByLabelText(/Invoice currency/i)).toHaveValue('USD');
      });
    });

    it('prefills the invoice currency changed in the contract details when the user navigated Back before submitting', async () => {
      await fillContractDetailsAndGoToCreateInvoiceSchedule(null);

      await goBackToContractDetails();

      await fillContractDetails({
        invoicingFrequency: 'weekly',
        compensationCurrencyCode: 'USD',
      });
      screen.getByRole('button', { name: 'Back' }).click();
      await screen.findByText('Step: Contract Origin');
      screen.getByText(/Next Step/i).click();
      await screen.findByText('Step: Contract Details');
      screen.getByText(/Next Step/i).click();

      await screen.findByText('Step: Contract Preview');
      await continueFromContractPreview();

      await continueToCreateInvoiceSchedule();
      await waitFor(() => {
        expect(screen.getByLabelText(/Invoice currency/i)).toHaveValue('USD');
      });
    });

    const mockExistingInvoiceSchedule = () =>
      server.use(
        http.get('*/v1/contractor-invoice-schedules', () =>
          HttpResponse.json({
            data: {
              total_count: 1,
              current_page: 1,
              total_pages: 1,
              contractor_invoice_schedules: [
                {
                  id: '345b0f1b-5254-4f17-b235-528bc9529055',
                  status: 'pending_contractor_action',
                  number: '1234',
                  items: [{ description: 'salary', amount: 250000 }],
                  currency: 'EUR',
                  start_date: '2100-01-01',
                  note: 'note',
                  total_amount: 250000,
                  periodicity: 'weekly',
                  nr_occurrences: null,
                  next_invoice_at: null,
                },
              ],
            },
          }),
        ),
      );

    const savedPaymentTerms = {
      payment_terms: {
        invoicing_frequency: 'weekly',
        compensation_currency_code: 'EUR',
      },
    };

    it('keeps the existing invoice schedule when the contract details are unchanged', async () => {
      mockExistingInvoiceSchedule();

      await fillContractDetailsAndGoToCreateInvoiceSchedule(savedPaymentTerms);

      expect(screen.getByLabelText(/Invoice currency/i)).toHaveValue('EUR');
      expect(screen.getByLabelText(/Frequency/i)).toHaveValue('weekly');
      expect(screen.getAllByLabelText(/^Description/i)[0]).toHaveValue(
        'salary',
      );
    });

    it('keeps the existing invoice schedule when the contract details currency changed before the schedule step was opened', async () => {
      mockExistingInvoiceSchedule();

      await fillContractDetailsAndGoToCreateInvoiceSchedule(savedPaymentTerms, {
        compensationCurrencyCode: 'USD',
      });

      expect(screen.getByLabelText(/Invoice currency/i)).toHaveValue('EUR');
      expect(screen.getByLabelText(/Frequency/i)).toHaveValue('weekly');
      expect(screen.getAllByLabelText(/^Description/i)[0]).toHaveValue(
        'salary',
      );
    });

    it('keeps the existing invoice schedule when the contract details change after the schedule step was opened', async () => {
      mockExistingInvoiceSchedule();

      await fillContractDetailsAndGoToCreateInvoiceSchedule(savedPaymentTerms);

      await goBackToContractDetails();

      await fillContractDetails({
        invoicingFrequency: 'monthly',
        compensationCurrencyCode: 'USD',
      });
      screen.getByText(/Next Step/i).click();

      await screen.findByText('Step: Contract Preview');
      await continueFromContractPreview();

      await continueToCreateInvoiceSchedule();
      await waitFor(() => {
        expect(screen.getAllByLabelText(/^Description/i)[0]).toHaveValue(
          'salary',
        );
      });
      expect(screen.getByLabelText(/Invoice currency/i)).toHaveValue('EUR');
      expect(screen.getByLabelText(/Frequency/i)).toHaveValue('weekly');
      expect(screen.getAllByLabelText(/^Description/i)[0]).toHaveValue(
        'salary',
      );
    });

    it('keeps the invoice currency the user picked when they go back and resubmit unchanged contract details', async () => {
      await fillContractDetailsAndGoToCreateInvoiceSchedule(null);

      await fillSelect('currency', 'USD');
      expect(screen.getByLabelText(/Invoice currency/i)).toHaveValue('USD');

      await goBackToContractDetails();

      screen.getByText(/Next Step/i).click();

      await screen.findByText('Step: Contract Preview');
      await continueFromContractPreview();

      await continueToCreateInvoiceSchedule();
      await waitFor(() => {
        expect(screen.getByLabelText(/Invoice currency/i)).toHaveValue('USD');
      });
    });

    // The Remote platform only offers invoice schedules during contractor onboarding for CM and CM+: Contractor of Record
    // invoice schedules can only be created once the contractor is active.
    it('offers the invoice schedule step for Contractor Management but not for Contractor of Record', async () => {
      const recordVisibleSteps = vi.fn();
      const visibleSteps = (): string[] =>
        recordVisibleSteps.mock.lastCall?.[0] ?? [];

      const MultiStepFormWithVisibleSteps = (props: $TSFixMe) => {
        recordVisibleSteps(
          (props.contractorOnboardingBag.steps ?? [])
            .filter((step: $TSFixMe) => step.visible)
            .map((step: $TSFixMe) => step.name),
        );

        return <MultiStepFormWithoutCountry {...props} />;
      };

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithVisibleSteps),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={generateUniqueEmploymentId()}
          skipSteps={['select_country']}
          options={{
            features: ['create_invoice_schedule'],
          }}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText('Step: Basic Information');
      await fillBasicInformation();
      screen.getByText(/Next Step/i).click();

      await screen.findByText('Step: Pricing Plan');

      await fillContractorSubscription('Contractor Management');
      await waitFor(() => expect(visibleSteps()).toContain('invoice_schedule'));

      await fillContractorSubscription('Contractor of Record');
      await waitFor(() => {
        expect(visibleSteps()).not.toContain('invoice_schedule');
        expect(visibleSteps()).not.toContain('create_invoice_schedule');
      });

      await fillContractorSubscription('Contractor Management');
      await waitFor(() => expect(visibleSteps()).toContain('invoice_schedule'));
    });

    it('hides and shows the create invoice schedule step as the preference radio changes, before submitting', async () => {
      const recordVisibleSteps = vi.fn();
      const visibleSteps = (): string[] =>
        recordVisibleSteps.mock.lastCall?.[0] ?? [];

      const MultiStepFormWithVisibleSteps = (props: $TSFixMe) => {
        recordVisibleSteps(
          (props.contractorOnboardingBag.steps ?? [])
            .filter((step: $TSFixMe) => step.visible)
            .map((step: $TSFixMe) => step.name),
        );

        return <MultiStepFormWithoutCountry {...props} />;
      };

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithVisibleSteps),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={generateUniqueEmploymentId()}
          skipSteps={['select_country']}
          options={{
            features: ['create_invoice_schedule'],
          }}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText('Step: Basic Information');
      await fillBasicInformation();
      screen.getByText(/Next Step/i).click();

      await screen.findByText('Step: Pricing Plan');
      await fillContractorSubscription('Contractor Management');
      screen.getByText(/Next Step/i).click();

      await screen.findByText('Step: Contract Origin');
      await fillContractOrigin('Without an agreement');
      screen.getByText(/Next Step/i).click();

      await screen.findByText('Step: Invoice schedule');

      fireEvent.click(
        await screen.findByRole('radio', {
          name: /create invoice schedule now/i,
        }),
      );
      await waitFor(() =>
        expect(visibleSteps()).toContain('create_invoice_schedule'),
      );

      fireEvent.click(screen.getByRole('radio', { name: /skip for now/i }));
      await waitFor(() =>
        expect(visibleSteps()).not.toContain('create_invoice_schedule'),
      );

      fireEvent.click(
        screen.getByRole('radio', { name: /create invoice schedule now/i }),
      );
      await waitFor(() =>
        expect(visibleSteps()).toContain('create_invoice_schedule'),
      );
    });

    it('explains that the invoice date is when the invoice is created, not when the contractor is paid', async () => {
      const employmentId = generateUniqueEmploymentId();
      await goToFilledCreateInvoiceSchedule(employmentId);

      expect(
        await screen.findByText(
          /specifies when the invoice will be created, not when the contractor gets paid/i,
        ),
      ).toBeInTheDocument();
    });

    it('links to the invoice number sequence page from the invoice number field', async () => {
      await goToFilledCreateInvoiceSchedule(generateUniqueEmploymentId());

      expect(
        await screen.findByRole('button', {
          name: 'create an invoice number sequence',
        }),
      ).toBeInTheDocument();
    });

    it('replaces the invoice number input with the invoice number sequence', async () => {
      server.use(
        http.get('*/v1/contractor-invoice-sequence', () =>
          HttpResponse.json({
            data: {
              contractor_invoice_sequence: {
                id: 'sequence-1',
                enabled: true,
                fields: [
                  { type: 'text', text: 'INV' },
                  { type: 'invoice_counter', initial_number: 1 },
                ],
              },
            },
          }),
        ),
      );

      await goToFilledCreateInvoiceSchedule(generateUniqueEmploymentId(), {
        invoiceNumber: '',
      });

      expect(
        await screen.findByText(/Text\/Invoice count/),
      ).toBeInTheDocument();
      expect(
        screen.queryByLabelText(/Invoice number/i),
      ).not.toBeInTheDocument();
    });

    it('adds a second item row from the add item button', async () => {
      const employmentId = generateUniqueEmploymentId();
      await goToFilledCreateInvoiceSchedule(employmentId);

      expect(screen.getAllByLabelText(/^Description/i)).toHaveLength(1);

      fireEvent.click(screen.getByRole('button', { name: /add item/i }));

      await waitFor(() => {
        expect(screen.getAllByLabelText(/^Description/i)).toHaveLength(2);
      });
    });

    it('removes an item row with its remove button', async () => {
      const employmentId = generateUniqueEmploymentId();
      await goToFilledCreateInvoiceSchedule(employmentId);

      fireEvent.click(screen.getByRole('button', { name: /add item/i }));
      await waitFor(() => {
        expect(screen.getAllByLabelText(/^Description/i)).toHaveLength(2);
      });

      fireEvent.click(
        screen.getByRole('button', { name: /remove invoice items 2/i }),
      );

      await waitFor(() => {
        expect(screen.getAllByLabelText(/^Description/i)).toHaveLength(1);
      });
    });

    it('should skip invoice schedule when "Skip for now" is selected', async () => {
      const employmentId = generateUniqueEmploymentId();

      server.use(
        http.get(`*/v1/employments/${employmentId}`, () => {
          return HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                id: employmentId,
                status: 'created',
              },
            },
          });
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          skipSteps={['select_country']}
          options={{
            features: ['create_invoice_schedule'],
          }}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText('Step: Basic Information');

      await fillBasicInformation();
      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Pricing Plan');
      await fillContractorSubscription('Contractor Management');
      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Contract Origin');
      await fillContractOrigin('Without an agreement');
      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Invoice schedule');
      await waitFor(() => {
        expect(
          screen.getByRole('radio', { name: /skip for now/i }),
        ).toBeInTheDocument();
      });

      const skipRadio = screen.getByRole('radio', { name: /skip for now/i });
      fireEvent.click(skipRadio);
      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      await screen.findByText('Step: Review');

      await waitFor(() => {
        const invoiceScheduleSection =
          screen.getByText('Invoice Schedule').parentElement;
        expect(invoiceScheduleSection).toHaveTextContent(
          'invoice_schedule_preference: manual',
        );
      });
    });

    it('should create invoice schedule when "Create invoice schedule now" is selected', async () => {
      const employmentId = generateUniqueEmploymentId();

      server.use(
        http.get(`*/v1/employments/${employmentId}`, () => {
          return HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                id: employmentId,
                status: 'created',
              },
            },
          });
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          skipSteps={['select_country']}
          options={{
            features: ['create_invoice_schedule'],
          }}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText('Step: Basic Information');

      await fillBasicInformation();
      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Pricing Plan');
      await fillContractorSubscription('Contractor Management');
      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Contract Origin');
      await fillContractOrigin('Without an agreement');
      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Invoice schedule');
      await waitFor(() => {
        expect(
          screen.getByRole('radio', {
            name: /create invoice schedule now/i,
          }),
        ).toBeInTheDocument();
      });

      const createScheduleRadio = screen.getByRole('radio', {
        name: /create invoice schedule now/i,
      });
      fireEvent.click(createScheduleRadio);
      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      await screen.findByText('Step: Create Invoice Schedule');
      await fillCreateInvoiceSchedule();
      const continueButton2 = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton2);

      await screen.findByText('Step: Review');

      await waitFor(() => {
        const createScheduleSection = screen.getByText(
          'Create Invoice Schedule',
        ).parentElement;
        expect(createScheduleSection).toHaveTextContent('currency: EUR');
        expect(createScheduleSection).toHaveTextContent('periodicity: monthly');
        expect(createScheduleSection).toHaveTextContent(
          'items: {"description":"Salary","amount":"2500"}',
        );
      });
    });

    it('should update existing invoice schedule when data already exists', async () => {
      const employmentId = generateUniqueEmploymentId();
      const scheduleId = '345b0f1b-5254-4f17-b235-528bc9529055';

      server.use(
        http.get(`*/v1/employments/${employmentId}`, () => {
          return HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                id: employmentId,
                status: 'created',
              },
            },
          });
        }),
        http.get('*/v1/contractor-invoice-schedules', () => {
          return HttpResponse.json({
            data: {
              total_count: 1,
              current_page: 1,
              total_pages: 1,
              contractor_invoice_schedules: [
                {
                  id: scheduleId,
                  status: 'pending_contractor_action',
                  number: '1234',
                  items: [
                    {
                      description: 'salary',
                      amount: 250000,
                    },
                    {
                      description: 'another',
                      amount: 750000,
                    },
                  ],
                  currency: 'EUR',
                  start_date: '2100-01-01',
                  employment_id: employmentId,
                  note: 'fdfdnafdjsfdjjfdsa',
                  total_amount: 1000000,
                  periodicity: 'weekly',
                  nr_occurrences: null,
                  next_invoice_at: null,
                },
              ],
            },
          });
        }),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          skipSteps={['select_country']}
          options={{
            features: ['create_invoice_schedule'],
          }}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText('Step: Basic Information');

      await fillBasicInformation();
      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Pricing Plan');
      await fillContractorSubscription('Contractor Management');
      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Contract Origin');
      await fillContractOrigin('Without an agreement');
      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Invoice schedule');
      await waitFor(() => {
        expect(
          screen.getByRole('radio', {
            name: /create invoice schedule now/i,
          }),
        ).toBeInTheDocument();
      });

      const createScheduleRadio = screen.getByRole('radio', {
        name: /create invoice schedule now/i,
      });
      fireEvent.click(createScheduleRadio);
      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      await screen.findByText('Step: Create Invoice Schedule');

      await waitFor(() => {
        expect(screen.getByLabelText(/Invoice currency/i)).toHaveValue('EUR');
      });

      expect(screen.getByLabelText(/Frequency/i)).toHaveValue('weekly');
      expect(screen.getByLabelText(/Start date/i)).toHaveValue('2100-01-01');
      expect(screen.getAllByLabelText(/^Description/i)[0]).toHaveValue(
        'salary',
      );
      expect(screen.getAllByLabelText(/^Amount/i)[0]).toHaveValue('2500');
      expect(screen.getAllByLabelText(/^Description/i)[1]).toHaveValue(
        'another',
      );
      expect(screen.getAllByLabelText(/^Amount/i)[1]).toHaveValue('7500');

      [
        'Invoicing details',
        'Invoice items',
        'Invoicing preferences',
        'Summary',
      ].forEach((heading) => {
        expect(screen.getByText(heading)).toBeInTheDocument();
      });

      fireEvent.change(screen.getAllByLabelText(/^Amount/i)[0], {
        target: { value: '3000' },
      });

      const continueButton2 = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton2);

      await screen.findByText('Step: Review');

      await waitFor(() => {
        const createScheduleSection = screen.getByText(
          'Create Invoice Schedule',
        ).parentElement;
        expect(createScheduleSection).toHaveTextContent('currency: EUR');
        expect(createScheduleSection).toHaveTextContent('periodicity: weekly');
        expect(createScheduleSection).toHaveTextContent(
          'items: {"description":"salary","amount":"3000"}, {"description":"another","amount":7500}',
        );
      });
    });

    it('should skip an existing invoice schedule and return to the invoice_schedule step', async () => {
      const employmentId = generateUniqueEmploymentId();
      const scheduleId = '345b0f1b-5254-4f17-b235-528bc9529055';
      let getInvoiceSchedulesCallCount = 0;
      let patchRequestBody: Record<string, unknown> | undefined;

      server.use(
        http.get(`*/v1/employments/${employmentId}`, () => {
          return HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                id: employmentId,
                status: 'created',
              },
            },
          });
        }),
        http.get('*/v1/contractor-invoice-schedules', () => {
          getInvoiceSchedulesCallCount++;
          const hasSchedule = getInvoiceSchedulesCallCount === 1;
          return HttpResponse.json({
            data: {
              total_count: hasSchedule ? 1 : 0,
              current_page: 1,
              total_pages: hasSchedule ? 1 : 0,
              contractor_invoice_schedules: hasSchedule
                ? [
                    {
                      id: scheduleId,
                      status: 'pending_contractor_action',
                      number: '1234',
                      items: [{ description: 'salary', amount: 250000 }],
                      currency: 'EUR',
                      start_date: '2026-09-17',
                      employment_id: employmentId,
                      note: 'note',
                      total_amount: 250000,
                      periodicity: 'weekly',
                      nr_occurrences: null,
                      next_invoice_at: null,
                    },
                  ]
                : [],
            },
          });
        }),
        http.patch(
          '*/v1/contractor-invoice-schedules/*',
          async ({ request }) => {
            patchRequestBody = (await request.json()) as Record<
              string,
              unknown
            >;
            return HttpResponse.json({
              data: {
                total_count: 1,
                current_page: 1,
                total_pages: 1,
                contractor_invoice_schedules: [
                  { id: scheduleId, ...patchRequestBody },
                ],
              },
            });
          },
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          skipSteps={['select_country']}
          options={{
            features: ['create_invoice_schedule'],
          }}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText('Step: Basic Information');

      await fillBasicInformation();
      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Pricing Plan');
      await fillContractorSubscription('Contractor Management');
      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Contract Origin');
      await fillContractOrigin('Without an agreement');
      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Invoice schedule');
      const createScheduleRadio = await screen.findByRole('radio', {
        name: /create invoice schedule now/i,
      });
      fireEvent.click(createScheduleRadio);
      fireEvent.click(screen.getByRole('button', { name: /continue/i }));

      await screen.findByText('Step: Create Invoice Schedule');
      await waitFor(() => {
        expect(screen.getByLabelText(/Invoice currency/i)).toHaveValue('EUR');
      });

      const skipButton = screen.getByRole('button', { name: /^skip$/i });
      fireEvent.click(skipButton);

      await waitFor(() => {
        expect(patchRequestBody).toEqual({ status: 'deleted' });
      });

      await screen.findByText('Step: Invoice schedule');
      await waitFor(() => {
        expect(getInvoiceSchedulesCallCount).toBeGreaterThanOrEqual(2);
      });
    });

    it('should preview a contractor invoice using unsaved form values', async () => {
      const employmentId = generateUniqueEmploymentId();
      let previewRequestBody: Record<string, unknown> | undefined;

      server.use(
        http.post(
          `*/v1/employments/*/contractor-invoices/preview`,
          async ({ request }) => {
            previewRequestBody = (await request.json()) as Record<
              string,
              unknown
            >;
            return HttpResponse.json({
              data: {
                contractor_invoice_preview: {
                  name: 'invoice-preview.pdf',
                  content: 'data:application/pdf;base64,JVBERi0xLjQK',
                },
              },
            });
          },
        ),
      );

      await goToFilledCreateInvoiceSchedule(employmentId);

      expect(
        screen.queryByTitle('invoice-preview.pdf'),
      ).not.toBeInTheDocument();

      const previewButton = screen.getByRole('button', { name: /^preview$/i });
      fireEvent.click(previewButton);

      await waitFor(() => {
        expect(mockOnSuccess).toHaveBeenCalledWith({
          name: 'invoice-preview.pdf',
          content: 'data:application/pdf;base64,JVBERi0xLjQK',
        });
      });

      // The button renders the document itself — consumers don't have to deal
      // with the data URI (and can't open it in a new tab: browsers block
      // top-level navigation to `data:`).
      const pdfPreview = await screen.findByTitle('invoice-preview.pdf');
      expect(pdfPreview).toHaveAttribute(
        'src',
        'data:application/pdf;base64,JVBERi0xLjQK',
      );

      expect(previewRequestBody).toMatchObject({
        currency: 'EUR',
        start_date: expect.any(String),
        items: [{ description: 'Salary', amount: 250000 }],
      });
      expect(previewRequestBody).not.toHaveProperty('periodicity');
      expect(previewRequestBody).not.toHaveProperty('nr_occurrences');
    });

    it('should validate the form instead of previewing when a required field is missing', async () => {
      const employmentId = generateUniqueEmploymentId();
      let previewCalls = 0;

      server.use(
        http.post(`*/v1/employments/*/contractor-invoices/preview`, () => {
          previewCalls += 1;
          return HttpResponse.json({ data: {} });
        }),
      );

      await goToFilledCreateInvoiceSchedule(employmentId, {
        item1Description: '',
      });

      fireEvent.click(screen.getByRole('button', { name: /^preview$/i }));

      expect(await screen.findByText(/Required field/i)).toBeInTheDocument();
      expect(previewCalls).toBe(0);
    });

    it('should add the data URI prefix when the invoice preview comes back as bare base64', async () => {
      const employmentId = generateUniqueEmploymentId();

      server.use(
        http.post(`*/v1/employments/*/contractor-invoices/preview`, () => {
          return HttpResponse.json({
            data: {
              contractor_invoice_preview: {
                name: 'invoice-preview.pdf',
                content: 'JVBERi0xLjQK',
              },
            },
          });
        }),
      );

      await goToFilledCreateInvoiceSchedule(employmentId);

      fireEvent.click(screen.getByRole('button', { name: /^preview$/i }));

      await waitFor(() => {
        expect(mockOnSuccess).toHaveBeenCalledWith({
          name: 'invoice-preview.pdf',
          content: 'data:application/pdf;base64,JVBERi0xLjQK',
        });
      });

      const pdfPreview = await screen.findByTitle('invoice-preview.pdf');
      expect(pdfPreview).toHaveAttribute(
        'src',
        'data:application/pdf;base64,JVBERi0xLjQK',
      );
    });

    it('should surface normalized field errors when previewing fails', async () => {
      const employmentId = generateUniqueEmploymentId();

      server.use(
        http.post(
          `*/v1/employments/*/contractor-invoices/preview`,
          async () => {
            return HttpResponse.json(
              { errors: { currency: ["can't be blank"] } },
              { status: 422 },
            );
          },
        ),
      );

      mockRender.mockImplementation(
        createMockRenderImplementation(MultiStepFormWithoutCountry),
      );

      render(
        <ContractorOnboardingFlow
          employmentId={employmentId}
          skipSteps={['select_country']}
          options={{
            features: ['create_invoice_schedule'],
          }}
          {...defaultProps}
        />,
        { wrapper: TestProviders },
      );

      await screen.findByText('Step: Basic Information');

      await fillBasicInformation();
      let nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Pricing Plan');
      await fillContractorSubscription('Contractor Management');
      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Contract Origin');
      await fillContractOrigin('Without an agreement');
      nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      await screen.findByText('Step: Invoice schedule');
      const createScheduleRadio = await screen.findByRole('radio', {
        name: /create invoice schedule now/i,
      });
      fireEvent.click(createScheduleRadio);
      fireEvent.click(screen.getByRole('button', { name: /continue/i }));

      await screen.findByText('Step: Create Invoice Schedule');
      await fillCreateInvoiceSchedule();

      const previewButton = screen.getByRole('button', { name: /^preview$/i });
      fireEvent.click(previewButton);

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalled();
      });
      const [{ fieldErrors }] = mockOnError.mock.calls[
        mockOnError.mock.calls.length - 1
      ] as [{ fieldErrors: { field: string }[] }];
      expect(
        fieldErrors.some((fieldError) => fieldError.field === 'currency'),
      ).toBe(true);
    });

    it('creates a one-off schedule as monthly with a single occurrence when "One time" is chosen', async () => {
      const employmentId = generateUniqueEmploymentId();
      const { year, month, day } = getYearMonthDate(new Date());
      const startDate = `${year}-${month}-${day}`;
      let createRequestBody: Record<string, unknown> | undefined;

      server.use(
        http.get(`*/v1/employments/${employmentId}`, () => {
          return HttpResponse.json({
            ...mockContractorEmploymentResponse,
            data: {
              ...mockContractorEmploymentResponse.data,
              employment: {
                ...mockContractorEmploymentResponse.data.employment,
                id: employmentId,
                status: 'created',
              },
            },
          });
        }),
        http.post('*/v1/contractor-invoice-schedules', async ({ request }) => {
          createRequestBody = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json({ data: createRequestBody });
        }),
      );

      await goToFilledCreateInvoiceSchedule(employmentId, {
        periodicity: 'one_time',
        startDate,
      });

      expect(
        screen.queryByLabelText(/Number of occurrences/i),
      ).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /continue/i }));

      await screen.findByText('Step: Review');

      expect(createRequestBody).toEqual({
        contractor_invoice_schedules: [
          {
            employment_id: employmentId,
            currency: 'EUR',
            periodicity: 'monthly',
            nr_occurrences: 1,
            start_date: startDate,
            number: '1234',
            note: 'Test notes',
            items: [{ description: 'Salary', amount: 250000 }],
          },
        ],
      });
    });
  });
});
