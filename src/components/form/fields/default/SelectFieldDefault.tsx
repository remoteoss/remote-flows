import {
  FormDescription,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/src/components/ui/form';
import { ClearableSelect } from '@/src/components/shared/clearable-select/ClearableSelect';
import { HelpCenter } from '@/src/components/shared/zendesk-drawer/HelpCenter';
import { FieldComponentProps } from '@/src/types/fields';

export function SelectFieldDefault({
  field,
  fieldState,
  fieldData,
}: FieldComponentProps) {
  const { name, label, description, options, required, disabled } = fieldData;

  return (
    <FormItem
      data-field={name}
      className={`RemoteFlows__SelectField__Item__${name}`}
    >
      <FormLabel className='RemoteFlows__SelectField__Label'>{label}</FormLabel>
      <ClearableSelect
        classPrefix='RemoteFlows__SelectField'
        label={label}
        value={field.value || ''}
        onChange={field.onChange}
        options={options}
        required={required}
        disabled={disabled}
        invalid={Boolean(fieldState.error)}
      />
      {(description || fieldData.meta?.helpCenter) && (
        <FormDescription
          helpCenter={<HelpCenter helpCenter={fieldData.meta?.helpCenter} />}
        >
          {description}
        </FormDescription>
      )}
      {fieldState.error && <FormMessage />}
    </FormItem>
  );
}
