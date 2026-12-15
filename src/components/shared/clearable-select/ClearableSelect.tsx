import { XIcon } from 'lucide-react';
import { FormControl } from '@/src/components/ui/form';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';

type ClearableSelectProps = {
  classPrefix: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options?: Array<{ value: string; label: string; disabled?: boolean }>;
  required?: boolean;
  disabled?: boolean;
  invalid?: boolean;
};

export function ClearableSelect({
  classPrefix,
  label,
  value,
  onChange,
  options,
  required,
  disabled,
  invalid,
}: ClearableSelectProps) {
  const isClearable = !required && !disabled && Boolean(value);

  return (
    <div className='relative'>
      <Select value={value} disabled={disabled} onValueChange={onChange}>
        <FormControl>
          <SelectTrigger
            className={`${classPrefix}__Trigger`}
            aria-invalid={invalid}
            aria-label={label}
          >
            <span className='absolute'>
              <SelectValue placeholder={label} />
            </span>
          </SelectTrigger>
        </FormControl>
        <SelectContent className={`${classPrefix}__Content`}>
          <SelectGroup className={`${classPrefix}__Group`}>
            {options?.map((option) => (
              <SelectItem
                key={option.value}
                value={option.value}
                className={`${classPrefix}__SelectItem`}
                disabled={option.disabled}
              >
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {isClearable && (
        <button
          type='button'
          aria-label={`Clear ${label}`}
          className={`${classPrefix}__Clear absolute right-10 top-1/2 -translate-y-1/2 text-muted-foreground`}
          onClick={(event) => {
            onChange('');
            event.currentTarget.parentElement
              ?.querySelector<HTMLElement>('[role="combobox"]')
              ?.focus();
          }}
        >
          <XIcon className='size-4' />
        </button>
      )}
    </div>
  );
}
