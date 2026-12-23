import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { server } from '@/src/tests/server';
import { queryClient, TestProviders } from '@/src/tests/testHelpers';
import {
  mockContractDocumentResponse,
  mockContractDocumentsResponse,
} from '@/src/common/api/fixtures/contract-documents';
import { useContractDocument } from '@/src/flows/ContractDocument/hooks';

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
});
