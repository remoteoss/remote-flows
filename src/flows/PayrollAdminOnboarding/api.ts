import { useCallback, useMemo } from 'react';
import {
  type QueryKey,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { FieldValues } from 'react-hook-form';
import { Client } from '@/src/client/client';
import { useClient } from '@/src/context';
import { useHeadlessForm } from '@/src/common/useHeadlessForm';
import {
  buildGPSelectCountrySchema,
  countriesOptions,
  createGPEmploymentResponseMutationWithVersion,
  employmentOptions,
  gpFormSchemaOptionsWithVersion,
  type GPAdminForm,
  type GPAdminSchemaVersion,
  inviteGPEmployeeMutation,
  selectGPCountryOptions,
  selectGPFormSchema,
  updateGPAdministrativeDetailsMutationWithVersion,
  updateGPBasicInformationMutationWithVersion,
  updateGPContractDetailsMutationWithVersion,
} from '@remoteoss/remote-flows-core';

export type GPAdminSchemaType = GPAdminForm;

export const useGPFormSchema = (
  countryCode: string | undefined,
  schemaType: GPAdminSchemaType | undefined,
  initialValues?: FieldValues,
  queryOptions?: {
    enabled?: boolean;
    employmentId?: string;
    companyId?: string;
    jsonSchemaVersion?: GPAdminSchemaVersion;
  },
) => {
  const { client } = useClient();
  const options = gpFormSchemaOptionsWithVersion(
    client as Client,
    countryCode as string,
    schemaType as GPAdminSchemaType,
    queryOptions?.employmentId,
    queryOptions?.jsonSchemaVersion,
  );
  const queryKey: QueryKey = options.queryKey;
  const { data, isLoading } = useQuery({
    ...options,
    queryKey,
    enabled: !!countryCode && !!schemaType && (queryOptions?.enabled ?? true),
    select: (response) => ({
      schema: selectGPFormSchema(response),
      queryKey,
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
  return useMutation(
    createGPEmploymentResponseMutationWithVersion(client as Client),
  );
};

export const useGPUpdateBasicInformation = () => {
  const { client } = useClient();
  return useMutation(
    updateGPBasicInformationMutationWithVersion(client as Client),
  );
};

export const useGPUpdateContractDetails = () => {
  const { client } = useClient();
  return useMutation(
    updateGPContractDetailsMutationWithVersion(client as Client),
  );
};

export const useGPUpdateAdministrativeDetails = () => {
  const { client } = useClient();
  return useMutation(
    updateGPAdministrativeDetailsMutationWithVersion(client as Client),
  );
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
