import { act, renderHook, waitFor } from '@testing-library/react';
import { addDays, format, subDays } from 'date-fns';
import { http, HttpResponse } from 'msw';
import { server } from '@/src/tests/server';
import { queryClient, TestProviders } from '@/src/tests/testHelpers';
import {
  mockContractDocumentResponse,
  mockContractDocumentsResponse,
} from '@/src/common/api/fixtures/contract-documents';
import { useContractDocument } from '@/src/flows/ContractDocument/hooks';
import { $TSFixMe } from '@/src/types/remoteFlows';

const mockEmploymentResponse = (
  id: string,
  overrides: Record<string, unknown> = {},
) => ({
  data: {
    employment: {
      id,
      country: { code: 'GBR', name: 'United Kingdom' },
      ...overrides,
    },
  },
});

describe('useContractDocument', () => {
  beforeEach(() => {
    queryClient.clear();
  });

  it('does not pass a failed contract-documents load off as an empty list', async () => {
    server.use(
      http.get('*/v1/employments/:id/contract-documents', () =>
        HttpResponse.json({ message: 'Forbidden' }, { status: 403 }),
      ),
    );

    const { result } = renderHook(
      () => useContractDocument({ employmentId: 'employment-grace' }),
      { wrapper: TestProviders },
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.contractDocuments).toBeUndefined();
  });

  it('reveals and validates the signature field after markContractAsReviewed in headless mode', async () => {
    server.use(
      http.get('*/v1/employments/:id/contract-documents', () =>
        HttpResponse.json(mockContractDocumentsResponse),
      ),
      http.get(
        '*/v1/contractors/employments/:employmentId/contract-documents/:contractDocumentId',
        () => HttpResponse.json(mockContractDocumentResponse),
      ),
    );

    const { result } = renderHook(
      () => useContractDocument({ employmentId: 'employment-grace' }),
      { wrapper: TestProviders },
    );

    await waitFor(() => {
      expect(result.current.stepState.currentStep.name).toBe(
        'contract_preview',
      );
    });

    expect(
      result.current.fields.find((field) => field.name === 'signature')
        ?.isVisible,
    ).toBe(false);

    act(() => {
      result.current.markContractAsReviewed();
    });

    await waitFor(() => {
      expect(
        result.current.fields.find((field) => field.name === 'signature')
          ?.isVisible,
      ).toBe(true);
    });

    const missingSignature = await result.current.handleValidation({
      review_completed: true,
      signature: '',
    });
    expect(missingSignature?.formErrors?.signature).toBeDefined();

    const validSignature = await result.current.handleValidation({
      review_completed: true,
      signature: 'Grace Hopper',
    });
    expect(validSignature?.formErrors).toBeUndefined();
  });

  it('preserves a queued checkFieldUpdates edit when markContractAsReviewed runs in the same batch', async () => {
    server.use(
      http.get('*/v1/employments/:id/contract-documents', () =>
        HttpResponse.json(mockContractDocumentsResponse),
      ),
      http.get(
        '*/v1/contractors/employments/:employmentId/contract-documents/:contractDocumentId',
        () => HttpResponse.json(mockContractDocumentResponse),
      ),
    );

    const { result } = renderHook(
      () => useContractDocument({ employmentId: 'employment-grace' }),
      { wrapper: TestProviders },
    );

    await waitFor(() => {
      expect(result.current.stepState.currentStep.name).toBe(
        'contract_preview',
      );
    });

    act(() => {
      result.current.checkFieldUpdates({ signature: 'Grace Hopper' });
      result.current.markContractAsReviewed();
    });

    await waitFor(() => {
      expect(
        result.current.fields.find((field) => field.name === 'signature')
          ?.isVisible,
      ).toBe(true);
    });

    expect(result.current.fieldValues).toEqual({
      signature: 'Grace Hopper',
      review_completed: true,
    });
  });

  it('keeps endpoint currencies with source metadata after handleValidation and rerender', async () => {
    server.use(
      http.get('*/v1/contractors/employments/:id/contractor-currencies', () =>
        HttpResponse.json({
          data: [
            { code: 'USD', source: 'company' },
            { code: 'GBP', source: 'country' },
          ],
        }),
      ),
    );

    const { result, rerender } = renderHook(
      () => useContractDocument({ employmentId: 'employment-grace' }),
      { wrapper: TestProviders },
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const getCurrencyField = () =>
      (
        result.current.fields.find((f) => f.name === 'payment_terms')
          ?.fields as $TSFixMe[] | undefined
      )?.find((f) => f.name === 'compensation_currency_code');

    expect(getCurrencyField()?.options).toEqual([
      { label: 'USD', value: 'USD', meta: { source: 'company' } },
      { label: 'GBP', value: 'GBP', meta: { source: 'country' } },
    ]);

    await act(async () => {
      await result.current.handleValidation({
        payment_terms: { compensation_currency_code: 'USD' },
      });
    });
    rerender();

    expect(getCurrencyField()?.options).toEqual([
      { label: 'USD', value: 'USD', meta: { source: 'company' } },
      { label: 'GBP', value: 'GBP', meta: { source: 'country' } },
    ]);
  });

  it('retains a schema-valid saved currency when the currencies endpoint returns empty', async () => {
    server.use(
      http.get('*/v1/employments/:id', ({ params }) =>
        HttpResponse.json(
          mockEmploymentResponse(params.id as string, {
            contract_details: {
              payment_terms: { compensation_currency_code: 'EUR' },
            },
          }),
        ),
      ),
      http.get('*/v1/contractors/employments/:id/contractor-currencies', () =>
        HttpResponse.json({ data: [] }),
      ),
    );

    const { result } = renderHook(
      () => useContractDocument({ employmentId: 'employment-grace' }),
      { wrapper: TestProviders },
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const currencyField = (
      result.current.fields.find((f) => f.name === 'payment_terms')?.fields as
        | $TSFixMe[]
        | undefined
    )?.find((f) => f.name === 'compensation_currency_code');

    expect(
      currencyField?.options?.map((option: { value: string }) => option.value),
    ).toEqual(['EUR']);
  });

  it('converts saved compensation cents once for display and back to cents on parseFormValues', async () => {
    server.use(
      http.get('*/v1/employments/:id', ({ params }) =>
        HttpResponse.json(
          mockEmploymentResponse(params.id as string, {
            contract_details: {
              payment_terms: {
                payment_terms_type: 'fixed_rate',
                compensation_currency_code: 'USD',
                compensation_gross_amount: 150000,
              },
            },
          }),
        ),
      ),
    );

    const { result } = renderHook(
      () => useContractDocument({ employmentId: 'employment-grace' }),
      { wrapper: TestProviders },
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(
      (
        result.current.initialValues.contract_details.payment_terms as {
          compensation_gross_amount?: number;
        }
      )?.compensation_gross_amount,
    ).toBe(1500);

    const parsed = await result.current.parseFormValues(
      result.current.initialValues.contract_details,
    );
    expect(
      (
        parsed as {
          contract_document: {
            payment_terms: { compensation_gross_amount?: number };
          };
        }
      ).contract_document.payment_terms.compensation_gross_amount,
    ).toBe(150000);
  });

  it('updates provisional_start_date backdate warning dynamically without rebuilding the form', async () => {
    server.use(
      http.get('*/v1/employments/:id', ({ params }) =>
        HttpResponse.json(
          mockEmploymentResponse(params.id as string, {
            contractor_type: 'cor',
          }),
        ),
      ),
    );

    const { result } = renderHook(
      () => useContractDocument({ employmentId: 'employment-grace' }),
      { wrapper: TestProviders },
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const getStartDateField = () =>
      (
        result.current.fields.find((f) => f.name === 'service_duration')
          ?.fields as $TSFixMe[] | undefined
      )?.find((f) => f.name === 'provisional_start_date');

    const initialFields = result.current.fields;
    const pastDate = format(subDays(new Date(), 3), 'yyyy-MM-dd');
    const futureDate = format(addDays(new Date(), 3), 'yyyy-MM-dd');

    await act(async () => {
      await result.current.checkFieldUpdates({
        service_duration: { provisional_start_date: pastDate },
      });
    });

    expect(result.current.fields).toBe(initialFields);
    expect(
      getStartDateField()?.calculateDynamicProperties({
        service_duration: { provisional_start_date: pastDate },
      })?.statement?.description,
    ).toBe(
      'Backdating the service start date is not supported in the selected Contractor Management plan.',
    );

    await act(async () => {
      await result.current.checkFieldUpdates({
        service_duration: { provisional_start_date: futureDate },
      });
    });

    expect(result.current.fields).toBe(initialFields);
    expect(
      getStartDateField()?.calculateDynamicProperties({
        service_duration: { provisional_start_date: futureDate },
      })?.statement,
    ).toBeUndefined();
  });
});
