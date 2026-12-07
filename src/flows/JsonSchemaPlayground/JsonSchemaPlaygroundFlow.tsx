import React, { useCallback, useId, useState } from 'react';
import { JsonSchemaPlaygroundContext } from './context';
import { JsonSchemaPlaygroundErrorBoundary } from './JsonSchemaPlaygroundErrorBoundary';
import { useJsonSchemaPlayground } from './hooks';
import { JsonSchemaPlaygroundForm } from './JsonSchemaPlaygroundForm';
import { JsonSchemaPlaygroundSubmitButton } from './JsonSchemaPlaygroundSubmitButton';
import { JsonSchemaPlaygroundResetButton } from './JsonSchemaPlaygroundResetButton';
import {
  UseJsonSchemaPlaygroundOptions,
  JsonSchemaPlaygroundRenderProps,
  JsonSchemaPlaygroundErrorProps,
} from './types';

export interface JsonSchemaPlaygroundFlowProps extends UseJsonSchemaPlaygroundOptions {
  render: (renderProps: JsonSchemaPlaygroundRenderProps) => React.ReactNode;
  /** Rendered instead of `render` when the selected schema cannot be built. */
  renderError?: (props: JsonSchemaPlaygroundErrorProps) => React.ReactNode;
}

const JsonSchemaPlaygroundFlowContent = ({
  defaultSchema,
  initialValues,
  schemas,
  onSubmit,
  onSchemaChange,
  onError,
  render,
}: Omit<JsonSchemaPlaygroundFlowProps, 'renderError'>) => {
  const formId = useId();

  const playgroundBag = useJsonSchemaPlayground({
    defaultSchema,
    initialValues,
    schemas,
    onSubmit,
    onSchemaChange,
    onError,
  });

  return (
    <JsonSchemaPlaygroundContext.Provider
      value={{
        formId,
        playgroundBag,
      }}
    >
      {render({
        playgroundBag,
        components: {
          Form: JsonSchemaPlaygroundForm,
          SubmitButton: JsonSchemaPlaygroundSubmitButton,
          ResetButton: JsonSchemaPlaygroundResetButton,
        },
      })}
    </JsonSchemaPlaygroundContext.Provider>
  );
};

export const JsonSchemaPlaygroundFlow = (
  props: JsonSchemaPlaygroundFlowProps,
) => {
  const {
    defaultSchema,
    schemas,
    onError,
    onSchemaChange,
    renderError,
    ...rest
  } = props;
  const [activeSchema, setActiveSchema] = useState(defaultSchema);

  const [previousDefaultSchema, setPreviousDefaultSchema] =
    useState(defaultSchema);
  if (defaultSchema !== previousDefaultSchema) {
    setPreviousDefaultSchema(defaultSchema);
    setActiveSchema(defaultSchema);
  }

  const handleSchemaChange = useCallback(
    (schema: string) => {
      setActiveSchema(schema);
      onSchemaChange?.(schema);
    },
    [onSchemaChange],
  );

  return (
    <JsonSchemaPlaygroundErrorBoundary
      schemas={schemas}
      selectedSchema={activeSchema}
      onError={onError}
      onSchemaChange={handleSchemaChange}
      renderError={renderError}
    >
      <JsonSchemaPlaygroundFlowContent
        {...rest}
        schemas={schemas}
        onError={onError}
        defaultSchema={activeSchema}
        onSchemaChange={handleSchemaChange}
      />
    </JsonSchemaPlaygroundErrorBoundary>
  );
};
