import { ContractDocumentItem } from '@/src/client';
import { getLatestContractDocument } from '@/src/common/contract-documents/utils';

const buildDocument = (
  id: string,
  insertedAt: string,
): ContractDocumentItem => ({
  id,
  name: `${id}.pdf`,
  type: 'contractor_services_agreement',
  status: 'draft',
  inserted_at: insertedAt,
  updated_at: insertedAt,
  signatories: [],
});

describe('getLatestContractDocument', () => {
  it('returns undefined when there are no documents', () => {
    expect(getLatestContractDocument(undefined)).toBeUndefined();
    expect(getLatestContractDocument([])).toBeUndefined();
  });

  it('returns the most recently inserted document whatever the list order', () => {
    const older = buildDocument('older', '2026-09-16T09:00:00Z');
    const newer = buildDocument('newer', '2026-09-17T09:00:00Z');

    expect(getLatestContractDocument([older, newer])?.id).toBe('newer');
    expect(getLatestContractDocument([newer, older])?.id).toBe('newer');
  });
});
