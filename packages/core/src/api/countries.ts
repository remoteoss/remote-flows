import type { Client } from '../client/client';
import { getV1Countries } from '../client/sdk.gen';

export const countriesOptions = (
  client: Client,
  queryKeySuffix = 'default',
) => ({
  queryKey: ['countries', queryKeySuffix] as const,
  retry: false as const,
  queryFn: async () => {
    const response = await getV1Countries({
      client,
      headers: {
        Authorization: ``,
      },
    });

    if (response.error || !response.data) {
      throw new Error('Failed to fetch supported countries');
    }

    return response;
  },
});

type CountriesResponse = Awaited<
  ReturnType<ReturnType<typeof countriesOptions>['queryFn']>
>;

export const selectCountries = (response: CountriesResponse) =>
  response.data?.data ?? [];

export const selectOnboardingCountries = (response: CountriesResponse) =>
  selectCountries(response)
    .filter((country) => country.eor_onboarding)
    .map((country) => ({
      label: country.name,
      value: country.code,
      employment_agreement_preview_available:
        country.employment_agreement_preview_available,
    }));
