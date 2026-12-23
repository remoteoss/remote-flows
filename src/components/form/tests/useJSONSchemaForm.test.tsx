import { renderHook, act, waitFor } from '@testing-library/react';
import { useController } from 'react-hook-form';
import { useJSONSchemaForm } from '../useJSONSchemaForm';

describe('useJSONSchemaForm', () => {
  it('calls the latest checkFieldUpdates after it changes', async () => {
    // The watch subscription is created once, so a callback that closes over
    // the current headless form (as the playground does) must not be captured
    // for the lifetime of the form — otherwise a schema change leaves the form
    // validating against the previous schema.
    const firstCallback = vi.fn();
    const latestCallback = vi.fn();

    const { result, rerender } = renderHook(
      ({ checkFieldUpdates }) =>
        useJSONSchemaForm({
          handleValidation: async () => null,
          defaultValues: { country: 'FR' },
          checkFieldUpdates,
        }),
      { initialProps: { checkFieldUpdates: firstCallback } },
    );

    rerender({ checkFieldUpdates: latestCallback });

    act(() => {
      result.current.setValue('country', 'IT');
    });

    await waitFor(() => expect(latestCallback).toHaveBeenCalled());
    expect(firstCallback).not.toHaveBeenCalled();
  });

  it('does not re-trigger checkFieldUpdates for an unchanged File value', async () => {
    const checkFieldUpdates = vi.fn();
    const file = new File(['content'], 'contract.pdf', {
      type: 'application/pdf',
    });

    const { result } = renderHook(() => {
      const form = useJSONSchemaForm({
        handleValidation: async () => null,
        defaultValues: { document_file: undefined },
        checkFieldUpdates,
      });
      const { field } = useController({
        control: form.control,
        name: 'document_file',
      });
      return { form, field };
    });

    act(() => {
      result.current.field.onChange([file]);
    });
    await waitFor(() => expect(checkFieldUpdates).toHaveBeenCalledTimes(1));

    act(() => {
      result.current.field.onChange([file]);
    });
    expect(checkFieldUpdates).toHaveBeenCalledTimes(1);
  });

  it('re-triggers checkFieldUpdates when a File is replaced with a different File instance', async () => {
    const checkFieldUpdates = vi.fn();
    const firstFile = new File(['same'], 'contract.pdf', {
      type: 'application/pdf',
      lastModified: 1700000000000,
    });
    const secondFile = new File(['same'], 'contract.pdf', {
      type: 'application/pdf',
      lastModified: 1700000000000,
    });

    const { result } = renderHook(() => {
      const form = useJSONSchemaForm({
        handleValidation: async () => null,
        defaultValues: { document_file: undefined },
        checkFieldUpdates,
      });
      const { field } = useController({
        control: form.control,
        name: 'document_file',
      });
      return { form, field };
    });

    act(() => {
      result.current.field.onChange([firstFile]);
    });
    await waitFor(() => expect(checkFieldUpdates).toHaveBeenCalledTimes(1));

    act(() => {
      result.current.field.onChange([secondFile]);
    });
    await waitFor(() => expect(checkFieldUpdates).toHaveBeenCalledTimes(2));
    expect(checkFieldUpdates).toHaveBeenLastCalledWith({
      document_file: [secondFile],
    });
  });
});
