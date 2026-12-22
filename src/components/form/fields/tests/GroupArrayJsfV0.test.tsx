import { useMemo } from 'react';
import { FieldValues } from 'react-hook-form';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getInitialValues } from '@remoteoss/remote-flows-core';
import { useHeadlessForm } from '@/src/common/useHeadlessForm';
import { JSONSchemaFormFields } from '@/src/components/form/JSONSchemaForm';
import { useJSONSchemaForm } from '@/src/components/form/useJSONSchemaForm';
import { Form } from '@/src/components/ui/form';
import { queryClient, TestProviders } from '@/src/tests/testHelpers';

const emergencyContactsSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    contacts: {
      title: 'Emergency contacts',
      type: 'array',
      'x-jsf-presentation': {
        inputType: 'group-array',
        addFieldText: 'Add contact',
      },
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['full_name'],
        properties: {
          full_name: {
            title: 'Full name',
            type: 'string',
            minLength: 1,
            'x-jsf-presentation': { inputType: 'text' },
          },
          stipend: {
            title: 'Stipend',
            type: 'integer',
            'x-jsf-presentation': { inputType: 'money', currency: 'EUR' },
          },
        },
        'x-jsf-order': ['full_name', 'stipend'],
      },
    },
  },
  required: ['contacts'],
  'x-jsf-order': ['contacts'],
  'x-rmt-meta': { jsfOldVersion: true },
};

function Harness({
  initialValues,
  onSubmit,
}: {
  initialValues?: FieldValues;
  onSubmit: (values: FieldValues) => void;
}) {
  const headless = useHeadlessForm({
    schema: emergencyContactsSchema,
    strategy: 'buildOnce',
    initialValues,
  });

  const defaultValues = useMemo(
    () =>
      headless.form
        ? getInitialValues(headless.form.fields, initialValues ?? {})
        : {},
    [headless.form, initialValues],
  );

  const form = useJSONSchemaForm({
    handleValidation: headless.handleValidation,
    defaultValues,
    checkFieldUpdates: headless.onValuesChange,
  });

  if (!headless.form) {
    return null;
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(async (values) => {
          onSubmit(await headless.parseFormValues(values));
        })}
      >
        <JSONSchemaFormFields
          fields={headless.form.fields}
          fieldsets={headless.form.meta['x-jsf-fieldsets']}
          fieldValues={form.watch()}
        />
        <button type='submit'>Submit</button>
      </form>
    </Form>
  );
}

describe('group-array with real jsf v0 engine', () => {
  beforeEach(() => {
    queryClient.clear();
  });

  it('hydrates saved rows, adds and removes rows, validates, and submits parsed values', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <Harness
        initialValues={{
          contacts: [{ full_name: 'Ada Lovelace', stipend: 12500 }],
        }}
        onSubmit={onSubmit}
      />,
      { wrapper: TestProviders },
    );

    const firstRow = await screen.findByRole('group', {
      name: 'Emergency contacts 1',
    });
    expect(within(firstRow).getByLabelText('Full name')).toHaveValue(
      'Ada Lovelace',
    );
    expect(within(firstRow).getByLabelText('Stipend')).toHaveValue('125');

    await user.click(screen.getByRole('button', { name: 'Add contact' }));
    const secondRow = screen.getByRole('group', {
      name: 'Emergency contacts 2',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await within(secondRow).findByText('Required field')).toBeVisible();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.type(
      within(secondRow).getByLabelText('Full name'),
      'Grace Hopper',
    );
    await user.type(within(secondRow).getByLabelText('Stipend'), '50.50');

    await user.click(
      screen.getByRole('button', { name: 'Remove Emergency contacts 1' }),
    );
    expect(
      screen.queryByRole('group', { name: 'Emergency contacts 2' }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        contacts: [{ full_name: 'Grace Hopper', stipend: 5050 }],
      }),
    );
  });
});
