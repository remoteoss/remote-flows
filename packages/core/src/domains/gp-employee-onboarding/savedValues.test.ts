import { createFormEngine } from '../../form/formEngine';
import { buildHeadlessForm } from '../../form/headlessForm';
import {
  flattenGPEmployeeBankAccount,
  mergeGPEmployeeStepFormValues,
  selectGPEmployeeBankAccount,
  selectGPEmployeeFederalTaxes,
  selectGPEmployeeHomeAddress,
  selectGPEmployeePersonalDetails,
  selectGPEmployeeStateTaxes,
  toGPEmployeeTaxFormValues,
} from '../../index';

it('selects the default bank account and flattens it with local details first in precedence', () => {
  const first = { account_number: 'first', is_default: 'true' };
  const preferred = {
    is_default: true,
    account_number: 'root',
    bank_name: 'Root bank',
    currency: 'USD',
    international_details: { account_number: 'intl', bank_name: 'Intl bank' },
    local_details: { account_number: 'local', routing_number: '123' },
  };

  expect(
    selectGPEmployeeBankAccount({
      data: { employment: { bank_account_details: [first, preferred] } },
    }),
  ).toEqual({
    account_number: 'local',
    bank_name: 'Intl bank',
    currency: 'USD',
    routing_number: '123',
  });
  expect(
    selectGPEmployeeBankAccount({
      data: {
        employment: {
          bank_account_details: [first, { account_number: 'second' }],
        },
      },
    }),
  ).toEqual({ account_number: 'first' });
});

it('ignores bank detail containers that are not objects', () => {
  expect(
    flattenGPEmployeeBankAccount({
      account_number: 'first',
      international_details: null,
      local_details: ['unexpected'],
    }),
  ).toEqual({ account_number: 'first' });
});

it.each([{ accounts: undefined }, { accounts: null }, { accounts: [] }])(
  'returns no values for empty bank accounts ($accounts)',
  ({ accounts }) => {
    expect(
      selectGPEmployeeBankAccount({
        data: { employment: { bank_account_details: accounts } },
      }),
    ).toEqual({});
  },
);

it('reads address and personal details without dropping null or empty answers', () => {
  const response = {
    data: {
      employment: {
        personal_details: { preferred_name: null, mobile_number: '' },
        address_details: { city: 'Austin', address_line_2: '' },
      },
    },
  };

  expect(selectGPEmployeePersonalDetails(response)).toEqual({
    preferred_name: null,
    mobile_number: '',
  });
  expect(selectGPEmployeeHomeAddress(response)).toEqual({
    city: 'Austin',
    address_line_2: '',
  });
});

it.each([
  undefined,
  { data: {} },
  { data: { employment: { personal_details: null, address_details: null } } },
])(
  'returns no address or personal values from an empty response (%j)',
  (response) => {
    expect(selectGPEmployeePersonalDetails(response)).toEqual({});
    expect(selectGPEmployeeHomeAddress(response)).toEqual({});
  },
);

const money = {
  type: ['integer', 'null'],
  'x-jsf-presentation': { inputType: 'money', currency: 'USD' },
};

const taxSchema = {
  type: 'object',
  properties: {
    dependents_amount: money,
    additional_withholding: money,
    other_income: { ...money, default: 5000 },
  },
};

it.each([null, ''])(
  'preserves cleared saved tax answers (%j)',
  (clearedValue) => {
    const answers = {
      dependents_amount: 200000,
      additional_withholding: 0,
      other_income: clearedValue,
      unknown_field: 100,
    };
    const originalAnswers = structuredClone(answers);
    const saved = selectGPEmployeeFederalTaxes({
      data: { federal_taxes: answers },
    });
    const { fields } = buildHeadlessForm(taxSchema, 'buildOnce', saved);
    expect(toGPEmployeeTaxFormValues(saved, fields)).toEqual({
      dependents_amount: 2000,
      additional_withholding: 0,
      other_income: clearedValue,
    });
    expect(saved).toEqual(originalAnswers);
  },
);

it('hydrates and submits a saved state tax amount defined only in an active branch', async () => {
  const schema = {
    type: 'object',
    properties: { withhold_extra: { type: 'string' } },
    allOf: [
      {
        if: { properties: { withhold_extra: { const: 'yes' } } },
        then: { properties: { additional_withholding: money } },
      },
    ],
  };
  const saved = selectGPEmployeeStateTaxes({
    data: {
      state_taxes: {
        withhold_extra: 'yes',
        additional_withholding: 12500,
        unknown_field: 100,
      },
    },
  });
  const { fields } = buildHeadlessForm(schema, 'buildOnce', saved);
  const values = toGPEmployeeTaxFormValues(saved, fields);
  expect(values).toEqual({
    withhold_extra: 'yes',
    additional_withholding: 125,
  });

  const form = createFormEngine().sync(schema, saved);
  expect(await form?.parse(values)).toEqual({
    withhold_extra: 'yes',
    additional_withholding: 12500,
  });
});

it('returns no saved tax values for null answers or an absent response body', () => {
  expect(
    selectGPEmployeeFederalTaxes({ data: { federal_taxes: null } }),
  ).toEqual({});
  expect(selectGPEmployeeStateTaxes(undefined)).toEqual({});
});

it('merges one step shallowly, keeping cleared draft entries', () => {
  expect(
    mergeGPEmployeeStepFormValues('personal_details', {
      initialValues: {
        personal_details: {
          given_name: 'Sam',
          surname: 'Smith',
          preferred_name: 'Initial',
        },
        home_address: { city: 'Austin' },
      },
      savedFormValues: {
        personal_details: {
          surname: 'Jones',
          preferred_name: 'Saved',
          mobile_number: '5551234567',
          alias: { first: 'Sam', last: 'Jones' },
        },
      },
      sessionDraftValues: {
        personal_details: {
          preferred_name: '',
          mobile_number: null,
          alias: { first: '' },
        },
      },
    }),
  ).toEqual({
    given_name: 'Sam',
    surname: 'Jones',
    preferred_name: '',
    mobile_number: null,
    alias: { first: '' },
  });
});
