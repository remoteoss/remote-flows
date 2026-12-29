import {
  addBusinessDays,
  isLastDayOfMonth,
  isWeekend,
  nextMonday,
} from 'date-fns';
import { supportedTypes } from './fieldTypes';
import {
  isForceValue,
  isMultiSelect,
  resolveGroupArrayFields,
} from './fieldHelpers';
import { convertFromCents, convertToCents } from '../money';
import type { $TSFixMe, Field, JSFFields } from '../types';

/**
 * Gets a nested value from an object using a dot-notation path string.
 * Replacement for lodash.get with support for nested property access.
 * @param obj - The object to query
 * @param path - The path to the property (e.g., 'user.address.city')
 * @param defaultValue - The value to return if the resolved value is undefined
 * @returns The resolved value or defaultValue
 */
export function getNestedValue<T = unknown>(
  obj: unknown,
  path: string,
  defaultValue?: T,
): T | undefined {
  if (obj == null || typeof path !== 'string') {
    return defaultValue;
  }

  const keys = path.split('.');
  let result: unknown = obj;

  for (const key of keys) {
    if (result == null || typeof result !== 'object') {
      return defaultValue;
    }
    result = (result as Record<string, unknown>)[key];
  }

  return (result === undefined ? defaultValue : result) as T | undefined;
}

const isPlainObject = (value: unknown): value is Record<string, $TSFixMe> => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

export const arePlainValuesEqual = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) {
    return true;
  }
  if (a instanceof Date && b instanceof Date) {
    return Object.is(a.getTime(), b.getTime());
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return false;
    }
    for (let i = 0; i < a.length; i += 1) {
      if (i in a !== i in b || !arePlainValuesEqual(a[i], b[i])) {
        return false;
      }
    }
    return true;
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) {
      return false;
    }
    return keysA.every(
      (key) =>
        Object.prototype.hasOwnProperty.call(b, key) &&
        arePlainValuesEqual(a[key], b[key]),
    );
  }
  return false;
};

export const clonePlainValues = <T>(value: T): T => {
  if (Array.isArray(value)) {
    return value.map(clonePlainValues) as unknown as T;
  }
  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        clonePlainValues(entry),
      ]),
    ) as T;
  }
  return value;
};

const trimStringValues = (values: Record<string, $TSFixMe>) =>
  Object.entries(values || {}).reduce<Record<string, $TSFixMe>>(
    (result, [key, value]) => {
      if (Array.isArray(value)) {
        // If the value is an array, recursively process each element
        result[key] = value.map((item) =>
          isPlainObject(item)
            ? trimStringValues(item)
            : typeof item === 'string'
              ? item.trim()
              : item,
        );
      } else if (isPlainObject(value)) {
        // If the value is an object, recursively process it
        result[key] = trimStringValues(value);
      } else {
        // Otherwise, trim the string or keep the value as is
        result[key] = typeof value === 'string' ? value.trim() : value;
      }
      return result;
    },
    {},
  );

export function isFieldLocked(field: $TSFixMe) {
  return Boolean(field.readOnly || field.disabled);
}

/**
 * Given a list of form values, modify the ones that are readOnly or disabled,
 * based on their field config, by adding its default.
 * This is needed to support readOnly fields that are also conditional
 * based on the "pivotName" workaround.
 * @param {Object} values - List with form values { name: value }.
 * @param {Array} fields - Respective form fields configuration.
 */
function prefillReadOnlyFields(
  values: Record<string, $TSFixMe>,
  fields: $TSFixMe[],
) {
  const newValues: Record<string, $TSFixMe> = {};

  fields.forEach((field) => {
    const fieldName = field.name;

    if (
      !Object.prototype.hasOwnProperty.call(values, fieldName!) &&
      !(field.type === supportedTypes.FIELDSET && field.valueGroupingDisabled)
    ) {
      return;
    }

    if (field.type === supportedTypes.FIELDSET && field.valueGroupingDisabled) {
      Object.assign(newValues, prefillReadOnlyFields(values, field.fields));
      return;
    }

    const fieldValue = values[fieldName!];

    if (
      field.type === supportedTypes.FIELDSET &&
      typeof fieldValue === 'object' &&
      fieldValue !== null &&
      !Array.isArray(fieldValue)
    ) {
      newValues[fieldName!] = prefillReadOnlyFields(fieldValue, field.fields);
      return;
    }

    if (isFieldLocked(field) && field.default !== undefined) {
      newValues[fieldName!] = field.default;
    } else {
      newValues[fieldName!] = fieldValue;
    }
  });

  return newValues;
}
/**
 * Recursively extracts fieldsets' fields values and maps them to the field name
 * For nested fields that are fieldsets with valueGroupingDisabled, the values
 * are extracted one level up
 *
 * @param {Array} fields - Fieldset fields configuration.
 * @param {Object} formValues - List with form values { name: value }.
 * @return {Object} – Raw form values mapped to the field name
 */
function extractFieldsetFieldsValues(
  fields: $TSFixMe[],
  formValues: Record<string, unknown>,
) {
  return fields.reduce<Record<string, $TSFixMe>>((nestedAcc, subField) => {
    const isFieldsetValueGroupingDisabled =
      subField.type === supportedTypes.FIELDSET &&
      subField.valueGroupingDisabled;

    if (isFieldsetValueGroupingDisabled) {
      Object.assign(
        nestedAcc,
        extractFieldsetFieldsValues(subField.fields, formValues),
      );
    } else if (
      Object.prototype.hasOwnProperty.call(formValues, subField.name!)
    ) {
      nestedAcc[subField.name!] = formValues[subField.name!];
    }

    return nestedAcc;
  }, {});
}

const baseFieldTypesTransformations: Record<string, $TSFixMe> = {
  [supportedTypes.COUNTRIES]: {
    /**
     * @param {String[] | { name: String }[]} value
     *  - Excepted: array of strings.
     *  - Edge cases: array of objects. (when using dangerousTransformValue)
     * @returns {String[]} - List of countries
     * @example expected: ['Peru', 'Germany'] -> ['Peru', 'Germany']
     * @example edge cases: [{name: 'Peru'}, {name: 'Germany'}] -> ['Peru', 'Germany']
     */
    transformValueToAPI:
      (field: $TSFixMe) =>
      (selectedCountries: string[] | { name: string }[]) => {
        if (!field.multiple || typeof selectedCountries === 'string') {
          return selectedCountries;
        }
        // NOTE: The value should be an array of strings, however legacy data can come as
        // an array of country objects. So, we always send an array of strings to normalize
        // the data (eg old form values being modified) until DB migration is done !5667
        return selectedCountries.map((option) =>
          typeof option === 'string' ? option : option.name,
        );
      },
    /**
     * Used for react-select, where the country selected is transformed
     * before saving on Formik state. Supports both solo and multi select
     * @param {Object|Object[]} selectedCountry[] - Current selected options
     * @param {String} selectedCountry[].value
     * @param {String} selectedCountry[].name
     * @param {String} selectedCountry[].label
     * @returns {String[]} - List of countries selected
     * @example
     * [{ value: 'Hungria' }] -> ['Hungria']
     */
    transformValue: (selectedCountry: $TSFixMe | $TSFixMe[]) => {
      // name or label are used in dragon. value is used in json-schema-form
      // TODO: it should be the same everywhere — read more at !5667
      const getCountryValue = (opt: $TSFixMe) =>
        opt?.name || opt?.value || opt?.label;
      return Array.isArray(selectedCountry)
        ? selectedCountry.map(getCountryValue) // support multi countries
        : getCountryValue(selectedCountry) || ''; // Fallback to '' in case user removes all countries
    },
  },
  [supportedTypes.NUMBER]: {
    transformValueToAPI: () => (value: string) => {
      // this prevents values with letters such as "2r" from being considered valid
      // if the input is invalid, number().cast will return NaN
      const castValue = Number(value);

      if (Number.isNaN(castValue)) {
        return value;
      }

      return castValue;
    },
  },
  [supportedTypes.MONEY]: {
    transformValueFromAPI: () => (value: string | number) =>
      convertFromCents(value) ?? '',
    transformValueToAPI: () => convertToCents,
  },
  [supportedTypes.CHECKBOX]: {
    transformValueToAPI: (field: $TSFixMe) => (value: string | boolean) => {
      if (value === undefined) {
        return false;
      }

      if (field.const && value === true) {
        return field.const;
      }
      return value;
    },
  },
  [supportedTypes.SELECT]: {
    /**
     * Used for react-select, where the value is transformed
     * before saving on Formik state.
     * @param {Object | Object[]} option - Object structure with options config
     * @param {String} option[].value - Key for the API
     * @param {Array} this.options[].label - Friendly label
     * @example
     * [{ value: '1', label: 'One' }, { value: '2', label: 'Two' }] -> ["One", "Two"]
     * { value: '1', label: 'One' } -> "One"
     * {} -> ""
     */
    transformValue: (option: $TSFixMe | $TSFixMe[]) =>
      Array.isArray(option)
        ? option.map((opt) => opt.value) // multi-options
        : (option?.value ?? ''), // Fallback to '' in case user removes all options,
  },
};

export type FileConverter = (files: $TSFixMe[]) => Promise<unknown>;

function getValueToAPITransformer(type: string, convertFiles: FileConverter) {
  if (type === supportedTypes.FILE) {
    return () => async (files: $TSFixMe[]) => {
      if (!files) {
        return null;
      }
      return await convertFiles(files);
    };
  }
  return baseFieldTypesTransformations[type]?.transformValueToAPI;
}

const hasFormValue = (value: unknown) =>
  value !== undefined && value !== null && value !== '';

async function parseFormValuesToAPI(
  formValues: Record<string, $TSFixMe> = {},
  fields: $TSFixMe[],
  convertFiles: FileConverter,
) {
  const filteredFields = fields.filter(
    (field) =>
      hasFormValue(formValues[field.name!]) ||
      (field.type === supportedTypes.FIELDSET && field.valueGroupingDisabled),
  );

  const parsedFieldsWithValues = await Promise.all(
    filteredFields.map(async (field) => {
      const acc: Record<string, $TSFixMe> = {};

      switch (field.type) {
        case supportedTypes.FIELDSET: {
          const fieldset = field;
          if (fieldset.valueGroupingDisabled) {
            const nestedFormValues = extractFieldsetFieldsValues(
              fieldset.fields,
              formValues,
            );

            Object.assign(
              acc,
              await parseFormValuesToAPI(
                nestedFormValues,
                fieldset.fields,
                convertFiles,
              ),
            );
          } else {
            const fieldsetValue = formValues[field.name!];

            // Filter out empty properties from fieldset objects
            // this code avoids sending department: {id: '1234', name: ''} or even department: {id: undefined, name: undefined}
            if (
              fieldsetValue &&
              typeof fieldsetValue === 'object' &&
              !Array.isArray(fieldsetValue)
            ) {
              const cleanedValue = removeEmptyValues(fieldsetValue);

              acc[field.name!] =
                Object.keys(cleanedValue).length > 0
                  ? await parseFormValuesToAPI(
                      cleanedValue,
                      fieldset.fields,
                      convertFiles,
                    )
                  : undefined;
            } else {
              acc[field.name!] = await parseFormValuesToAPI(
                fieldsetValue,
                fieldset.fields,
                convertFiles,
              );
            }
          }
          break;
        }

        case supportedTypes.TEXTAREA:
        case supportedTypes.TEXT: {
          const value = formValues[field.name];
          // Remove null bytes from text values: the API cannot store them.
          acc[field.name] =
            typeof value === 'string' ? value.replace(/\0/g, '') : value;
          break;
        }

        case supportedTypes.GROUP_ARRAY: {
          const rowFields = resolveGroupArrayFields(field.fields);

          const parsedFieldValues = await Promise.all(
            formValues[field.name]?.map(
              (fieldValues: Record<string, $TSFixMe>) =>
                parseFormValuesToAPI(fieldValues, rowFields, convertFiles),
            ) || [],
          );

          acc[field.name] = parsedFieldValues.map(removeEmptyValues);
          break;
        }

        case supportedTypes.EXTRA: {
          const extraField = field;
          if (extraField.includeValueToApi !== false) {
            const formValue = formValues[extraField.name];
            const fieldTransformValueToAPI =
              extraField?.transformValueToAPI ||
              getValueToAPITransformer(extraField.type, convertFiles);

            if (fieldTransformValueToAPI) {
              const result = fieldTransformValueToAPI(field)(formValue);
              // Await if it's a promise
              acc[extraField.name] =
                result instanceof Promise ? await result : result;
              break;
            }

            acc[extraField.name] = formValue;
            break;
          }
          acc[extraField.name] = undefined;
          break;
        }

        default: {
          const formValue = formValues[field.name];
          const fieldTransformValueToAPI =
            field?.transformValueToAPI ||
            getValueToAPITransformer(field.type, convertFiles);

          if (fieldTransformValueToAPI) {
            const result = fieldTransformValueToAPI(field)(formValue);
            // Await if it's a promise - THIS IS THE KEY FIX
            acc[field.name] = result instanceof Promise ? await result : result;
            break;
          }
          acc[field.name] = formValue;
          break;
        }
      }

      const isUncheckedCheckbox =
        field.type === supportedTypes.CHECKBOX &&
        formValues[field.name] === false;
      if (!isUncheckedCheckbox && isForceValue(field)) {
        acc[field.name!] = field.const;
      }

      return acc;
    }),
  );

  // Merge all accumulated objects
  return parsedFieldsWithValues.reduce(
    (acc, current) => ({ ...acc, ...current }),
    { ...formValues },
  );
}

function isFieldVisible(field: $TSFixMe, formValues: Record<string, unknown>) {
  if (field.visibilityCondition) {
    return field.visibilityCondition(formValues);
  }

  if (typeof field.isVisible !== 'undefined') {
    return Boolean(field.isVisible);
  }

  return true;
}

function applyFieldDynamicProperties(
  field: $TSFixMe,
  values: Record<string, unknown> | Record<string, unknown>[],
) {
  if (field.calculateDynamicProperties) {
    return {
      ...field,
      ...(field.calculateDynamicProperties(values) || {}),
    };
  }

  return field;
}

function excludeValuesInvisible(
  values: $TSFixMe,
  fields: $TSFixMe[],
  keepTruthyInvisibleValues?: boolean,
  parentFieldKeyPath?: string,
) {
  const valuesAsked: Record<string, $TSFixMe> = {};

  fields
    .map((field) => applyFieldDynamicProperties(field, values))
    .forEach((field) => {
      let fieldKeyPath = field.name;
      if (parentFieldKeyPath) {
        fieldKeyPath = fieldKeyPath
          ? `${parentFieldKeyPath}.${field.name}`
          : parentFieldKeyPath;
      }

      const valueOfField = getNestedValue(values, fieldKeyPath!);

      // keepTruthyInvisibleValues: false/undefined -> remove invisible field
      // keepTruthyInvisibleValues: true -> keep invisible field if it has a value
      if (
        !isFieldVisible(field, values) &&
        !(keepTruthyInvisibleValues && !!valueOfField)
      ) {
        return;
      }

      if (field.meta?.ignoreValue) {
        return;
      }

      if (field.type === 'fieldset' && field.valueGroupingDisabled) {
        Object.assign(
          valuesAsked,
          excludeValuesInvisible(
            values,
            field.fields,
            keepTruthyInvisibleValues,
            fieldKeyPath,
          ),
        );
      } else if (
        field.type !== supportedTypes.GROUP_ARRAY &&
        Array.isArray(field.fields)
      ) {
        valuesAsked[field.name!] = excludeValuesInvisible(
          values,
          field.fields,
          keepTruthyInvisibleValues,
          fieldKeyPath,
        );
      } else {
        if (valueOfField === undefined) {
          return;
        }
        valuesAsked[field.name!] = valueOfField;
      }
    });

  return valuesAsked;
}

function removeEmptyValues<T extends Record<string, $TSFixMe>>(
  obj: T,
): Record<string, $TSFixMe> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, value]) => hasFormValue(value)),
  );
}

function cleanUnderscoreFields(
  obj: Record<string, $TSFixMe>,
): Record<string, $TSFixMe> {
  if (Array.isArray(obj)) {
    return obj.map(cleanUnderscoreFields);
  }
  if (isPlainObject(obj)) {
    return Object.entries(obj).reduce(
      (acc, [key, value]) => {
        if (!key.startsWith('_')) {
          acc[key] = cleanUnderscoreFields(value);
        }
        return acc;
      },
      {} as Record<string, $TSFixMe>,
    );
  }
  return obj;
}

async function parseSubmitValues(
  formValues: Record<string, $TSFixMe>,
  fields: $TSFixMe[],
  config: { keepInvisibleValues?: boolean; convertFiles: FileConverter },
) {
  const visibleFormValues = config.keepInvisibleValues
    ? formValues
    : excludeValuesInvisible(formValues, fields);
  const convertedFormValues = await parseFormValuesToAPI(
    visibleFormValues,
    fields,
    config.convertFiles,
  );
  const formValuesWithTrimmedStrings = trimStringValues(convertedFormValues);

  const formValuesWithUndefined = removeEmptyValues(
    formValuesWithTrimmedStrings,
  );

  const valuesWithReadOnly = prefillReadOnlyFields(
    formValuesWithUndefined,
    fields,
  );
  return cleanUnderscoreFields(valuesWithReadOnly);
}

export async function parseJSFToValidate(
  formValues: Record<string, $TSFixMe>,
  fields: JSFFields,
  config: { isPartialValidation?: boolean; convertFiles: FileConverter },
) {
  const valuesParsed = await parseSubmitValues(formValues, fields, {
    /* We cannot exclude invisible fields (excludeValuesInvisible) because
          they are needed for conditional fields validations */
    keepInvisibleValues: config.isPartialValidation,
    convertFiles: config.convertFiles,
  });
  return valuesParsed;
}

function castFieldTo<T>(field: Field) {
  return field as unknown as T;
}

function getDefaultValueForType(type: string) {
  switch (type) {
    case supportedTypes.FILE:
      return undefined; // Allows fallback values in function declarations to be used
    default:
      return '';
  }
}

function getInitialDefaultValue(
  defaultValues: Record<string, $TSFixMe>,
  field: Field,
) {
  // getNestedValue is needed because some values could be nested object, like billing address
  // use camelCase to support forms with fields in snake_case or kebab_case.
  const defaultFieldValue = getNestedValue(defaultValues, field.name);
  const fieldTransformValueFromAPI =
    field?.transformValueFromAPI ||
    baseFieldTypesTransformations[field.type]?.transformValueFromAPI;

  if (fieldTransformValueFromAPI) {
    const value = hasFormValue(defaultFieldValue)
      ? defaultFieldValue
      : field.default;
    return hasFormValue(value) ? fieldTransformValueFromAPI(field)(value) : '';
  }

  // TODO: We need to get rid of value as fn for json-schema. Related !5560
  const generatedValue =
    typeof field.value === 'function'
      ? field.value(defaultFieldValue, defaultValues)
      : null;

  // field.value is deprecated. should use "default" instead.
  const defaultValueDeprecated =
    typeof field.value !== 'function' ? field.value : null;
  const initialValueForCheckboxAsBool =
    castFieldTo<$TSFixMe>(field).checkboxValue === true
      ? defaultFieldValue || false
      : null;

  // nullish coalescing but excluding empty strings. (to support 0 (zero) as valid numbers)
  const excludeString = (val: $TSFixMe) => (val === '' ? undefined : val);

  return (
    excludeString(generatedValue) ??
    excludeString(defaultFieldValue) ??
    excludeString(defaultValueDeprecated) ??
    excludeString(field.default) ??
    initialValueForCheckboxAsBool ??
    getDefaultValueForType(field.type)
  );
}

/**
 * Get initial values for sub fields within fieldsets
 * @param {Object} field The form field
 * @param {Object} defaultValues The form default values
 * @param {String=} parentFieldKeyPath The path to the parent field using dot-notation
 * @returns {Object} The initial values for a fieldset
 */
function getInitialSubFieldValues(
  field: $TSFixMe,
  defaultValues: Record<string, unknown>,
  parentFieldKeyPath?: string,
) {
  const initialValue: Record<string, unknown> = {};

  let fieldKeyPath = field.name;

  if (parentFieldKeyPath) {
    fieldKeyPath = fieldKeyPath
      ? `${parentFieldKeyPath}.${fieldKeyPath}`
      : parentFieldKeyPath;
  }

  if (field.type === supportedTypes.GROUP_ARRAY) {
    initialValue[field.name!] = getInitialGroupArrayRows(
      field,
      getNestedValue(defaultValues, fieldKeyPath),
    );
    return initialValue;
  }

  const subFields = field.fields;

  if (Array.isArray(subFields)) {
    const subFieldValues = {};

    subFields.forEach((subField) => {
      Object.assign(
        subFieldValues,
        getInitialSubFieldValues(subField, defaultValues, fieldKeyPath),
      );
    });

    if (field.type === supportedTypes.FIELDSET && field.valueGroupingDisabled) {
      Object.assign(initialValue, subFieldValues);
    } else {
      initialValue[field.name!] = subFieldValues;
    }
  } else {
    initialValue[field.name!] = getInitialDefaultValue(defaultValues, {
      ...field,
      // NOTE: To utilize the `get` function from `lodash` in `getInitialDefaultValue` correctly
      // we need to use the field path instead of just its name.
      name: fieldKeyPath,
    });
  }

  return initialValue;
}

export function getInitialGroupArrayRows(field: $TSFixMe, savedRows: unknown) {
  const rows =
    Array.isArray(savedRows) && savedRows.length > 0
      ? savedRows
      : Array.from({ length: field.minItems ?? 0 }, () => ({}));
  const rowFields = resolveGroupArrayFields(field.fields);

  return rows.map((row) =>
    Object.fromEntries(
      rowFields.map((subField) => {
        const value = getInitialDefaultValue(
          row as Record<string, unknown>,
          subField,
        );

        return [
          subField.name,
          value === '' && isMultiSelect(subField) ? [] : value,
        ];
      }),
    ),
  );
}

export function getInitialValues(
  fields: JSFFields,
  defaultValues: Record<string, unknown>,
) {
  const initialValues: Record<string, unknown> = {};
  const defaultFieldValues = defaultValues;

  // loop over fields array
  // if prop does not exit in the initialValues object,
  // pluck off the name and value props and add it to the initialValues object;
  fields
    .map((field) => applyFieldDynamicProperties(field, defaultFieldValues))
    .forEach((field) => {
      switch (field.type) {
        case supportedTypes.FIELDSET: {
          if (field.valueGroupingDisabled) {
            Object.assign(
              initialValues,
              getInitialValues(field.fields, defaultFieldValues),
            );
          } else {
            const subFieldValues = getInitialSubFieldValues(
              field,
              defaultFieldValues,
            );
            Object.assign(initialValues, subFieldValues);
          }
          break;
        }
        case supportedTypes.GROUP_ARRAY: {
          initialValues[field.name] = getInitialGroupArrayRows(
            field,
            defaultFieldValues[field.name],
          );
          break;
        }
        default: {
          if (!initialValues[field.name]) {
            initialValues[field.name] = getInitialDefaultValue(
              defaultFieldValues,
              field,
            );
          }
          break;
        }
      }
    });

  return initialValues;
}

/**
 * Wraps fields listed in fieldsets with a fieldset field.
 * @param fields - Complete fields list.
 * @param fieldsets - fields list to be wrapped in a fieldset field.
 * @param values - Values for each field.
 * @returns The fields with the fieldsets wrapped.
 * @public
 */
export function getFieldsWithFlatFieldsets({
  fields = [],
  fieldsets = {},
  values,
}: {
  fields: $TSFixMe[];
  fieldsets: Record<string, { propertiesByName: string[]; title: string }>;
  values: Record<string, unknown>;
}) {
  const flatFieldsetsKeys = Object.keys(fieldsets);

  if (!flatFieldsetsKeys?.length) {
    return fields;
  }

  const flatFieldsetsFieldNames = new Set(
    flatFieldsetsKeys.flatMap(
      (flatFieldsetKey) => fieldsets[flatFieldsetKey]?.propertiesByName ?? [],
    ),
  );

  const flatFieldsetsWithFields = flatFieldsetsKeys.map((flatFieldsetKey) => {
    const { propertiesByName: flatFieldsetFields = [], ...rest } =
      fieldsets[flatFieldsetKey];

    const childFields = flatFieldsetFields
      .map((name) => fields.find((f) => f.name === name))
      .filter((field): field is $TSFixMe => !!field);

    return {
      ...rest,
      name: flatFieldsetKey,
      type: 'fieldset-flat',
      inputType: 'fieldset-flat',
      fields: childFields,
      label: fieldsets[flatFieldsetKey].title,
      // Hide the fieldset if none of the children fields are visible.
      isVisible: childFields
        .map((childField) => applyFieldDynamicProperties(childField, values))
        .some((childField) => isFieldVisible(childField, values)),
    };
  });

  const sortedFields = flatFieldsetsWithFields.reduce((accumulator, field) => {
    const accumulatedFieldsSorted = [...accumulator];

    /**
     * We place the flat fieldset at the original position of its first field.
     * If no field is found, we move it to the end.
     */
    const fieldsetPosition = field.fields[0]
      ? accumulator.findIndex(
          (accumulatorItem) => accumulatorItem.name === field.fields[0].name,
        )
      : accumulator.length;

    accumulatedFieldsSorted.splice(
      fieldsetPosition,
      0,
      field as unknown as $TSFixMe,
    );

    return accumulatedFieldsSorted;
  }, fields);

  const filteredFields = sortedFields.filter((field) => {
    //  Always keep the fieldset wrapper
    if (field.type === 'fieldset-flat') {
      return true;
    }
    return !flatFieldsetsFieldNames.has(field.name!);
  });

  return filteredFields;
}

export function enableAckFields(
  fields: JSFFields,
  values: Record<string, unknown>,
) {
  let result = values;
  fields.forEach((field) => {
    if ('const' in field) {
      result = Object.fromEntries(
        Object.entries(values).map(([k, v]) => {
          if (k === field.name) {
            return [k, field.const];
          }
          return [k, v];
        }),
      );
    }
  });
  return result;
}

/**
 * Get the minimum start date for the onboarding process.
 * @param minOnBoardingTime
 * @returns Date
 */
export function getMinStartDate(minOnBoardingTime: number) {
  const today = new Date();

  // Make sure our base date is UTC and set the time to 00:00:00
  today.setDate(today.getUTCDate());
  today.setHours(0, 0, 0, 0);

  // The + 1 ensures you get the full preparation time before the employee can actually start working.
  // It's the difference between "preparation completes on this day" vs "earliest possible start date after preparation".
  const minDate = addBusinessDays(today, minOnBoardingTime + 1);
  return isWeekend(minDate) ? nextMonday(minDate) : minDate;
}

const LAST_DAY_OF_MONTH = 31;

export function isDateDisabled(
  date: Date,
  {
    minDate,
    maxDate,
    allowedDays,
  }: {
    minDate?: Date;
    maxDate?: Date;
    allowedDays?: number[] | null;
  },
) {
  if (minDate && date < minDate) {
    return true;
  }
  if (maxDate && date > maxDate) {
    return true;
  }
  if (allowedDays?.length) {
    return !(
      allowedDays.includes(date.getDate()) ||
      (allowedDays.includes(LAST_DAY_OF_MONTH) && isLastDayOfMonth(date))
    );
  }
  return false;
}
