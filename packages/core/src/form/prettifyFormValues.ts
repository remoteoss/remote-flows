import { convertFromCents } from '../money';
import type { $TSFixMe, JSFFields } from '../types';
import { resolveGroupArrayFields } from './fieldHelpers';

export type PrettifyFormValuesOptions = {
  skipMoneyConversion?: boolean;
  stripHtml?: (html: string | undefined | null) => string | undefined | null;
};

const identityStripHtml = (html: string | undefined | null) => html;

export function prettifyFormValues(
  values: Record<string, unknown>,
  fields: JSFFields | undefined,
  options?: PrettifyFormValuesOptions,
): Record<string, $TSFixMe> {
  if (!fields) {
    return {};
  }

  const strip = options?.stripHtml ?? identityStripHtml;

  return Object.fromEntries(
    Object.entries(values)
      .map(([key, value]): [string, unknown] | undefined => {
        if (value === undefined) {
          return [key, undefined];
        }

        const field = fields.find((candidate) => candidate.name === key);

        if (field?.isVisible === false || field?.deprecated) {
          return [key, undefined];
        }

        if (field?.type === 'radio' || field?.type === 'select') {
          const option = (
            field.options as Array<{ value: string; label: string }> | undefined
          )?.find((candidate) => candidate.value === value);

          if (option) {
            return [
              key,
              {
                prettyValue: strip(option?.label),
                label: strip(field?.label as string),
                inputType: field?.type,
              },
            ];
          }
          return undefined;
        }

        if (field?.type === 'checkbox' && field?.const) {
          return [
            key,
            {
              prettyValue: true,
              label: strip(field.label as string),
              inputType: field?.type,
            },
          ];
        }

        if (field?.type === 'countries' && Array.isArray(value)) {
          return [
            key,
            {
              prettyValue: value.join(),
              label: strip(field.label as string),
              inputType: field?.type,
            },
          ];
        }

        if (field?.type === 'fieldset') {
          const prettiedFieldset = prettifyFormValues(
            value as Record<string, unknown>,
            field.fields as JSFFields,
            options,
          );

          if (!prettiedFieldset.label && prettiedFieldset.value) {
            const prettyValue: Record<string, unknown> = {
              ...prettiedFieldset.value,
              label: strip(field.label as string),
              inputType: field?.type,
            };
            return [key, prettyValue];
          }

          return [key, prettiedFieldset];
        }

        if (field?.type === 'group-array') {
          const rowFields: JSFFields = resolveGroupArrayFields(
            field.fields as $TSFixMe,
          );
          const rows = Array.isArray(value) ? value : [];

          if (rows.length === 0) {
            return [key, undefined];
          }

          return [
            key,
            Object.fromEntries(
              rows.map((row, index): [string, unknown] => [
                String(index),
                prettifyFormValues(
                  row as Record<string, unknown>,
                  rowFields,
                  options,
                ),
              ]),
            ),
          ];
        }

        if (field?.type === 'money') {
          return [
            key,
            {
              prettyValue:
                !options?.skipMoneyConversion &&
                (typeof value === 'string' || typeof value === 'number')
                  ? convertFromCents(value)
                  : value,
              label: strip(field.label as string),
              inputType: field?.type,
              currency: field?.currency,
            },
          ];
        }

        if (field) {
          return [
            key,
            {
              prettyValue: value,
              label: strip(field.label as string),
              inputType: field?.type,
            },
          ];
        }

        return undefined;
      })
      .filter((entry): entry is [string, unknown] => Boolean(entry)),
  );
}
