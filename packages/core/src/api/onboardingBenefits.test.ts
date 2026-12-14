import { createClient } from '../client/client';
import {
  benefitOffersOptions,
  benefitOffersSchemaOptions,
  selectBenefitOffers,
  selectBenefitOffersSchema,
  updateBenefitsOffersMutation,
} from './onboardingBenefits';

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

describe('benefitOffersOptions', () => {
  it('keeps the query options and selects benefits by group with tier and filter defaults', async () => {
    const body = {
      data: [
        {
          benefit_group: { slug: 'health', filter: { slug: 'family' } },
          benefit_tier: { slug: 'premium' },
        },
        { benefit_group: { slug: 'pension' }, benefit_tier: null },
        {
          benefit_group: { slug: 'dental', filter: { slug: '' } },
          benefit_tier: { slug: '' },
        },
      ],
    };
    const { client, requests } = fakeClient(body);
    const options = benefitOffersOptions(client, 'employment-1');
    const response = await options.queryFn();

    expect([options.queryKey, options.retry]).toEqual([
      ['benefit-offers', 'employment-1'],
      false,
    ]);
    expect(requests[0].url).toBe(
      'https://gateway.test/v1/employments/employment-1/benefit-offers',
    );
    expect(response.data).toEqual(body);
    expect(selectBenefitOffers(response)).toEqual({
      health: { value: 'premium', filter: 'family' },
      pension: { value: 'no' },
      dental: { value: '' },
    });
  });
});

describe('benefitOffersSchemaOptions', () => {
  it.each([1, 'latest'] as const)(
    'sends schema version %s without adding it to the cache key',
    async (version) => {
      const schema = { type: 'object', properties: {} };
      const body = { data: { schema } };
      const { client, requests } = fakeClient(body);
      const options = benefitOffersSchemaOptions(
        client,
        'employment-1',
        version,
      );
      const response = await options.queryFn();

      expect([options.queryKey, options.retry]).toEqual([
        ['benefit-offers-schema', 'employment-1'],
        false,
      ]);
      expect(requests[0].url).toBe(
        `https://gateway.test/v1/employments/employment-1/benefit-offers/schema?json_schema_version=${version}`,
      );
      expect(response.data).toEqual(body);
      expect(selectBenefitOffersSchema(response)).toEqual(schema);
    },
  );
});

describe('benefits query errors', () => {
  it.each([
    { status: 404, body: { error: 'Not found' } },
    { status: 200, body: null },
  ])(
    'throws the original messages for $status / $body',
    async ({ status, body }) => {
      const { client } = fakeClient(body, status);

      await expect(
        benefitOffersOptions(client, 'employment-1').queryFn(),
      ).rejects.toThrow('Failed to fetch benefit offers data');
      await expect(
        benefitOffersSchemaOptions(client, 'employment-1', 1).queryFn(),
      ).rejects.toThrow('Failed to fetch benefit offers schema');
    },
  );
});

describe('benefits selectors', () => {
  it('keeps an empty offers list distinct from missing offers', () => {
    expect(
      selectBenefitOffers({
        data: { data: [], benefits_valid: true },
        error: undefined,
      }),
    ).toEqual({});
    expect(
      selectBenefitOffers({ data: {} } as Parameters<
        typeof selectBenefitOffers
      >[0]),
    ).toBeUndefined();
  });

  it('falls back to an empty schema for a missing schema or response data', () => {
    for (const response of [{ data: { data: {} } }, {}]) {
      expect(
        selectBenefitOffersSchema(
          response as Parameters<typeof selectBenefitOffersSchema>[0],
        ),
      ).toEqual({});
    }
  });
});

describe('updateBenefitsOffersMutation', () => {
  it('resolves the schema version on each mutation and keeps employmentId out of the body', async () => {
    const body = { data: { message: 'Success' } };
    const { client, requests } = fakeClient(body);
    let version: number | 'latest' = 1;
    const options = updateBenefitsOffersMutation(client, () => version);
    const payload = {
      employmentId: 'employment-1',
      health: { value: 'premium' },
    };

    const firstResponse = await options.mutationFn(payload);
    version = 'latest';
    const secondResponse = await options.mutationFn(payload);

    expect(requests.map((request) => [request.method, request.url])).toEqual([
      [
        'PUT',
        'https://gateway.test/v1/employments/employment-1/benefit-offers?json_schema_version=1',
      ],
      [
        'PUT',
        'https://gateway.test/v1/employments/employment-1/benefit-offers?json_schema_version=latest',
      ],
    ]);
    expect(await requests[0].json()).toEqual({ health: { value: 'premium' } });
    expect([firstResponse.data, secondResponse.data]).toEqual([body, body]);
    expect(payload.employmentId).toBe('employment-1');
  });

  it('returns API errors unchanged for the existing caller-side error handling', async () => {
    const body = { errors: { health: ['is invalid'] } };
    const { client } = fakeClient(body, 422);

    const response = await updateBenefitsOffersMutation(
      client,
      () => 1,
    ).mutationFn({
      employmentId: 'employment-1',
      health: { value: 'invalid' },
    });

    expect(response.error).toEqual(body);
    expect(response.response?.status).toBe(422);
  });
});
