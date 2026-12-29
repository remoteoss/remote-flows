import {
  type GPEmployeeForm,
  RequestError,
  toGPEmployeeSubmitError,
} from '../../index';

const fieldError = (field: string, ...messages: string[]) => ({
  field,
  messages,
  userFriendlyLabel: field,
});

describe('toGPEmployeeSubmitError', () => {
  it.each<[GPEmployeeForm, string, string, number]>([
    ['global_payroll_personal_details', 'personal_details', 'first_name', 422],
    ['address_details', 'address_details', 'postal_code', 422],
    [
      'global_payroll_bank_account_details',
      'bank_account_details',
      'account_number',
      422,
    ],
    ['global_payroll_federal_taxes', 'federal_taxes', 'filing_status', 422],
    ['global_payroll_state_taxes', 'state_taxes', 'filing_status', 400],
  ])(
    'maps %s validation errors from both response envelopes',
    (form, envelope, field, status) => {
      const body = { errors: { [`${envelope}.${field}`]: ['Required'] } };
      const expected = {
        message: `${field}: Required`,
        fieldErrors: [fieldError(field, 'Required')],
      };

      expect(
        toGPEmployeeSubmitError(new RequestError(status, body), form),
      ).toEqual(expected);
      expect(
        toGPEmployeeSubmitError(
          new RequestError(status, { error: body }),
          form,
        ),
      ).toEqual(expected);
    },
  );

  it('strips bank wrappers but keeps nested sibling paths and array indices', () => {
    const body = {
      errors: {
        bank_account_details: {
          local_details: { routing_number: ['Invalid routing number'] },
          international_details: { swift_code: ['Invalid SWIFT code'] },
          beneficiaries: [{ address: { postal_code: ['Required'] } }],
        },
        'bank_account_details.routing_number': ['Use nine digits'],
        '/bank_account_details/beneficiaries/1/address/postal_code': [
          'Invalid postal code',
        ],
        'bank_account_details.intermediaries[0].address.postal_code': [
          'Not supported',
        ],
      },
    };

    expect(
      toGPEmployeeSubmitError(body, 'global_payroll_bank_account_details')
        .fieldErrors,
    ).toEqual([
      fieldError('routing_number', 'Invalid routing number', 'Use nine digits'),
      fieldError('swift_code', 'Invalid SWIFT code'),
      fieldError('beneficiaries.0.address.postal_code', 'Required'),
      fieldError('beneficiaries.1.address.postal_code', 'Invalid postal code'),
      fieldError('intermediaries.0.address.postal_code', 'Not supported'),
    ]);
  });

  it('keeps unrendered and unmatched errors in the form summary', () => {
    const body = {
      errors: {
        'state_taxes.filing_status': ['Required'],
        'state_taxes.county_code': ['Not supported'],
        'federal_taxes.filing_status': ['Invalid'],
        'state_taxes_extra.code': ['Unknown'],
      },
    };

    expect(
      toGPEmployeeSubmitError(
        body,
        'global_payroll_state_taxes',
        ({ field }) => field === 'filing_status',
      ),
    ).toEqual({
      message:
        'county_code: Not supported; federal_taxes.filing_status: Invalid; state_taxes_extra.code: Unknown',
      fieldErrors: [
        fieldError('filing_status', 'Required'),
        fieldError('county_code', 'Not supported'),
        fieldError('federal_taxes.filing_status', 'Invalid'),
        fieldError('state_taxes_extra.code', 'Unknown'),
      ],
    });
  });

  it('maps parameter errors and keeps action messages in both response envelopes', () => {
    const body = {
      message: [
        {
          code: 'invalid',
          param: '/federal_taxes/filing_status',
          message: 'Choose a filing status',
        },
        { code: 'invalid', action: 'update', message: 'Check your details' },
      ],
    };

    for (const response of [body, { error: body }]) {
      expect(
        toGPEmployeeSubmitError(
          new RequestError(422, response),
          'global_payroll_federal_taxes',
        ),
      ).toEqual({
        message: 'Check your details; filing_status: Choose a filing status',
        fieldErrors: [fieldError('filing_status', 'Choose a filing status')],
      });
    }
  });

  it.each([
    [
      new RequestError(400, { error: { message: 'Invalid jurisdiction' } }),
      'Invalid jurisdiction',
    ],
    [
      new RequestError(422, {
        errors: { state_taxes: [null, 123, { code: 'invalid' }] },
      }),
      'Something went wrong. Please try again later.',
    ],
  ])(
    'falls back to a readable message without field errors',
    (error, message) => {
      expect(
        toGPEmployeeSubmitError(error, 'global_payroll_state_taxes'),
      ).toEqual({ message, fieldErrors: [] });
    },
  );
});
