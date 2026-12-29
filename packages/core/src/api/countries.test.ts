import { createClient } from '../client/client';
import { RequestError } from '../errors';
import {
  countriesOptions,
  selectCountries,
  selectOnboardingCountries,
} from './countries';

function fakeClient(body: unknown, status = 200) {
  const urls: URL[] = [];
  const client = createClient({
    baseUrl: 'https://gateway.test',
    fetch: async (input: RequestInfo | URL) => {
      urls.push(new URL((input as Request).url));
      return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });
  return { client, urls };
}

describe('countriesOptions', () => {
  it('builds the default query key and disables retries', () => {
    const { client } = fakeClient({ data: [] });
    const options = countriesOptions(client);

    expect(options.queryKey).toEqual(['countries', 'default']);
    expect(options.retry).toBe(false);
  });

  it('uses a custom queryKeySuffix when provided', () => {
    const { client } = fakeClient({ data: [] });
    const options = countriesOptions(client, 'onboarding-countries');

    expect(options.queryKey).toEqual(['countries', 'onboarding-countries']);
  });

  it('fetches /v1/countries and returns the response', async () => {
    const { client, urls } = fakeClient({
      data: [{ code: 'PRT', name: 'Portugal', eor_onboarding: true }],
    });

    const response = await countriesOptions(client).queryFn();

    expect(urls[0].pathname).toBe('/v1/countries');
    expect(selectCountries(response)).toEqual([
      { code: 'PRT', name: 'Portugal', eor_onboarding: true },
    ]);
  });

  it('throws a RequestError when the request fails', async () => {
    const { client } = fakeClient({ error: 'Boom' }, 500);

    const error = await countriesOptions(client)
      .queryFn()
      .catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(RequestError);
    expect(error).toMatchObject({ status: 500, body: { error: 'Boom' } });
  });
});

describe('selectOnboardingCountries', () => {
  it('filters to eor_onboarding countries and maps label, value, and ea preview flag', async () => {
    const { client } = fakeClient({
      data: [
        {
          code: 'PRT',
          name: 'Portugal',
          eor_onboarding: true,
          employment_agreement_preview_available: true,
        },
        {
          code: 'ESP',
          name: 'Spain',
          eor_onboarding: false,
          employment_agreement_preview_available: true,
        },
        {
          code: 'DEU',
          name: 'Germany',
          eor_onboarding: true,
          employment_agreement_preview_available: false,
        },
      ],
    });

    const response = await countriesOptions(client).queryFn();

    expect(selectOnboardingCountries(response)).toEqual([
      {
        label: 'Portugal',
        value: 'PRT',
        employment_agreement_preview_available: true,
      },
      {
        label: 'Germany',
        value: 'DEU',
        employment_agreement_preview_available: false,
      },
    ]);
  });
});
