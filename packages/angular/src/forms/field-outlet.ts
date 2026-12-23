import { NgComponentOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { FIELD_COMPONENTS, FieldView } from './field-contract';

@Component({
  selector: 'rf-field',
  imports: [NgComponentOutlet],
  template: `
    @if (component(); as fieldComponent) {
      <ng-container *ngComponentOutlet="fieldComponent; inputs: inputs()" />
    } @else {
      <p role="alert" class="rf-field-unsupported">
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

  protected readonly inputs = computed(() => {
    const { key, meta, control, children, array } = this.view();
    return { path: key, meta, control, children, array };
  });
}
