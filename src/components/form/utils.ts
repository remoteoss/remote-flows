import { parseJSFToValidate as parseJSFToValidateCore } from '@remoteoss/remote-flows-core';
import type { $TSFixMe, JSFFields } from '@remoteoss/remote-flows-core';
import { convertFilesToBase64 } from '@/src/lib/files';

export async function parseJSFToValidate(
  formValues: Record<string, $TSFixMe>,
  fields: JSFFields,
  config: { isPartialValidation: boolean } = {
    isPartialValidation: false,
  },
) {
  return parseJSFToValidateCore(formValues, fields, {
    ...config,
    convertFiles: convertFilesToBase64,
  });
}
