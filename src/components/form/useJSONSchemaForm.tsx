import { useEffect, useRef } from 'react';
import { FieldValues, useForm, UseFormReturn } from 'react-hook-form';
import {
  arePlainValuesEqual,
  clonePlainValues,
} from '@remoteoss/remote-flows-core';
import { ValidationResult } from '@remoteoss/remote-json-schema-form-kit';
import { useJsonSchemasValidationFormResolver } from '@/src/components/form/validationResolver';
import { $TSFixMe } from '@/src/types/remoteFlows';

type UseJsonSchemaFormOptions = {
  handleValidation: (values: FieldValues) => Promise<ValidationResult | null>;
  defaultValues: Record<string, unknown>;
  checkFieldUpdates: (values: FieldValues) => void;
};

export function useJSONSchemaForm({
  handleValidation,
  defaultValues,
  checkFieldUpdates,
}: UseJsonSchemaFormOptions): UseFormReturn<$TSFixMe> {
  const resolver = useJsonSchemasValidationFormResolver(handleValidation);
  const prevValuesRef = useRef(defaultValues);
  // The watch subscription below is created once, so it would capture the
  // first checkFieldUpdates forever. That is fine when it is a plain setState,
  // but not when it closes over the current headless form — after a schema
  // change the stale closure validates against the previous schema.
  const checkFieldUpdatesRef = useRef(checkFieldUpdates);
  checkFieldUpdatesRef.current = checkFieldUpdates;

  const form = useForm({
    resolver,
    defaultValues,
    shouldUnregister: false,
    mode: 'onBlur',
  });
  // Watch form changes and trigger checkFieldUpdates
  useEffect(() => {
    const subscription = form?.watch((values) => {
      const hasChanged = !arePlainValuesEqual(values, prevValuesRef.current);
      if (hasChanged) {
        checkFieldUpdatesRef.current(values);
        prevValuesRef.current = clonePlainValues(values);
      }
    });
    return () => subscription?.unsubscribe();
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return form;
}
