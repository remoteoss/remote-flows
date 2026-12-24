import { NgComponentOutlet } from '@angular/common';
import { Component, computed, forwardRef, inject, input } from '@angular/core';
import { FIELD_COMPONENTS, type FieldView } from './field-contract';

@Component({
  selector: 'rf-field',
  imports: [NgComponentOutlet, forwardRef(() => FieldOutlet)],
  host: {
    '[style.display]': 'isFlatFieldset() && !component() ? "contents" : null',
  },
  template: `
    @if (component(); as fieldComponent) {
      <ng-container *ngComponentOutlet="fieldComponent; inputs: inputs()" />
    } @else if (isFlatFieldset()) {
      @for (child of view().children; track child.key) {
        <rf-field [view]="child" />
      }
    } @else {
      <p
        role="alert"
        class="rf-field-unsupported"
        data-diagnostic="unsupported-field-component"
        [attr.data-field-type]="view().meta.type"
        [attr.data-field-path]="view().key"
      >
        Field type "{{ view().meta.type }}" is not supported (field "{{
          view().key
        }}").
      </p>
    }
  `,
})
export class FieldOutlet {
  readonly view = input.required<FieldView>();

  private readonly components = inject(FIELD_COMPONENTS);

  protected readonly component = computed(() => {
    const { type } = this.view().meta;
    return Object.prototype.hasOwnProperty.call(this.components, type)
      ? (this.components[type] ?? null)
      : null;
  });

  protected readonly isFlatFieldset = computed(
    () => this.view().meta.type === 'fieldset-flat',
  );

  protected readonly inputs = computed(() => {
    const { key, meta, control, children, array } = this.view();
    return { path: key, meta, control, children, array };
  });
}
