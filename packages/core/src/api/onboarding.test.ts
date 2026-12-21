import { createClient } from '../client/client';
import {
  onboardingBasicInformationSchemaOptions,
  onboardingContractDetailsSchemaOptions,
  selectBasicInformationSchema,
  selectContractDetailsSchema,
} from './onboarding';

function fakeClient(body: unknown = { data: {} }) {
  const urls: URL[] = [];
  const client = createClient({
    baseUrl: 'https://gateway.test',
    fetch: async (input: RequestInfo | URL) => {
      urls.push(new URL((input as Request).url));
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });
  return { client, urls };
}

describe('onboardingBasicInformationSchemaOptions', () => {
  it('omits json_schema_version when not provided', async () => {
    const { client, urls } = fakeClient();

    await onboardingBasicInformationSchemaOptions(client, 'PRT').queryFn();

    expect(urls[0].searchParams.get('skip_benefits')).toBe('true');
    expect(urls[0].searchParams.has('json_schema_version')).toBe(false);
  });

  it('includes json_schema_version when provided', async () => {
    const { client, urls } = fakeClient();

    await onboardingBasicInformationSchemaOptions(
      client,
      'PRT',
      'latest',
    ).queryFn();

    expect(urls[0].searchParams.get('json_schema_version')).toBe('latest');
  });
});

describe('onboardingContractDetailsSchemaOptions', () => {
  it('defaults skip_benefits to true without a schema version', async () => {
    const { client, urls } = fakeClient();

    await onboardingContractDetailsSchemaOptions(client, 'PRT').queryFn();

    expect(urls[0].searchParams.get('skip_benefits')).toBe('true');
    expect(urls[0].searchParams.has('json_schema_version')).toBe(false);
  });

  it('lets query override skip_benefits and falls back to query.json_schema_version when version is omitted', async () => {
    const { client, urls } = fakeClient();

    await onboardingContractDetailsSchemaOptions(client, 'PRT', undefined, {
      skip_benefits: false,
      json_schema_version: 4,
    }).queryFn();

    expect(urls[0].searchParams.get('skip_benefits')).toBe('false');
    expect(urls[0].searchParams.get('json_schema_version')).toBe('4');
  });

  it('lets explicit jsonSchemaVersion override query.json_schema_version', async () => {
    const { client, urls } = fakeClient();

    await onboardingContractDetailsSchemaOptions(client, 'PRT', 2, {
      json_schema_version: 4,
    }).queryFn();

    expect(urls[0].searchParams.get('json_schema_version')).toBe('2');
  });
});

describe('selectBasicInformationSchema', () => {
  it('filters prohibited tax servicing countries from the returned schema', async () => {
    const { client } = fakeClient({
      data: {
        properties: {
          tax_servicing_countries: {
            items: { enum: ['Portugal', 'Russia', 'Spain'] },
          },
        },
      },
    });

    const response = await onboardingBasicInformationSchemaOptions(
      client,
      'PRT',
    ).queryFn();

    expect(selectBasicInformationSchema(response)).toEqual({
      properties: {
        tax_servicing_countries: {
          items: { enum: ['Portugal', 'Spain'] },
        },
      },
    });
  });
});

describe('selectContractDetailsSchema', () => {
  it('injects the job title eligibility risk acknowledgement rule into the returned schema', async () => {
    const { client } = fakeClient({
      data: {
        properties: {
          additional_job_title_eligibility_check_slug: { type: 'string' },
          employer_acknowledges_risk: { type: 'boolean' },
        },
      },
    });

    const response = await onboardingContractDetailsSchemaOptions(
      client,
      'PRT',
    ).queryFn();

    expect(selectContractDetailsSchema(response)).toMatchObject({
      properties: {
        additional_job_title_eligibility_check_slug: { type: 'string' },
        employer_acknowledges_risk: { type: 'boolean' },
        additional_job_title_eligibility_check_result: {
          type: ['string', 'null'],
          'x-jsf-presentation': { inputType: 'hidden' },
        },
      },
    });
  });
});
