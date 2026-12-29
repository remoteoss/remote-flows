import React, { Fragment } from 'react';
import { useFormContext } from 'react-hook-form';
import omit from 'lodash.omit';
import {
  checkFieldHasForcedValue,
  flatFieldsetKey,
  getFieldRenderType,
  isFieldSkipped,
  isFlatFieldsetVisible,
  planFlatFieldsets,
  resolveFieldDynamicProperties,
} from '@remoteoss/remote-flows-core';
import { fieldsMap } from '@/src/components/form/fields/fieldsMapping';
import { FieldExtra } from '@/src/components/form/FieldExtra';
import { Statement } from '@/src/components/form/Statement';
import { FormFieldNameProvider } from '@/src/components/ui/form';
import { ForcedValueField } from '@/src/components/form/fields/ForcedValueField';
import { DynamicFormField } from '@/src/components/form/DynamicFormField';
import {
  Components,
  JSFFieldset,
  JSFFields,
  $TSFixMe,
} from '@/src/types/remoteFlows';
import { StatementComponentProps } from '@/src/types/fields';

type JSONSchemaFormFieldsProps = {
  fields: JSFFields;
  components?: Components;
  fieldsets?: JSFFieldset | null | undefined;
  fieldValues?: Record<string, unknown>;
};

export const JSONSchemaFormFields = ({
  fields,
  fieldsets,
  fieldValues,
  components,
}: JSONSchemaFormFieldsProps) => {
  const { setValue, watch } = useFormContext();

  const presentation = planFlatFieldsets(fields ?? [], fieldsets);

  const wrapWithCustomWrapper = (
    content: React.ReactNode,
    field: $TSFixMe,
    key: string,
  ) => {
    if (field.WrapperComponent) {
      return (
        <field.WrapperComponent key={key}>{content}</field.WrapperComponent>
      );
    }
    return <Fragment key={key}>{content}</Fragment>;
  };

  return (
    <>
      {presentation.map((entry) => {
        const field = resolveFieldDynamicProperties(entry, fieldValues);

        if (isFieldSkipped(field)) {
          return null; // Skip hidden or deprecated fields
        }

        const isFlatFieldset = field.type === 'fieldset-flat';
        const key = isFlatFieldset
          ? flatFieldsetKey(field.name)
          : `field:${field.name as string}`;
        if (
          isFlatFieldset &&
          !isFlatFieldsetVisible(field, fieldValues ?? {})
        ) {
          return (
            <JSONSchemaFormFields
              key={key}
              fields={field.fields}
              components={components}
              fieldValues={fieldValues}
            />
          );
        }
        const isForcedValue = checkFieldHasForcedValue(field);

        if (isForcedValue) {
          const fieldProps = omit(field, 'WrapperComponent');
          return wrapWithCustomWrapper(
            <ForcedValueField
              name={fieldProps.name as string}
              description={fieldProps.description as string}
              value={fieldProps.const as string}
              statement={fieldProps.statement as $TSFixMe}
              label={fieldProps.label as string}
              helpCenter={fieldProps.meta?.helpCenter}
            />,
            field,
            key,
          );
        }

        if (field.Component) {
          const { Component } = field as $TSFixMe;
          const fieldProps = omit(field, ['Component', 'WrapperComponent']);
          return wrapWithCustomWrapper(
            // Named, but deliberately not wrapped in `FormField`: the component owns its value
            // through the `value`/`setValue` props below, so a `Controller` would fight it.
            // Without the name, a `FormMessage` inside the component has no field to read an
            // error from and silently renders nothing, so validation failures go unreported.
            <FormFieldNameProvider name={field.name as string}>
              <Component
                {...fieldProps}
                value={watch(field.name) as string}
                setValue={(value: unknown) => setValue(field.name, value)}
              />
              {field.statement ? (
                <Statement
                  {...(field.statement as StatementComponentProps['data'])}
                />
              ) : null}
              <FieldExtra extra={field.extra} />
            </FormFieldNameProvider>,
            field,
            key,
          );
        }

        // We use field.type on purpose here, not field.inputType, when using field.inputType
        // the conditionals didn't work as expected
        // I believe json-schema-form in the latest versions uses field.inputType correctly but
        // the version of json-schema-form is decided by remote-json-schema-form-kit
        // our product uses field.type instead of field.inputType and we probably should do the same
        const fieldType = field.type;
        const FieldComponent =
          fieldsMap[getFieldRenderType(field) as keyof typeof fieldsMap];

        if (!FieldComponent) {
          return (
            <p className='error' key={key}>
              Field type {fieldType as string} not supported
            </p>
          );
        }

        if (fieldType === 'fieldset') {
          const fieldProps = omit(field, 'WrapperComponent');
          return wrapWithCustomWrapper(
            <FieldComponent {...fieldProps} components={components} />,
            field,
            key,
          );
        }

        if (isFlatFieldset) {
          const fieldProps = omit(field, 'WrapperComponent');
          return wrapWithCustomWrapper(
            <FieldComponent
              {...fieldProps}
              components={components}
              isFlatFieldset
            />,
            field,
            key,
          );
        }

        if (fieldType === 'group-array') {
          const fieldProps = omit(field, 'WrapperComponent');
          return wrapWithCustomWrapper(
            <>
              <FieldComponent {...fieldProps} components={components} />
              {field.statement ? (
                <Statement
                  {...(field.statement as StatementComponentProps['data'])}
                />
              ) : null}
              <FieldExtra extra={field.extra} />
            </>,
            field,
            key,
          );
        }

        return wrapWithCustomWrapper(
          <DynamicFormField
            field={field}
            name={field.name as string}
            FieldComponent={FieldComponent}
            component={components && components[fieldType as keyof Components]}
          />,
          field,
          key,
        );
      })}
    </>
  );
};
