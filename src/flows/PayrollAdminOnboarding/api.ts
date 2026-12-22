import { useCallback, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FieldValues } from 'react-hook-form';
import { getV1CountriesCountryCodeForm } from '@/src/client';
import { Client } from '@/src/client/client';
import { useClient } from '@/src/context';
// oxlint-disable-next-line no-restricted-imports -- TODO: move onto useHeadlessForm, see docs/USE_HEADLESS_FORM_ROLLOUT.md
import { createHeadlessForm } from '@/src/common/createHeadlessForm';
import { toOneOf } from '@/src/common/headlessForm';
import { useHeadlessForm } from '@/src/common/useHeadlessForm';
import { JSONSchemaFormResultWithFieldsets } from '@/src/flows/types';
import { countriesOptions } from '@/src/common/api/countries';
import {
  createGPEmploymentResponseMutation,
  employmentOptions,
  inviteGPEmployeeMutation,
  updateGPAdministrativeDetailsMutation,
  updateGPBasicInformationMutation,
  updateGPContractDetailsMutation,
} from '@remoteoss/remote-flows-core';
import { gpSelectCountrySchema } from '@/src/flows/PayrollAdminOnboarding/json-schemas/selectCountryStep';

export type GPAdminSchemaType =
  | 'global_payroll_basic_information'
  | 'global_payroll_contract_details'
  | 'global_payroll_administrative_details';

export const useGPFormSchema = (
  countryCode: string | undefined,
  schemaType: GPAdminSchemaType | undefined,
  fieldValues: FieldValues,
  queryOptions?: { enabled?: boolean; employmentId?: string },
): ReturnType<typeof useQuery<JSONSchemaFormResultWithFieldsets>> => {
  const { client } = useClient();
  const employmentId = queryOptions?.employmentId;
  return useQuery({
    queryKey: ['gp-form-schema', countryCode, schemaType, employmentId],
    enabled: !!countryCode && !!schemaType && (queryOptions?.enabled ?? true),
    retry: false,
    queryFn: async () => {
      const response = await getV1CountriesCountryCodeForm({
        client: client as Client,
        headers: { Authorization: `` },
        path: {
          country_code: countryCode as string,
          form: schemaType as GPAdminSchemaType,
        },
        // Passing employment_id lets the gateway resolve the company/employment
        // context (and therefore the schema-engine user_role) for forms whose
        // `restrict_fields` component branches on role — contract_details and
        // administrative_details are the common cases. The OpenAPI spec marks
        // this as required only for `contract_amendment` and
        // `global_payroll_state_taxes`, but the gateway uses it more broadly.
        ...(employmentId ? { query: { employment_id: employmentId } } : {}),
      });
      if (response.error || !response.data) {
        throw new Error(`Failed to fetch ${schemaType} schema`);
      }
      return response;
    },
    select: ({ data }) =>
      createHeadlessForm(
        (data?.data as Record<string, unknown>) || {},
        fieldValues,
      ),
  });
};

export const useGPCountrySelectSchema = () => {
  const { client } = useClient();
  const { data: countries, isLoading } = useQuery({
    ...countriesOptions(client as Client, 'gp-admin'),
    select: (response) =>
      response.data?.data?.map((country) => ({
        label: country.name,
        value: country.code,
      })) ?? [],
  });

  const schema = useMemo(
    () => ({
      ...gpSelectCountrySchema,
      properties: {
        country_code: {
          ...gpSelectCountrySchema.properties.country_code,
          oneOf: toOneOf(countries),
        },
      },
    }),
    [countries],
  );

  const headlessForm = useHeadlessForm({ schema, strategy: 'buildOnce' });

  return { ...headlessForm, isLoading };
};

export const useGPCreateEmployment = () => {
  const { client } = useClient();
  return useMutation(createGPEmploymentResponseMutation(client as Client));
};

export const useGPUpdateBasicInformation = () => {
  const { client } = useClient();
  return useMutation(updateGPBasicInformationMutation(client as Client));
};

export const useGPUpdateContractDetails = () => {
  const { client } = useClient();
  return useMutation(updateGPContractDetailsMutation(client as Client));
};

export const useGPUpdateAdministrativeDetails = () => {
  const { client } = useClient();
  return useMutation(updateGPAdministrativeDetailsMutation(client as Client));
};

export const useGPInviteEmployee = () => {
  const { client } = useClient();
  return useMutation(inviteGPEmployeeMutation(client as Client));
};

/**
 * Fetches the employment again after a save, so reopening the flow in the same
 * session pre-fills from what was just saved, not from older data.
 */
export const useGPRefreshSavedEmployment = () => {
  const { client } = useClient();
  const queryClient = useQueryClient();

  return useCallback(
    (employmentId: string) =>
      queryClient.refetchQueries({
        queryKey: employmentOptions(client as Client, employmentId).queryKey,
        exact: true,
      }),
    [client, queryClient],
  );
};
