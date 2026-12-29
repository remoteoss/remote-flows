import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import {
  PayrollEmployeeOnboardingFlow,
  usePayrollEmployeeOnboarding,
} from '@/src/flows/PayrollEmployeeOnboarding';
import { TaxPendingEnrollmentError } from '@/src/flows/PayrollEmployeeOnboarding/taxErrors';
import { server } from '@/src/tests/server';
import { queryClient, TestProviders } from '@/src/tests/testHelpers';

const employmentId = 'employment-1';
const employmentPath = '*/v1/employments/:employmentId';
const stepsPath = '*/v1/employments/:employmentId/onboarding-steps';
const federalTaxesPath = '*/v1/employee/federal-taxes';
const bankAccountPath = '*/v1/employee/bank-account';

function onboardingSteps({ enrolled = true, bankRequired = false } = {}) {
  const status = enrolled ? 'completed' : 'not_started';
  return {
    data: {
      steps: [
        {
          id: 'self-onboarding',
          label: 'Self onboarding',
          status: 'in_progress',
          type: 'self_onboarding',
          sub_steps: bankRequired
            ? [
                {
                  id: 'bank',
                  label: 'Bank details',
                  status: 'not_started',
                  type: 'employee_provides_bank_details',
                },
              ]
            : [],
        },
        {
          id: 'completion',
          label: 'Completion',
          status,
          type: 'completion',
          sub_steps: [
            { id: 'complete', label: 'Completion', status, type: 'completion' },
          ],
        },
      ],
    },
  };
}

function singleFieldSchema(name: string, title: string) {
  return {
    data: {
      type: 'object',
      additionalProperties: false,
      properties: { [name]: { type: 'string', title } },
      'x-jsf-order': [name],
    },
  };
}

const employmentResponse = (employment: Record<string, unknown>) => ({
  data: { employment },
});

type HookProps = Parameters<typeof usePayrollEmployeeOnboarding>[0];

function renderEmployeeHook(props: Omit<HookProps, 'employmentId'> = {}) {
  return renderHook(
    (options: Omit<HookProps, 'employmentId'>) =>
      usePayrollEmployeeOnboarding({ employmentId, ...options }),
    { initialProps: props, wrapper: TestProviders },
  );
}

const available = { isAvailable: true, unavailableReason: null };

beforeEach(() => {
  queryClient.clear();
  server.use(
    http.get(stepsPath, () => HttpResponse.json(onboardingSteps())),
    http.get('*/v1/countries/:country/global_payroll_personal_details', () =>
      HttpResponse.json(singleFieldSchema('given_name', 'Given name')),
    ),
    http.get('*/v1/countries/:country/address_details', () =>
      HttpResponse.json(singleFieldSchema('state', 'State')),
    ),
    http.get('*/v1/employee/personal-details', () =>
      HttpResponse.json(employmentResponse({ personal_details: null })),
    ),
    http.get('*/v1/employee/address', () =>
      HttpResponse.json(employmentResponse({ address_details: null })),
    ),
    http.get(federalTaxesPath, () =>
      HttpResponse.json({ data: { federal_taxes: null } }),
    ),
    http.get('*/v1/countries/USA/global_payroll_federal_taxes', () =>
      HttpResponse.json(singleFieldSchema('filing_status', 'Filing status')),
    ),
    http.get('*/v1/employee/state-taxes/:jurisdiction', () =>
      HttpResponse.json({ data: { state_taxes: null } }),
    ),
    http.get('*/v1/countries/USA/global_payroll_state_taxes', () =>
      HttpResponse.json(
        singleFieldSchema('state_filing_status', 'State filing status'),
      ),
    ),
  );
});

it('starts on personal details and loads its schema without a mounted form', async () => {
  const initialValues = { personal_details: { given_name: 'Alex' } };
  const { result } = renderEmployeeHook({ countryCode: 'PRT', initialValues });

  expect(result.current.stepState).toEqual({
    currentStep: { index: 0, name: 'personal_details' },
    totalSteps: 5,
    values: null,
  });
  expect(result.current.isLoading).toBe(true);
  expect(result.current.isSubmitting).toBe(false);
  expect(result.current.isComplete).toBe(false);
  expect(result.current.fields).toEqual([]);
  expect(result.current.fieldValues).toEqual({});
  expect(result.current.initialValues).toEqual(initialValues);

  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(result.current.fields.map(({ name }) => name)).toEqual(['given_name']);
  expect(result.current.fieldValues).toEqual({});
});

it.each([
  ['personal_details', 'global_payroll_personal_details'],
  ['home_address', 'address_details'],
  ['bank_account', 'global_payroll_bank_account_details'],
] as const)(
  'keeps navigation and other forms usable when the %s schema cannot be built',
  async (step, schema) => {
    server.use(
      http.get(stepsPath, () =>
        HttpResponse.json(onboardingSteps({ bankRequired: true })),
      ),
      http.get(bankAccountPath, () =>
        HttpResponse.json(employmentResponse({ bank_account_details: [] })),
      ),
      http.get(`*/v1/countries/USA/${schema}`, () =>
        HttpResponse.json({
          data: { type: 'object', properties: { malformed: null } },
        }),
      ),
    );
    const { result } = renderEmployeeHook({ countryCode: 'USA' });
    await waitFor(() => expect(result.current.isComplete).toBe(true));
    if (step !== 'personal_details') {
      act(() => result.current.goToStep(step));
    }
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.stepState.currentStep.name).toBe(step);
    expect(result.current.fields).toEqual([]);

    act(() => result.current.goToStep('federal_taxes'));
    await waitFor(() =>
      expect(result.current.fields.map(({ name }) => name)).toEqual([
        'filing_status',
      ]),
    );
  },
);

it('keeps the personal details draft across direct step jumps without a mounted form', async () => {
  const { result } = renderEmployeeHook({ countryCode: 'PRT' });
  await waitFor(() => expect(result.current.isLoading).toBe(false));

  const draft = { given_name: 'Edited name' };
  await act(async () => result.current.setFieldValues(draft));
  await act(async () => result.current.goToStep('home_address'));
  await waitFor(() =>
    expect(result.current.fields.map(({ name }) => name)).toEqual(['state']),
  );
  expect(result.current.fieldValues).toEqual({});

  await act(async () => result.current.goToStep('personal_details'));
  expect(result.current.stepState.currentStep.name).toBe('personal_details');
  expect(result.current.stepState.values?.personal_details).toEqual(draft);
});

it.each([
  ['personal_details', 'schema'],
  ['personal_details', 'saved answers'],
  ['federal_taxes', 'schema'],
  ['federal_taxes', 'saved answers'],
] as const)(
  'hydrates %s without a mounted form when the first response is %s',
  async (step, firstResponse) => {
    const isTaxStep = step === 'federal_taxes';
    const readPath = isTaxStep
      ? federalTaxesPath
      : '*/v1/employee/personal-details';
    const schemaPath = `*/v1/countries/:country/global_payroll_${step}`;
    const apiValues = {
      name: 'Saved name',
      show_detail: 'yes',
      detail: 'Saved detail',
      ...(isTaxStep ? { dependents_amount: 200000 } : {}),
    };
    const apiResponse = (values: Record<string, unknown>) =>
      isTaxStep
        ? { data: { federal_taxes: values } }
        : employmentResponse({ personal_details: values });
    const displayValues = {
      ...apiValues,
      ...(isTaxStep ? { dependents_amount: 2000 } : {}),
    };
    let releaseResponse = () => {};
    const responseReady = new Promise<void>((resolve) => {
      releaseResponse = resolve;
    });
    const schemaRequested = vi.fn();
    const savedRequested = vi.fn();
    const put = vi.fn();
    server.use(
      http.get(schemaPath, async () => {
        schemaRequested();
        if (firstResponse === 'saved answers') {
          await responseReady;
        }
        return HttpResponse.json({
          data: {
            type: 'object',
            'x-rmt-meta': { jsfVersion: '1' },
            additionalProperties: false,
            properties: {
              name: { type: 'string' },
              show_detail: { type: 'string' },
              detail: { type: 'string' },
              ...(isTaxStep
                ? {
                    dependents_amount: {
                      type: 'integer',
                      'x-jsf-presentation': {
                        inputType: 'money',
                        currency: 'USD',
                      },
                    },
                  }
                : {}),
            },
            allOf: [
              {
                if: {
                  properties: { show_detail: { const: 'yes' } },
                  required: ['show_detail'],
                },
                then: { required: ['detail'] },
                else: { properties: { detail: false } },
              },
            ],
          },
        });
      }),
      http.get(readPath, async () => {
        savedRequested();
        if (firstResponse === 'schema') {
          await responseReady;
        }
        return HttpResponse.json(
          apiResponse({ ...apiValues, extra_api_key: 'ignore' }),
        );
      }),
      http.put(readPath, async ({ request }) => {
        put(await request.json());
        return HttpResponse.json(
          isTaxStep ? { status: 'ok' } : apiResponse(apiValues),
        );
      }),
    );
    const { result } = renderEmployeeHook({
      countryCode: isTaxStep ? 'USA' : 'PRT',
    });
    if (isTaxStep) {
      await waitFor(() => expect(result.current.isComplete).toBe(true));
      act(() => result.current.goToStep(step));
    }

    const findField = (name: string) =>
      result.current.fields.find((field) => field.name === name);
    try {
      await waitFor(() => {
        expect(schemaRequested).toHaveBeenCalled();
        expect(savedRequested).toHaveBeenCalled();
        expect(queryClient.isFetching()).toBe(1);
      });
      expect(result.current.isLoading).toBe(true);
      expect(result.current.fields).toEqual([]);
    } finally {
      releaseResponse();
    }

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(findField('detail')?.isVisible).toBe(true);
    if (isTaxStep) {
      expect(result.current.savedValues.federal_taxes).toEqual(displayValues);
    }

    const fields = result.current.fields;
    const draft = { ...displayValues, name: 'Edited name', show_detail: 'no' };
    act(() => result.current.setFieldValues(draft));
    await waitFor(() => expect(findField('detail')?.isVisible).toBe(false));
    expect(result.current.fields).toBe(fields);

    const { detail: _hidden, ...expectedBody } = apiValues;
    await act(async () => {
      await result.current.onSubmit({ ...draft, extra_api_key: 'ignore' });
    });
    expect(put).toHaveBeenCalledExactlyOnceWith({
      [step]: { ...expectedBody, name: 'Edited name', show_detail: 'no' },
    });
  },
);

it('waits for the status refetch after saving bank details and advances once taxes are visible', async () => {
  let bankPut: unknown;
  let refetchStarted = false;
  let releaseRefetch = () => {};
  const statusResponseReady = new Promise<void>((resolve) => {
    releaseRefetch = resolve;
  });
  const onSuccess = vi.fn(async () => {
    await screen.findByText('Enrolled');
  });

  server.use(
    http.get(stepsPath, async () => {
      if (!bankPut) {
        return HttpResponse.json(
          onboardingSteps({ enrolled: false, bankRequired: true }),
        );
      }
      refetchStarted = true;
      await statusResponseReady;
      return HttpResponse.json(onboardingSteps());
    }),
    http.get(bankAccountPath, () =>
      HttpResponse.json(employmentResponse({ bank_account_details: [] })),
    ),
    http.put(bankAccountPath, async ({ request }) => {
      bankPut = await request.json();
      return HttpResponse.json(employmentResponse({}));
    }),
    http.get('*/v1/countries/USA/global_payroll_bank_account_details', () =>
      HttpResponse.json(singleFieldSchema('account_number', 'Account number')),
    ),
  );

  render(
    <PayrollEmployeeOnboardingFlow
      employmentId={employmentId}
      countryCode='USA'
      jurisdiction='CA'
      render={({
        employeeBag,
        components: { BankAccountStep, StateTaxesStep, SubmitButton },
      }) => {
        const step = employeeBag.stepState.currentStep.name;
        return (
          <>
            <p data-testid='current-step'>{step}</p>
            <p>{employeeBag.isComplete ? 'Enrolled' : 'Not enrolled'}</p>
            <button
              type='button'
              disabled={employeeBag.selfOnboardingSubsteps.length === 0}
              onClick={() => employeeBag.goToStep('bank_account')}
            >
              Go to bank account
            </button>
            {step === 'bank_account' && (
              <>
                <BankAccountStep onSuccess={onSuccess} />
                <SubmitButton>Save bank details</SubmitButton>
              </>
            )}
            {step === 'state_taxes' && <StateTaxesStep />}
            <button type='button' onClick={employeeBag.next}>
              Next step
            </button>
          </>
        );
      }}
    />,
    { wrapper: TestProviders },
  );

  const goToBank = screen.getByRole('button', { name: 'Go to bank account' });
  await waitFor(() => expect(goToBank).toBeEnabled());
  fireEvent.click(goToBank);
  const accountNumber = await screen.findByLabelText('Account number');
  fireEvent.change(accountNumber, { target: { value: '123456789' } });
  const submit = screen.getByRole('button', { name: 'Save bank details' });
  await waitFor(() => expect(submit).toBeEnabled());
  fireEvent.click(submit);

  try {
    await waitFor(() => expect(refetchStarted).toBe(true));
    expect(bankPut).toEqual({
      bank_account_details: { account_number: '123456789' },
    });
    expect(screen.getByText('Not enrolled')).toBeInTheDocument();
    expect(screen.getByTestId('current-step')).toHaveTextContent(
      'bank_account',
    );
    expect(onSuccess).not.toHaveBeenCalled();
  } finally {
    releaseRefetch();
  }

  await waitFor(() =>
    expect(screen.getByTestId('current-step')).toHaveTextContent(
      'federal_taxes',
    ),
  );
  expect(onSuccess).toHaveBeenCalledExactlyOnceWith(employmentResponse({}));
  fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
  await screen.findByLabelText('State filing status');
});

it('lets explicit country and jurisdiction override employment and prefers work over home', async () => {
  server.use(
    http.get(employmentPath, () =>
      HttpResponse.json(
        employmentResponse({
          country: { code: 'USA' },
          work_address_details: { state: 'NY' },
          address_details: { state: 'CA' },
        }),
      ),
    ),
  );
  const { result, rerender } = renderEmployeeHook();

  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(result.current.countryCode).toBe('USA');
  expect(result.current.jurisdiction).toBe('NY');

  rerender({ jurisdiction: 'TX' });
  expect(result.current.jurisdiction).toBe('TX');

  rerender({ countryCode: 'PRT', jurisdiction: 'TX' });
  expect(result.current.countryCode).toBe('PRT');
  expect(result.current.taxStepsAvailability).toEqual({
    federal_taxes: {
      isAvailable: false,
      unavailableReason: 'unsupported_country',
    },
    state_taxes: {
      isAvailable: false,
      unavailableReason: 'unsupported_country',
    },
  });
  await waitFor(() => expect(result.current.isLoading).toBe(false));
});

it('falls back to the employment home state and does not recalculate it after an address edit or save', async () => {
  let homeAddress = { state: 'CA' };
  server.use(
    http.get(employmentPath, () =>
      HttpResponse.json(
        employmentResponse({
          country: { code: 'USA' },
          address_details: homeAddress,
        }),
      ),
    ),
    http.put('*/v1/employee/address', async ({ request }) => {
      const { address_details } = (await request.json()) as {
        address_details: { state: string };
      };
      homeAddress = address_details;
      return HttpResponse.json(employmentResponse({ address_details }));
    }),
  );
  const { result } = renderEmployeeHook();

  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(result.current.jurisdiction).toBe('CA');
  act(() => result.current.goToStep('home_address'));
  await waitFor(() =>
    expect(result.current.fields.map(({ name }) => name)).toEqual(['state']),
  );

  const address = { state: 'NY' };
  act(() => result.current.setFieldValues(address));
  expect(result.current.jurisdiction).toBe('CA');
  await act(async () => {
    await result.current.onSubmit(address);
  });

  await waitFor(() =>
    expect(result.current.savedValues.home_address).toEqual(address),
  );
  expect(result.current.jurisdiction).toBe('CA');
});

it('keeps a disappearing bank step current until navigation, then skips it', async () => {
  let bankRequired = true;
  server.use(
    http.get(stepsPath, () =>
      HttpResponse.json(onboardingSteps({ bankRequired })),
    ),
    http.get(bankAccountPath, () =>
      HttpResponse.json(employmentResponse({ bank_account_details: [] })),
    ),
    http.get('*/v1/countries/USA/global_payroll_bank_account_details', () =>
      HttpResponse.json(singleFieldSchema('account_number', 'Account number')),
    ),
  );
  const { result } = renderEmployeeHook({ countryCode: 'USA' });

  await waitFor(() => expect(result.current.isLoading).toBe(false));
  act(() => result.current.goToStep('home_address'));
  act(() => result.current.next());
  expect(result.current.stepState.currentStep.name).toBe('bank_account');

  bankRequired = false;
  await act(async () => {
    await result.current.refetchSteps();
  });
  await waitFor(() =>
    expect(result.current.selfOnboardingSubsteps).toEqual([]),
  );
  expect(result.current.stepState.currentStep.name).toBe('bank_account');

  act(() => result.current.back());
  expect(result.current.stepState.currentStep.name).toBe('home_address');
  act(() => result.current.next());
  expect(result.current.stepState.currentStep.name).toBe('federal_taxes');
  await waitFor(() => expect(result.current.isLoading).toBe(false));
});

it('reports pending enrollment for federal taxes and prioritizes a missing state jurisdiction', async () => {
  server.use(
    http.get(stepsPath, () =>
      HttpResponse.json(onboardingSteps({ enrolled: false })),
    ),
  );
  const { result, rerender } = renderEmployeeHook({ countryCode: 'USA' });
  await waitFor(() => expect(result.current.isLoading).toBe(false));

  const pending = {
    isAvailable: false,
    unavailableReason: 'pending_enrollment',
  };
  expect(result.current.taxStepsAvailability).toEqual({
    federal_taxes: pending,
    state_taxes: { isAvailable: false, unavailableReason: 'no_jurisdiction' },
  });

  rerender({ countryCode: 'USA', jurisdiction: 'CA' });
  expect(result.current.taxStepsAvailability).toEqual({
    federal_taxes: pending,
    state_taxes: pending,
  });
});

// Before migration, a server failure looks the same as a missing tax schema.
it.each([
  { step: 'federal_taxes', status: 404 },
  { step: 'state_taxes', status: 500 },
] as const)(
  'reports schema_unavailable for $step after a $status schema error',
  async ({ step, status }) => {
    server.use(
      http.get(`*/v1/countries/USA/global_payroll_${step}`, () =>
        HttpResponse.json({ message: 'Could not load schema' }, { status }),
      ),
    );
    const { result } = renderEmployeeHook({
      countryCode: 'USA',
      jurisdiction: 'CA',
    });
    await waitFor(() => expect(result.current.isComplete).toBe(true));
    expect(result.current.taxStepsAvailability[step]).toEqual(available);

    act(() => result.current.goToStep(step));
    await waitFor(() =>
      expect(result.current.taxStepsAvailability[step]).toEqual({
        isAvailable: false,
        unavailableReason: 'schema_unavailable',
      }),
    );
  },
);

it.each(['federal_taxes', 'state_taxes'] as const)(
  'reports schema_unavailable for %s when a 200 schema cannot be built',
  async (step) => {
    server.use(
      http.get(`*/v1/countries/USA/global_payroll_${step}`, () =>
        HttpResponse.json({
          data: { type: 'object', properties: { malformed: null } },
        }),
      ),
    );
    const { result } = renderEmployeeHook({
      countryCode: 'USA',
      jurisdiction: 'CA',
    });
    await waitFor(() => expect(result.current.isComplete).toBe(true));

    act(() => result.current.goToStep(step));
    await waitFor(() =>
      expect(result.current.taxStepsAvailability[step]).toEqual({
        isAvailable: false,
        unavailableReason: 'schema_unavailable',
      }),
    );
    expect(result.current.fields).toEqual([]);
  },
);

const taxTaskNotFound = { message: 'Tax task not found for employment' };

// Before migration, detection uses rawError.message regardless of HTTP status.
it.each([404, 500])(
  'marks a matching tax PUT error (%i) pending until the employee re-enters the step',
  async (status) => {
    server.use(
      http.put(federalTaxesPath, () =>
        HttpResponse.json(taxTaskNotFound, { status }),
      ),
    );
    const { result } = renderEmployeeHook({
      countryCode: 'USA',
      jurisdiction: 'CA',
    });
    await waitFor(() => expect(result.current.isComplete).toBe(true));
    act(() => result.current.goToStep('federal_taxes'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await expect(
        result.current.onSubmit({ filing_status: 'single' }),
      ).rejects.toBeInstanceOf(TaxPendingEnrollmentError);
    });
    expect(result.current.taxStepsAvailability).toEqual({
      federal_taxes: {
        isAvailable: false,
        unavailableReason: 'pending_enrollment',
      },
      state_taxes: available,
    });

    act(() => result.current.goToStep('home_address'));
    expect(
      result.current.taxStepsAvailability.federal_taxes.unavailableReason,
    ).toBe('pending_enrollment');
    act(() => result.current.goToStep('federal_taxes'));
    expect(result.current.taxStepsAvailability.federal_taxes).toEqual(
      available,
    );
  },
);

// Before migration, a proxy's error wrapper hides the message from detection.
it('leaves taxes available when a 404 tax task error is wrapped by the proxy', async () => {
  const wrapped = { error: taxTaskNotFound };
  server.use(
    http.put(federalTaxesPath, () =>
      HttpResponse.json(wrapped, { status: 404 }),
    ),
  );
  const { result } = renderEmployeeHook({ countryCode: 'USA' });
  await waitFor(() => expect(result.current.isComplete).toBe(true));
  act(() => result.current.goToStep('federal_taxes'));
  await waitFor(() => expect(result.current.isLoading).toBe(false));

  await act(async () => {
    await expect(
      result.current.onSubmit({ filing_status: 'single' }),
    ).rejects.toHaveProperty('rawError', wrapped);
  });
  expect(result.current.taxStepsAvailability.federal_taxes).toEqual(available);
});
