import { createClient } from '../client/client';
import {
  EngagementAgreementDetailsError,
  employmentEngagementAgreementDetailsOptions,
  engagementAgreementDetailsOptions,
  selectEmploymentEngagementAgreementDetails,
  selectEngagementAgreementDetailsSchema,
  updateEmploymentEngagementAgreementDetailsMutation,
} from './onboardingEngagementAgreement';

function fakeClient(body: unknown, status = 200) {
  const requests: Request[] = [];
  const client = createClient({
    baseUrl: 'https://gateway.test',
    fetch: async (input) => {
      requests.push(input as Request);
      return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });
  return { client, requests };
}

describe('employmentEngagementAgreementDetailsOptions', () => {
  it('keeps the query options, requests the v2 details and selects the saved values', async () => {
    const details = { has_bonus: 'yes' };
    const body = { data: { details } };
    const { client, requests } = fakeClient(body);
    const options = employmentEngagementAgreementDetailsOptions(
      client,
      'employment-1',
    );
    const response = await options.queryFn();

    expect([options.queryKey, options.retry]).toEqual([
      ['employment-engagement-agreement-details', 'employment-1'],
      false,
    ]);
    expect(requests[0].url).toBe(
      'https://gateway.test/v2/employments/employment-1/engagement-agreement-details',
    );
    expect(requests[0].headers.get('Authorization')).toBe('');
    expect(response.data).toEqual(body);
    expect(selectEmploymentEngagementAgreementDetails(response)).toEqual(
      details,
    );
  });
});

describe('engagementAgreementDetailsOptions', () => {
  it.each([
    { params: undefined, query: '' },
    { params: { jsonSchemaVersion: 0, employmentId: '' }, query: '' },
    { params: { jsonSchemaVersion: 2 }, query: '?json_schema_version=2' },
    {
      params: {
        jsonSchemaVersion: 'latest' as const,
        employmentId: 'employment-1',
      },
      query: '?json_schema_version=latest&employment_id=employment-1',
    },
    {
      params: { employmentId: 'employment-1' },
      query: '?employment_id=employment-1',
    },
  ])(
    'preserves optional query parameters: $params',
    async ({ params, query }) => {
      const schema = { type: 'object', properties: {} };
      const body = { data: schema };
      const { client, requests } = fakeClient(body);
      const options = engagementAgreementDetailsOptions(client, 'PRT', params);
      const response = await options.queryFn();

      expect([options.queryKey, options.retry]).toEqual([
        [
          'engagement-agreement-details',
          'PRT',
          params?.jsonSchemaVersion,
          params?.employmentId,
        ],
        false,
      ]);
      expect(requests[0].url).toBe(
        `https://gateway.test/v1/countries/PRT/engagement_agreement_details${query}`,
      );
      expect(requests[0].headers.get('Authorization')).toBe('');
      expect(response.data).toEqual(body);
      expect(selectEngagementAgreementDetailsSchema(response)).toEqual(schema);
    },
  );
});

describe('engagement agreement query errors', () => {
  it.each([
    { status: 404, body: { error: 'Not found' } },
    { status: 422, body: { errors: { employment_id: ['is invalid'] } } },
    { status: 200, body: null },
  ])(
    'keeps the error class, message and status for $status / $body',
    async ({ status, body }) => {
      const { client } = fakeClient(body, status);
      const queries = [
        employmentEngagementAgreementDetailsOptions(client, 'employment-1'),
        engagementAgreementDetailsOptions(client, 'PRT'),
      ];

      for (const options of queries) {
        const error = await options.queryFn().catch((error: unknown) => error);

        expect(error).toBeInstanceOf(EngagementAgreementDetailsError);
        expect(error).toBeInstanceOf(Error);
        expect((error as EngagementAgreementDetailsError).message).toBe(
          'Failed to fetch engagement agreement details',
        );
        expect((error as EngagementAgreementDetailsError).status).toBe(status);
      }
    },
  );

  it('allows an error without a response status', () => {
    const error = new EngagementAgreementDetailsError();

    expect(error.status).toBeUndefined();
    expect(error.message).toBe('Failed to fetch engagement agreement details');
  });
});

describe('engagement agreement selectors', () => {
  it('keeps missing details undefined and falls back to an empty schema', () => {
    for (const response of [{ data: {} }, {}]) {
      expect(
        selectEmploymentEngagementAgreementDetails(
          response as Parameters<
            typeof selectEmploymentEngagementAgreementDetails
          >[0],
        ),
      ).toBeUndefined();
      expect(
        selectEngagementAgreementDetailsSchema(
          response as Parameters<
            typeof selectEngagementAgreementDetailsSchema
          >[0],
        ),
      ).toEqual({});
    }
  });
});

describe('updateEmploymentEngagementAgreementDetailsMutation', () => {
  it('posts only the agreement payload to v2 and returns the raw response', async () => {
    const body = { data: { message: 'Success' } };
    const { client, requests } = fakeClient(body);
    const payload = {
      employmentId: 'employment-1',
      engagement_agreement_details: { has_bonus: 'yes' },
    };
    const response =
      await updateEmploymentEngagementAgreementDetailsMutation(
        client,
      ).mutationFn(payload);

    expect([requests[0].method, requests[0].url]).toEqual([
      'POST',
      'https://gateway.test/v2/employments/employment-1/engagement-agreement-details',
    ]);
    expect(requests[0].headers.get('Authorization')).toBe('');
    expect(await requests[0].json()).toEqual({
      engagement_agreement_details: { has_bonus: 'yes' },
    });
    expect(response.data).toEqual(body);
    expect(payload.employmentId).toBe('employment-1');
  });

  it('returns API errors unchanged for the existing caller-side error handling', async () => {
    const body = { errors: { has_bonus: ['is invalid'] } };
    const { client } = fakeClient(body, 422);
    const response = await updateEmploymentEngagementAgreementDetailsMutation(
      client,
    ).mutationFn({
      employmentId: 'employment-1',
      engagement_agreement_details: {},
    });

    expect(response.error).toEqual(body);
    expect(response.response?.status).toBe(422);
  });
});
