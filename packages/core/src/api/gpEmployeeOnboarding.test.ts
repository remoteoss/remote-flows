import { createClient } from '../client/client';
import type { GPEmployeeOnboardingStatus } from '../domains/gp-employee-onboarding/onboardingStatus';
import {
  selectGPEmployeeBankAccount,
  selectGPEmployeeFederalTaxes,
  selectGPEmployeeHomeAddress,
  selectGPEmployeePersonalDetails,
  selectGPEmployeeStateTaxes,
} from '../domains/gp-employee-onboarding/savedValues';
import { GP_EMPLOYEE_STEP_METADATA } from '../domains/gp-employee-onboarding/steps';
import { RequestError } from '../errors';
import { employmentOptions } from './employment';
import {
  gpOnboardingStepsOptions,
  type GPOnboardingStep,
  selectGPOnboardingSteps,
  selectIsGPOnboardingComplete,
} from './gpAdminOnboarding';
import {
  gpEmployeeBankAccountOptions,
  gpEmployeeEmploymentOptions,
  gpEmployeeFederalTaxesOptions,
  gpEmployeeFormSchemaOptions,
  gpEmployeeHomeAddressOptions,
  gpEmployeeOnboardingStepsOptions,
  gpEmployeePersonalDetailsOptions,
  gpEmployeeStateTaxesOptions,
  resolveGPEmployeeJsonSchemaVersion,
  selectGPEmployeeFormSchema,
  selectGPEmployeeLocation,
} from './gpEmployeeOnboarding';

const employmentId = 'employment-1';

const steps: GPOnboardingStep[] = [
  {
    id: 'bank',
    label: 'Self onboarding',
    type: 'self_onboarding',
    status: 'not_started',
    sub_steps: [
      {
        id: 'bank-details',
        label: 'Bank details',
        type: 'employee_provides_bank_details',
        status: 'not_started',
        optional: false,
      },
    ],
  },
  {
    id: 'completion',
    label: 'Completion',
    type: 'completion',
    status: 'completed',
    sub_steps: [
      {
        id: 'enrollment',
        label: 'Enrollment',
        type: 'enrollment',
        status: 'completed',
        optional: false,
      },
    ],
  },
];

const onboardingStatus = { kind: 'ready', steps } as const;
const usEmployee = { countryCode: 'USA', jurisdiction: 'NY', onboardingStatus };
const completedEnrollmentWithoutBank: GPEmployeeOnboardingStatus = {
  kind: 'ready',
  steps: [
    {
      id: 'completion',
      label: 'Completion',
      type: 'completion',
      status: 'completed',
      sub_steps: [
        {
          id: 'enrollment',
          label: 'Enrollment',
          type: 'enrollment',
          status: 'completed',
          optional: false,
        },
      ],
    },
  ],
};
const bankSubstepWithoutCompletedEnrollment: GPEmployeeOnboardingStatus = {
  kind: 'ready',
  steps: [
    {
      id: 'bank',
      label: 'Self onboarding',
      type: 'self_onboarding',
      status: 'not_started',
      sub_steps: [
        {
          id: 'bank-details',
          label: 'Bank details',
          type: 'employee_provides_bank_details',
          status: 'not_started',
          optional: false,
        },
      ],
    },
    {
      id: 'completion',
      label: 'Completion',
      type: 'completion',
      status: 'not_started',
      sub_steps: [
        {
          id: 'enrollment',
          label: 'Enrollment',
          type: 'enrollment',
          status: 'not_started',
          optional: false,
        },
      ],
    },
  ],
};

function fakeClient(body: object, status = 200) {
  return clientWithResponses(() => body, status);
}

function clientWithResponses(respond: (url: URL) => unknown, status = 200) {
  const requests: Request[] = [];
  const client = createClient({
    baseUrl: 'https://gateway.test',
    fetch: async (input: RequestInfo | URL) => {
      const request = input as Request;
      requests.push(request);
      return new Response(JSON.stringify(respond(new URL(request.url))), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });
  return { client, requests };
}

describe('resolveGPEmployeeJsonSchemaVersion', () => {
  it('uses a country override, then a global override, then latest', () => {
    const options = {
      jsonSchemaVersion: { address_details: 2 },
      jsonSchemaVersionByCountry: { USA: { address_details: 3 }, CAN: {} },
    };
    expect(
      resolveGPEmployeeJsonSchemaVersion(options, 'USA', 'address_details'),
    ).toBe(3);
    expect(
      resolveGPEmployeeJsonSchemaVersion(options, 'CAN', 'address_details'),
    ).toBe(2);
    expect(
      resolveGPEmployeeJsonSchemaVersion(options, undefined, 'address_details'),
    ).toBe(2);
    expect(
      resolveGPEmployeeJsonSchemaVersion(
        options,
        'USA',
        'global_payroll_state_taxes',
      ),
    ).toBe('latest');
    expect(
      resolveGPEmployeeJsonSchemaVersion(undefined, 'USA', 'address_details'),
    ).toBe('latest');
  });
});

describe('employee form schema query', () => {
  it.each(Object.values(GP_EMPLOYEE_STEP_METADATA))(
    'requests $formName with the employment and selected version',
    async ({ formName }) => {
      const schema = { type: 'object', properties: {} };
      const { client, requests } = fakeClient({ data: schema });
      const jurisdiction =
        formName === 'global_payroll_state_taxes' ? 'NY' : undefined;
      const options = gpEmployeeFormSchemaOptions(client, 'USA', formName, {
        employmentId,
        jurisdiction,
        jsonSchemaVersion: 2,
      });

      expect(options.enabled).toBe(true);
      expect(options.retry).toBe(false);
      expect(options.refetchOnWindowFocus).toBe(false);
      expect(options.queryKey).toEqual([
        'gp-employee-form-schema',
        'USA',
        formName,
        employmentId,
        jurisdiction,
        2,
      ]);
      expect(selectGPEmployeeFormSchema(await options.queryFn())).toEqual(
        schema,
      );
      const [request] = requests;
      const url = new URL(request.url);
      expect(request.method).toBe('GET');
      expect(request.headers.get('x-rf-employment-id')).toBe(employmentId);
      expect(url.pathname).toBe(`/v1/countries/USA/${formName}`);
      expect(Object.fromEntries(url.searchParams)).toEqual({
        employment_id: employmentId,
        ...(jurisdiction ? { jurisdiction } : {}),
        json_schema_version: '2',
      });
    },
  );

  it('separates omitted, pinned and latest versions and only sends jurisdiction for state taxes', async () => {
    const { client, requests } = fakeClient({ data: {} });
    const key = [
      'gp-employee-form-schema',
      'USA',
      'address_details',
      employmentId,
      'NY',
    ];
    const versions = [undefined, 1, 2, 'latest'] as const;
    const options = versions.map((jsonSchemaVersion) =>
      gpEmployeeFormSchemaOptions(client, 'USA', 'address_details', {
        employmentId,
        jurisdiction: 'NY',
        jsonSchemaVersion,
      }),
    );

    expect(options.map(({ queryKey }) => queryKey)).toEqual([
      key,
      [...key, 1],
      [...key, 2],
      [...key, 'latest'],
    ]);
    for (const option of options) {
      await option.queryFn();
    }
    expect(
      requests.map(({ url }) => Object.fromEntries(new URL(url).searchParams)),
    ).toEqual([
      { employment_id: employmentId },
      { employment_id: employmentId, json_schema_version: '1' },
      { employment_id: employmentId, json_schema_version: '2' },
      { employment_id: employmentId, json_schema_version: 'latest' },
    ]);
  });

  it('requires an employment ID in the schema options', () => {
    expectTypeOf<Parameters<typeof gpEmployeeFormSchemaOptions>[3]>().toExtend<{
      employmentId: string;
    }>();
  });

  it('never requests any employee schema without an employment ID', async () => {
    const { client, requests } = fakeClient({ data: {} });
    const missingId = { jurisdiction: 'NY' } as Parameters<
      typeof gpEmployeeFormSchemaOptions
    >[3];
    const inputs = [
      missingId,
      { ...missingId, employmentId: '' },
      { ...missingId, employmentId: ' ' },
    ];
    for (const { formName } of Object.values(GP_EMPLOYEE_STEP_METADATA)) {
      for (const input of inputs) {
        const options = gpEmployeeFormSchemaOptions(
          client,
          'USA',
          formName,
          input,
        );
        expect(options.enabled).toBe(false);
        await expect(options.queryFn()).rejects.toThrow('Cannot fetch');
      }
    }
    expect(requests).toEqual([]);
  });

  it('never requests a state tax schema without a jurisdiction', async () => {
    const { client, requests } = fakeClient({ data: {} });
    const options = gpEmployeeFormSchemaOptions(
      client,
      'USA',
      'global_payroll_state_taxes',
      { employmentId },
    );
    expect(options.enabled).toBe(false);
    await expect(options.queryFn()).rejects.toThrow('Cannot fetch');
    expect(requests).toEqual([]);
  });
});

describe('employee saved-value queries', () => {
  it('uses employment-scoped requests and caches the body expected by the selectors', async () => {
    const personalDetails = { first_name: 'Alex' };
    const address = { city: 'Albany' };
    const bankDetails = { account_number: '1234' };
    const federalTaxes = { filing_status: 'single' };
    const stateTaxes = { allowances: 0 };
    const bodies = [
      [
        'personal-details',
        { data: { employment: { personal_details: personalDetails } } },
      ],
      ['address', { data: { employment: { address_details: address } } }],
      [
        'bank-account',
        {
          data: {
            employment: {
              bank_account_details: [
                { is_default: true, local_details: bankDetails },
              ],
            },
          },
        },
      ],
      ['federal-taxes', { data: { federal_taxes: federalTaxes } }],
      ['state-taxes/NY', { data: { state_taxes: stateTaxes } }],
    ] as const;
    const { client, requests } = clientWithResponses(
      ({ pathname }) =>
        bodies.find(([path]) => pathname === `/v1/employee/${path}`)?.[1],
    );
    const personal = gpEmployeePersonalDetailsOptions(client, employmentId);
    const home = gpEmployeeHomeAddressOptions(client, employmentId);
    const bank = gpEmployeeBankAccountOptions(
      client,
      employmentId,
      onboardingStatus,
    );
    const federal = gpEmployeeFederalTaxesOptions(
      client,
      employmentId,
      usEmployee,
    );
    const state = gpEmployeeStateTaxesOptions(client, employmentId, usEmployee);

    const cases = [
      [personal, 'personal_details', 'personal-details'],
      [home, 'home_address', 'address'],
      [bank, 'bank_account', 'bank-account'],
      [federal, 'federal_taxes', 'federal-taxes'],
      [state, 'state_taxes', 'state-taxes/NY', 'NY'],
    ] as const;
    for (const [options, step, , jurisdiction] of cases) {
      expect(options.queryKey).toEqual([
        'gp-employee-saved-values',
        step,
        employmentId,
        ...(jurisdiction ? [jurisdiction] : []),
      ]);
      expect([
        options.enabled,
        options.retry,
        options.refetchOnWindowFocus,
      ]).toEqual([true, false, false]);
    }
    const savedPersonal = await personal.queryFn();
    const savedHome = await home.queryFn();
    const savedBank = await bank.queryFn();
    const savedFederal = await federal.queryFn();
    const savedState = await state.queryFn();

    expect([
      savedPersonal,
      savedHome,
      savedBank,
      savedFederal,
      savedState,
    ]).toEqual(bodies.map(([, body]) => body));
    expect(selectGPEmployeePersonalDetails(savedPersonal)).toEqual(
      personalDetails,
    );
    expect(selectGPEmployeeHomeAddress(savedHome)).toEqual(address);
    expect(selectGPEmployeeBankAccount(savedBank)).toEqual(bankDetails);
    expect(selectGPEmployeeFederalTaxes(savedFederal)).toEqual(federalTaxes);
    expect(selectGPEmployeeStateTaxes(savedState)).toEqual(stateTaxes);
    expect(
      requests.map((request) => [
        request.method,
        request.url,
        request.headers.get('x-rf-employment-id'),
      ]),
    ).toEqual(
      cases.map(([, , path]) => [
        'GET',
        `https://gateway.test/v1/employee/${path}`,
        employmentId,
      ]),
    );
    expect(
      gpEmployeeStateTaxesOptions(client, employmentId, {
        ...usEmployee,
        jurisdiction: 'CA',
      }).queryKey,
    ).not.toEqual(state.queryKey);
  });

  it('does not request bank details when completed enrollment has no bank substep', async () => {
    const { client, requests } = fakeClient({ data: {} });
    const bank = gpEmployeeBankAccountOptions(
      client,
      employmentId,
      completedEnrollmentWithoutBank,
    );

    expect(bank.enabled).toBe(false);
    await expect(bank.queryFn()).rejects.toThrow('Cannot fetch');
    expect(requests).toEqual([]);
  });

  it('does not request taxes before enrollment completes when a bank substep is present', async () => {
    const { client, requests } = fakeClient({ data: {} });
    const notEnrolled = {
      ...usEmployee,
      onboardingStatus: bankSubstepWithoutCompletedEnrollment,
    };
    const bank = gpEmployeeBankAccountOptions(
      client,
      employmentId,
      bankSubstepWithoutCompletedEnrollment,
    );
    const federal = gpEmployeeFederalTaxesOptions(
      client,
      employmentId,
      notEnrolled,
    );
    const state = gpEmployeeStateTaxesOptions(
      client,
      employmentId,
      notEnrolled,
    );

    expect(bank.enabled).toBe(true);
    for (const option of [federal, state]) {
      expect(option.enabled).toBe(false);
      await expect(option.queryFn()).rejects.toThrow('Cannot fetch');
    }
    expect(requests).toEqual([]);
  });

  it('does not call bank or tax endpoints when their other eligibility inputs are invalid', async () => {
    const { client, requests } = fakeClient({ data: {} });
    const nonUS = { ...usEmployee, countryCode: 'CAN' };
    const options = [
      gpEmployeePersonalDetailsOptions(client, ''),
      gpEmployeeFederalTaxesOptions(client, employmentId, nonUS),
      gpEmployeeStateTaxesOptions(client, employmentId, nonUS),
      gpEmployeeStateTaxesOptions(client, employmentId, {
        ...usEmployee,
        jurisdiction: undefined,
      }),
    ];

    for (const option of options) {
      expect(option.enabled).toBe(false);
      await expect(option.queryFn()).rejects.toThrow('Cannot fetch');
    }
    expect(requests).toEqual([]);
  });

  it('rejects an API error instead of caching it as saved values', async () => {
    const { client } = fakeClient({ message: 'Not found' }, 404);
    const error = await gpEmployeeFederalTaxesOptions(
      client,
      employmentId,
      usEmployee,
    )
      .queryFn()
      .catch((error: unknown) => error);
    expect(error).toBeInstanceOf(RequestError);
    expect(error).toMatchObject({ status: 404 });
  });
});

it('rejects a failed employment lookup with a RequestError and its HTTP status', async () => {
  const { client } = fakeClient({ message: 'Not found' }, 404);
  const error = await gpEmployeeEmploymentOptions(client, employmentId)
    .queryFn()
    .catch((error: unknown) => error);

  expect(error).toBeInstanceOf(RequestError);
  expect(error).toMatchObject({ status: 404 });
});

it('reuses the shared employment and onboarding queries without changing their cache shape', async () => {
  const employment = fakeClient({
    data: {
      employment: {
        country: { code: 'USA' },
        work_address_details: { state: 'NY' },
      },
    },
  });
  const onboarding = fakeClient({ data: { steps } });
  const lookup = gpEmployeeEmploymentOptions(employment.client, employmentId);
  const status = gpEmployeeOnboardingStepsOptions(
    onboarding.client,
    employmentId,
  );

  expect(lookup.queryKey).toEqual(
    employmentOptions(employment.client, employmentId).queryKey,
  );
  expect(status.queryKey).toEqual(
    gpOnboardingStepsOptions(onboarding.client, employmentId).queryKey,
  );
  expect(
    gpEmployeeEmploymentOptions(employment.client, employmentId, 'USA').enabled,
  ).toBe(false);
  expect(selectGPEmployeeLocation(await lookup.queryFn())).toEqual({
    countryCode: 'USA',
    jurisdiction: 'NY',
  });
  expect(
    selectIsGPOnboardingComplete(
      selectGPOnboardingSteps(await status.queryFn()),
    ),
  ).toBe(true);
});
