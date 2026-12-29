import { NgComponentOutlet } from '@angular/common';
import {
  Component,
  computed,
  forwardRef,
  inject,
  input,
  Type,
} from '@angular/core';
import {
  FIELD_COMPONENTS,
  FieldComponent,
  type FieldComponents,
  type FieldView,
} from './field-contract';

function ownComponent(
  map: Readonly<Record<string, Type<FieldComponent> | undefined>>,
  type: string,
) {
  return Object.prototype.hasOwnProperty.call(map, type) ? map[type] : null;
}

export function resolveFieldComponent(
  fieldComponents: FieldComponents,
  view: FieldView,
) {
  const { extensions, ...components } = fieldComponents;
  const type = view.meta.type;
  if (view.kind === 'leaf') {
    if (
      type === 'fieldset' ||
      type === 'fieldset-flat' ||
      type === 'group-array' ||
      type === 'statement'
    ) {
      return null;
    }
    return (
      ownComponent(components, type) ?? ownComponent(extensions ?? {}, type)
    );
  }
  switch (view.kind) {
    case 'fieldset':
      return ownComponent(components, 'fieldset');
    case 'flat-fieldset':
      return ownComponent(components, 'fieldset-flat');
    case 'array':
      return ownComponent(components, 'group-array');
    case 'statement':
      return ownComponent(components, 'statement');
  }
}

@Component({
  selector: 'rf-field',
  imports: [NgComponentOutlet, forwardRef(() => FieldOutlet)],
  host: {
    '[style.display]':
      'flatFieldsetChildren() && !component() ? "contents" : null',
  },
  template: `
    @if (component(); as fieldComponent) {
      <ng-container *ngComponentOutlet="fieldComponent; inputs: inputs()" />
    } @else {
      @if (flatFieldsetChildren(); as children) {
        @for (child of children; track child.kind + ':' + child.key) {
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
    }
  `,
})
export class FieldOutlet {
  readonly view = input.required<FieldView>();

  private readonly components = inject(FIELD_COMPONENTS);

  protected readonly component = computed(() =>
    resolveFieldComponent(this.components, this.view()),
  );

  protected readonly flatFieldsetChildren = computed(() => {
    const view = this.view();
    return view.kind === 'flat-fieldset' ? view.children : null;
  });

  protected readonly inputs = computed<Record<string, unknown>>(() => {
    const view = this.view();
    const { key, path, meta, control } = view;
    const common = { key, path, meta };
    switch (view.kind) {
      case 'leaf':
        return { ...common, control };
      case 'fieldset':
      case 'flat-fieldset':
        return { ...common, control, children: view.children };
      case 'array':
        return { ...common, control, array: view.array };
      case 'statement':
        return common;
    }
  });
}
