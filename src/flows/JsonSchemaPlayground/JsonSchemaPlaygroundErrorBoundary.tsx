import { Component, ErrorInfo, ReactNode } from 'react';
import { JsonSchemaPlaygroundErrorProps, SampleSchema } from './types';

type JsonSchemaPlaygroundErrorBoundaryProps = {
  children: ReactNode;
  schemas: Record<string, SampleSchema>;
  selectedSchema?: string;
  onError?: (error: unknown) => void;
  onSchemaChange: (schema: string) => void;
  renderError?: (props: JsonSchemaPlaygroundErrorProps) => ReactNode;
};

type JsonSchemaPlaygroundErrorBoundaryState = {
  error: Error | null;
  failedWith?: { selectedSchema?: string; definition?: SampleSchema };
};

export class JsonSchemaPlaygroundErrorBoundary extends Component<
  JsonSchemaPlaygroundErrorBoundaryProps,
  JsonSchemaPlaygroundErrorBoundaryState
> {
  state: JsonSchemaPlaygroundErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error, failedWith: undefined };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    this.setState({ failedWith: this.getSelection() });
    this.props.onError?.(error);
  }

  getSelection() {
    const { schemas, selectedSchema } = this.props;
    return {
      selectedSchema,
      definition: selectedSchema ? schemas[selectedSchema] : undefined,
    };
  }

  render() {
    const { error, failedWith } = this.state;
    const current = this.getSelection();
    const isStale =
      failedWith !== undefined &&
      (failedWith.selectedSchema !== current.selectedSchema ||
        failedWith.definition !== current.definition);
    if (!error || isStale) {
      return this.props.children;
    }

    const { schemas, selectedSchema, onSchemaChange, renderError } = this.props;
    if (renderError) {
      return renderError({ error, schemas, selectedSchema, onSchemaChange });
    }
    return (
      <div role='alert'>
        <p>
          The schema{' '}
          <strong>
            {selectedSchema
              ? (schemas[selectedSchema]?.name ?? selectedSchema)
              : 'selected'}
          </strong>{' '}
          could not be built.
        </p>
        <pre>{error.message}</pre>
        <p>Pick another schema:</p>
        <ul>
          {Object.entries(schemas).map(([key, schema]) => (
            <li key={key}>
              <button type='button' onClick={() => onSchemaChange(key)}>
                {schema.name}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }
}
