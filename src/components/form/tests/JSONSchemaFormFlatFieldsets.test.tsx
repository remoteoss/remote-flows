import { useState } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  flatFieldsetDescription,
  flatFieldsetErrorBody,
  flatFieldsetErrorMessage,
  flatFieldsetExpectedPayload,
  flatFieldsetInitialValues,
  flatFieldsetSchema,
} from '@/packages/core/src/form/scenarios/flatFieldsetScenario';
import { FORM_SCENARIO_ENGINES } from '@/packages/core/src/form/scenarios/formScenarios';
import { useHeadlessForm } from '@/src/common/useHeadlessForm';
import { JSONSchemaFormFields } from '@/src/components/form/JSONSchemaForm';
import { useJSONSchemaForm } from '@/src/components/form/useJSONSchemaForm';
import { Form } from '@/src/components/ui/form';
import { extractFieldErrors, normalizeFieldErrors } from '@/src/lib/mutations';
import { setFormFieldErrors } from '@/src/lib/utils';
import { queryClient, TestProviders } from '@/src/tests/testHelpers';

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each(FORM_SCENARIO_ENGINES)(
  'flat fieldsets with $engine',
  ({ meta }) => {
    const schema = meta
      ? { ...flatFieldsetSchema, 'x-rmt-meta': meta }
      : flatFieldsetSchema;

    it.each(['buildOnce', 'rebuild'] as const)(
      'presents each flat field once and keeps errors on its flat path with %s',
      async (strategy) => {
        const user = userEvent.setup();
        const capture = vi.fn();
        const errors = vi.spyOn(console, 'error');
        queryClient.clear();

        function Harness() {
          const [values, setValues] = useState<Record<string, unknown>>(
            flatFieldsetInitialValues,
          );
          const headless = useHeadlessForm(
            strategy === 'rebuild'
              ? { schema, strategy, values }
              : { schema, strategy, initialValues: flatFieldsetInitialValues },
          );
          const form = useJSONSchemaForm({
            handleValidation: headless.handleValidation,
            defaultValues: flatFieldsetInitialValues,
            checkFieldUpdates: (nextValues) => {
              if (strategy === 'rebuild') {
                setValues(nextValues);
              }
              return headless.onValuesChange(nextValues);
            },
          });

          return (
            <Form {...form}>
              <JSONSchemaFormFields
                fields={headless.form?.fields ?? []}
                fieldsets={headless.form?.meta['x-jsf-fieldsets']}
                fieldValues={form.watch()}
              />
              <button
                type='button'
                onClick={async () => {
                  if (await form.trigger()) {
                    capture(await headless.parseFormValues(form.getValues()));
                  }
                }}
              >
                Validate
              </button>
              <button
                type='button'
                onClick={() =>
                  setFormFieldErrors(
                    form,
                    normalizeFieldErrors(
                      extractFieldErrors(flatFieldsetErrorBody),
                    ),
                  )
                }
              >
                Show server error
              </button>
            </Form>
          );
        }

        render(<Harness />, { wrapper: TestProviders });
        const reference = await screen.findByLabelText('Reference');
        const externalReference = screen.getByLabelText('External reference');
        expect(reference).toHaveValue('ABC');
        expect(externalReference).toHaveValue('XYZ');
        const details = within(screen.getByRole('group', { name: 'Details' }));
        expect(details.getByText(flatFieldsetDescription)).toBeVisible();
        expect(details.queryByRole('textbox')).not.toBeInTheDocument();
        expect(screen.queryByText('Extra details')).not.toBeInTheDocument();

        await user.click(screen.getByRole('radio', { name: 'Yes' }));
        const note = await screen.findByLabelText(/^Note/);
        expect(details.getByLabelText(/^Note/)).toBe(note);
        expect(screen.getAllByLabelText(/^Note/)).toEqual([note]);
        expect(details.getByText('The currency is fixed.')).toBeVisible();
        expect(
          screen.getByRole('group', { name: 'Extra details' }),
        ).toBeVisible();
        expect(screen.getByLabelText('External reference')).toBe(
          externalReference,
        );

        const validate = screen.getByRole('button', { name: 'Validate' });
        await user.click(validate);
        await waitFor(() =>
          expect(note).toHaveAttribute('aria-invalid', 'true'),
        );
        expect(reference).not.toHaveAttribute('aria-invalid', 'true');

        await user.type(note, flatFieldsetExpectedPayload.note);
        await user.click(validate);
        await waitFor(() =>
          expect(capture).toHaveBeenCalledWith(flatFieldsetExpectedPayload),
        );

        await user.click(
          screen.getByRole('button', { name: 'Show server error' }),
        );
        expect(details.getByText(flatFieldsetErrorMessage)).toBeVisible();

        await user.click(screen.getByRole('radio', { name: 'No' }));
        await waitFor(() =>
          expect(screen.queryByText('Extra details')).not.toBeInTheDocument(),
        );
        expect(details.getByText(flatFieldsetDescription)).toBeVisible();
        expect(
          errors.mock.calls.some(([message]) =>
            String(message).includes('same key'),
          ),
        ).toBe(false);
      },
    );
  },
);
