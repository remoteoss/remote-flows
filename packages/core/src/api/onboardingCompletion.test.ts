import { createClient } from '../client/client';
import {
  convertCurrencyMutation,
  createReserveInvoiceMutation,
  employmentAgreementPreviewOptions,
  employmentInviteMutation,
  employmentOnboardingReservesStatusOptions,
  jobTitleEligibilityCheckOptions,
  selectEmploymentAgreementPreview,
  selectEmploymentOnboardingReservesStatus,
  selectJobTitleEligibilityCheck,
} from './onboardingCompletion';

function fakeClient(body: unknown, status = 200) {
  const requests: Request[] = [];
  const client = createClient({
    baseUrl: 'https://gateway.test',
    fetch: async (input: RequestInfo | URL) => {
      requests.push(input as Request);
      return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });
  return { client, requests };
}

describe('employmentOnboardingReservesStatusOptions', () => {
  it('keeps the key, request, raw response and status selector', async () => {
    const body = { data: { status: 'deposit_required', policies: [] } };
    const { client, requests } = fakeClient(body);
    const options = employmentOnboardingReservesStatusOptions(
      client,
      'company-1',
      'employment-1',
    );
    const response = await options.queryFn();

    expect([options.queryKey, options.retry]).toEqual([
      ['employment-onboarding-reserves-status', 'company-1', 'employment-1'],
      false,
    ]);
    expect([
      requests[0].method,
      requests[0].url,
      requests[0].headers.get('Authorization'),
    ]).toEqual([
      'GET',
      'https://gateway.test/v1/companies/company-1/employments/employment-1/onboarding-reserves-status',
      '',
    ]);
    expect(response.data).toEqual(body);
    expect(selectEmploymentOnboardingReservesStatus(response)).toBe(
      'deposit_required',
    );
  });

  it('preserves missing IDs in the key and an absent status in the selector', async () => {
    const { client } = fakeClient({ data: {} });
    const options = employmentOnboardingReservesStatusOptions(
      client,
      undefined,
      undefined,
    );

    expect(options.queryKey).toEqual([
      'employment-onboarding-reserves-status',
      undefined,
      undefined,
    ]);
    expect(
      selectEmploymentOnboardingReservesStatus(await options.queryFn()),
    ).toBeUndefined();
  });
});

describe('employmentAgreementPreviewOptions', () => {
  it('keeps the key, request, raw response and agreement selector', async () => {
    const agreement = { content: 'preview', name: 'agreement.pdf' };
    const body = { data: { employment_agreement: agreement } };
    const { client, requests } = fakeClient(body);
    const options = employmentAgreementPreviewOptions(client, 'employment-1');
    const response = await options.queryFn();

    expect([options.queryKey, options.retry]).toEqual([
      ['employment-agreement-preview', 'employment-1'],
      false,
    ]);
    expect([
      requests[0].method,
      requests[0].url,
      requests[0].headers.get('Authorization'),
    ]).toEqual([
      'GET',
      'https://gateway.test/v1/employments/employment-1/employment-agreement/preview',
      null,
    ]);
    expect(response.data).toEqual(body);
    expect(selectEmploymentAgreementPreview(response)).toEqual(agreement);
  });

  it('preserves a missing ID in the key and an absent agreement in the selector', async () => {
    const { client } = fakeClient({ data: {} });
    const options = employmentAgreementPreviewOptions(client, undefined);

    expect(options.queryKey).toEqual([
      'employment-agreement-preview',
      undefined,
    ]);
    expect(
      selectEmploymentAgreementPreview(await options.queryFn()),
    ).toBeUndefined();
  });
});

describe.each([
  {
    name: 'reserves status',
    options: (client: ReturnType<typeof createClient>) =>
      employmentOnboardingReservesStatusOptions(
        client,
        'company-1',
        'employment-1',
      ),
    message: 'Failed to fetch employment onboarding reserves status',
  },
  {
    name: 'agreement preview',
    options: (client: ReturnType<typeof createClient>) =>
      employmentAgreementPreviewOptions(client, 'employment-1'),
    message: 'Failed to fetch employment agreement preview',
  },
])('$name errors', ({ options, message }) => {
  it.each([
    { body: { error: { message: 'Unavailable' } }, status: 500 },
    { body: null, status: 200 },
  ])(
    'keeps the error message for $status responses',
    async ({ body, status }) => {
      const { client } = fakeClient(body, status);

      await expect(options(client).queryFn()).rejects.toThrow(message);
    },
  );
});

describe('completion mutations', () => {
  it('posts the reserve invoice payload and returns the raw response', async () => {
    const body = { data: { invoice_id: 'invoice-1' } };
    const { client, requests } = fakeClient(body);
    const payload = { employment_slug: 'employment-1' };
    const response =
      await createReserveInvoiceMutation(client).mutationFn(payload);

    expect([requests[0].method, requests[0].url]).toEqual([
      'POST',
      'https://gateway.test/v1/risk-reserve',
    ]);
    expect(await requests[0].json()).toEqual(payload);
    expect(response.data).toEqual(body);
  });

  it('posts the invite path with an empty authorization header and no body', async () => {
    const body = { data: { employment: { id: 'employment-1' } } };
    const { client, requests } = fakeClient(body);
    const response = await employmentInviteMutation(client).mutationFn({
      employment_id: 'employment-1',
    });

    expect([
      requests[0].method,
      requests[0].url,
      requests[0].headers.get('Authorization'),
      await requests[0].text(),
    ]).toEqual([
      'POST',
      'https://gateway.test/v1/employments/employment-1/invite',
      '',
      '',
    ]);
    expect(response.data).toEqual(body);
  });

  it.each([
    [undefined, 'effective'],
    ['spread', 'effective'],
    ['no_spread', 'raw'],
  ] as const)('routes %s currency conversion to %s', async (type, endpoint) => {
    const body = { data: { amount: 12345 } };
    const payload = {
      amount: 10000,
      source_currency: 'EUR',
      target_currency: 'USD',
    };
    const { client, requests } = fakeClient(body);
    const response = await convertCurrencyMutation(client, type).mutationFn(
      payload,
    );

    expect([requests[0].method, requests[0].url]).toEqual([
      'POST',
      `https://gateway.test/v1/currency-converter/${endpoint}`,
    ]);
    expect(await requests[0].json()).toEqual(payload);
    expect(response.data).toEqual(body);
  });

  it.each([
    (client: ReturnType<typeof createClient>) =>
      createReserveInvoiceMutation(client).mutationFn({
        employment_slug: 'employment-1',
      }),
    (client: ReturnType<typeof createClient>) =>
      employmentInviteMutation(client).mutationFn({
        employment_id: 'employment-1',
      }),
    ...(['spread', 'no_spread'] as const).map(
      (type) => (client: ReturnType<typeof createClient>) =>
        convertCurrencyMutation(client, type).mutationFn({
          amount: 10000,
          source_currency: 'EUR',
          target_currency: 'USD',
        }),
    ),
  ])('leaves API errors in the raw mutation response (%#)', async (mutate) => {
    const body = { error: { message: 'Invalid request' } };
    const { client } = fakeClient(body, 422);
    const response = await mutate(client);

    expect(response.error).toEqual(body);
    expect(response.response?.status).toBe(422);
  });
});

describe('jobTitleEligibilityCheckOptions', () => {
  it('keeps the key, cache options, request, signal and eligibility selector', async () => {
    const check = { check_id: 'check-1', result: 'yes' };
    const body = { data: { job_title_eligibility_check: check } };
    const { client, requests } = fakeClient(body);
    const params = { job_title: 'Engineer', role_is_onsite: 'no' } as const;
    const options = jobTitleEligibilityCheckOptions(
      client,
      'employment-1',
      params,
    );
    const controller = new AbortController();
    const response = await options.queryFn({ signal: controller.signal });

    expect([options.queryKey, options.retry, options.staleTime]).toEqual([
      ['job-title-eligibility-check', 'employment-1', params],
      false,
      Infinity,
    ]);
    expect([
      requests[0].method,
      requests[0].url,
      requests[0].headers.get('Authorization'),
    ]).toEqual([
      'POST',
      'https://gateway.test/v2/employments/employment-1/job-title-eligibility-check',
      '',
    ]);
    expect(await requests[0].json()).toEqual(params);
    expect(response.data).toEqual(body);
    if (response.error || !response.data) {
      throw new Error('Expected success');
    }
    expect(selectJobTitleEligibilityCheck(response)).toEqual(check);
    controller.abort();
    expect(requests[0].signal.aborted).toBe(true);
  });

  it('leaves API errors raw for the framework to normalize', async () => {
    const body = {
      error: { message: 'Invalid title', errors: { job_title: ['Invalid'] } },
    };
    const { client } = fakeClient(body, 422);
    const response = await jobTitleEligibilityCheckOptions(
      client,
      'employment-1',
      {},
    ).queryFn({ signal: new AbortController().signal });

    expect(response.error).toEqual(body);
    expect(response.response?.status).toBe(422);
  });
});
