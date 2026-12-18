import {
  fireEvent,
  screen,
  waitFor,
  waitForElementToBeRemoved,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { getYearMonthDate } from '@/src/common/dates';
import {
  basicInformationSchemaV1Portugal,
  contractDetailsSchemaV1Portugal,
  contractDetailsSchemaV1SouthKorea,
  employmentCreatedResponse,
  employmentDefaultResponse,
  employmentSouthKoreaResponse,
  employmentUpdatedResponse,
  inviteResponse,
} from '@/src/flows/Onboarding/tests/fixtures';
import {
  fillBasicInformation,
  generateUniqueEmploymentId,
} from '@/src/flows/Onboarding/tests/helpers';
import {
  createEmploymentResponse,
  renderOnboardingFlow,
  STEP_TITLES,
} from '@/src/flows/Onboarding/tests/testHarness';
import { OnboardingRenderProps } from '@/src/flows/Onboarding/types';
import { NormalizedFieldError } from '@/src/lib/mutations';
import { server } from '@/src/tests/server';
import {
  assertRadioValue,
  fillRadio,
  fillSelect,
  queryClient,
} from '@/src/tests/testHelpers';

describe('OnboardingFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryClient.clear();

    server.use(
      http.get('*/v1/countries/*/employment_basic_information*', () => {
        return HttpResponse.json(basicInformationSchemaV1Portugal);
      }),
      http.get('*/v1/countries/PRT/contract_details*', () => {
        return HttpResponse.json(contractDetailsSchemaV1Portugal);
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

  it('should skip rendering the select country step when skip steps is provided', async () => {
    renderOnboardingFlow({
      employmentId: generateUniqueEmploymentId(),
      skipSteps: ['select_country'],
    });

    await screen.findByText(/Step: Basic Information/i);

    await waitFor(() => {
      expect(screen.getByLabelText(/Personal email/i)).toHaveValue(
        employmentDefaultResponse.data.employment.personal_email,
      );
    });

    const nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();

    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    const backButton = await screen.findByText(/Back/i);
    expect(backButton).toBeInTheDocument();

    backButton.click();

    await screen.findByText(/Step: Basic Information/i);

    await waitFor(() => {
      expect(screen.getByLabelText(/Personal email/i)).toHaveValue(
        employmentDefaultResponse.data.employment.personal_email,
      );
    });
  });

  it('should show required field error when submitting select country step without selecting a country', async () => {
    renderOnboardingFlow();

    await screen.findByText(/Step: Select Country/i);

    // Try to submit without selecting a country
    const nextButton = screen.getByText(/Continue/i);
    nextButton.click();

    // Wait for the validation error to appear
    await waitFor(() => {
      expect(screen.getByText(/required/i)).toBeInTheDocument();
    });

    // Verify we're still on the select country step
    expect(screen.getByText(/Step: Select Country/i)).toBeInTheDocument();
  });

  it('should still offer the countries after a failed select country submission', async () => {
    renderOnboardingFlow();

    await screen.findByText(/Step: Select Country/i);

    screen.getByText(/Continue/i).click();

    await waitFor(() => {
      expect(screen.getByText(/required/i)).toBeInTheDocument();
    });

    await fillCountry('PRT');
  });

  it('should select a country and advance to the next step', async () => {
    renderOnboardingFlow();
    await fillCountry('PRT');
  });

  it('should render the seniority_date field when the user selects yes in the radio button', async () => {
    renderOnboardingFlow();

    await fillCountry('PRT');

    await fillRadio('Does the employee have a seniority date?', 'Yes');

    await waitFor(() => {
      expect(screen.getByTestId('seniority_date')).toBeInTheDocument();
    });
  });

  it('should call POST /employments when country is changed and basic information is resubmitted', async () => {
    const postSpy = vi.fn();

    server.use(
      http.post('*/v1/employments', async ({ request }) => {
        const requestBody = await request.json();
        postSpy(requestBody);
        return HttpResponse.json(employmentCreatedResponse);
      }),
    );

    renderOnboardingFlow();

    // Wait for select country step
    await fillCountry('PRT');

    await fillBasicInformation({
      fullName: 'John Doe Portugal',
      personalEmail: 'john.portugal@example.com',
      workEmail: 'john.portugal@remote.com',
      jobTitle: 'Software Engineer',
    });

    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledTimes(1);
    });
    expect(postSpy.mock.calls[0][0]).toMatchObject({
      country_code: 'PRT',
      type: 'employee',
    });

    let backButton = await screen.findByRole('button', { name: 'Back' });
    backButton.click();
    await screen.findByText(/Step: Basic Information/i);

    backButton = await screen.findByRole('button', { name: 'Back' });
    backButton.click();
    await screen.findByText(/Step: Select Country/i);

    await fillCountry('ESP');

    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    // Verify second POST was called with Spain
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledTimes(2);
    });
    expect(postSpy.mock.calls[1][0]).toMatchObject({
      country_code: 'ESP',
      type: 'employee',
    });
  });

  it('should fill the first step, go to the second step and go back to the first step', async () => {
    renderOnboardingFlow({
      employmentId: generateUniqueEmploymentId(),
      skipSteps: ['select_country'],
    });
    await screen.findByText(/Step: Basic Information/i);

    await waitFor(() => {
      expect(screen.getByLabelText(/Personal email/i)).toHaveValue(
        employmentDefaultResponse.data.employment.personal_email,
      );
    });

    const nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();

    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    const backButton = await screen.findByText(/Back/i);
    expect(backButton).toBeInTheDocument();

    backButton.click();

    await screen.findByText(/Step: Basic Information/i);

    await waitFor(() => {
      expect(screen.getByLabelText(/Personal email/i)).toHaveValue(
        employmentDefaultResponse.data.employment.personal_email,
      );
    });
  });

  it('should submit the basic information step', async () => {
    const { mocks } = renderOnboardingFlow({
      employmentId: generateUniqueEmploymentId(),
      skipSteps: ['select_country'],
    });

    await screen.findByText(/Step: Basic Information/i);

    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    const nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();

    nextButton.click();

    await waitFor(() => {
      expect(mocks.onSubmit).toHaveBeenCalledTimes(1);
    });

    expect(mocks.onSubmit).toHaveBeenCalledWith({
      email: employmentDefaultResponse.data.employment.personal_email,
      has_seniority_date: 'no',
      job_title: employmentDefaultResponse.data.employment.job_title,
      tax_job_category:
        employmentDefaultResponse.data.employment.basic_information
          .tax_job_category,
      tax_servicing_countries:
        employmentDefaultResponse.data.employment.basic_information
          .tax_servicing_countries,
      name: employmentDefaultResponse.data.employment.basic_information.name,
      provisional_start_date:
        employmentDefaultResponse.data.employment.provisional_start_date,
      work_email: employmentDefaultResponse.data.employment.work_email,
    });

    await screen.findByText(/Step: Contract Details/i);
  });

  it('should retrieve the basic information step based on an employmentId', async () => {
    renderOnboardingFlow({
      employmentId: generateUniqueEmploymentId(),
    });

    await fillCountry('PRT');

    await waitFor(() => {
      expect(screen.getByLabelText(/Personal email/i)).toHaveValue(
        employmentDefaultResponse.data.employment.personal_email,
      );
    });
  });

  it('should call the update employment endpoint when the user submits the form and the employmentId is present', async () => {
    const { mocks } = renderOnboardingFlow({
      employmentId: generateUniqueEmploymentId(),
    });
    await fillCountry('PRT');

    await waitFor(() => {
      expect(screen.getByLabelText(/Personal email/i)).toHaveValue(
        employmentDefaultResponse.data.employment.personal_email,
      );
    });

    // First get the input element
    const personalEmailInput = screen.getByLabelText(/Personal email/i);

    // Clear the existing value
    fireEvent.change(personalEmailInput, { target: { value: '' } });
    fireEvent.change(personalEmailInput, {
      target: { value: 'gabriel.typed@example.com' },
    });

    const nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();

    nextButton.click();

    await waitFor(() => {
      expect(mocks.onSubmit).toHaveBeenCalledTimes(1);
    });

    expect(mocks.onSubmit).toHaveBeenCalledWith({
      email: 'gabriel.typed@example.com',
      has_seniority_date: 'no',
      job_title: employmentDefaultResponse.data.employment.job_title,
      name: employmentDefaultResponse.data.employment.basic_information.name,
      provisional_start_date:
        employmentDefaultResponse.data.employment.provisional_start_date,
      tax_job_category:
        employmentDefaultResponse.data.employment.basic_information
          .tax_job_category,
      tax_servicing_countries:
        employmentDefaultResponse.data.employment.basic_information
          .tax_servicing_countries,
      work_email: employmentDefaultResponse.data.employment.work_email,
    });

    await screen.findByText(/Step: Contract Details/i);
  });

  it('should fill the contract details step and go to the benefits step', async () => {
    const { mocks } = renderOnboardingFlow({
      employmentId: generateUniqueEmploymentId(),
    });

    await fillCountry('PRT');

    await waitFor(() => {
      expect(screen.getByLabelText(/Personal email/i)).toHaveValue(
        employmentDefaultResponse.data.employment.personal_email,
      );
    });

    let nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();

    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    await waitFor(() => {
      expect(screen.getByLabelText(/Role description/i)).toBeInTheDocument();
    });

    nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();
    nextButton.click();

    await waitFor(() => {
      expect(mocks.onSubmit).toHaveBeenCalledTimes(3);
    });

    // Get the second call to onSubmit (index 1)
    const contractDetailsSubmission = mocks.onSubmit.mock.calls[2][0];

    // Assert the contract details submission
    expect(contractDetailsSubmission).toEqual({
      annual_gross_salary: 2000000,
      annual_training_hours_ack: 'acknowledged',
      available_pto: 22,
      available_pto_type: 'unlimited',
      contract_duration_type: 'indefinite',
      equity_compensation: {
        offer_equity_compensation: 'no',
      },
      experience_level:
        'Level 2 - Entry Level - Employees who perform operational tasks with an average level of complexity. They perform their functions with limited autonomy',
      has_bonus: 'no',
      has_commissions: 'no',
      has_signing_bonus: 'no',
      probation_length_days: 40,
      role_description:
        employmentDefaultResponse.data.employment.contract_details
          .role_description,
      salary_installments_confirmation: 'acknowledged',
      work_address: {
        is_home_address: 'yes',
      },
      work_from_home_allowance_ack: 'acknowledged',
      work_hours_per_week: 40,
      work_schedule: 'full_time',
      working_hours_exemption: 'no',
    });

    // Verify we move to the next step (Benefits)
    await screen.findByText(/Step: Benefits/i);
  });

  it.each([
    {
      maximumWorkingHoursRegime: 'yes',
      allowanceInCents: 81257,
      allowanceLabel: '812.57',
    },
    {
      maximumWorkingHoursRegime: 'no',
      allowanceInCents: 29548,
      allowanceLabel: '295.48',
    },
  ])(
    'should submit the computed extended work hours allowance in cents (maximum_working_hours_regime: $maximumWorkingHoursRegime)',
    async ({ maximumWorkingHoursRegime, allowanceInCents, allowanceLabel }) => {
      // Served without x-rmt-meta, like PRT contract details v3, so the kit evaluates it with
      // the jsf v1 engine. The allowance is a forced money value computed from the salary.
      const { 'x-rmt-meta': _meta, ...schemaWithoutMeta } =
        contractDetailsSchemaV1Portugal.data;

      server.use(
        http.get('*/v1/countries/PRT/contract_details*', () => {
          return HttpResponse.json({ data: schemaWithoutMeta });
        }),
        http.get('*/v1/employments/:id', ({ params }) => {
          return HttpResponse.json(
            createEmploymentResponse({
              id: params.id,
              contract_details: {
                ...employmentDefaultResponse.data.employment.contract_details,
                annual_gross_salary: 7170377,
                working_hours_exemption: 'yes',
                maximum_working_hours_regime: maximumWorkingHoursRegime,
              },
            }),
          );
        }),
      );

      const { mocks } = renderOnboardingFlow({
        employmentId: generateUniqueEmploymentId(),
      });

      await fillCountry('PRT');

      await waitFor(() => {
        expect(screen.getByLabelText(/Personal email/i)).toBeInTheDocument();
      });

      screen.getByText(/Next Step/i).click();

      await screen.findByText(/Step: Contract Details/i);

      await screen.findByText(
        new RegExp(`additional ${allowanceLabel} EUR monthly`, 'i'),
      );

      screen.getByText(/Next Step/i).click();

      await waitFor(() => {
        expect(mocks.onSubmit).toHaveBeenCalledTimes(3);
      });

      expect(mocks.onSubmit.mock.calls[2][0]).toEqual(
        expect.objectContaining({
          annual_gross_salary: 7170377,
          working_hours_exemption: 'yes',
          maximum_working_hours_regime: maximumWorkingHoursRegime,
          working_hours_exemption_allowance: allowanceInCents,
        }),
      );

      await screen.findByText(/Step: Benefits/i);
    },
  );

  it('should show validation errors when submitting benefits step without selecting any benefits', async () => {
    server.use(
      http.get('*/v1/employments/*/benefit-offers', () => {
        return HttpResponse.json({
          data: [],
        });
      }),
    );
    const { mocks } = renderOnboardingFlow({
      employmentId: generateUniqueEmploymentId(),
    });

    await fillCountry('PRT');

    await waitFor(() => {
      expect(screen.getByLabelText(/Personal email/i)).toHaveValue(
        employmentDefaultResponse.data.employment.personal_email,
      );
    });

    let nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();

    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    await waitFor(() => {
      expect(screen.getByLabelText(/Role description/i)).toBeInTheDocument();
    });

    nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();
    nextButton.click();

    await waitFor(() => {
      expect(mocks.onSubmit).toHaveBeenCalledTimes(3);
    });

    // Verify we move to the next step (Benefits)
    await screen.findByText(/Step: Benefits/i);

    await waitFor(() => {
      // Wait for at least one benefit field to be rendered
      expect(screen.getByText(/Meal Benefit/i)).toBeInTheDocument();
    });

    nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();
    nextButton.click();

    await waitFor(() => {
      const errors = screen.getAllByText(/Please select at least one option/i);
      expect(errors).toHaveLength(3);
    });
  });

  it('should go to the third step and check that benefits are initalized correctly', async () => {
    const { mocks } = renderOnboardingFlow({
      employmentId: generateUniqueEmploymentId(),
    });

    await fillCountry('PRT');

    await waitFor(() => {
      expect(screen.getByLabelText(/Personal email/i)).toHaveValue(
        employmentDefaultResponse.data.employment.personal_email,
      );
    });

    let nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();

    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    await waitFor(() => {
      expect(screen.getByLabelText(/Role description/i)).toBeInTheDocument();
    });

    nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();
    nextButton.click();

    await screen.findByText(/Step: Benefits/i);

    await assertRadioValue(
      '0e0293ae-eec6-4d0e-9176-51c46eed435e.value',
      'Meal Card Standard 2025',
    );

    await assertRadioValue(
      'baa1ce1d-39ea-4eec-acf0-88fc8a357f54.value',
      'Basic Health Plan 2025',
    );

    await assertRadioValue(
      '072e0edb-bfca-46e8-a449-9eed5cbaba33.value',
      'Life Insurance 50K',
    );

    await fillRadio(
      '072e0edb-bfca-46e8-a449-9eed5cbaba33.value',
      "I don't want to offer this benefit.",
    );

    nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();
    nextButton.click();

    await waitFor(() => {
      expect(mocks.onSubmit).toHaveBeenCalledTimes(4);
    });

    const benefitsSubmission = mocks.onSubmit.mock.calls[3][0];

    // Assert the contract details submission
    expect(benefitsSubmission).toEqual({
      '072e0edb-bfca-46e8-a449-9eed5cbaba33': {
        filter: '73a134db-4743-4d81-a1ec-1887f2240c5c',
        value: 'no',
      },
      '0e0293ae-eec6-4d0e-9176-51c46eed435e': {
        value: '601d28b6-efde-4b8f-b9e2-e394792fc594',
      },
      'baa1ce1d-39ea-4eec-acf0-88fc8a357f54': {
        filter: '866c0615-a810-429b-b480-3a4f6ca6157d',
        value: '45e47ffd-e1d9-4c5f-b367-ad717c30801b',
      },
    });
  });

  it("should invite the employee when the user clicks on the 'Invite Employee' button", async () => {
    server.use(
      http.post('*/v1/employments/*/invite', () => {
        return HttpResponse.json(inviteResponse);
      }),
    );
    const { mocks } = renderOnboardingFlow({
      employmentId: generateUniqueEmploymentId(),
    });

    await fillCountry('PRT');

    let nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();

    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();
    nextButton.click();

    await screen.findByText(/Step: Benefits/i);

    nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();
    nextButton.click();

    await screen.findByText(/Step: Review/i);

    const inviteEmployeeButton = screen.getByText(/Invite Employee/i);
    expect(inviteEmployeeButton).toBeInTheDocument();

    inviteEmployeeButton.click();

    // it should be called
    await waitFor(() => {
      expect(mocks.onSuccess).toHaveBeenCalledTimes(4);
    });

    expect(mocks.onSuccess.mock.calls[3][0]).toEqual(inviteResponse);
  });

  it('should call POST when submitting basic information', async () => {
    const postSpy = vi.fn();

    server.use(
      http.post('*/v1/employments', () => {
        postSpy();
        return HttpResponse.json(employmentCreatedResponse);
      }),
    );

    renderOnboardingFlow({
      countryCode: 'PRT',
      skipSteps: ['select_country'],
    });

    await screen.findByText(/Step: Basic Information/i);

    // First submission
    await fillBasicInformation();
    const nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    // Verify POST was called
    expect(postSpy).toHaveBeenCalledTimes(1);
  });

  it('should call PATCH instead of POST when resubmitting basic information', async () => {
    const patchSpy = vi.fn();

    server.use(
      http.patch('*/v1/employments/*', () => {
        patchSpy();
        return HttpResponse.json(employmentUpdatedResponse);
      }),
    );

    renderOnboardingFlow({
      employmentId: generateUniqueEmploymentId(),
      skipSteps: ['select_country'],
    });

    await screen.findByText(/Step: Basic Information/i);

    const nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    // Verify PATCH was called instead of another POST
    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledTimes(1);
    });
  });

  it('stays on basic information without refetching the employment when the update fails', async () => {
    const employmentId = generateUniqueEmploymentId();
    const patchSpy = vi.fn();
    const getEmploymentSpy = vi.fn();

    server.use(
      http.get(`*/v1/employments/${employmentId}`, () => {
        getEmploymentSpy();
        return HttpResponse.json(employmentDefaultResponse);
      }),
      http.patch('*/v1/employments/*', () => {
        patchSpy();
        return HttpResponse.json(
          { errors: { job_title: ['is invalid'] } },
          { status: 422 },
        );
      }),
    );

    const { mocks } = renderOnboardingFlow({
      employmentId,
      skipSteps: ['select_country'],
    });

    await screen.findByText(/Step: Basic Information/i);
    const getCallsBeforeSubmit = getEmploymentSpy.mock.calls.length;

    screen.getByText(/Next Step/i).click();

    await waitFor(() => expect(mocks.onError).toHaveBeenCalledTimes(1));
    expect(patchSpy).toHaveBeenCalledTimes(1);
    expect(getEmploymentSpy).toHaveBeenCalledTimes(getCallsBeforeSubmit);
    expect(screen.getByText(/Step: Basic Information/i)).toBeInTheDocument();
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
          return HttpResponse.json(
            createEmploymentResponse({
              id: employmentId,
              status,
            }),
          );
        }),
      );

      renderOnboardingFlow({
        employmentId,
        skipSteps: ['select_country'],
      });

      // Should automatically go to review step instead of starting from select country
      await screen.findByText(/Step: Review/i);

      // Verify basic information data is displayed in the Review component
      expect(screen.getByText('name: Gabriel')).toBeInTheDocument();

      // Verify contract details data is displayed in the Review component
      expect(
        screen.getByText('annual_gross_salary: 20000'),
      ).toBeInTheDocument();
    },
  );

  it.each(['invited', 'created_awaiting_reserve', 'created_reserve_paid'])(
    'should automatically navigate to review step when employment status is %s and display employment data',
    async (status) => {
      const employmentId = generateUniqueEmploymentId();
      server.use(
        http.get(`*/v1/employments/${employmentId}`, () => {
          return HttpResponse.json(
            createEmploymentResponse({
              id: employmentId,
              status,
            }),
          );
        }),
      );

      renderOnboardingFlow({ employmentId });

      // Should automatically go to review step instead of starting from select country
      await screen.findByText(/Step: Review/i);

      // Verify basic information data is displayed in the Review component
      expect(screen.getByText('name: Gabriel')).toBeInTheDocument();

      // Verify contract details data is displayed in the Review component
      expect(
        screen.getByText('annual_gross_salary: 20000'),
      ).toBeInTheDocument();
    },
  );

  it('should automatically navigate to review step when freeze_employment_data is true in pre-onboarding requirement', async () => {
    const employmentId = generateUniqueEmploymentId();

    server.use(
      // Mock employment endpoint with 'created' status (editable status normally)
      http.get(`*/v1/employments/${employmentId}`, () => {
        return HttpResponse.json(
          createEmploymentResponse({
            id: employmentId,
            status: 'created',
          }),
        );
      }),

      // Mock pre-onboarding requirements with freeze_employment_data: true
      http.get(
        `*/v1/onboarding/employments/${employmentId}/pre-onboarding-requirements`,
        () => {
          return HttpResponse.json({
            data: [
              {
                name: 'Individual Labor Agreement',
                status: 'awaiting',
                type: 'document',
                description: 'Individual Labor Agreement required',
                slug: '5e39159e-96ef-40ea-82bc-b054917fc82f',
                depends_on_requirement: null,
                freeze_employment_data: true,
                redlining_help_email: null,
                supports_redlining: false,
              },
            ],
          });
        },
      ),
    );

    renderOnboardingFlow({
      employmentId,
      skipSteps: ['select_country'],
      options: {
        features: ['pre_onboarding_requirements'],
      },
    });

    // Should automatically go to review step due to freeze_employment_data: true
    await screen.findByText(/Step: Review/i);

    // Verify basic information data is displayed in the Review component
    expect(screen.getByText('name: Gabriel')).toBeInTheDocument();

    // Verify contract details data is displayed in the Review component
    expect(screen.getByText('annual_gross_salary: 20000')).toBeInTheDocument();
  });

  it('should not show intermediate steps when automatically navigating to review (no flickering)', async () => {
    const renderSequence: Array<{ isLoading: boolean; step?: string }> = [];
    const employmentId = generateUniqueEmploymentId(); // Use a fixed ID for consistency
    server.use(
      http.get(`*/v1/employments/${employmentId}`, () => {
        return HttpResponse.json(
          createEmploymentResponse({
            id: employmentId,
            status: 'invited',
          }),
        );
      }),
    );

    renderOnboardingFlow({
      employmentId,
      skipSteps: ['select_country'],
      onRender: ({ onboardingBag }) => {
        if (!onboardingBag.isLoading) {
          renderSequence.push({
            isLoading: false,
            step: STEP_TITLES[onboardingBag.stepState.currentStep.name],
          });
        }
      },
    });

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

  it('should open a job_title_review employment read-only on the review step with invite disabled', async () => {
    const employmentId = generateUniqueEmploymentId();
    server.use(
      http.get(`*/v1/employments/${employmentId}`, () => {
        return HttpResponse.json(
          createEmploymentResponse({
            id: employmentId,
            status: 'job_title_review',
          }),
        );
      }),
    );

    const { getBag } = renderOnboardingFlow({
      employmentId,
      skipSteps: ['select_country'],
    });

    await screen.findByText(/Step: Review/i);

    expect(getBag()?.isEmploymentReadOnly).toBe(true);
    expect(getBag()?.canInvite).toBe(false);
  });

  it('should open an eligibility_check employment on the review step while still allowing edits', async () => {
    const user = userEvent.setup();
    const employmentId = generateUniqueEmploymentId();
    server.use(
      http.get(`*/v1/employments/${employmentId}`, () => {
        return HttpResponse.json(
          createEmploymentResponse({
            id: employmentId,
            status: 'eligibility_check',
          }),
        );
      }),
    );

    const { getBag } = renderOnboardingFlow({
      employmentId,
      skipSteps: ['select_country'],
      extraControls: ({ onboardingBag }) => (
        <button
          type='button'
          onClick={() => onboardingBag.goTo('basic_information')}
        >
          Edit Basic Information
        </button>
      ),
    });

    await screen.findByText(/Step: Review/i);

    expect(getBag()?.isEmploymentReadOnly).toBe(false);
    expect(screen.getByText('name: Gabriel')).toBeInTheDocument();
    expect(screen.getByText('annual_gross_salary: 20000')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Edit Basic Information' }),
    );

    await screen.findByText(/Step: Basic Information/i);
    expect(getBag()?.stepState.currentStep.name).toBe('basic_information');
    expect(getBag()?.isEmploymentReadOnly).toBe(false);
    expect(screen.getByLabelText(/full name/i)).toHaveValue('Gabriel');
    expect(screen.getByLabelText(/personal email/i)).toHaveValue(
      'john.doe@example.com',
    );
  });

  it('should allow editing after reaching review normally and then transitioning to eligibility_check', async () => {
    const user = userEvent.setup();
    const employmentId = generateUniqueEmploymentId();
    let status: 'created' | 'eligibility_check' = 'created';
    server.use(
      http.get(`*/v1/employments/${employmentId}`, () => {
        return HttpResponse.json(
          createEmploymentResponse({
            id: employmentId,
            status,
          }),
        );
      }),
    );

    const { getBag } = renderOnboardingFlow({
      employmentId,
      skipSteps: ['select_country'],
      extraControls: ({ onboardingBag }) => (
        <>
          <button type='button' onClick={() => onboardingBag.goTo('review')}>
            Go to Review
          </button>
          <button
            type='button'
            onClick={() => onboardingBag.goTo('basic_information')}
          >
            Edit Basic Information
          </button>
        </>
      ),
    });

    await screen.findByText(/Step: Basic Information/i);

    await user.click(screen.getByRole('button', { name: 'Go to Review' }));
    await screen.findByText(/Step: Review/i);

    status = 'eligibility_check';
    await getBag()?.refetchEmployment();

    await user.click(
      screen.getByRole('button', { name: 'Edit Basic Information' }),
    );

    await screen.findByText(/Step: Basic Information/i);
    expect(getBag()?.stepState.currentStep.name).toBe('basic_information');
    expect(getBag()?.isEmploymentReadOnly).toBe(false);
  });

  it('should stop loading when a schema request fails for an eligibility_check employment', async () => {
    const employmentId = generateUniqueEmploymentId();
    server.use(
      http.get(`*/v1/employments/${employmentId}`, () => {
        return HttpResponse.json(
          createEmploymentResponse({
            id: employmentId,
            status: 'eligibility_check',
          }),
        );
      }),
      http.get('*/v1/countries/:countryCode/contract_details', () => {
        return HttpResponse.json(
          { error: 'Internal Server Error' },
          { status: 500 },
        );
      }),
    );

    const { getBag } = renderOnboardingFlow({
      employmentId,
      skipSteps: ['select_country'],
    });

    await screen.findByText(/Step: Basic Information/i);
    expect(getBag()?.isLoading).toBe(false);
  });

  it('should open on review when a schema response succeeds with no fields for an eligibility_check employment', async () => {
    const employmentId = generateUniqueEmploymentId();
    server.use(
      http.get(`*/v1/employments/${employmentId}`, () => {
        return HttpResponse.json(
          createEmploymentResponse({
            id: employmentId,
            status: 'eligibility_check',
          }),
        );
      }),
      http.get('*/v1/countries/:countryCode/contract_details', () => {
        return HttpResponse.json({
          data: {
            type: 'object',
            properties: {},
          },
        });
      }),
    );

    const { getBag } = renderOnboardingFlow({
      employmentId,
      skipSteps: ['select_country'],
    });

    await screen.findByText(/Step: Review/i);
    expect(getBag()?.isLoading).toBe(false);
    expect(getBag()?.isEmploymentReadOnly).toBe(false);
  });

  it('should override field labels using jsfModify options', async () => {
    const customSigningBonusLabel = 'Custom Signing Bonus Label';

    renderOnboardingFlow({
      employmentId: generateUniqueEmploymentId(),
      skipSteps: ['select_country'],
      options: {
        jsfModify: {
          contract_details: {
            fields: {
              has_signing_bonus: {
                title: customSigningBonusLabel,
              },
            },
          },
        },
      },
    });

    // Wait for loading to finish and form to be ready
    await screen.findByText(/Step: Basic Information/i);

    const nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();

    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    // Verify that the custom label is displayed
    const signingBonusLabel = screen.getByText(customSigningBonusLabel);
    expect(signingBonusLabel).toBeInTheDocument();
  });

  it('should override annual gross salary field labels and conversion properties', async () => {
    const customFieldLabel = 'Test label';
    const customConversionLabel = 'Annual Gross Salary Conversion';
    const customConversionDescription =
      'This is the conversion of your annual gross salary to the desired currency.';

    renderOnboardingFlow({
      employmentId: generateUniqueEmploymentId(),
      skipSteps: ['select_country'],
      options: {
        jsfModify: {
          contract_details: {
            fields: {
              annual_gross_salary: {
                title: customFieldLabel,
                presentation: {
                  annual_gross_salary_conversion_properties: {
                    label: customConversionLabel,
                    description: customConversionDescription,
                  },
                },
              },
            },
          },
        },
      },
    });

    // Wait for loading to finish and form to be ready
    await screen.findByText(/Step: Basic Information/i);

    const nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();

    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    // Verify the custom field label is displayed
    const annualGrossSalaryField = screen.getByLabelText(customFieldLabel);
    expect(annualGrossSalaryField).toBeInTheDocument();

    // Wait for and find the toggle button
    const toggleButton = await waitFor(() =>
      screen.getByRole('button', { name: /Show USD conversion/i }),
    );
    expect(toggleButton).toBeInTheDocument();
    fireEvent.click(toggleButton);

    // Wait for and verify the custom conversion label and description are displayed
    const conversionLabel = await waitFor(() =>
      screen.getByText(customConversionLabel),
    );
    const conversionDescription = await waitFor(() =>
      screen.getByText(customConversionDescription),
    );

    expect(conversionLabel).toBeInTheDocument();
    expect(conversionDescription).toBeInTheDocument();
  });

  it('should override the name field label in basic_information using jsfModify', async () => {
    const customNameLabel = 'Custom Full Name Label';

    renderOnboardingFlow({
      employmentId: generateUniqueEmploymentId(),
      skipSteps: ['select_country'],
      options: {
        jsfModify: {
          basic_information: {
            fields: {
              name: {
                title: customNameLabel,
              },
            },
          },
        },
      },
    });

    // Wait for loading to finish and form to be ready
    await screen.findByText(/Step: Basic Information/i);

    // Verify that the custom label is displayed
    const nameLabel = screen.getByLabelText(customNameLabel);
    expect(nameLabel).toBeInTheDocument();
  });

  it('should handle 422 validation errors with field errors when creating employment', async () => {
    // Mock the POST endpoint to return a 422 error with field errors
    server.use(
      http.post('*/v1/employments', () => {
        return HttpResponse.json(
          {
            errors: {
              provisional_start_date: ['cannot be in a holiday'],
              email: ['has already been taken'],
            },
          },
          { status: 422 },
        );
      }),
    );

    const { mocks } = renderOnboardingFlow({
      countryCode: 'PRT',
      skipSteps: ['select_country'],
    });

    await screen.findByText(/Step: Basic Information/i);

    const currentDate = getYearMonthDate(new Date());

    // Fill in the form with data that will trigger the 422 error
    await fillBasicInformation({
      fullName: 'John Doe',
      personalEmail: 'existing@email.com', // This will trigger "has already been taken"
      workEmail: 'john.doe@remote.com',
      jobTitle: 'Software Engineer',
      provisionalStartDate: `${currentDate.year}-${currentDate.month}-${currentDate.day}`, // This will trigger "cannot be in a holiday"
      hasSeniorityDate: 'No',
    });

    const nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();

    nextButton.click();

    // Wait for the error to be called
    await waitFor(() => {
      expect(mocks.onError).toHaveBeenCalledTimes(1);
    });

    // Get the error call arguments
    const errorCall = mocks.onError.mock.calls[0][0];

    // Verify the error structure
    expect(errorCall.error).toBeInstanceOf(Error);
    expect(errorCall.rawError).toEqual({
      errors: {
        provisional_start_date: ['cannot be in a holiday'],
        email: ['has already been taken'],
      },
    });
    expect(errorCall.fieldErrors.length).toBe(2);

    // Verify the field errors are normalized with user-friendly labels
    const provisionalStartDateError = errorCall.fieldErrors.find(
      (error: NormalizedFieldError) => error.field === 'provisional_start_date',
    );
    const personalEmailError = errorCall.fieldErrors.find(
      (error: NormalizedFieldError) => error.field === 'email',
    );

    expect(provisionalStartDateError.messages).toEqual([
      'cannot be in a holiday',
    ]);
    expect(provisionalStartDateError.userFriendlyLabel).toBe(
      'Provisional start date',
    );

    expect(personalEmailError).toBeDefined();
    expect(personalEmailError.messages).toEqual(['has already been taken']);
    expect(personalEmailError.userFriendlyLabel).toBe('Personal email');

    // Verify we stay on the same step (don't advance)
    await screen.findByText(/Step: Basic Information/i);
  });

  it('should handle 422 validation errors with field errors when updating employment in contract details step', async () => {
    const user = userEvent.setup();
    let patchCallCount = 0;
    const uniqueEmploymentId = generateUniqueEmploymentId();

    // Mock the PATCH endpoint to return success first, then 422 error
    server.use(
      http.get(`*/v1/employments/${uniqueEmploymentId}`, () => {
        return HttpResponse.json(
          createEmploymentResponse({
            id: uniqueEmploymentId,
            status: 'created',
          }),
        );
      }),
      http.patch('*/v1/employments/*', () => {
        patchCallCount++;

        if (patchCallCount === 1) {
          // First call - return success
          return HttpResponse.json(employmentUpdatedResponse);
        } else {
          // Second call - return 422 error
          return HttpResponse.json(
            {
              errors: {
                annual_gross_salary: ['must be greater than 0'],
              },
            },
            { status: 422 },
          );
        }
      }),
    );

    const { mocks } = renderOnboardingFlow({
      employmentId: uniqueEmploymentId,
      skipSteps: ['select_country'],
      options: {
        jsfModify: {
          contract_details: {
            fields: {
              annual_gross_salary: {
                title: 'Test Label',
              },
            },
          },
        },
      },
    });

    // Wait for the basic information step to load
    await screen.findByText(/Step: Basic Information/i);

    // Navigate to contract details step
    let nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();
    nextButton.click();

    // Wait for contract details step to load
    await screen.findByText(/Step: Contract Details/i);

    // Wait for the form to be populated with existing data
    await waitFor(() => {
      expect(screen.getByLabelText(/Role description/i)).toBeInTheDocument();
    });

    // Modify annual gross salary to trigger the error
    const annualGrossSalaryInput = screen.getByLabelText(/Test Label/i);

    await user.type(annualGrossSalaryInput, '100000');

    nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();

    nextButton.click();

    // Wait for the error to be called
    await waitFor(() => {
      expect(mocks.onError).toHaveBeenCalledTimes(1);
    });

    // Get the error call arguments
    const errorCall = mocks.onError.mock.calls[0][0];

    // Verify the error structure
    expect(errorCall.error).toBeInstanceOf(Error);
    expect(errorCall.rawError).toEqual({
      errors: {
        annual_gross_salary: ['must be greater than 0'],
      },
    });

    // Verify the field errors are normalized with user-friendly labels
    const annualGrossSalaryError = errorCall.fieldErrors.find(
      (error: NormalizedFieldError) => error.field === 'annual_gross_salary',
    );

    expect(annualGrossSalaryError).toBeDefined();
    expect(annualGrossSalaryError.messages).toEqual(['must be greater than 0']);
    expect(annualGrossSalaryError.userFriendlyLabel).toBe('Test Label');

    // Verify we stay on the same step (don't advance)
    await screen.findByText(/Step: Contract Details/i);
  });

  it('should handle 422 validation errors with field errors when updating benefits', async () => {
    const uniqueEmploymentId = generateUniqueEmploymentId();

    // Mock the employment endpoint to return data with a non-readonly status
    server.use(
      http.get(`*/v1/employments/${uniqueEmploymentId}`, () => {
        return HttpResponse.json(
          createEmploymentResponse({
            id: uniqueEmploymentId,
            status: 'created',
          }),
        );
      }),
      // Mock the PUT endpoint to return success first, then 422 error
      http.put('*/v1/employments/*/benefit-offers', () => {
        return HttpResponse.json(
          {
            errors: {
              '0e0293ae-eec6-4d0e-9176-51c46eed435e': [
                'Invalid meal benefit selection',
              ],
              'baa1ce1d-39ea-4eec-acf0-88fc8a357f54': [
                'Health insurance not available for this region',
              ],
            },
          },
          { status: 422 },
        );
      }),
    );

    const { mocks } = renderOnboardingFlow({
      employmentId: uniqueEmploymentId,
      skipSteps: ['select_country'],
    });

    // Wait for the basic information step to load
    await screen.findByText(/Step: Basic Information/i);

    // Navigate to contract details step
    let nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();
    nextButton.click();

    // Wait for contract details step to load
    await screen.findByText(/Step: Contract Details/i);

    // Wait for the form to be populated with existing data
    await waitFor(() => {
      expect(screen.getByLabelText(/Role description/i)).toBeInTheDocument();
    });

    // Submit contract details to move to benefits step
    nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();
    nextButton.click();

    // Wait for benefits step to load
    await screen.findByText(/Step: Benefits/i);

    nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();

    nextButton.click();

    // Wait for the error to be called
    await waitFor(() => {
      expect(mocks.onError).toHaveBeenCalledTimes(1);
    });

    // Get the error call arguments
    const errorCall = mocks.onError.mock.calls[0][0];

    // Verify the error structure
    expect(errorCall.error).toBeInstanceOf(Error);
    expect(errorCall.rawError).toEqual({
      errors: {
        '0e0293ae-eec6-4d0e-9176-51c46eed435e': [
          'Invalid meal benefit selection',
        ],
        'baa1ce1d-39ea-4eec-acf0-88fc8a357f54': [
          'Health insurance not available for this region',
        ],
      },
    });

    // Verify the field errors are normalized with user-friendly labels
    const mealBenefitError = errorCall.fieldErrors.find(
      (error: NormalizedFieldError) =>
        error.field === '0e0293ae-eec6-4d0e-9176-51c46eed435e',
    );
    const healthInsuranceError = errorCall.fieldErrors.find(
      (error: NormalizedFieldError) =>
        error.field === 'baa1ce1d-39ea-4eec-acf0-88fc8a357f54',
    );

    expect(mealBenefitError).toBeDefined();
    expect(mealBenefitError.messages).toEqual([
      'Invalid meal benefit selection',
    ]);
    expect(mealBenefitError.userFriendlyLabel).toBe('Meal Benefit');

    expect(healthInsuranceError).toBeDefined();
    expect(healthInsuranceError.messages).toEqual([
      'Health insurance not available for this region',
    ]);
    expect(healthInsuranceError.userFriendlyLabel).toBe(
      'Health Insurance 2025',
    );

    // Verify we stay on the same step (don't advance)
    await screen.findByText(/Step: Benefits/i);
  });

  it('should send external_id when creating employment for the first time', async () => {
    const postSpy = vi.fn();
    const testExternalId = 'test-external-id-123';

    server.use(
      http.post('*/v1/employments', async ({ request }) => {
        const requestBody = await request.json();
        postSpy(requestBody);
        return HttpResponse.json(employmentCreatedResponse);
      }),
    );

    renderOnboardingFlow({
      countryCode: 'PRT',
      skipSteps: ['select_country'],
      externalId: testExternalId,
    });

    await screen.findByText(/Step: Basic Information/i);

    // Fill basic information and submit
    await fillBasicInformation();
    const nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    // Verify POST was called with external_id
    expect(postSpy).toHaveBeenCalledTimes(1);
    const requestPayload = postSpy.mock.calls[0][0];

    expect(requestPayload).toMatchObject({
      basic_information: expect.any(Object),
      type: 'employee',
      country_code: 'PRT',
      external_id: testExternalId,
    });
  });

  it('should send external_id when updating employment in basic information step', async () => {
    const patchSpy = vi.fn();
    const testExternalId = 'test-external-id-456';
    const uniqueEmploymentId = generateUniqueEmploymentId();

    server.use(
      http.get(`*/v1/employments/${uniqueEmploymentId}`, () => {
        return HttpResponse.json(
          createEmploymentResponse({
            id: uniqueEmploymentId,
            status: 'created',
          }),
        );
      }),
      http.patch('*/v1/employments/*', async ({ request }) => {
        const requestBody = await request.json();
        patchSpy(requestBody);
        return HttpResponse.json(employmentUpdatedResponse);
      }),
    );

    renderOnboardingFlow({
      employmentId: uniqueEmploymentId,
      skipSteps: ['select_country'],
      externalId: testExternalId,
    });

    await screen.findByText(/Step: Basic Information/i);

    // Modify a field and submit to trigger update
    const personalEmailInput = screen.getByLabelText(/Personal email/i);
    fireEvent.change(personalEmailInput, { target: { value: '' } });
    fireEvent.change(personalEmailInput, {
      target: { value: 'updated@email.com' },
    });

    const nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    // Verify PATCH was called with external_id
    expect(patchSpy).toHaveBeenCalledTimes(1);
    const requestPayload = patchSpy.mock.calls[0][0];

    expect(requestPayload).toMatchObject({
      basic_information: expect.any(Object),
      pricing_plan_details: {
        frequency: 'monthly',
      },
      external_id: testExternalId, // ✅ Verify external_id is sent
    });
  });

  it('should send external_id when updating employment in contract details step', async () => {
    const patchSpy = vi.fn();
    const testExternalId = 'test-external-id-789';
    const uniqueEmploymentId = generateUniqueEmploymentId();
    let patchCallCount = 0;

    server.use(
      http.get(`*/v1/employments/${uniqueEmploymentId}`, () => {
        return HttpResponse.json(
          createEmploymentResponse({
            id: uniqueEmploymentId,
            status: 'created',
          }),
        );
      }),
      http.patch('*/v1/employments/*', async ({ request }) => {
        const requestBody = await request.json();
        patchCallCount++;

        // Only spy on the contract details call (second PATCH)
        if (patchCallCount === 2) {
          patchSpy(requestBody);
        }

        return HttpResponse.json(employmentUpdatedResponse);
      }),
    );

    renderOnboardingFlow({
      employmentId: uniqueEmploymentId,
      skipSteps: ['select_country'],
      externalId: testExternalId,
    });

    await screen.findByText(/Step: Basic Information/i);

    // Navigate to contract details step
    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    // Wait for the form to be populated
    await waitFor(() => {
      expect(screen.getByLabelText(/Role description/i)).toBeInTheDocument();
    });

    // Submit contract details
    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Benefits/i);

    // Verify PATCH was called with external_id for contract details
    expect(patchSpy).toHaveBeenCalledTimes(1);
    const requestPayload = patchSpy.mock.calls[0][0];

    expect(requestPayload).toMatchObject({
      contract_details: expect.any(Object),
      pricing_plan_details: {
        frequency: 'monthly',
      },
      external_id: testExternalId,
    });
  });

  it('should send partner_external_id when creating employment for the first time', async () => {
    const postSpy = vi.fn();
    const testPartnerExternalId = 'test-partner-external-id-123';

    server.use(
      http.post('*/v1/employments', async ({ request }) => {
        const requestBody = await request.json();
        postSpy(requestBody);
        return HttpResponse.json(employmentCreatedResponse);
      }),
    );

    renderOnboardingFlow({
      countryCode: 'PRT',
      skipSteps: ['select_country'],
      partnerExternalId: testPartnerExternalId,
    });

    await screen.findByText(/Step: Basic Information/i);

    // Fill basic information and submit
    await fillBasicInformation();
    const nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    // Verify POST was called with partner_external_id
    expect(postSpy).toHaveBeenCalledTimes(1);
    const requestPayload = postSpy.mock.calls[0][0];

    expect(requestPayload).toMatchObject({
      basic_information: expect.any(Object),
      type: 'employee',
      country_code: 'PRT',
      partner_external_id: testPartnerExternalId,
    });
  });

  it('should send partner_external_id when updating employment in basic information step', async () => {
    const patchSpy = vi.fn();
    const testPartnerExternalId = 'test-partner-external-id-456';
    const uniqueEmploymentId = generateUniqueEmploymentId();

    server.use(
      http.get(`*/v1/employments/${uniqueEmploymentId}`, () => {
        return HttpResponse.json(
          createEmploymentResponse({
            id: uniqueEmploymentId,
            status: 'created',
          }),
        );
      }),
      http.patch('*/v1/employments/*', async ({ request }) => {
        const requestBody = await request.json();
        patchSpy(requestBody);
        return HttpResponse.json(employmentUpdatedResponse);
      }),
    );

    renderOnboardingFlow({
      employmentId: uniqueEmploymentId,
      skipSteps: ['select_country'],
      partnerExternalId: testPartnerExternalId,
    });

    await screen.findByText(/Step: Basic Information/i);

    // Modify a field and submit to trigger update
    const personalEmailInput = screen.getByLabelText(/Personal email/i);
    fireEvent.change(personalEmailInput, { target: { value: '' } });
    fireEvent.change(personalEmailInput, {
      target: { value: 'updated@email.com' },
    });

    const nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    // Verify PATCH was called with partner_external_id
    expect(patchSpy).toHaveBeenCalledTimes(1);
    const requestPayload = patchSpy.mock.calls[0][0];

    expect(requestPayload).toMatchObject({
      basic_information: expect.any(Object),
      pricing_plan_details: {
        frequency: 'monthly',
      },
      partner_external_id: testPartnerExternalId, // ✅ Verify partner_external_id is sent
    });
  });

  it('should send partner_external_id when updating employment in contract details step', async () => {
    const patchSpy = vi.fn();
    const testPartnerExternalId = 'test-partner-external-id-789';
    const uniqueEmploymentId = generateUniqueEmploymentId();
    let patchCallCount = 0;

    server.use(
      http.get(`*/v1/employments/${uniqueEmploymentId}`, () => {
        return HttpResponse.json(
          createEmploymentResponse({
            id: uniqueEmploymentId,
            status: 'created',
          }),
        );
      }),
      http.patch('*/v1/employments/*', async ({ request }) => {
        const requestBody = await request.json();
        patchCallCount++;

        // Only spy on the contract details call (second PATCH)
        if (patchCallCount === 2) {
          patchSpy(requestBody);
        }

        return HttpResponse.json(employmentUpdatedResponse);
      }),
    );

    renderOnboardingFlow({
      employmentId: uniqueEmploymentId,
      skipSteps: ['select_country'],
      partnerExternalId: testPartnerExternalId,
    });

    await screen.findByText(/Step: Basic Information/i);

    // Navigate to contract details step
    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    // Wait for the form to be populated
    await waitFor(() => {
      expect(screen.getByLabelText(/Role description/i)).toBeInTheDocument();
    });

    // Submit contract details
    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Benefits/i);

    // Verify PATCH was called with partner_external_id for contract details
    expect(patchSpy).toHaveBeenCalledTimes(1);
    const requestPayload = patchSpy.mock.calls[0][0];

    expect(requestPayload).toMatchObject({
      contract_details: expect.any(Object),
      pricing_plan_details: {
        frequency: 'monthly',
      },
      partner_external_id: testPartnerExternalId,
    });
  });

  it('should properly set initialValues in the form fields', async () => {
    const initialValues = {
      name: 'John Doe',
      email: 'john.doe@example.com',
      work_email: 'john.doe@remote.com',
      job_title: 'Software Engineer',
      tax_servicing_countries: ['Bahrain'],
      tax_job_category: 'legal',
      has_seniority_date: 'no',
      provisional_start_date: '2025-08-27',
      annual_gross_salary: 4000000,
      department: {
        id: '4b771740-2db0-4e7d-a32f-78afd42c2b3a',
      },
      manager: {
        id: 'a8a99466-a159-4bef-a9e1-0cb6939542e1',
      },
    };

    server.use(
      http.get('*/v1/employments/:id', ({ params }) => {
        const employmentId = params?.id;

        if (!employmentId) {
          return HttpResponse.json(
            { error: 'Employment not found' },
            { status: 404 },
          );
        }

        return HttpResponse.json(
          createEmploymentResponse({
            id: employmentId,
            contract_details: null,
          }),
        );
      }),
    );

    renderOnboardingFlow({
      skipSteps: ['select_country'],
      countryCode: 'PRT',
      initialValues,
    });

    // Wait for the basic information step to load
    await screen.findByText(/Step: Basic Information/i);

    await waitFor(() => {
      expect(screen.getByDisplayValue('John Doe')).toBeInTheDocument();
    });

    // Navigate to contract details
    const nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    // Check annual gross salary (converted from cents)
    await waitFor(() => {
      const salaryInput = screen.getByDisplayValue('40000');
      expect(salaryInput).toBeInTheDocument();
    });
  });

  it('should load employment server data and not override with initialValues when employmentId is provided', async () => {
    const uniqueEmploymentId = generateUniqueEmploymentId();

    // Mock server response with existing employment data
    server.use(
      http.get(`*/v1/employments/${uniqueEmploymentId}`, () => {
        return HttpResponse.json(
          createEmploymentResponse({
            id: uniqueEmploymentId,
            status: 'created',
          }),
        );
      }),
    );

    // Initial values that only include some fields (missing email)
    const initialValues = {
      name: 'John Doe',
      work_email: 'john.doe@remote.com',
      job_title: 'Software Engineer',
      tax_servicing_countries: ['Bahrain'],
      tax_job_category: 'legal',
      has_seniority_date: 'no',
      provisional_start_date: '2025-08-27',
      annual_gross_salary: 4000000,
      department: {
        id: '4b771740-2db0-4e7d-a32f-78afd42c2b3a',
      },
      manager: {
        id: 'a8a99466-a159-4bef-a9e1-0cb6939542e1',
      },
    };

    renderOnboardingFlow({
      employmentId: uniqueEmploymentId,
      skipSteps: ['select_country'],
      initialValues,
    });

    // Wait for the basic information step to load
    await screen.findByText(/Step: Basic Information/i);

    await waitFor(() => {
      expect(
        screen.getByDisplayValue(
          employmentDefaultResponse.data.employment.basic_information.name,
        ),
      ).toBeInTheDocument();
    });
  });

  it('should load employment data from south korea and make sure that meal allowance value is displayeded in the form', async () => {
    const uniqueEmploymentId = generateUniqueEmploymentId();
    server.use(
      http.get(`*/v1/employments/${uniqueEmploymentId}`, () => {
        return HttpResponse.json({
          ...employmentSouthKoreaResponse,
          data: {
            ...employmentSouthKoreaResponse.data,
            employment: {
              ...employmentSouthKoreaResponse.data.employment,
              id: uniqueEmploymentId,
            },
          },
        });
      }),
      http.get(`*/v1/countries/KOR/contract_details*`, () => {
        return HttpResponse.json(contractDetailsSchemaV1SouthKorea);
      }),
    );

    renderOnboardingFlow({
      employmentId: uniqueEmploymentId,
      skipSteps: ['select_country'],
      countryCode: 'KOR',
    });

    await screen.findByText(/Step: Basic Information/i);
    const nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Contract Details/i);

    await waitFor(() => {
      expect(screen.getByLabelText(/Meal allowance per month/i)).toHaveValue(
        '0',
      );
    });
  });

  it('should correctly prettify money fields in review step after submitting contract details', async () => {
    const uniqueEmploymentId = generateUniqueEmploymentId();

    // Mock with Portugal since it has money fields (annual_gross_salary)
    server.use(
      http.get(`*/v1/employments/${uniqueEmploymentId}`, () => {
        return HttpResponse.json(
          createEmploymentResponse({
            id: uniqueEmploymentId,
            status: 'created',
          }),
        );
      }),
    );

    renderOnboardingFlow({
      employmentId: uniqueEmploymentId,
      skipSteps: ['select_country'],
    });

    await screen.findByText(/Step: Basic Information/i);

    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();
    await screen.findByText(/Step: Contract Details/i);

    await waitFor(() => {
      const salaryInput = screen.getByRole('textbox', {
        name: /Annual gross salary/i,
      });
      expect(salaryInput).toHaveValue('20000');
    });

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();
    await screen.findByText(/Step: Benefits/i);

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();

    await screen.findByText(/Step: Review/i);
    await waitFor(() => {
      expect(
        screen.getByText('annual_gross_salary: 20000'),
      ).toBeInTheDocument();
    });
  });

  it('should correctly prettify money fields when employment is invited and navigates directly to review', async () => {
    const uniqueEmploymentId = generateUniqueEmploymentId();

    // Mock with invited status so it auto-navigates to review
    server.use(
      http.get(`*/v1/employments/${uniqueEmploymentId}`, () => {
        return HttpResponse.json(
          createEmploymentResponse({
            id: uniqueEmploymentId,
            status: 'invited',
            contract_details: {
              ...employmentDefaultResponse.data.employment.contract_details,
              annual_gross_salary: 2000000,
            },
          }),
        );
      }),
    );

    renderOnboardingFlow({
      employmentId: uniqueEmploymentId,
      skipSteps: ['select_country'],
    });

    await screen.findByText(/Step: Review/i);
    await waitFor(() => {
      expect(
        screen.getByText('annual_gross_salary: 20000'),
      ).toBeInTheDocument();
    });
  });

  it('should include description, fine_print, and benefits_service_fee in benefits presentation', async () => {
    const { getBag } = renderOnboardingFlow({
      employmentId: generateUniqueEmploymentId(),
      skipSteps: ['select_country'],
    });

    await screen.findByText(/Step: Basic Information/i);

    let nextButton = screen.getByText(/Next Step/i);
    nextButton.click();
    await screen.findByText(/Step: Contract Details/i);

    nextButton = screen.getByText(/Next Step/i);
    nextButton.click();
    await screen.findByText(/Step: Benefits/i);

    expect(getBag()?.meta.presentation).toEqual({
      benefits_service_fee: {
        amount: 15.0,
        currency: 'USD',
      },
      description:
        'We offer our employees supplemental benefits - Meal and Health Insurance (In partnership with Advance Care/Tranquilidade and Coverflex)',
      fine_print:
        'New: Health Insurance is now optional for new hires in Portugal.\r\nPlease note that all local payroll deductions for required coverages are included in the TCE.\r\nAny pricing changes will be communicated in advance of updated billing.',
      url: 'https://remote.com/benefits-guide/portugal',
    });
  });

  it('should have null or undefined presentation for basic_information step', async () => {
    const { getBag } = renderOnboardingFlow({
      employmentId: generateUniqueEmploymentId(),
      skipSteps: ['select_country'],
    });

    await screen.findByText(/Step: Basic Information/i);

    expect(getBag()?.meta.presentation).toBeUndefined();
  });

  it('should include employment_agreement_preview step when ea_preview feature is enabled, select_country is skipped, and country supports it', async () => {
    const uniqueEmploymentId = generateUniqueEmploymentId();
    const countriesSpy = vi.fn();

    // Mock the countries endpoint with EA preview support
    server.use(
      http.get('*/v1/countries', () => {
        countriesSpy();
        return HttpResponse.json({
          data: [
            {
              code: 'DEU',
              name: 'Germany',
              eor_onboarding: true,
              employment_agreement_preview_available: true,
            },
            {
              code: 'PRT',
              name: 'Portugal',
              eor_onboarding: true,
              employment_agreement_preview_available: true,
            },
          ],
        });
      }),
      http.get(`*/v1/employments/${uniqueEmploymentId}`, () => {
        return HttpResponse.json(
          createEmploymentResponse({
            id: uniqueEmploymentId,
            country: {
              code: 'PRT',
              name: 'Portugal',
              alpha_2_code: 'PT',
              supported_json_schemas: [
                'employment_basic_information',
                'contract_details',
              ],
            },
          }),
        );
      }),
      http.get('*/v1/countries/PRT/employment_basic_information*', () => {
        return HttpResponse.json(basicInformationSchemaV1Portugal);
      }),
      http.get('*/v1/countries/PRT/contract_details*', () => {
        return HttpResponse.json(contractDetailsSchemaV1Portugal);
      }),
      http.get('*/v2/employments/:id/engagement-agreement-details', () => {
        return HttpResponse.json({ error: 'Not found' }, { status: 404 });
      }),
    );

    renderOnboardingFlow({
      employmentId: uniqueEmploymentId,
      countryCode: 'PRT',
      skipSteps: ['select_country'],
      options: {
        features: ['dynamic_steps', 'ea_preview'],
      },
      render: ({ onboardingBag }: OnboardingRenderProps) => {
        if (onboardingBag.isLoading) {
          return <div data-testid='spinner'>Loading...</div>;
        }

        return (
          <ul>
            {onboardingBag.steps
              .filter((step) => step.visible)
              .map((step) => (
                <li key={step.name}>{step.label}</li>
              ))}
          </ul>
        );
      },
    });

    await waitForElementToBeRemoved(() => screen.getByTestId('spinner'));

    expect(countriesSpy).toHaveBeenCalledTimes(1);

    await screen.findByText(/Preview Employment Agreement/i);
  });
});
