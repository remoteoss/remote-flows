import { modify } from '@remoteoss/remote-json-schema-form-kit';
import { createGPEmployeeJsfModify } from '../../domains/gp-employee-onboarding/jsfModify';
import {
  selectGPEmployeeBankAccount,
  selectGPEmployeeFederalTaxes,
  selectGPEmployeeHomeAddress,
  selectGPEmployeePersonalDetails,
  selectGPEmployeeStateTaxes,
} from '../../domains/gp-employee-onboarding/savedValues';
import type { FormScenario } from './formScenarios';

const text = (title: string) => ({
  type: 'string',
  title,
  'x-jsf-presentation': { inputType: 'text' },
});

const money = (title: string) => ({
  type: ['integer', 'null'],
  title,
  'x-jsf-presentation': { inputType: 'money', currency: 'USD' },
});

function employeeSchema(properties: Record<string, unknown>) {
  return {
    type: 'object',
    additionalProperties: false,
    properties,
    'x-jsf-order': Object.keys(properties),
  };
}

function personalDetailsSchema(country: 'USA' | 'GBR') {
  const schema = {
    ...employeeSchema({
      given_name: text('Given name'),
      has_preferred_name: {
        type: 'string',
        title: 'Use a preferred name?',
        oneOf: [
          { const: 'yes', title: 'Yes' },
          { const: 'no', title: 'No' },
        ],
        'x-jsf-presentation': { inputType: 'radio' },
      },
      preferred_name: text('Preferred name'),
      mobile_number:
        country === 'USA'
          ? { ...text('Mobile number'), pattern: '^\\d{10}$' }
          : {
              ...text('Mobile number'),
              anyOf: [
                {
                  pattern: '^(\\+44)[0-9]{6,}$',
                  title: 'United Kingdom',
                  'x-jsf-presentation': { meta: { countryCode: '44' } },
                },
                {
                  pattern: '^(\\+33)[0-9]{6,}$',
                  title: 'France',
                  'x-jsf-presentation': { meta: { countryCode: '33' } },
                },
              ],
            },
    }),
    allOf: [
      {
        if: {
          properties: { has_preferred_name: { const: 'yes' } },
          required: ['has_preferred_name'],
        },
        then: { required: ['preferred_name'] },
        else: { properties: { preferred_name: false } },
      },
    ],
  };
  const jsfModify = createGPEmployeeJsfModify(country, 'personal_details');
  return modify(schema, { fields: jsfModify?.fields, muteLogging: true })
    .schema;
}

const personalDetails = {
  given_name: 'Jordan',
  has_preferred_name: 'yes',
  preferred_name: 'Jo',
};

const homeAddress = { city: 'Austin', postal_code: '78701' };
const federalTaxesSchema = employeeSchema({
  dependents_amount: money('Dependents amount'),
  additional_withholding: money('Additional withholding'),
  other_income: { ...money('Other income'), default: 12500 },
});
const federalTaxes = { dependents_amount: 200000, additional_withholding: 0 };
const stateTaxesSchema = employeeSchema({
  additional_withholding: { ...money('Additional withholding'), default: 5000 },
});

export const EMPLOYEE_ONBOARDING_SCENARIOS: FormScenario[] = [
  {
    name: 'employee personal details show the saved preferred name and a US phone hint',
    schema: personalDetailsSchema('USA'),
    initialValues: selectGPEmployeePersonalDetails({
      data: {
        employment: {
          personal_details: { ...personalDetails, mobile_number: '2025550100' },
        },
      },
    }),
    changes: [],
    expected: {
      visibleFields: [
        'given_name',
        'has_preferred_name',
        'preferred_name',
        'mobile_number',
      ],
      errorFields: [],
      fieldPresentation: {
        mobile_number: {
          type: 'text',
          description: 'Enter 10 digits, no country code (e.g. 5389274785)',
        },
      },
      parsed: { ...personalDetails, mobile_number: '2025550100' },
    },
  },
  {
    name: 'employee personal details omit a hidden preferred name and keep an international phone number',
    schema: personalDetailsSchema('GBR'),
    initialValues: selectGPEmployeePersonalDetails({
      data: {
        employment: {
          personal_details: {
            ...personalDetails,
            mobile_number: '+447700900123',
          },
        },
      },
    }),
    changes: [{ field: 'has_preferred_name', value: 'no' }],
    expected: {
      visibleFields: ['given_name', 'has_preferred_name', 'mobile_number'],
      errorFields: [],
      fieldPresentation: { mobile_number: { type: 'tel' } },
      parsed: {
        given_name: 'Jordan',
        has_preferred_name: 'no',
        mobile_number: '+447700900123',
      },
    },
  },
  {
    name: 'employee home address resumes from saved values',
    schema: employeeSchema({
      city: text('City'),
      postal_code: text('Postal code'),
    }),
    initialValues: selectGPEmployeeHomeAddress({
      data: { employment: { address_details: homeAddress } },
    }),
    changes: [],
    expected: {
      visibleFields: ['city', 'postal_code'],
      errorFields: [],
      parsed: homeAddress,
    },
  },
  {
    name: 'employee bank account resumes from the flattened default account',
    schema: employeeSchema({
      account_number: text('Account number'),
      bank_name: text('Bank name'),
    }),
    initialValues: selectGPEmployeeBankAccount({
      data: {
        employment: {
          bank_account_details: [
            { account_number: '111' },
            {
              is_default: true,
              account_number: '222',
              bank_name: 'Root Bank',
              international_details: {
                account_number: '333',
                bank_name: 'International Bank',
              },
              local_details: { account_number: '444' },
            },
          ],
        },
      },
    }),
    changes: [],
    expected: {
      visibleFields: ['account_number', 'bank_name'],
      errorFields: [],
      parsed: { account_number: '444', bank_name: 'International Bank' },
    },
  },
  {
    name: 'employee federal taxes round-trip cents and preserve saved zero',
    schema: federalTaxesSchema,
    initialValues: selectGPEmployeeFederalTaxes({
      data: { federal_taxes: { ...federalTaxes, obsolete_field: 100 } },
    }),
    changes: [],
    expected: {
      initialFormValues: {
        dependents_amount: 2000,
        additional_withholding: 0,
        other_income: 125,
      },
      visibleFields: [
        'dependents_amount',
        'additional_withholding',
        'other_income',
      ],
      errorFields: [],
      parsed: { ...federalTaxes, other_income: 12500 },
    },
  },
  {
    name: 'employee state taxes use the default in cents when no answers were saved',
    schema: stateTaxesSchema,
    initialValues: selectGPEmployeeStateTaxes({ data: { state_taxes: null } }),
    changes: [],
    expected: {
      initialFormValues: { additional_withholding: 50 },
      visibleFields: ['additional_withholding'],
      errorFields: [],
      parsed: { additional_withholding: 5000 },
    },
  },
];
