import { createClient } from '../client/client';
import { getV1CountriesCountryCodeForm } from '../client/sdk.gen';
import { RequestError } from '../errors';
import { countriesOptions } from './countries';
import { employmentOptions, strictEmploymentOptions } from './employment';
import {
  createGPEmploymentMutationWithVersion,
  createGPEmploymentResponseMutationWithVersion,
  type GPAdminJsonSchemaVersion,
  gpFormSchemaOptions,
  gpFormSchemaOptionsWithVersion,
  gpOnboardingStepsOptions,
  gpLegalEntitiesOptions,
  resolveGPAdminJsonSchemaVersion,
  selectDefaultGPLegalEntityId,
  selectGPCountryOptions,
  selectGPFormSchema,
  selectGPLegalEntities,
  selectGPOnboardingSteps,
  selectIsGPOnboardingComplete,
  toGPStepError,
  toGPSubmitError,
  updateGPAdministrativeDetailsMutationWithVersion,
  updateGPBasicInformationMutationWithVersion,
  updateGPContractDetailsMutationWithVersion,
} from './gpAdminOnboarding';

type Recorded = { url: URL; method: string; body: unknown };

function fakeClient(status: number, body: unknown) {
  const requests: Recorded[] = [];
  const client = createClient({
    baseUrl: 'https://gateway.test',
    fetch: async (input: RequestInfo | URL) => {
      const request = input as Request;
      const text = await request.text();
      requests.push({
        url: new URL(request.url),
        method: request.method,
        body: text ? JSON.parse(text) : undefined,
      });
      return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });
  return { client, requests };
}

describe('strict employment and hardened countries queries', () => {
  it.each([404, 503])(
    'rejects HTTP %i with RequestError while keeping legacy employmentOptions non-throwing',
    async (status) => {
      const body = { message: 'Could not load data' };
      const { client } = fakeClient(status, body);
      const employment = strictEmploymentOptions(client, 'emp-1');
      const countries = countriesOptions(client, 'gp-admin');
      const legacyEmployment = employmentOptions(client, 'emp-1');

      for (const options of [employment, countries]) {
        const error = await options
          .queryFn()
          .catch((thrown: unknown) => thrown);
        expect(error).toBeInstanceOf(RequestError);
        expect(error).toMatchObject({ status, body, response: { status } });
      }
      expect(employment.queryKey).toEqual(legacyEmployment.queryKey);
      await expect(legacyEmployment.queryFn()).resolves.toMatchObject({
        error: body,
      });
    },
  );
});

it('rejects null GP reads for legal entities and onboarding steps queries', async () => {
  const { client } = fakeClient(200, null);
  const legalEntities = gpLegalEntitiesOptions(client, 'company-1');
  const onboardingSteps = gpOnboardingStepsOptions(client, 'emp-1');

  for (const options of [legalEntities, onboardingSteps]) {
    await expect(options.queryFn()).rejects.toBeInstanceOf(RequestError);
  }
});

it('keeps sibling field paths distinct when adapting an HTTP 422 for the form', async () => {
  const body = {
    errors: {
      'basic_information[address]': { city: ['Address city is invalid'] },
      '/basic_information/billing': { city: ['Billing city is invalid'] },
    },
  };
  const { client } = fakeClient(422, body);
  const error = await createGPEmploymentMutationWithVersion(client)
    .mutationFn({
      countryCode: 'CAN',
      legalEntityId: 'le-1',
      basicInformation: {},
    })
    .catch((thrown: unknown) => thrown);

  expect(error).toBeInstanceOf(RequestError);
  expect(error).toMatchObject({ status: 422, errors: body.errors });
  expect(
    toGPSubmitError(error, 'global_payroll_basic_information').fieldErrors,
  ).toEqual([
    {
      field: 'address.city',
      messages: ['Address city is invalid'],
      userFriendlyLabel: 'address.city',
    },
    {
      field: 'billing.city',
      messages: ['Billing city is invalid'],
      userFriendlyLabel: 'billing.city',
    },
  ]);
});

describe('selectGPLegalEntities', () => {
  it('keeps only the legal entities with global payroll enabled', () => {
    const response = {
      data: {
        data: {
          legal_entities: [
            { id: 'usa', country_code: 'USA', global_payroll_enabled: false },
            { id: 'pri', country_code: 'PRI', global_payroll_enabled: true },
          ],
        },
      },
    } as unknown as Parameters<typeof selectGPLegalEntities>[0];

    expect(selectGPLegalEntities(response)).toEqual([
      { id: 'pri', country_code: 'PRI', global_payroll_enabled: true },
    ]);
  });
});

describe('gpOnboardingStepsOptions', () => {
  it('reads the onboarding steps of the employment', async () => {
    const { client, requests } = fakeClient(200, { data: { steps: [] } });
    const options = gpOnboardingStepsOptions(client, 'emp-1');

    await options.queryFn();

    expect(options.queryKey).toEqual(['gp-admin', 'onboarding-steps', 'emp-1']);
    expect(requests[0].method).toBe('GET');
    expect(requests[0].url.pathname).toBe(
      '/v1/employments/emp-1/onboarding-steps',
    );
  });

  it('rejects with a RequestError when the API refuses the request', async () => {
    const body = { message: 'Not Found' };
    const { client } = fakeClient(404, body);

    const error = await gpOnboardingStepsOptions(client, 'emp-1')
      .queryFn()
      .catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(RequestError);
    expect(error).toMatchObject({ status: 404, body });
  });
});

describe('selectGPOnboardingSteps', () => {
  it('returns the steps inside the response envelope', () => {
    const steps = [{ type: 'completion', sub_steps: [] }];
    const response = { data: { data: { steps } } } as unknown as Parameters<
      typeof selectGPOnboardingSteps
    >[0];

    expect(selectGPOnboardingSteps(response)).toEqual(steps);
  });

  it('returns no steps when there is no data', () => {
    const response = {} as Parameters<typeof selectGPOnboardingSteps>[0];

    expect(selectGPOnboardingSteps(response)).toEqual([]);
  });
});

describe('selectIsGPOnboardingComplete', () => {
  const asSteps = (steps: unknown) =>
    steps as Parameters<typeof selectIsGPOnboardingComplete>[0];

  it('is complete once the first sub-step of the completion step is completed', () => {
    expect(
      selectIsGPOnboardingComplete(
        asSteps([{ type: 'completion', sub_steps: [{ status: 'completed' }] }]),
      ),
    ).toBe(true);
  });

  it.each([
    [
      'the completion sub-step is pending',
      [{ type: 'completion', sub_steps: [{ status: 'pending' }] }],
    ],
    [
      'the completion sub-step is in progress',
      [{ type: 'completion', sub_steps: [{ status: 'in_progress' }] }],
    ],
    [
      'there is no completion step',
      [{ type: 'contract_details', sub_steps: [{ status: 'completed' }] }],
    ],
    ['there are no steps', []],
  ])('is not complete when %s', (_, steps) => {
    expect(selectIsGPOnboardingComplete(asSteps(steps))).toBe(false);
  });
});

describe('gpLegalEntitiesOptions', () => {
  it('uses a cache key of its own', () => {
    const { client } = fakeClient(200, {});

    expect(gpLegalEntitiesOptions(client, 'company-1').queryKey).toEqual([
      'gp-admin',
      'legal-entities',
      'company-1',
    ]);
  });
});

describe('selectDefaultGPLegalEntityId', () => {
  it('returns the provided legal entity even when the list is empty', () => {
    expect(selectDefaultGPLegalEntityId([], 'provided')).toBe('provided');
  });

  it('returns the first legal entity, even when the second one is in the country of the employment', () => {
    const legalEntities = [
      { id: 'usa', country_code: 'USA', global_payroll_enabled: true },
      { id: 'pri', country_code: 'PRI', global_payroll_enabled: true },
    ];

    expect(selectDefaultGPLegalEntityId(legalEntities)).toBe('usa');
  });

  it('returns undefined when there is no legal entity', () => {
    expect(selectDefaultGPLegalEntityId([])).toBeUndefined();
  });
});

describe('selectGPFormSchema', () => {
  it('returns the schema inside the response envelope', () => {
    const schema = { type: 'object', properties: {} };
    const response = { data: { data: schema } } as unknown as Parameters<
      typeof selectGPFormSchema
    >[0];

    expect(selectGPFormSchema(response)).toEqual(schema);
  });

  it('returns an empty schema for a raw error response', async () => {
    const { client } = fakeClient(404, { message: 'Form not found' });
    const response = await getV1CountriesCountryCodeForm({
      client,
      headers: { Authorization: '' },
      path: { country_code: 'PRI', form: 'global_payroll_basic_information' },
    });

    expect(selectGPFormSchema(response)).toEqual({});
  });
});

describe('resolveGPAdminJsonSchemaVersion', () => {
  const byCountry: Partial<Record<'PRI' | 'DEU', GPAdminJsonSchemaVersion>> = {
    PRI: { global_payroll_basic_information: 'latest' },
  };
  const options = {
    jsonSchemaVersion: {
      global_payroll_basic_information: 2,
      global_payroll_contract_details: 3,
    },
    jsonSchemaVersionByCountry: byCountry,
  };

  it.each([
    ['PRI', 'global_payroll_basic_information', 'latest'],
    ['PRI', 'global_payroll_contract_details', 3],
    ['DEU', 'global_payroll_basic_information', 2],
    ['PRI', 'global_payroll_administrative_details', 'latest'],
    [undefined, 'global_payroll_basic_information', 2],
    [undefined, 'global_payroll_administrative_details', 'latest'],
  ] as const)('resolves %s %s to %s', (countryCode, form, version) => {
    expect(resolveGPAdminJsonSchemaVersion(options, countryCode, form)).toBe(
      version,
    );
  });

  it('defaults to latest without options', () => {
    expect(
      resolveGPAdminJsonSchemaVersion(
        undefined,
        'PRI',
        'global_payroll_basic_information',
      ),
    ).toBe('latest');
  });
});

describe('gpFormSchemaOptions', () => {
  it.each([undefined, 'emp-1'])(
    'keeps the legacy key and parameters without a version for employment %s',
    async (employmentId) => {
      const { client, requests } = fakeClient(200, { data: {} });
      const args = [
        client,
        'PRI',
        'global_payroll_basic_information',
        employmentId,
      ] as const;
      const legacy = gpFormSchemaOptions(...args);
      const options = gpFormSchemaOptionsWithVersion(...args);

      await legacy.queryFn();
      await options.queryFn();

      expect(options.queryKey).toEqual(legacy.queryKey);
      expect(requests[0].url.pathname).toBe(
        '/v1/countries/PRI/global_payroll_basic_information',
      );
      expect(requests[1].url.pathname).toBe(
        '/v1/countries/PRI/global_payroll_basic_information',
      );
      expect(requests[0].url.searchParams.get('employment_id')).toBe(
        employmentId ?? null,
      );
      expect(requests[1].url.search).toBe(requests[0].url.search);
    },
  );

  it('isolates explicit schema versions from each other and the legacy cache', () => {
    const client = createClient();
    const args = [
      client,
      'PRI',
      'global_payroll_contract_details',
      'emp-1',
    ] as const;
    const legacy = gpFormSchemaOptions(...args);
    const pinned = gpFormSchemaOptionsWithVersion(...args, 2);
    const latest = gpFormSchemaOptionsWithVersion(...args, 'latest');

    expect(pinned.queryKey).not.toEqual(latest.queryKey);
    expect(pinned.queryKey).not.toEqual(legacy.queryKey);
    expect(latest.queryKey).not.toEqual(legacy.queryKey);
  });

  it.each([2, 'latest'] as const)(
    'requests version %s alongside the employment',
    async (version) => {
      const { client, requests } = fakeClient(200, { data: {} });
      const options = gpFormSchemaOptionsWithVersion(
        client,
        'PRI',
        'global_payroll_contract_details',
        'emp-1',
        version,
      );

      await options.queryFn();

      expect(Object.fromEntries(requests[0].url.searchParams)).toEqual({
        employment_id: 'emp-1',
        json_schema_version: String(version),
      });
    },
  );

  it('can fetch a pinned schema before an employment exists', async () => {
    const { client, requests } = fakeClient(200, { data: {} });
    const options = gpFormSchemaOptionsWithVersion(
      client,
      'PRI',
      'global_payroll_basic_information',
      undefined,
      2,
    );

    await options.queryFn();

    expect(Object.fromEntries(requests[0].url.searchParams)).toEqual({
      json_schema_version: '2',
    });
  });

  it('rejects empty 2xx payloads on gpFormSchemaOptions', async () => {
    const { client } = fakeClient(200, {});
    await expect(
      gpFormSchemaOptions(
        client,
        'PRI',
        'global_payroll_basic_information',
      ).queryFn(),
    ).rejects.toBeInstanceOf(RequestError);
  });

  it('rejects HTTP 200 envelopes whose inner resource is null or missing across query factories', async () => {
    const { client: nullDataClient } = fakeClient(200, { data: null });
    const { client: nullEmploymentClient } = fakeClient(200, {
      data: { employment: null },
    });
    const { client: nullEntitiesClient } = fakeClient(200, {
      data: { legal_entities: null },
    });
    const { client: nullStepsClient } = fakeClient(200, {
      data: { steps: null },
    });

    await expect(
      countriesOptions(nullDataClient).queryFn(),
    ).rejects.toBeInstanceOf(RequestError);
    await expect(
      strictEmploymentOptions(nullEmploymentClient, 'emp-1').queryFn(),
    ).rejects.toBeInstanceOf(RequestError);
    await expect(
      gpLegalEntitiesOptions(nullEntitiesClient, 'comp-1').queryFn(),
    ).rejects.toBeInstanceOf(RequestError);
    await expect(
      gpOnboardingStepsOptions(nullStepsClient, 'emp-1').queryFn(),
    ).rejects.toBeInstanceOf(RequestError);
    await expect(
      gpFormSchemaOptions(
        nullDataClient,
        'PRI',
        'global_payroll_basic_information',
      ).queryFn(),
    ).rejects.toBeInstanceOf(RequestError);
  });

  it.each([null, {}, { data: null }, { data: [] }])(
    'rejects a successful response without a schema object: %j',
    async (body) => {
      const { client } = fakeClient(200, body);
      const options = gpFormSchemaOptions(
        client,
        'PRI',
        'global_payroll_basic_information',
      );

      await expect(options.queryFn()).rejects.toBeInstanceOf(RequestError);
    },
  );
});

describe('createGPEmploymentResponseMutationWithVersion', () => {
  const args = {
    countryCode: 'PRI',
    legalEntityId: 'pri',
    basicInformation: { name: 'Ana' },
  };

  it('creates a global payroll employee and returns the raw API response', async () => {
    const { client, requests } = fakeClient(201, {
      data: { employment: { id: 'emp-1' } },
    });

    const response =
      await createGPEmploymentResponseMutationWithVersion(client).mutationFn(
        args,
      );

    expect(response.data).toEqual({ data: { employment: { id: 'emp-1' } } });
    expect(requests[0].method).toBe('POST');
    expect(requests[0].url.pathname).toBe('/v1/employments');
    expect(requests[0].url.search).toBe('');
    expect(requests[0].body).toEqual({
      type: 'global_payroll_employee',
      country_code: 'PRI',
      engaged_by_entity_slug: 'pri',
      basic_information: { name: 'Ana' },
    });
  });

  it('rejects with a RequestError when the API refuses the creation', async () => {
    const body = {
      message: 'Unprocessable Entity',
      errors: { basic_information: { personal_email: ['is invalid'] } },
    };
    const { client } = fakeClient(422, body);

    const error = await createGPEmploymentResponseMutationWithVersion(client)
      .mutationFn(args)
      .catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(RequestError);
    expect(error).toMatchObject({
      status: 422,
      message: 'Unprocessable Entity',
      body,
      errors: body.errors,
    });
  });
});

describe('createGPEmploymentMutationWithVersion', () => {
  const args = {
    countryCode: 'PRI',
    legalEntityId: 'pri',
    basicInformation: { name: 'Ana' },
  };

  it('creates a global payroll employee and returns its id and the response', async () => {
    const { client, requests } = fakeClient(201, {
      data: { employment: { id: 'emp-1' } },
    });

    await expect(
      createGPEmploymentMutationWithVersion(client).mutationFn(args),
    ).resolves.toEqual({
      employmentId: 'emp-1',
      data: { data: { employment: { id: 'emp-1' } } },
    });
    expect(requests[0].method).toBe('POST');
    expect(requests[0].body).toEqual({
      type: 'global_payroll_employee',
      country_code: 'PRI',
      engaged_by_entity_slug: 'pri',
      basic_information: { name: 'Ana' },
    });
  });

  it("sends the partner's external id when one is given", async () => {
    const { client, requests } = fakeClient(201, {
      data: { employment: { id: 'emp-1' } },
    });

    await createGPEmploymentMutationWithVersion(client).mutationFn({
      ...args,
      externalId: 'ext-1',
    });

    expect(requests[0].body).toEqual({
      type: 'global_payroll_employee',
      country_code: 'PRI',
      engaged_by_entity_slug: 'pri',
      basic_information: { name: 'Ana' },
      external_id: 'ext-1',
    });
  });

  it('sends no external id when none is given', async () => {
    const { client, requests } = fakeClient(201, {
      data: { employment: { id: 'emp-1' } },
    });

    await createGPEmploymentMutationWithVersion(client).mutationFn(args);

    expect(requests[0].body).not.toHaveProperty('external_id');
  });

  it('rejects with a RequestError that keeps the status, the API message and the field errors', async () => {
    const body = {
      message: 'Unprocessable Entity',
      errors: { basic_information: { personal_email: ['is invalid'] } },
    };
    const { client } = fakeClient(422, body);

    const error = await createGPEmploymentMutationWithVersion(client)
      .mutationFn(args)
      .catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(RequestError);
    expect(error).toMatchObject({
      status: 422,
      message: 'Unprocessable Entity',
      body,
      errors: body.errors,
    });
  });
});

describe('updateGPBasicInformationMutationWithVersion', () => {
  const args = { employmentId: 'emp-1', basicInformation: { name: 'Ana' } };

  it('updates the basic information of the existing employment', async () => {
    const { client, requests } = fakeClient(200, {
      data: { employment: { id: 'emp-1' } },
    });

    const response =
      await updateGPBasicInformationMutationWithVersion(client).mutationFn(
        args,
      );

    expect(response.data).toEqual({ data: { employment: { id: 'emp-1' } } });
    expect(requests[0].method).toBe('PUT');
    expect(requests[0].url.pathname).toBe(
      '/v2/employments/emp-1/basic-information',
    );
    expect(requests[0].url.search).toBe('');
    expect(requests[0].body).toEqual({ basic_information: { name: 'Ana' } });
  });

  it('rejects with a RequestError when the API refuses the update', async () => {
    const body = {
      message: 'Unprocessable Entity',
      errors: { basic_information: { personal_email: ['is invalid'] } },
    };
    const { client } = fakeClient(422, body);

    const error = await updateGPBasicInformationMutationWithVersion(client)
      .mutationFn(args)
      .catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(RequestError);
    expect(error).toMatchObject({ status: 422, body });
  });
});

it('uses the submitted version before the create fallback and omits unconfigured versions', async () => {
  const body = { data: { employment: { id: 'emp-1' } } };
  const { client, requests } = fakeClient(201, body);
  const input = {
    countryCode: 'PRI',
    legalEntityId: 'entity-1',
    basicInformation: {},
  };
  const createEmployment = createGPEmploymentMutationWithVersion(client, 2);

  await expect(
    createEmployment.mutationFn({ ...input, jsonSchemaVersion: 'latest' }),
  ).resolves.toEqual({ employmentId: 'emp-1', data: body });
  await createEmployment.mutationFn(input);
  await createGPEmploymentResponseMutationWithVersion(client).mutationFn(input);

  expect(
    requests.map(({ url }) => Object.fromEntries(url.searchParams)),
  ).toEqual([
    { json_schema_version: 'latest' },
    { json_schema_version: '2' },
    {},
  ]);
});

it('uses the submitted version, then the fallback, and omits unconfigured versions on each update endpoint', async () => {
  const { client, requests } = fakeClient(200, { data: {} });
  const employmentId = 'emp-1';

  const updateBasic = updateGPBasicInformationMutationWithVersion(client, 1);
  const updateContract = updateGPContractDetailsMutationWithVersion(client, 1);
  const updateAdmin = updateGPAdministrativeDetailsMutationWithVersion(
    client,
    1,
  );

  await updateBasic.mutationFn({
    employmentId,
    basicInformation: {},
    jsonSchemaVersion: 2,
  });
  await updateBasic.mutationFn({ employmentId, basicInformation: {} });
  await updateGPBasicInformationMutationWithVersion(client).mutationFn({
    employmentId,
    basicInformation: {},
  });

  await updateContract.mutationFn({
    employmentId,
    contractDetails: {},
    jsonSchemaVersion: 3,
  });
  await updateContract.mutationFn({ employmentId, contractDetails: {} });
  await updateGPContractDetailsMutationWithVersion(client).mutationFn({
    employmentId,
    contractDetails: {},
  });

  await updateAdmin.mutationFn({
    employmentId,
    administrativeDetails: {},
    jsonSchemaVersion: 'latest',
  });
  await updateAdmin.mutationFn({ employmentId, administrativeDetails: {} });
  await updateGPAdministrativeDetailsMutationWithVersion(client).mutationFn({
    employmentId,
    administrativeDetails: {},
  });

  expect(
    requests.map(({ url }) => Object.fromEntries(url.searchParams)),
  ).toEqual([
    { employment_basic_information_json_schema_version: '2' },
    { employment_basic_information_json_schema_version: '1' },
    {},
    { contract_details_json_schema_version: '3' },
    { contract_details_json_schema_version: '1' },
    {},
    { administrative_details_json_schema_version: 'latest' },
    { administrative_details_json_schema_version: '1' },
    {},
  ]);
});

describe('a response that is not JSON', () => {
  function textClient(status: number, text: string, contentType: string) {
    return createClient({
      baseUrl: 'https://gateway.test',
      fetch: async () =>
        new Response(text, {
          status,
          headers: { 'Content-Type': contentType },
        }),
    });
  }

  it.each([
    [502, '<html><body><h1>502 Bad Gateway</h1></body></html>', 'text/html'],
    [503, 'Service Unavailable', 'text/plain'],
  ])(
    'gives a status message and a generic form message for a %i',
    async (status, text, contentType) => {
      const error = await createGPEmploymentMutationWithVersion(
        textClient(status, text, contentType),
      )
        .mutationFn({
          countryCode: 'PRI',
          legalEntityId: 'pri',
          basicInformation: { name: 'Ana' },
        })
        .catch((thrown: unknown) => thrown);

      expect(error).toBeInstanceOf(RequestError);
      expect((error as RequestError).message).toBe(
        `Request failed with status ${status}`,
      );
      expect(
        toGPSubmitError(error, 'global_payroll_basic_information'),
      ).toEqual({
        message: 'Something went wrong. Please try again later.',
        fieldErrors: [],
      });
    },
  );
});

describe('toGPSubmitError', () => {
  const error = new RequestError(422, {
    errors: {
      basic_information: {
        name: ['is required'],
        address: { city: ['is too long', 'has invalid characters'] },
      },
      contract_details: { job_title: ['is invalid'] },
      provisional_start_date: ['must be in the future'],
    },
  });
  const shownOnField = ({ field }: { field: string }) =>
    field === 'name' || field === 'address.city';

  it.each([
    [{ error: 'Not allowed' }, 'Not allowed'],
    [
      { errors: { code: 'not_found', message: 'Company not found' } },
      'Company not found',
    ],
    [
      {
        message: 'Outer summary',
        error: { message: { message: 'Already exists' } },
      },
      'Already exists',
    ],
  ])('uses the same API message as the step error for %j', (body, message) => {
    const requestError = new RequestError(422, body);

    expect(toGPSubmitError(requestError)).toEqual({ message, fieldErrors: [] });
    expect(toGPSubmitError(body)).toEqual({ message, fieldErrors: [] });
    expect(toGPSubmitError(requestError).message).toBe(
      toGPStepError(requestError).error.message,
    );
  });

  it('removes the submitted request key from the field paths', () => {
    expect(
      toGPSubmitError(error, 'global_payroll_basic_information').fieldErrors,
    ).toEqual([
      { field: 'name', messages: ['is required'], userFriendlyLabel: 'name' },
      {
        field: 'address.city',
        messages: ['is too long', 'has invalid characters'],
        userFriendlyLabel: 'address.city',
      },
      {
        field: 'contract_details.job_title',
        messages: ['is invalid'],
        userFriendlyLabel: 'job_title',
      },
      {
        field: 'provisional_start_date',
        messages: ['must be in the future'],
        userFriendlyLabel: 'provisional_start_date',
      },
    ]);
  });

  it('lists only the field errors that are not shown under a field', () => {
    expect(
      toGPSubmitError(error, 'global_payroll_basic_information', shownOnField)
        .message,
    ).toBe(
      'job_title: is invalid; provisional_start_date: must be in the future',
    );
  });

  it('lists every field error when no form shows them', () => {
    expect(toGPSubmitError(error).message).toBe(
      'name: is required; address.city: is too long, has invalid characters; job_title: is invalid; provisional_start_date: must be in the future',
    );
  });

  it('puts the API message first, without request keys', () => {
    expect(
      toGPSubmitError(
        new RequestError(422, {
          message: 'Check basic_information.name',
          errors: {
            basic_information: { name: ['is required'] },
            unknown: ['needs a correction'],
          },
        }),
        'global_payroll_basic_information',
        shownOnField,
      ).message,
    ).toBe('Check name; unknown: needs a correction');
  });

  it('keeps a request key that ends a sentence of the API message', () => {
    expect(
      toGPSubmitError(
        new RequestError(422, { message: 'Please complete contract_details.' }),
        'global_payroll_basic_information',
      ).message,
    ).toBe('Please complete contract_details.');
  });

  it('asks for a correction when every field error is shown under its field', () => {
    expect(
      toGPSubmitError(
        new RequestError(422, {
          errors: { basic_information: { name: ['is required'] } },
        }),
        'global_payroll_basic_information',
        shownOnField,
      ).message,
    ).toBe('Some fields need a correction.');
  });

  it('uses a generic sentence when the API gives nothing readable', () => {
    expect(
      toGPSubmitError(
        new RequestError(500, { errors: { name: [{ nested: {} }] } }),
        'global_payroll_basic_information',
      ).message,
    ).toBe('Something went wrong. Please try again later.');
  });

  it('shows a nested API message with a param as the error of that field', () => {
    const nested = new RequestError(422, {
      error: {
        message: {
          code: 'parameter_value_invalid',
          message: 'Your company name is mentioned in the role description',
          param: 'role_description',
        },
      },
    });

    expect(toGPSubmitError(nested, 'global_payroll_contract_details')).toEqual({
      message:
        'role_description: Your company name is mentioned in the role description',
      fieldErrors: [
        {
          field: 'role_description',
          messages: ['Your company name is mentioned in the role description'],
          userFriendlyLabel: 'role_description',
        },
      ],
    });
    expect(
      toGPSubmitError(
        nested,
        'global_payroll_contract_details',
        ({ field }) => field === 'role_description',
      ).message,
    ).toBe('Some fields need a correction.');
  });

  it('uses a nested API message without a param as the message', () => {
    expect(
      toGPSubmitError(
        new RequestError(409, {
          error: { message: { code: 'conflict', message: 'Already exists' } },
        }),
        'global_payroll_basic_information',
      ),
    ).toEqual({ message: 'Already exists', fieldErrors: [] });
  });
});

describe('toGPStepError', () => {
  const genericMessage = 'Something went wrong. Please try again later.';
  const roleDescriptionError = {
    code: 'parameter_value_invalid',
    message: 'Your company name is mentioned in the role description',
    param: 'role_description',
  };

  it('keeps the status, the API body and the field errors of the submitted form', () => {
    const body = {
      message: 'Unprocessable Entity',
      errors: { basic_information: { name: ['is required'] } },
    };

    const stepError = toGPStepError(
      new RequestError(422, body),
      'global_payroll_basic_information',
    );

    expect(stepError).toEqual({
      error: expect.any(RequestError),
      rawError: body,
      fieldErrors: [
        { field: 'name', messages: ['is required'], userFriendlyLabel: 'name' },
      ],
    });
    expect(stepError.error).toMatchObject({
      message: 'Unprocessable Entity',
      status: 422,
      body,
    });
  });

  it.each([
    [
      'a nested message with a param',
      { error: { message: roleDescriptionError } },
      genericMessage,
    ],
    [
      'a nested message without a param',
      { error: { message: { code: 'conflict', message: 'Already exists' } } },
      'Already exists',
    ],
    [
      'a nested message with no text',
      { error: { message: { code: 'boom' } } },
      genericMessage,
    ],
    [
      'an errors map with a message',
      { message: 'Validation error', errors: { name: ['Name is required'] } },
      'Validation error',
    ],
    [
      'an errors map with no message',
      { errors: { name: ['Name is required'] } },
      genericMessage,
    ],
    [
      'a nested message without a param next to an errors map',
      {
        error: {
          message: { code: 'conflict', message: 'Already exists' },
          errors: { name: ['is required'] },
        },
      },
      'Already exists',
    ],
    [
      'a top-level message next to an envelope with a nested message',
      {
        message: 'Outer summary',
        error: { message: { message: 'Already exists' } },
      },
      'Already exists',
    ],
    [
      'an errors map outside the envelope of a nested message with a param',
      { errors: {}, error: { message: roleDescriptionError } },
      genericMessage,
    ],
    ['an error given as a string', { error: 'Not allowed' }, 'Not allowed'],
    [
      'a code and a message inside the errors map',
      { errors: { code: 'not_found', message: 'Company not found' } },
      'Company not found',
    ],
    [
      'an HTML body',
      '<html><body><h1>502 Bad Gateway</h1></body></html>',
      genericMessage,
    ],
    ['a plain-text body', 'Service Unavailable', genericMessage],
    ['an empty body', {}, genericMessage],
  ])(
    'reads the step message with React first and the wider API reading second for %s',
    (_, body, message) => {
      const stepError = toGPStepError(new RequestError(422, body));

      expect(stepError.error).toBeInstanceOf(RequestError);
      expect(stepError.error).toMatchObject({ message, status: 422, body });
    },
  );

  it('keeps the field error of a nested API message the API refused the step with', async () => {
    const body = { error: { message: roleDescriptionError } };
    const { client } = fakeClient(422, body);

    const error = await createGPEmploymentMutationWithVersion(client)
      .mutationFn({
        countryCode: 'PRI',
        legalEntityId: 'pri',
        basicInformation: { name: 'Ana' },
      })
      .catch((thrown: unknown) => thrown);

    const stepError = toGPStepError(error, 'global_payroll_basic_information');

    expect(stepError).toEqual({
      error: expect.any(RequestError),
      rawError: body,
      fieldErrors: [
        {
          field: 'role_description',
          messages: ['Your company name is mentioned in the role description'],
          userFriendlyLabel: 'role_description',
        },
      ],
    });
    expect(stepError.error).toMatchObject({
      message: genericMessage,
      status: 422,
      body,
    });
  });

  it('wraps an error without an API body', () => {
    const error = new Error('No legal entity with global payroll enabled.');

    expect(toGPStepError(error)).toEqual({
      error,
      rawError: { message: 'No legal entity with global payroll enabled.' },
      fieldErrors: [],
    });
  });
});

describe('selectGPCountryOptions', () => {
  it('gives one option per country from the shared query, including countries without EOR onboarding', async () => {
    const { client } = fakeClient(200, {
      data: [
        { name: 'Portugal', code: 'PRT', eor_onboarding: true },
        { name: 'Spain', code: 'ESP', eor_onboarding: false },
      ],
    });
    const response = await countriesOptions(client, 'gp-admin').queryFn();

    expect(selectGPCountryOptions(response)).toEqual([
      { label: 'Portugal', value: 'PRT' },
      { label: 'Spain', value: 'ESP' },
    ]);
  });

  it('gives no option when the response has no countries', () => {
    const response = { data: {} } as unknown as Parameters<
      typeof selectGPCountryOptions
    >[0];

    expect(selectGPCountryOptions(response)).toEqual([]);
  });
});
