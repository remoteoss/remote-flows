import { useEffect, useState } from 'react';
import {
  FormControl,
  FormDescription,
  FormLabel,
  FormMessage,
} from '@/src/components/ui/form';

import { FormItem } from '@/src/components/ui/form';
import { MultiSelect } from '@/src/components/ui/multi-select';
import { ClearableSelect } from '@/src/components/shared/clearable-select/ClearableSelect';
import { $TSFixMe } from '@/src/types/remoteFlows';
import { CountryComponentProps } from '@/src/types/fields';
import { HelpCenter } from '@/src/components/shared/zendesk-drawer/HelpCenter';

export function CountryFieldDefault({
  field,
  fieldState,
  fieldData,
}: CountryComponentProps) {
  const [selected, setSelected] = useState<$TSFixMe[]>([]);
  const isMultiple =
    fieldData.multiple === true ||
    (Array.isArray(fieldData.jsonType)
      ? fieldData.jsonType.includes('array')
      : fieldData.jsonType === 'array');
  const handleChange = (rawValues: $TSFixMe[]) => {
    const values = rawValues.map(({ value }) => value);
    field.onChange(isMultiple ? values : (values[0] ?? ''));
    setSelected(rawValues);
  };

  useEffect(() => {
    if (!fieldData.options) {
      return;
    }
    const values: $TSFixMe[] = Array.isArray(field.value)
      ? field.value
      : field.value
        ? [field.value]
        : [];
    // WE NEED TO FIX: react-hooks/set-state-in-effect - Calling setState synchronously within an effect can trigger cascading renders
    // oxlint-disable-next-line react-hooks/set-state-in-effect
    setSelected(
      values
        .map((value) =>
          fieldData.options?.find((option) => option.value === value),
        )
        .filter(Boolean) as $TSFixMe[],
    );
  }, [field.value, fieldData.options]);

  const groupOptions = isMultiple
    ? [
        ...Object.entries(fieldData.$meta?.regions || {}).map(
          ([key, value]) => ({
            value,
            label: key,
            category: 'Regions',
          }),
        ),
        ...Object.entries(fieldData.$meta?.subregions || {}).map(
          ([key, value]) => ({
            value,
            label: key,
            category: 'Subregions',
          }),
        ),
      ]
    : [];

  const countryOptions = [
    ...groupOptions,
    ...(fieldData.options?.map((option) => ({
      ...option,
      value: option.value,
      label: option.label,
      category: 'Countries',
    })) || []),
  ];
  return (
    <FormItem
      data-field={field.name}
      className={`RemoteFlows__CountryField__Item__${field.name}`}
    >
      <FormLabel className='RemoteFlows__CountryField__Label'>
        {fieldData.label}
      </FormLabel>
      {isMultiple ? (
        <FormControl>
          <MultiSelect
            options={countryOptions}
            selected={selected}
            onChange={handleChange}
            multiple
            disabled={fieldData.disabled}
          />
        </FormControl>
      ) : (
        <ClearableSelect
          classPrefix='RemoteFlows__CountryField'
          label={fieldData.label}
          value={typeof field.value === 'string' ? field.value : ''}
          onChange={field.onChange}
          options={fieldData.options}
          required={fieldData.required}
          disabled={fieldData.disabled}
          invalid={Boolean(fieldState.error)}
        />
      )}
      {fieldData.description && (
        <FormDescription>
          {fieldData.description}{' '}
          <HelpCenter helpCenter={fieldData.meta?.helpCenter} />
        </FormDescription>
      )}
      {fieldState.error && <FormMessage />}
    </FormItem>
  );
}
