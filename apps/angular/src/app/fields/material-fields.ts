import {
  Component,
  computed,
  Directive,
  ElementRef,
  forwardRef,
  inject,
  signal,
} from '@angular/core';
import {
  type ControlValueAccessor,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import {
  ArrayFieldComponent,
  FieldComponent,
  FieldsetComponent,
  LeafFieldComponent,
  FieldComponents,
  FieldOutlet,
  TelInputDirective,
} from '@remoteoss/remote-flows-angular';
import type { PhoneCountry } from '@remoteoss/remote-flows-angular';
import { Alert } from '../ui/alert';

let fieldIdCount = 0;

function nextFieldId(prefix: string): string {
  return `rf-${prefix}-${fieldIdCount++}`;
}

function extractFileNames(value: unknown): string[] {
  if (!value) {
    return [];
  }
  if (typeof FileList !== 'undefined' && value instanceof FileList) {
    return Array.from(value, (file) => file.name).filter(Boolean);
  }
  const items = Array.isArray(value) ? value : [value];
  const names: string[] = [];
  for (const item of items) {
    if (
      item &&
      typeof item === 'object' &&
      'name' in item &&
      typeof item.name === 'string' &&
      item.name.trim()
    ) {
      names.push(item.name);
    }
  }
  return names;
}

@Component({
  selector: 'app-input-field',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule],
  template: `
    <div class="rf-field">
      @if (!meta().hideLabel && meta().label) {
        <label class="rf-field__label" [attr.for]="inputId">{{
          label()
        }}</label>
      }
      <mat-form-field
        appearance="outline"
        subscriptSizing="dynamic"
        class="rf-full"
      >
        <input
          matInput
          [id]="inputId"
          [type]="htmlType()"
          [attr.inputmode]="inputMode()"
          [attr.aria-label]="meta().hideLabel ? label() : null"
          [attr.aria-required]="meta().required"
          [aria-describedby]="meta().description ? descriptionId : ''"
          [attr.min]="minDate()"
          [formControl]="formControl()"
        />
        @if (currency(); as code) {
          <span matTextSuffix>{{ code }}&nbsp;</span>
        }
        @if (visibleError(); as error) {
          <mat-error>{{ error }}</mat-error>
        }
      </mat-form-field>
      @if (meta().description; as description) {
        <div
          class="rf-hint"
          [id]="descriptionId"
          [innerHTML]="description"
        ></div>
      }
    </div>
  `,
})
export class InputField extends LeafFieldComponent {
  protected readonly inputId = nextFieldId('input');
  protected readonly descriptionId = nextFieldId('input-desc');
  protected readonly label = computed(
    () => this.meta().label + (this.meta().required ? ' *' : ''),
  );
  protected readonly htmlType = computed(() => {
    const { type } = this.meta();
    return type === 'date' || type === 'tel' || type === 'time' ? type : 'text';
  });
  protected readonly minDate = computed(() =>
    this.meta().type === 'date' ? this.meta().minDate : null,
  );
  protected readonly inputMode = computed(() =>
    ['money', 'number'].includes(this.meta().type) ? 'decimal' : null,
  );
  protected readonly currency = computed(() =>
    this.meta().type === 'money'
      ? (this.meta().additionalProps.currency ?? null)
      : null,
  );
}

@Component({
  selector: 'app-tel-field',
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    TelInputDirective,
  ],
  template: `
    <div class="rf-field">
      @if (!meta().hideLabel && meta().label) {
        <label class="rf-field__label" [attr.for]="inputId">{{
          label()
        }}</label>
      }
      <div class="rf-tel-wrap">
        <div class="rf-tel">
          <mat-form-field
            appearance="outline"
            subscriptSizing="dynamic"
            class="rf-full"
          >
            <mat-select
              aria-label="Country code"
              placeholder="Country code"
              [value]="tel.selectedCountry()"
              [compareWith]="sameCountry"
              [disabled]="tel.disabled()"
              (selectionChange)="tel.selectCountry($event.value)"
              (blur)="tel.touch()"
            >
              @for (
                country of tel.countries();
                track country.name + '-' + country.dialCode
              ) {
                <mat-option [value]="country">
                  {{ country.name }} +{{ country.dialCode }}
                </mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field
            appearance="outline"
            subscriptSizing="dynamic"
            class="rf-full"
          >
            <input
              matInput
              [id]="inputId"
              type="tel"
              [attr.aria-label]="meta().hideLabel ? label() : null"
              [attr.aria-required]="meta().required"
              [aria-describedby]="meta().description ? descriptionId : ''"
              [rfTelInput]="meta().options"
              #tel="rfTelInput"
              [formControl]="formControl()"
            />
            @if (visibleError(); as error) {
              <mat-error>{{ error }}</mat-error>
            }
          </mat-form-field>
        </div>
      </div>
      @if (meta().description; as description) {
        <div
          class="rf-hint"
          [id]="descriptionId"
          [innerHTML]="description"
        ></div>
      }
    </div>
  `,
})
export class TelField extends LeafFieldComponent {
  protected readonly inputId = nextFieldId('tel');
  protected readonly descriptionId = nextFieldId('tel-desc');
  protected readonly label = computed(
    () => this.meta().label + (this.meta().required ? ' *' : ''),
  );
  protected readonly sameCountry = (
    a: PhoneCountry | undefined,
    b: PhoneCountry | undefined,
  ) => a?.name === b?.name && a?.dialCode === b?.dialCode;
}

@Component({
  selector: 'app-textarea-field',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule],
  template: `
    <div class="rf-field">
      @if (!meta().hideLabel && meta().label) {
        <label class="rf-field__label" [attr.for]="inputId">{{
          label()
        }}</label>
      }
      <mat-form-field
        appearance="outline"
        subscriptSizing="dynamic"
        class="rf-full"
      >
        <textarea
          matInput
          [id]="inputId"
          rows="3"
          [attr.aria-label]="meta().hideLabel ? label() : null"
          [attr.aria-required]="meta().required"
          [aria-describedby]="meta().description ? descriptionId : ''"
          [formControl]="formControl()"
        ></textarea>
        @if (visibleError(); as error) {
          <mat-error>{{ error }}</mat-error>
        }
      </mat-form-field>
      @if (meta().description; as description) {
        <div
          class="rf-hint"
          [id]="descriptionId"
          [innerHTML]="description"
        ></div>
      }
    </div>
  `,
})
export class TextareaField extends LeafFieldComponent {
  protected readonly inputId = nextFieldId('textarea');
  protected readonly descriptionId = nextFieldId('textarea-desc');
  protected readonly label = computed(
    () => this.meta().label + (this.meta().required ? ' *' : ''),
  );
}

@Component({
  selector: 'app-select-field',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatSelectModule],
  template: `
    <div class="rf-field">
      @if (hasVisibleLabel()) {
        <span class="rf-field__label" [id]="labelId">{{ label() }}</span>
      }
      <mat-form-field
        appearance="outline"
        subscriptSizing="dynamic"
        class="rf-full"
      >
        <mat-select
          placeholder="Select an option"
          [aria-label]="hasVisibleLabel() ? '' : label()"
          [aria-labelledby]="hasVisibleLabel() ? labelId : ''"
          [aria-describedby]="meta().description ? descriptionId : ''"
          [attr.aria-required]="meta().required"
          [formControl]="formControl()"
        >
          @if (!meta().required) {
            <mat-option value="">None</mat-option>
          }
          @for (option of meta().options; track option.value) {
            <mat-option
              [value]="option.value"
              [disabled]="option.disabled === true"
              >{{ option.label }}</mat-option
            >
          }
        </mat-select>
        @if (visibleError(); as error) {
          <mat-error>{{ error }}</mat-error>
        }
      </mat-form-field>
      @if (meta().description; as description) {
        <div
          class="rf-hint"
          [id]="descriptionId"
          [innerHTML]="description"
        ></div>
      }
    </div>
  `,
})
export class SelectField extends LeafFieldComponent {
  protected readonly labelId = nextFieldId('select-label');
  protected readonly descriptionId = nextFieldId('select-desc');
  protected readonly label = computed(
    () => this.meta().label + (this.meta().required ? ' *' : ''),
  );
  protected readonly hasVisibleLabel = computed(
    () => !this.meta().hideLabel && Boolean(this.meta().label),
  );
}

@Component({
  selector: 'app-multi-select-field',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatSelectModule],
  template: `
    <div class="rf-field">
      @if (hasVisibleLabel()) {
        <span class="rf-field__label" [id]="labelId">{{ label() }}</span>
      }
      <mat-form-field
        appearance="outline"
        subscriptSizing="dynamic"
        class="rf-full"
      >
        <mat-select
          multiple
          placeholder="Select options"
          [aria-label]="hasVisibleLabel() ? '' : label()"
          [aria-labelledby]="hasVisibleLabel() ? labelId : ''"
          [aria-describedby]="meta().description ? descriptionId : ''"
          [attr.aria-required]="meta().required"
          [formControl]="formControl()"
        >
          @for (option of meta().options; track option.value) {
            <mat-option
              [value]="option.value"
              [disabled]="option.disabled === true"
              >{{ option.label }}</mat-option
            >
          }
        </mat-select>
        @if (visibleError(); as error) {
          <mat-error>{{ error }}</mat-error>
        }
      </mat-form-field>
      @if (meta().description; as description) {
        <div
          class="rf-hint"
          [id]="descriptionId"
          [innerHTML]="description"
        ></div>
      }
    </div>
  `,
})
export class MultiSelectField extends LeafFieldComponent {
  protected readonly labelId = nextFieldId('multi-select-label');
  protected readonly descriptionId = nextFieldId('multi-select-desc');
  protected readonly label = computed(
    () => this.meta().label + (this.meta().required ? ' *' : ''),
  );
  protected readonly hasVisibleLabel = computed(
    () => !this.meta().hideLabel && Boolean(this.meta().label),
  );
}

@Component({
  selector: 'app-countries-field',
  imports: [MultiSelectField, SelectField],
  template: `
    @if (meta().multiple) {
      <app-multi-select-field
        [key]="key()"
        [path]="path()"
        [meta]="meta()"
        [control]="control()"
      />
    } @else {
      <app-select-field
        [key]="key()"
        [path]="path()"
        [meta]="meta()"
        [control]="control()"
      />
    }
  `,
})
export class CountriesField extends LeafFieldComponent {}

@Component({
  selector: 'app-radio-field',
  imports: [ReactiveFormsModule, MatRadioModule],
  template: `
    <div class="rf-field rf-radio">
      @if (hasVisibleLabel()) {
        <div class="rf-field__label" [id]="labelId">{{ label() }}</div>
      }
      @if (meta().description; as description) {
        <div
          class="rf-hint"
          [id]="descriptionId"
          [innerHTML]="description"
        ></div>
      }
      <mat-radio-group
        class="rf-radio__group"
        [attr.aria-label]="hasVisibleLabel() ? null : label()"
        [attr.aria-labelledby]="hasVisibleLabel() ? labelId : null"
        [attr.aria-describedby]="meta().description ? descriptionId : null"
        [attr.aria-required]="meta().required"
        [formControl]="formControl()"
        (change)="formControl().markAsTouched()"
      >
        @for (option of meta().options; track option.value) {
          <mat-radio-button
            [value]="option.value"
            [disabled]="option.disabled === true"
            >{{ option.label }}</mat-radio-button
          >
        }
      </mat-radio-group>
      @if (visibleError(); as error) {
        <p class="rf-error" role="alert">{{ error }}</p>
      }
    </div>
  `,
})
export class RadioField extends LeafFieldComponent {
  protected readonly labelId = nextFieldId('radio-label');
  protected readonly descriptionId = nextFieldId('radio-desc');
  protected readonly label = computed(
    () => this.meta().label + (this.meta().required ? ' *' : ''),
  );
  protected readonly hasVisibleLabel = computed(
    () => !this.meta().hideLabel && Boolean(this.meta().label),
  );
}

@Component({
  selector: 'app-checkbox-field',
  imports: [ReactiveFormsModule, MatCheckboxModule],
  template: `
    <div class="rf-field rf-checkbox">
      <mat-checkbox
        [formControl]="formControl()"
        (change)="formControl().markAsTouched()"
        >{{ label() }}</mat-checkbox
      >
      @if (meta().description; as description) {
        <div class="rf-hint" [innerHTML]="description"></div>
      }
      @if (visibleError(); as error) {
        <p class="rf-error" role="alert">{{ error }}</p>
      }
    </div>
  `,
})
export class CheckboxField extends LeafFieldComponent {
  protected readonly label = computed(
    () => this.meta().label + (this.meta().required ? ' *' : ''),
  );
}

@Directive({
  selector: 'input[type="file"][appFileValueAccessor]',
  exportAs: 'appFileInput',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => FileInputValueAccessor),
      multi: true,
    },
  ],
  host: {
    '(change)': 'onChange($event)',
    '(blur)': 'onBlur()',
  },
})
export class FileInputValueAccessor implements ControlValueAccessor {
  private readonly elementRef =
    inject<ElementRef<HTMLInputElement>>(ElementRef);
  private readonly value = signal<unknown>(null);
  readonly disabled = signal(false);
  readonly selectedNames = computed(() => extractFileNames(this.value()));

  private onModelChange: (value: unknown) => void = () => {};
  private onModelTouched: () => void = () => {};

  writeValue(value: unknown): void {
    this.value.set(value);
    this.elementRef.nativeElement.value = '';
  }

  registerOnChange(fn: (value: unknown) => void): void {
    this.onModelChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onModelTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
    this.elementRef.nativeElement.disabled = isDisabled;
  }

  clear(): void {
    if (this.disabled()) {
      return;
    }
    this.elementRef.nativeElement.value = '';
    this.value.set(null);
    this.onModelChange(null);
    this.onModelTouched();
  }

  protected onChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = input.files;
    const next =
      !files || files.length === 0
        ? null
        : input.multiple
          ? Array.from(files)
          : files[0];
    this.value.set(next);
    this.onModelChange(next);
    this.onModelTouched();
  }

  protected onBlur(): void {
    this.onModelTouched();
  }
}

@Component({
  selector: 'app-file-field',
  imports: [ReactiveFormsModule, MatButtonModule, FileInputValueAccessor],
  template: `
    <div class="rf-field rf-file">
      @if (!meta().hideLabel && meta().label) {
        <label class="rf-field__label" [attr.for]="inputId">{{
          label()
        }}</label>
      }
      <div class="rf-file__control">
        <input
          appFileValueAccessor
          #fileInput="appFileInput"
          class="rf-file__input"
          type="file"
          [id]="inputId"
          [multiple]="meta().multiple"
          [attr.aria-label]="meta().hideLabel ? label() : null"
          [attr.aria-required]="meta().required"
          [attr.aria-describedby]="meta().description ? descriptionId : null"
          [formControl]="formControl()"
        />
        @if (fileInput.selectedNames().length > 0 && !fileInput.disabled()) {
          <button mat-stroked-button type="button" (click)="fileInput.clear()">
            Clear
          </button>
        }
      </div>
      @if (fileInput.selectedNames().length > 0) {
        <p class="rf-file__selected">
          Selected: {{ fileInput.selectedNames().join(', ') }}
        </p>
      }
      @if (meta().description; as description) {
        <div
          class="rf-hint"
          [id]="descriptionId"
          [innerHTML]="description"
        ></div>
      }
      @if (visibleError(); as error) {
        <p class="rf-error" role="alert">{{ error }}</p>
      }
    </div>
  `,
})
export class FileField extends LeafFieldComponent {
  protected readonly inputId = nextFieldId('file');
  protected readonly descriptionId = nextFieldId('file-desc');
  protected readonly label = computed(
    () => this.meta().label + (this.meta().required ? ' *' : ''),
  );
}

@Component({
  selector: 'app-statement-field',
  imports: [Alert],
  template: `
    @if (meta().statement; as statement) {
      <app-alert [severity]="statement.severity">
        @if (statement.title) {
          <strong>{{ statement.title }}</strong>
        }
        @if (statement.description) {
          <div
            class="rf-statement__body"
            [innerHTML]="statement.description"
          ></div>
        }
      </app-alert>
    }
  `,
})
export class StatementField extends FieldComponent {}

@Component({
  selector: 'app-forced-value-field',
  template: `
    @if (description() || meta().statement?.title) {
      <div
        class="rf-forced-value"
        role="group"
        [attr.aria-labelledby]="titleId"
        [attr.aria-describedby]="description() ? descriptionId : null"
      >
        <div class="rf-field__label" [id]="titleId" [innerHTML]="title()"></div>
        @if (description(); as description) {
          <div
            class="rf-hint"
            [id]="descriptionId"
            [innerHTML]="description"
          ></div>
        }
      </div>
    }
  `,
})
export class ForcedValueField extends LeafFieldComponent {
  protected readonly titleId = nextFieldId('forced-value-title');
  protected readonly descriptionId = nextFieldId('forced-value-desc');
  protected readonly title = computed(
    () => this.meta().statement?.title || this.meta().label,
  );
  protected readonly description = computed(
    () => this.meta().statement?.description || this.meta().description,
  );
}

@Component({
  selector: 'app-fieldset-field',
  imports: [FieldOutlet],
  template: `
    @if (meta().hideLabel || !meta().label) {
      <div class="rf-fieldset-flat">
        @if (meta().description; as description) {
          <div class="rf-hint" [innerHTML]="description"></div>
        }
        @for (child of children(); track child.key) {
          <rf-field [view]="child" />
        }
      </div>
    } @else {
      <fieldset class="rf-fieldset">
        <legend class="rf-fieldset__legend">{{ meta().label }}</legend>
        @if (meta().description; as description) {
          <div class="rf-hint" [innerHTML]="description"></div>
        }
        @for (child of children(); track child.key) {
          <rf-field [view]="child" />
        }
      </fieldset>
    }
  `,
})
export class FieldsetField extends FieldsetComponent {}

@Component({
  selector: 'app-group-array-field',
  imports: [FieldOutlet, MatButtonModule],
  template: `
    @if (array(); as array) {
      <section class="rf-group">
        @if (!meta().hideLabel && meta().label) {
          <h3 class="rf-group__title">{{ meta().label }}</h3>
        }
        @if (meta().description; as description) {
          <div class="rf-hint" [innerHTML]="description"></div>
        }
        @for (row of array.rows; track row.id; let index = $index) {
          <div class="rf-group__row">
            <div class="rf-group__fields">
              @for (child of row.fields; track child.control ?? child.key) {
                <rf-field [view]="child" />
              }
            </div>
            @if (row.canRemove) {
              <button
                mat-stroked-button
                type="button"
                class="rf-group__remove"
                [attr.aria-label]="'Remove item ' + (index + 1)"
                (click)="row.remove()"
              >
                Remove
              </button>
            }
          </div>
        }
        @if (visibleError(); as error) {
          <p class="rf-error" role="alert">{{ error }}</p>
        }
        <button
          mat-stroked-button
          type="button"
          [disabled]="!array.canAdd"
          (click)="array.add()"
        >
          {{ array.addFieldText }}
        </button>
      </section>
    }
  `,
})
export class GroupArrayField extends ArrayFieldComponent {}

export const MATERIAL_FIELD_COMPONENTS: FieldComponents = {
  text: InputField,
  email: InputField,
  number: InputField,
  money: InputField,
  date: InputField,
  time: InputField,
  tel: TelField,
  textarea: TextareaField,
  select: SelectField,
  currencies: SelectField,
  'multi-select': MultiSelectField,
  'select-multiple': MultiSelectField,
  countries: CountriesField,
  radio: RadioField,
  'radio-card': RadioField,
  checkbox: CheckboxField,
  'ack-check': CheckboxField,
  file: FileField,
  statement: StatementField,
  'forced-value': ForcedValueField,
  fieldset: FieldsetField,
  'fieldset-flat': FieldsetField,
  'group-array': GroupArrayField,
};
