import {
  getV1CompaniesCompanyIdLegalEntities,
  getV1CountriesCountryCodeForm,
  getV1EmploymentsEmploymentIdOnboardingSteps,
  postV1Employments,
  postV1EmploymentsEmploymentIdInvite,
  putV2EmploymentsEmploymentIdAdministrativeDetails,
  putV2EmploymentsEmploymentIdBasicInformation,
  putV2EmploymentsEmploymentIdContractDetails,
} from '../client/sdk.gen';
import type { Client } from '../client/client';
import type { Step } from '../client/types.gen';
import {
  asRecord,
  extractNormalizedFieldErrors,
  formatSubmitErrorMessage,
  GENERIC_MESSAGE,
  type NormalizedFieldError,
  readableErrorMessage,
  readableStepErrorMessage,
  RequestError,
  type SubmitError,
  unwrapOrThrow,
  unwrapQueryOrThrow,
} from '../errors';
import { type countriesOptions, selectCountries } from './countries';

export type GPAdminForm =
  | 'global_payroll_basic_information'
  | 'global_payroll_contract_details'
  | 'global_payroll_administrative_details';

export type GPAdminSchemaVersion = number | 'latest';

export type GPAdminJsonSchemaVersion = Partial<
  Record<GPAdminForm, GPAdminSchemaVersion>
>;

export type GPAdminJsonSchemaVersionByCountry = Partial<
  Record<string, GPAdminJsonSchemaVersion>
>;

export function resolveGPAdminJsonSchemaVersion(
  options:
    | {
        jsonSchemaVersion?: GPAdminJsonSchemaVersion;
        jsonSchemaVersionByCountry?: GPAdminJsonSchemaVersionByCountry;
      }
    | undefined,
  countryCode: string | undefined,
  form: GPAdminForm,
): GPAdminSchemaVersion {
  const countryVersions = countryCode
    ? options?.jsonSchemaVersionByCountry?.[countryCode]
    : undefined;
  return (
    countryVersions?.[form] ?? options?.jsonSchemaVersion?.[form] ?? 'latest'
  );
}

type Values = Record<string, unknown>;

export type GPStepError = {
  error: Error;
  rawError: Values;
  fieldErrors: NormalizedFieldError[];
};

const REQUEST_KEY_BY_FORM: Record<GPAdminForm, string> = {
  global_payroll_basic_information: 'basic_information',
  global_payroll_contract_details: 'contract_details',
  global_payroll_administrative_details: 'administrative_details',
};

const withoutRequestKeys = (text: string) =>
  text.replace(
    /\b(?:basic_information|contract_details|administrative_details)\.(?=\w)/g,
    '',
  );

export function toGPSubmitError(
  error: unknown,
  submittedForm?: GPAdminForm,
  isShownOnField?: (fieldError: NormalizedFieldError) => boolean,
): SubmitError {
  const prefix = submittedForm ? `${REQUEST_KEY_BY_FORM[submittedForm]}.` : '';
  const fieldErrors = extractNormalizedFieldErrors(error).map((fieldError) => {
    const field =
      prefix && fieldError.field.startsWith(prefix)
        ? fieldError.field.slice(prefix.length)
        : fieldError.field;
    return {
      ...fieldError,
      field,
      userFriendlyLabel: withoutRequestKeys(field),
    };
  });
  return {
    message: withoutRequestKeys(
      formatSubmitErrorMessage(
        error instanceof RequestError
          ? readableStepErrorMessage(error.body)
          : error instanceof Error
            ? readableErrorMessage(error)
            : readableStepErrorMessage(error),
        fieldErrors,
        isShownOnField,
      ),
    ),
    fieldErrors,
  };
}

export function toGPStepError(
  error: unknown,
  submittedForm?: GPAdminForm,
): GPStepError {
  const { message, fieldErrors } = toGPSubmitError(error, submittedForm);
  const stepError =
    error instanceof RequestError
      ? new RequestError(
          error.status,
          error.body,
          readableStepErrorMessage(error.body) ?? GENERIC_MESSAGE,
        )
      : error instanceof Error
        ? error
        : new Error(message);
  const body = error instanceof RequestError ? asRecord(error.body) : undefined;
  return {
    error: stepError,
    rawError: body ?? { message: stepError.message },
    fieldErrors,
  };
}

const fetchGPLegalEntities = (client: Client, companyId: string) =>
  getV1CompaniesCompanyIdLegalEntities({
    client,
    headers: { Authorization: `` },
    path: { company_id: companyId },
  });

export const gpLegalEntitiesOptions = (client: Client, companyId: string) => ({
  queryKey: ['gp-admin', 'legal-entities', companyId] as const,
  retry: false as const,
  queryFn: () =>
    unwrapQueryOrThrow(fetchGPLegalEntities(client, companyId), (body) =>
      Array.isArray(body.data?.legal_entities),
    ),
});

type LegalEntitiesResponse = Awaited<
  ReturnType<ReturnType<typeof gpLegalEntitiesOptions>['queryFn']>
>;

export const selectGPLegalEntities = (response: LegalEntitiesResponse) =>
  (response.data?.data?.legal_entities ?? []).filter(
    (legalEntity) => legalEntity.global_payroll_enabled,
  );

export type GPOnboardingStep = Step;

const fetchGPOnboardingSteps = (client: Client, employmentId: string) =>
  getV1EmploymentsEmploymentIdOnboardingSteps({
    client,
    headers: { Authorization: `` },
    path: { employment_id: employmentId },
  });

export const gpOnboardingStepsOptions = (
  client: Client,
  employmentId: string,
) => ({
  queryKey: ['gp-admin', 'onboarding-steps', employmentId] as const,
  retry: false as const,
  queryFn: () =>
    unwrapQueryOrThrow(fetchGPOnboardingSteps(client, employmentId), (body) =>
      Array.isArray(body.data?.steps),
    ),
});

type OnboardingStepsResponse = Awaited<
  ReturnType<ReturnType<typeof gpOnboardingStepsOptions>['queryFn']>
>;

export const selectGPOnboardingSteps = (response: OnboardingStepsResponse) =>
  response.data?.data?.steps ?? [];

export const selectIsGPOnboardingComplete = (steps: GPOnboardingStep[]) =>
  steps.find((step) => step.type === 'completion')?.sub_steps?.[0]?.status ===
  'completed';

// The first entity with Global Payroll enabled is used, whatever its country, as in the React flow.
export const selectDefaultGPLegalEntityId = (
  legalEntities: ReadonlyArray<{ id: string }> | undefined,
  providedLegalEntityId?: string,
) => providedLegalEntityId ?? legalEntities?.[0]?.id;

const fetchGPFormSchema = (
  client: Client,
  countryCode: string,
  form: GPAdminForm,
  employmentId?: string,
) =>
  getV1CountriesCountryCodeForm({
    client,
    headers: { Authorization: `` },
    path: { country_code: countryCode, form },
    // contract details answers 400 without an employment, so pass it whenever there is one.
    ...(employmentId ? { query: { employment_id: employmentId } } : {}),
  });

export const gpFormSchemaOptions = (
  client: Client,
  countryCode: string,
  form: GPAdminForm,
  employmentId?: string,
) => ({
  queryKey: ['gp-form-schema', countryCode, form, employmentId] as const,
  retry: false as const,
  queryFn: () =>
    unwrapQueryOrThrow(
      fetchGPFormSchema(client, countryCode, form, employmentId),
      (body) => {
        const schema = (body as { data?: unknown }).data;
        return (
          schema != null && typeof schema === 'object' && !Array.isArray(schema)
        );
      },
    ),
});

export const gpFormSchemaOptionsWithVersion = (
  client: Client,
  countryCode: string,
  form: GPAdminForm,
  employmentId?: string,
  jsonSchemaVersion?: GPAdminSchemaVersion,
) => {
  const legacyOptions = gpFormSchemaOptions(
    client,
    countryCode,
    form,
    employmentId,
  );
  if (jsonSchemaVersion === undefined) {
    return legacyOptions;
  }
  return {
    ...legacyOptions,
    queryKey: [...legacyOptions.queryKey, jsonSchemaVersion] as const,
    queryFn: () =>
      unwrapQueryOrThrow(
        getV1CountriesCountryCodeForm({
          client,
          headers: { Authorization: `` },
          path: { country_code: countryCode, form },
          query: {
            employment_id: employmentId || undefined,
            json_schema_version: jsonSchemaVersion,
          },
        }),
        (body) => {
          const schema = (body as { data?: unknown }).data;
          return (
            schema != null &&
            typeof schema === 'object' &&
            !Array.isArray(schema)
          );
        },
      ),
  };
};

type FormSchemaResponse = Awaited<
  ReturnType<typeof getV1CountriesCountryCodeForm<false>>
>;

export const selectGPFormSchema = (response: FormSchemaResponse) =>
  ((response.data as { data?: Values } | undefined)?.data ?? {}) as Values;

type CreateGPEmploymentInput = {
  countryCode: string;
  legalEntityId: string;
  basicInformation: Values;
  externalId?: string;
};

export const createGPEmploymentResponseMutation = (client: Client) => ({
  mutationFn: ({
    countryCode,
    legalEntityId,
    basicInformation,
    externalId,
  }: CreateGPEmploymentInput) =>
    unwrapOrThrow(
      postV1Employments({
        client,
        headers: { Authorization: `` },
        body: {
          type: 'global_payroll_employee',
          country_code: countryCode,
          // oxlint-disable-next-line typescript/no-deprecated
          engaged_by_entity_slug: legalEntityId,
          basic_information: basicInformation,
          external_id: externalId,
        },
      }),
    ),
});

export const createGPEmploymentMutation = (client: Client) => ({
  mutationFn: async (input: CreateGPEmploymentInput) => {
    const response =
      await createGPEmploymentResponseMutation(client).mutationFn(input);
    const employmentId = (
      response.data as { data?: { employment?: { id?: string } } } | undefined
    )?.data?.employment?.id;
    if (!employmentId) {
      throw new Error('The employment was created but no id came back.');
    }
    return { employmentId, data: response.data };
  },
});

export const updateGPBasicInformationMutation = (client: Client) => ({
  mutationFn: ({
    employmentId,
    basicInformation,
  }: {
    employmentId: string;
    basicInformation: Values;
  }) =>
    unwrapOrThrow(
      putV2EmploymentsEmploymentIdBasicInformation({
        client,
        headers: { Authorization: `` },
        path: { employment_id: employmentId },
        body: { basic_information: basicInformation },
      }),
    ),
});

export const updateGPContractDetailsMutation = (client: Client) => ({
  mutationFn: ({
    employmentId,
    contractDetails,
  }: {
    employmentId: string;
    contractDetails: Values;
  }) =>
    unwrapOrThrow(
      putV2EmploymentsEmploymentIdContractDetails({
        client,
        headers: { Authorization: `` },
        path: { employment_id: employmentId },
        body: { contract_details: contractDetails },
      }),
    ),
});

export const updateGPAdministrativeDetailsMutation = (client: Client) => ({
  mutationFn: ({
    employmentId,
    administrativeDetails,
  }: {
    employmentId: string;
    administrativeDetails: Values;
  }) =>
    unwrapOrThrow(
      putV2EmploymentsEmploymentIdAdministrativeDetails({
        client,
        headers: { Authorization: `` },
        path: { employment_id: employmentId },
        body: { administrative_details: administrativeDetails },
      }),
    ),
});

type SchemaVersionInput = { jsonSchemaVersion?: GPAdminSchemaVersion };

export const createGPEmploymentResponseMutationWithVersion = (
  client: Client,
  defaultVersion?: GPAdminSchemaVersion,
) => ({
  mutationFn: ({
    countryCode,
    legalEntityId,
    basicInformation,
    externalId,
    jsonSchemaVersion,
  }: CreateGPEmploymentInput & SchemaVersionInput) =>
    unwrapOrThrow(
      postV1Employments({
        client,
        headers: { Authorization: `` },
        query: { json_schema_version: jsonSchemaVersion ?? defaultVersion },
        body: {
          type: 'global_payroll_employee',
          country_code: countryCode,
          // oxlint-disable-next-line typescript/no-deprecated
          engaged_by_entity_slug: legalEntityId,
          basic_information: basicInformation,
          external_id: externalId,
        },
      }),
    ),
});

export const createGPEmploymentMutationWithVersion = (
  client: Client,
  defaultVersion?: GPAdminSchemaVersion,
) => ({
  mutationFn: async (input: CreateGPEmploymentInput & SchemaVersionInput) => {
    const response = await createGPEmploymentResponseMutationWithVersion(
      client,
      defaultVersion,
    ).mutationFn(input);
    const employmentId = (
      response.data as { data?: { employment?: { id?: string } } } | undefined
    )?.data?.employment?.id;
    if (!employmentId) {
      throw new Error('The employment was created but no id came back.');
    }
    return { employmentId, data: response.data };
  },
});

export const updateGPBasicInformationMutationWithVersion = (
  client: Client,
  defaultVersion?: GPAdminSchemaVersion,
) => ({
  mutationFn: ({
    employmentId,
    basicInformation,
    jsonSchemaVersion,
  }: { employmentId: string; basicInformation: Values } & SchemaVersionInput) =>
    unwrapOrThrow(
      putV2EmploymentsEmploymentIdBasicInformation({
        client,
        headers: { Authorization: `` },
        path: { employment_id: employmentId },
        query: {
          employment_basic_information_json_schema_version:
            jsonSchemaVersion ?? defaultVersion,
        },
        body: { basic_information: basicInformation },
      }),
    ),
});

export const updateGPContractDetailsMutationWithVersion = (
  client: Client,
  defaultVersion?: GPAdminSchemaVersion,
) => ({
  mutationFn: ({
    employmentId,
    contractDetails,
    jsonSchemaVersion,
  }: { employmentId: string; contractDetails: Values } & SchemaVersionInput) =>
    unwrapOrThrow(
      putV2EmploymentsEmploymentIdContractDetails({
        client,
        headers: { Authorization: `` },
        path: { employment_id: employmentId },
        query: {
          contract_details_json_schema_version:
            jsonSchemaVersion ?? defaultVersion,
        },
        body: { contract_details: contractDetails },
      }),
    ),
});

export const updateGPAdministrativeDetailsMutationWithVersion = (
  client: Client,
  defaultVersion?: GPAdminSchemaVersion,
) => ({
  mutationFn: ({
    employmentId,
    administrativeDetails,
    jsonSchemaVersion,
  }: {
    employmentId: string;
    administrativeDetails: Values;
  } & SchemaVersionInput) =>
    unwrapOrThrow(
      putV2EmploymentsEmploymentIdAdministrativeDetails({
        client,
        headers: { Authorization: `` },
        path: { employment_id: employmentId },
        query: {
          administrative_details_json_schema_version:
            jsonSchemaVersion ?? defaultVersion,
        },
        body: { administrative_details: administrativeDetails },
      }),
    ),
});

export const inviteGPEmployeeMutation = (client: Client) => ({
  mutationFn: ({ employmentId }: { employmentId: string }) =>
    unwrapOrThrow(
      postV1EmploymentsEmploymentIdInvite({
        client,
        headers: { Authorization: `` },
        path: { employment_id: employmentId },
      }),
    ),
});

type CountriesResponse = Awaited<
  ReturnType<ReturnType<typeof countriesOptions>['queryFn']>
>;

export const selectGPCountryOptions = (response: CountriesResponse) =>
  selectCountries(response).map((country) => ({
    label: country.name,
    value: country.code,
  }));
