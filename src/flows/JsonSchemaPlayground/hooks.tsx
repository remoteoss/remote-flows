import { useState, useCallback, useMemo, useEffect } from 'react';
import { FieldValues } from 'react-hook-form';
import { getInitialValues } from '@remoteoss/remote-flows-core';
import { useHeadlessForm } from '@/src/common/useHeadlessForm';
import {
  JsonSchemaPlaygroundResult,
  JsonSchemaPlaygroundState,
  UseJsonSchemaPlaygroundOptions,
} from './types';

export const useJsonSchemaPlayground = (
  options: UseJsonSchemaPlaygroundOptions,
) => {
  const {
    defaultSchema = 'simple-user-profile',
    initialValues: jsonSchemaInitialValues = {},
    schemas: customSchemas = {},
    onSubmit,
    onError,
    onSchemaChange,
  } = options;

  const [state, setState] = useState<JsonSchemaPlaygroundState>({
    selectedSchema: defaultSchema,
    submittedResults: [],
    isLoading: false,
    isSubmitting: false,
    resetKey: 0,
  });

  // Sync internal state with external defaultSchema prop (for browser back/forward)
  useEffect(() => {
    if (defaultSchema && defaultSchema !== state.selectedSchema) {
      setState((prev) => ({
        ...prev,
        selectedSchema: defaultSchema,
        resetKey: prev.resetKey + 1,
      }));
    }
    // Only react to defaultSchema changes from parent, not internal state changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultSchema]);

  const fieldValues = useMemo(() => {
    return {
      ...jsonSchemaInitialValues,
    };
  }, [jsonSchemaInitialValues]);

  // Get current schema
  const currentSchemaData = useMemo(() => {
    return customSchemas?.[state.selectedSchema];
  }, [customSchemas, state.selectedSchema]);

  const {
    form: headlessForm,
    handleValidation,
    onValuesChange,
    parseFormValues,
  } = useHeadlessForm({
    schema: currentSchemaData.schema,
    strategy: 'buildOnce',
    initialValues: fieldValues,
  });

  // Handle schema selection
  const handleSchemaChange = useCallback(
    (schemaKey: string) => {
      setState((prev) => ({ ...prev, selectedSchema: schemaKey }));
      onSchemaChange?.(schemaKey);
      setState((prev) => ({ ...prev, resetKey: prev.resetKey + 1 }));
    },
    [onSchemaChange],
  );

  // Handle form submission
  const handleSubmit = useCallback(
    async (values: FieldValues) => {
      setState((prev) => ({ ...prev, isSubmitting: true }));

      try {
        const parsedValues = await parseFormValues(values);
        await onSubmit?.(parsedValues);

        const result: JsonSchemaPlaygroundResult = {
          success: true,
          data: parsedValues,
          timestamp: new Date().toISOString(),
        };

        setState((prev) => ({
          ...prev,
          isSubmitting: false,
          submittedResults: [result, ...prev.submittedResults],
        }));

        return result;
      } catch (error) {
        const result: JsonSchemaPlaygroundResult = {
          success: false,
          data: values,
          timestamp: new Date().toISOString(),
        };

        setState((prev) => ({
          ...prev,
          isSubmitting: false,
          submittedResults: [result, ...prev.submittedResults],
        }));

        onError?.(error);
        throw error;
      }
    },
    [onSubmit, onError, parseFormValues],
  );

  // Handle form reset
  const handleReset = useCallback(() => {
    setState((prev) => ({ ...prev, resetKey: prev.resetKey + 1 }));
  }, []);

  // Clear results
  const clearResults = useCallback(() => {
    setState((prev) => ({ ...prev, submittedResults: [] }));
  }, []);

  const initialValues = useMemo(() => {
    return getInitialValues(headlessForm?.fields ?? [], fieldValues);
  }, [headlessForm?.fields, fieldValues]);

  return {
    // State
    selectedSchema: state.selectedSchema,
    resetKey: state.resetKey,
    isLoading: state.isLoading,
    isSubmitting: state.isSubmitting,
    submittedResults: state.submittedResults,
    fieldValues,
    initialValues,

    // Schema data
    currentSchemaData,

    // Form data from headless form
    fields: headlessForm?.fields ?? [],
    meta: headlessForm?.meta,

    // Actions
    handleSchemaChange,
    handleSubmit,
    handleReset,
    clearResults,

    /**
     * Function to update the current form field values
     * @param values - New form values to set
     */
    checkFieldUpdates: async (values: FieldValues) => {
      await onValuesChange(values);
    },

    // Validation
    handleValidation,
  };
};
