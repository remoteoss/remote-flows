import { Component, computed } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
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

@Component({
  selector: 'app-input-field',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule],
  template: `
    <mat-form-field appearance="outline" class="rf-full">
      <mat-label>{{ label() }}</mat-label>
      <input
        matInput
        [type]="htmlType()"
        [attr.inputmode]="inputMode()"
        [attr.aria-required]="meta().required"
        [attr.min]="minDate()"
        [formControl]="formControl()"
      />
      @if (currency(); as code) {
        <span matTextSuffix>{{ code }}&nbsp;</span>
      }
      @if (meta().description; as description) {
        <mat-hint [innerHTML]="description"></mat-hint>
      }
      @if (visibleError(); as error) {
        <mat-error>{{ error }}</mat-error>
      }
    </mat-form-field>
  `,
})
export class InputField extends LeafFieldComponent {
  protected readonly label = computed(
    () => this.meta().label + (this.meta().required ? ' *' : ''),
  );
  protected readonly htmlType = computed(() => {
    const { type } = this.meta();
    return type === 'date' || type === 'tel' ? type : 'text';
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
    <mat-form-field appearance="outline" class="rf-full">
      <mat-label>Country code</mat-label>
      <mat-select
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
    <mat-form-field appearance="outline" class="rf-full">
      <mat-label>{{ label() }}</mat-label>
      <input
        matInput
        type="tel"
        [attr.aria-required]="meta().required"
        [rfTelInput]="meta().options"
        #tel="rfTelInput"
        [formControl]="formControl()"
      />
      @if (meta().description; as description) {
        <mat-hint [innerHTML]="description"></mat-hint>
      }
      @if (visibleError(); as error) {
        <mat-error>{{ error }}</mat-error>
      }
    </mat-form-field>
  `,
})
export class TelField extends LeafFieldComponent {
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
    <mat-form-field appearance="outline" class="rf-full">
      <mat-label>{{ label() }}</mat-label>
      <textarea
        matInput
        rows="3"
        [attr.aria-required]="meta().required"
        [formControl]="formControl()"
      ></textarea>
      @if (meta().description; as description) {
        <mat-hint [innerHTML]="description"></mat-hint>
      }
      @if (visibleError(); as error) {
        <mat-error>{{ error }}</mat-error>
      }
    </mat-form-field>
  `,
})
export class TextareaField extends LeafFieldComponent {
  protected readonly label = computed(
    () => this.meta().label + (this.meta().required ? ' *' : ''),
  );
}

@Component({
  selector: 'app-select-field',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatSelectModule],
  template: `
    <mat-form-field appearance="outline" class="rf-full">
      <mat-label>{{ label() }}</mat-label>
      <mat-select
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
      @if (meta().description; as description) {
        <mat-hint [innerHTML]="description"></mat-hint>
      }
      @if (visibleError(); as error) {
        <mat-error>{{ error }}</mat-error>
      }
    </mat-form-field>
  `,
})
export class SelectField extends LeafFieldComponent {
  protected readonly label = computed(
    () => this.meta().label + (this.meta().required ? ' *' : ''),
  );
}

@Component({
  selector: 'app-multi-select-field',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatSelectModule],
  template: `
    <mat-form-field appearance="outline" class="rf-full">
      <mat-label>{{ label() }}</mat-label>
      <mat-select
        multiple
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
      @if (meta().description; as description) {
        <mat-hint [innerHTML]="description"></mat-hint>
      }
      @if (visibleError(); as error) {
        <mat-error>{{ error }}</mat-error>
      }
    </mat-form-field>
  `,
})
export class MultiSelectField extends LeafFieldComponent {
  protected readonly label = computed(
    () => this.meta().label + (this.meta().required ? ' *' : ''),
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

let radioCount = 0;

@Component({
  selector: 'app-radio-field',
  imports: [ReactiveFormsModule, MatRadioModule],
  template: `
    <div class="rf-radio">
      <div class="rf-radio__label" [id]="labelId">{{ label() }}</div>
      <mat-radio-group
        [attr.aria-labelledby]="labelId"
        [attr.aria-required]="meta().required"
        [formControl]="formControl()"
        (change)="formControl().markAsTouched()"
      >
        @for (option of meta().options; track option.value) {
          <mat-radio-button [value]="option.value">{{
            option.label
          }}</mat-radio-button>
        }
      </mat-radio-group>
      @if (visibleError(); as error) {
        <p class="rf-error" role="alert">{{ error }}</p>
      }
    </div>
  `,
})
export class RadioField extends LeafFieldComponent {
  protected readonly labelId = `rf-radio-label-${radioCount++}`;
  protected readonly label = computed(
    () => this.meta().label + (this.meta().required ? ' *' : ''),
  );
}

@Component({
  selector: 'app-checkbox-field',
  imports: [ReactiveFormsModule, MatCheckboxModule],
  template: `
    <div class="rf-checkbox">
      <mat-checkbox
        [formControl]="formControl()"
        (change)="formControl().markAsTouched()"
        >{{ label() }}</mat-checkbox
      >
      @if (meta().description; as description) {
        <p class="rf-hint" [innerHTML]="description"></p>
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
          <span [innerHTML]="statement.description"></span>
        }
      </app-alert>
    }
  `,
})
export class StatementField extends FieldComponent {}

let forcedValueCount = 0;

@Component({
  selector: 'app-forced-value-field',
  template: `
    @if (description() || meta().statement?.title) {
      <div
        role="group"
        [attr.aria-labelledby]="titleId"
        [attr.aria-describedby]="description() ? descriptionId : null"
      >
        <p [id]="titleId" [innerHTML]="title()"></p>
        @if (description(); as description) {
          <p class="rf-hint" [id]="descriptionId" [innerHTML]="description"></p>
        }
      </div>
    }
  `,
})
export class ForcedValueField extends LeafFieldComponent {
  private readonly id = forcedValueCount++;
  protected readonly titleId = `rf-forced-value-title-${this.id}`;
  protected readonly descriptionId = `rf-forced-value-description-${this.id}`;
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
    <fieldset class="rf-fieldset">
      <legend>{{ meta().label }}</legend>
      @if (meta().description; as description) {
        <p class="rf-hint" [innerHTML]="description"></p>
      }
      @for (child of children(); track child.key) {
        <rf-field [view]="child" />
      }
    </fieldset>
  `,
})
export class FieldsetField extends FieldsetComponent {}

@Component({
  selector: 'app-group-array-field',
  imports: [FieldOutlet, MatButtonModule],
  template: `
    @if (array(); as array) {
      <section class="rf-group">
        @if (!meta().hideLabel) {
          <h3>{{ meta().label }}</h3>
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
  tel: TelField,
  textarea: TextareaField,
  select: SelectField,
  'multi-select': MultiSelectField,
  countries: CountriesField,
  radio: RadioField,
  checkbox: CheckboxField,
  statement: StatementField,
  'forced-value': ForcedValueField,
  fieldset: FieldsetField,
  'fieldset-flat': FieldsetField,
  'group-array': GroupArrayField,
};
