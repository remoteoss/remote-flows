import {
  shouldIncludeProduct,
  getBasicInformationSchemaVersion,
  buildInvoiceSchedulePrefill,
  syncInvoiceSchedulePrefill,
  haveDocumentExtraFieldsChanged,
} from '../utils';
import { corProductIdentifier, eorProductIdentifier } from '../constants';

describe('shouldIncludeProduct', () => {
  it('should return true when excludeProducts is empty', () => {
    expect(shouldIncludeProduct(eorProductIdentifier, undefined)).toBe(true);
  });

  it('should return false when product is excluded', () => {
    expect(shouldIncludeProduct(eorProductIdentifier, ['eor'])).toBe(false);
  });

  it('should return true when product is not excluded', () => {
    expect(shouldIncludeProduct(corProductIdentifier, ['eor'])).toBe(true);
  });
});

describe('getBasicInformationSchemaVersion', () => {
  it('should return version 1 by default', () => {
    expect(getBasicInformationSchemaVersion(undefined)).toEqual(1);
    expect(getBasicInformationSchemaVersion({})).toEqual(1);
  });

  it('should return custom version when provided', () => {
    expect(
      getBasicInformationSchemaVersion({
        jsonSchemaVersion: { employment_basic_information: 2 },
      }),
    ).toEqual(2);
  });

  it('should return "latest" when specified', () => {
    expect(
      getBasicInformationSchemaVersion({
        jsonSchemaVersion: { employment_basic_information: 'latest' },
      }),
    ).toEqual('latest');
  });
});

describe('buildInvoiceSchedulePrefill', () => {
  const currencies = ['USD', 'EUR'];

  it('maps the contract details frequency and currency', () => {
    expect(
      buildInvoiceSchedulePrefill(
        {
          payment_terms: {
            invoicing_frequency: 'bi_weekly',
            compensation_currency_code: 'EUR',
          },
        },
        currencies,
      ),
    ).toEqual({ periodicity: 'bi_weekly', currency: 'EUR' });
  });

  it('skips a currency that is not in the contractor currencies', () => {
    expect(
      buildInvoiceSchedulePrefill(
        {
          payment_terms: {
            invoicing_frequency: 'monthly',
            compensation_currency_code: 'YER',
          },
        },
        currencies,
      ),
    ).toEqual({ periodicity: 'monthly' });
  });

  it('skips the currency while the contractor currencies are loading', () => {
    expect(
      buildInvoiceSchedulePrefill(
        { payment_terms: { compensation_currency_code: 'USD' } },
        undefined,
      ),
    ).toEqual({});
  });

  it('skips a frequency that is not a recurring periodicity', () => {
    expect(
      buildInvoiceSchedulePrefill(
        { payment_terms: { invoicing_frequency: 'yearly' } },
        currencies,
      ),
    ).toEqual({});
  });

  it('skips the frequency when payments are due on completion of services', () => {
    expect(
      buildInvoiceSchedulePrefill(
        {
          payment_terms: {
            payment_terms_type: 'completion_of_services',
            invoicing_frequency: 'weekly',
            compensation_currency_code: 'EUR',
          },
        },
        currencies,
      ),
    ).toEqual({ currency: 'EUR' });
  });

  it('returns nothing when there are no payment terms', () => {
    expect(buildInvoiceSchedulePrefill(undefined, currencies)).toEqual({});
    expect(buildInvoiceSchedulePrefill({}, currencies)).toEqual({});
  });
});

describe('syncInvoiceSchedulePrefill', () => {
  const saved = { currency: 'USD', periodicity: 'weekly', note: 'keep me' };

  it('keeps the saved values when the prefill did not change', () => {
    expect(
      syncInvoiceSchedulePrefill(
        saved,
        { currency: 'EUR', periodicity: 'weekly' },
        { currency: 'EUR', periodicity: 'weekly' },
      ),
    ).toEqual(saved);
  });

  it('replaces only the field whose prefill changed', () => {
    expect(
      syncInvoiceSchedulePrefill(
        saved,
        { currency: 'EUR', periodicity: 'weekly' },
        { currency: 'GBP', periodicity: 'weekly' },
      ),
    ).toEqual({ currency: 'GBP', periodicity: 'weekly', note: 'keep me' });
  });

  it('clears the field when the new prefill no longer offers it', () => {
    expect(
      syncInvoiceSchedulePrefill(
        saved,
        { currency: 'EUR', periodicity: 'weekly' },
        { currency: 'EUR' },
      ),
    ).toEqual({ currency: 'USD', note: 'keep me' });
  });
});

describe('haveDocumentExtraFieldsChanged', () => {
  const savedFile = new File(['sds'], 'sds.pdf', { type: 'application/pdf' });
  const parsedSavedFile = {
    name: 'sds.pdf',
    size: 3,
    type: 'application/pdf',
    content: btoa('sds'),
  };

  it('reports no change when the parsed file has the same name and content as the saved one', async () => {
    await expect(
      haveDocumentExtraFieldsChanged(
        { ir35: 'inside', ir35_sds_file: [parsedSavedFile] },
        { ir_35: 'inside' },
        savedFile,
      ),
    ).resolves.toBe(false);
  });

  it('reports a change when the file content differs', async () => {
    await expect(
      haveDocumentExtraFieldsChanged(
        {
          ir35: 'inside',
          ir35_sds_file: [{ ...parsedSavedFile, content: btoa('other') }],
        },
        { ir_35: 'inside' },
        savedFile,
      ),
    ).resolves.toBe(true);
  });

  it('reports a change when a file is submitted and none was saved', async () => {
    await expect(
      haveDocumentExtraFieldsChanged(
        { ir35: 'inside', ir35_sds_file: [parsedSavedFile] },
        { ir_35: 'inside' },
        null,
      ),
    ).resolves.toBe(true);
  });

  it('ignores a saved file when no file is submitted', async () => {
    await expect(
      haveDocumentExtraFieldsChanged(
        { ir35: 'exempt' },
        { ir_35: 'exempt' },
        savedFile,
      ),
    ).resolves.toBe(false);
  });
});
