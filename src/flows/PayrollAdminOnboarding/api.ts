import { useCallback, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FieldValues } from 'react-hook-form';
import { Client } from '@/src/client/client';
import { useClient } from '@/src/context';
import { useHeadlessForm } from '@/src/common/useHeadlessForm';
import {
  buildGPSelectCountrySchema,
  countriesOptions,
  createGPEmploymentResponseMutation,
  employmentOptions,
  gpFormSchemaOptions,
  inviteGPEmployeeMutation,
  selectGPCountryOptions,
  selectGPFormSchema,
  updateGPAdministrativeDetailsMutation,
  updateGPBasicInformationMutation,
  updateGPContractDetailsMutation,
} from '@remoteoss/remote-flows-core';

export type GPAdminSchemaType =
  | 'global_payroll_basic_information'
  | 'global_payroll_contract_details'
  | 'global_payroll_administrative_details';

export const useGPFormSchema = (
  countryCode: string | undefined,
  schemaType: GPAdminSchemaType | undefined,
  initialValues?: FieldValues,
  queryOptions?: {
    enabled?: boolean;
    employmentId?: string;
    companyId?: string;
  },
) => {
  const { client } = useClient();
  const options = gpFormSchemaOptions(
    client as Client,
    countryCode as string,
    schemaType as GPAdminSchemaType,
    queryOptions?.employmentId,
  );
  const { data, isLoading } = useQuery({
    ...options,
    enabled: !!countryCode && !!schemaType && (queryOptions?.enabled ?? true),
    select: (response) => ({
      schema: selectGPFormSchema(response),
      queryKey: options.queryKey,
      companyId: queryOptions?.companyId,
    }),
  });

  const schema = useMemo(() => (data ? { ...data.schema } : undefined), [data]);

  const headlessForm = useHeadlessForm({
    schema,
    initialValues,
    strategy: 'buildOnce',
  });

  return { ...headlessForm, isLoading };
};

export const useGPCountrySelectSchema = () => {
  const { client } = useClient();
  const { data: countries, isLoading } = useQuery({
    ...countriesOptions(client as Client, 'gp-admin'),
    select: selectGPCountryOptions,
  });

  const schema = useMemo(
    () => buildGPSelectCountrySchema(countries ?? []),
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
