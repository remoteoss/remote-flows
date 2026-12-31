import type { Client } from '../client/client';
import {
  getV1CountriesCountryCodeForm,
  getV1EmployeeAddress,
  getV1EmployeeBankAccount,
  getV1EmployeeFederalTaxes,
  getV1EmployeePersonalDetails,
  getV1EmployeeStateTaxesJurisdiction,
} from '../client/sdk.gen';
import type { CountryFormResponse } from '../client/types.gen';
import {
  resolveGPEmployeeLocation,
  type GPEmployeeLocation,
} from '../domains/gp-employee-onboarding/location';
import type {
  GPEmployeeOnboardingStatus,
  GPEmployeeStepContext,
} from '../domains/gp-employee-onboarding/onboardingStatus';
import { buildGPEmployeeSteps } from '../domains/gp-employee-onboarding/stepNavigation';
import type {
  GPEmployeeFormName,
  GPEmployeeStepName,
} from '../domains/gp-employee-onboarding/steps';
import { getGPEmployeeTaxAccessReason } from '../domains/gp-employee-onboarding/taxAvailability';
import { asRecord, unwrapQueryOrThrow } from '../errors';
import { selectEmployment, strictEmploymentOptions } from './employment';
import { gpOnboardingStepsOptions } from './gpAdminOnboarding';

export type GPEmployeeSchemaVersion = number | 'latest';

export type GPEmployeeJsonSchemaVersion = Partial<
  Record<GPEmployeeFormName, GPEmployeeSchemaVersion>
>;

export type GPEmployeeJsonSchemaVersionByCountry = Partial<
  Record<string, GPEmployeeJsonSchemaVersion>
>;

export function resolveGPEmployeeJsonSchemaVersion(
  options:
    | {
        jsonSchemaVersion?: GPEmployeeJsonSchemaVersion;
        jsonSchemaVersionByCountry?: GPEmployeeJsonSchemaVersionByCountry;
      }
    | undefined,
  countryCode: string | undefined,
  form: GPEmployeeFormName,
): GPEmployeeSchemaVersion {
  const countryVersions = countryCode
    ? options?.jsonSchemaVersionByCountry?.[countryCode]
    : undefined;
  return (
    countryVersions?.[form] ?? options?.jsonSchemaVersion?.[form] ?? 'latest'
  );
}

export const gpEmployeeEmploymentOptions = (
  client: Client,
  employmentId: string,
  countryCode?: string,
) => ({
  ...strictEmploymentOptions(client, employmentId),
  enabled: Boolean(employmentId && !countryCode),
});

export const selectGPEmployeeLocation = (
  response?: Parameters<typeof selectEmployment>[0],
  location: GPEmployeeLocation = {},
) =>
  resolveGPEmployeeLocation(
    location,
    response ? selectEmployment(response) : undefined,
  );

export const gpEmployeeOnboardingStepsOptions = (
  client: Client,
  employmentId: string,
) => ({
  ...gpOnboardingStepsOptions(client, employmentId),
  enabled: Boolean(employmentId),
});

export const gpEmployeeFormSchemaOptions = (
  client: Client,
  countryCode: string | undefined,
  form: GPEmployeeFormName,
  {
    enabled = true,
    employmentId,
    jurisdiction,
    jsonSchemaVersion,
  }: {
    enabled?: boolean;
    employmentId: string;
    jurisdiction?: string;
    jsonSchemaVersion?: GPEmployeeSchemaVersion;
  },
) => {
  const isStateTax = form === 'global_payroll_state_taxes';
  const canFetch = Boolean(
    enabled && employmentId?.trim() && (!isStateTax || jurisdiction?.trim()),
  );
  const queryKey = [
    'gp-employee-form-schema',
    countryCode,
    form,
    employmentId,
    jurisdiction,
    ...(jsonSchemaVersion === undefined ? [] : [jsonSchemaVersion]),
  ] as const;

  return {
    queryKey,
    enabled: Boolean(countryCode && canFetch),
    retry: false as const,
    refetchOnWindowFocus: false as const,
    queryFn: async () => {
      if (!countryCode || !canFetch) {
        throw new Error(`Cannot fetch ${form} schema`);
      }
      return unwrapQueryOrThrow(
        getV1CountriesCountryCodeForm({
          client,
          headers: {
            Authorization: '',
            'x-rf-employment-id': employmentId,
          },
          path: { country_code: countryCode, form },
          query: {
            employment_id: employmentId,
            jurisdiction: isStateTax ? jurisdiction : undefined,
            json_schema_version: jsonSchemaVersion,
          },
        }),
        (body) => asRecord(body.data) !== undefined,
      );
    },
  };
};

export const selectGPEmployeeFormSchema = (response: {
  data: CountryFormResponse;
}) => response.data.data ?? {};

export const gpEmployeeSavedValuesKey = (
  step: GPEmployeeStepName,
  employmentId: string,
  jurisdiction?: string,
) =>
  [
    'gp-employee-saved-values',
    step,
    employmentId,
    ...(step === 'state_taxes' && jurisdiction ? [jurisdiction] : []),
  ] as const;

type SavedValuesRequest = {
  client: Client;
  headers: { Authorization: string; 'x-rf-employment-id': string };
};

const gpEmployeeSavedValuesOptions = <TResponse>(
  client: Client,
  step: GPEmployeeStepName,
  employmentId: string,
  enabled: boolean,
  fetchSaved: (options: SavedValuesRequest) => Promise<{
    data?: TResponse;
    error?: unknown;
    response?: { status: number };
  }>,
  jurisdiction?: string,
) => {
  const canFetch = Boolean(employmentId && enabled);
  return {
    queryKey: gpEmployeeSavedValuesKey(step, employmentId, jurisdiction),
    enabled: canFetch,
    retry: false as const,
    refetchOnWindowFocus: false as const,
    queryFn: async () => {
      if (!canFetch) {
        throw new Error(`Cannot fetch saved ${step}`);
      }
      const response = await unwrapQueryOrThrow(
        fetchSaved({
          client,
          headers: { Authorization: '', 'x-rf-employment-id': employmentId },
        }),
      );
      return response.data;
    },
  };
};

export const gpEmployeePersonalDetailsOptions = (
  client: Client,
  employmentId: string,
) =>
  gpEmployeeSavedValuesOptions(
    client,
    'personal_details',
    employmentId,
    true,
    getV1EmployeePersonalDetails,
  );

export const gpEmployeeHomeAddressOptions = (
  client: Client,
  employmentId: string,
) =>
  gpEmployeeSavedValuesOptions(
    client,
    'home_address',
    employmentId,
    true,
    getV1EmployeeAddress,
  );

export const gpEmployeeBankAccountOptions = (
  client: Client,
  employmentId: string,
  onboardingStatus: GPEmployeeOnboardingStatus,
) =>
  gpEmployeeSavedValuesOptions(
    client,
    'bank_account',
    employmentId,
    buildGPEmployeeSteps({ onboardingStatus }).bank_account.visible === true,
    getV1EmployeeBankAccount,
  );

export const gpEmployeeFederalTaxesOptions = (
  client: Client,
  employmentId: string,
  context: GPEmployeeStepContext,
) =>
  gpEmployeeSavedValuesOptions(
    client,
    'federal_taxes',
    employmentId,
    getGPEmployeeTaxAccessReason('federal_taxes', context) === null,
    getV1EmployeeFederalTaxes,
  );

export const gpEmployeeStateTaxesOptions = (
  client: Client,
  employmentId: string,
  context: GPEmployeeStepContext,
) => {
  const { jurisdiction } = context;
  return gpEmployeeSavedValuesOptions(
    client,
    'state_taxes',
    employmentId,
    getGPEmployeeTaxAccessReason('state_taxes', context) === null,
    (options) => {
      if (!jurisdiction) {
        throw new Error(
          'A jurisdiction is required to fetch saved state taxes',
        );
      }
      return getV1EmployeeStateTaxesJurisdiction({
        ...options,
        path: { jurisdiction },
      });
    },
    jurisdiction,
  );
};
