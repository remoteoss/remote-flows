import { ContractDocumentItem } from '@/src/client';
import { pickContractDocument } from '@/src/common/contract-documents/utils';

const buildDocument = (
  id: string,
  status: ContractDocumentItem['status'],
  companyStatus: 'pending' | 'signed' = 'pending',
): ContractDocumentItem => ({
  id,
  name: `${id}.pdf`,
  type: 'contractor_services_agreement',
  status,
  inserted_at: '2026-09-16T09:00:00Z',
  updated_at: '2026-09-16T09:00:00Z',
  signatories: [
    { type: 'company', status: companyStatus },
    { type: 'employee', status: 'pending' },
  ],
});

describe('pickContractDocument', () => {
  it('returns undefined when there are no documents', () => {
    expect(pickContractDocument([])).toBeUndefined();
  });

  it('prefers the document the company signed over a more recently updated draft', () => {
    const newerDraft = buildDocument('newer-draft', 'draft');
    const signed = buildDocument('signed', 'awaiting_signatures', 'signed');

    expect(pickContractDocument([newerDraft, signed])?.id).toBe('signed');
  });

  it('prefers a document that can still be signed over one that cannot', () => {
    const expired = buildDocument('expired', 'deadline_passed');
    const awaiting = buildDocument('awaiting', 'awaiting_signatures');

    expect(pickContractDocument([expired, awaiting])?.id).toBe('awaiting');
  });

  it('falls back to the first document when none is signed or signable', () => {
    const expired = buildDocument('expired', 'deadline_passed');
    const finished = buildDocument('finished', 'finished');

    expect(pickContractDocument([expired, finished])?.id).toBe('expired');
  });
});
