import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FieldValues } from 'react-hook-form';
import { getV1CountriesCountryCodeContractorContractDetails } from '@/src/client';
import {
  contractorCurrenciesOptions,
  selectContractorCurrencies,
} from '@remoteoss/remote-flows-core';
import { useClient } from '@/src/context';
import { withClient } from '@/src/lib/withClient';
import { Client } from '@/src/client/client';
import { useHeadlessForm } from '@/src/common/useHeadlessForm';
import { FlowOptions } from '@/src/flows/types';

type SchemaRecord = Record<string, unknown>;
type OneOfOption = {
  const?: unknown;
  title?: unknown;
  [key: string]: unknown;
};

const EMPTY_SCHEMA: SchemaRecord = {};

const selectContractorContractDetailsSchema = ({
  data,
}: {
  data?: { data?: { schema?: SchemaRecord } };
}) => data?.data?.schema ?? EMPTY_SCHEMA;

const withCurrenciesInSchema = (
  schema: SchemaRecord,
  currencies: Array<{ code: string; source?: string }> | undefined,
  savedCurrency: string | undefined,
): SchemaRecord => {
  if (!currencies) {
    return schema;
  }

  const properties = schema.properties as
    | Record<string, SchemaRecord>
    | undefined;
  const paymentTerms = properties?.payment_terms;
  const paymentTermsProperties = paymentTerms?.properties as
    | Record<string, SchemaRecord>
    | undefined;
  const currencyField = paymentTermsProperties?.compensation_currency_code;

  if (!currencyField) {
    return schema;
  }

  const currencyOptions: OneOfOption[] = currencies.map((currency) => ({
    const: currency.code,
    title: currency.code,
    'x-jsf-presentation': {
      meta: { source: currency.source },
    },
  }));

  if (
    savedCurrency &&
    !currencies.some((currency) => currency.code === savedCurrency)
  ) {
    const schemaOptions = Array.isArray(currencyField.oneOf)
      ? (currencyField.oneOf as OneOfOption[])
      : [];
    const savedOption = schemaOptions.find(
      (option) => option.const === savedCurrency,
    );
    if (savedOption) {
      currencyOptions.push(savedOption);
    }
  }

  return {
    ...schema,
    properties: {
      ...properties,
      payment_terms: {
        ...paymentTerms,
        properties: {
          ...paymentTermsProperties,
          compensation_currency_code: {
            ...currencyField,
            oneOf: currencyOptions,
          },
        },
      },
    },
  };
};

export const useContractorCurrenciesOptions = withClient(
  contractorCurrenciesOptions,
);

export const useContractorCurrencies = ({
  employmentId,
  options,
}: {
  employmentId: string;
  options?: { queryOptions?: { enabled?: boolean } };
}) =>
  useQuery({
    ...useContractorCurrenciesOptions(employmentId),
    enabled: options?.queryOptions?.enabled,
    select: selectContractorCurrencies,
  });

/**
 * Fetches the contractor contract details schema, injects currency options from
 * the currencies endpoint into the schema, and builds a `buildOnce` headless form.
 */
export const useContractorContractDetailsSchema = ({
  countryCode,
  employmentId,
  initialValues,
  options,
}: {
  countryCode: string;
  employmentId: string;
  initialValues?: FieldValues;
  options?: FlowOptions & { queryOptions?: { enabled?: boolean } };
}) => {
  const { client } = useClient();

  const schemaQuery = useQuery({
    queryKey: [
      'contractor-onboarding-details-schema',
      countryCode,
      employmentId,
    ],
    retry: false,
    queryFn: async () => {
      const response = await getV1CountriesCountryCodeContractorContractDetails(
        {
          client: client as Client,
          path: { country_code: countryCode },
          query: {
            json_schema_version: 1,
            employment_id: employmentId,
          },
        },
      );

      if (response.error || !response.data) {
        throw new Error('Failed to fetch contractor contract details schema');
      }

      return response;
    },
    enabled: options?.queryOptions?.enabled,
    select: selectContractorContractDetailsSchema,
  });

  const { data: currencies, isLoading: isLoadingCurrencies } =
    useContractorCurrencies({
      employmentId,
      options: {
        queryOptions: { enabled: options?.queryOptions?.enabled },
      },
    });

  const savedCurrency = (
    initialValues?.payment_terms as
      | { compensation_currency_code?: unknown }
      | undefined
  )?.compensation_currency_code;
  const savedCurrencyCode =
    typeof savedCurrency === 'string' && savedCurrency.length > 0
      ? savedCurrency
      : undefined;

  const schema = useMemo(() => {
    if (!schemaQuery.data || isLoadingCurrencies) {
      return undefined;
    }

    return withCurrenciesInSchema(
      schemaQuery.data,
      currencies,
      savedCurrencyCode,
    );
  }, [schemaQuery.data, isLoadingCurrencies, currencies, savedCurrencyCode]);

  const jsfModify = options?.jsfModify;
  const headlessFormOptions = useMemo(
    () => (jsfModify ? { jsfModify } : undefined),
    [jsfModify],
  );

  const { form, handleValidation, onValuesChange, parseFormValues } =
    useHeadlessForm({
      schema,
      initialValues,
      options: headlessFormOptions,
      strategy: 'buildOnce',
    });

  return {
    ...schemaQuery,
    data: form,
    isLoading: schemaQuery.isLoading || isLoadingCurrencies,
    currencies,
    handleValidation,
    onValuesChange,
    parseFormValues,
  };
};
