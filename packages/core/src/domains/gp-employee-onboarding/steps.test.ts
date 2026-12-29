import { GP_EMPLOYEE_STEP_METADATA, GP_EMPLOYEE_STEPS } from '../../index';

it('maps every employee step in order to its form, endpoint and PUT key', () => {
  expect(GP_EMPLOYEE_STEPS).toEqual([
    'personal_details',
    'home_address',
    'bank_account',
    'federal_taxes',
    'state_taxes',
  ]);
  expect(GP_EMPLOYEE_STEP_METADATA).toEqual({
    personal_details: {
      formName: 'global_payroll_personal_details',
      endpoint: '/v1/employee/personal-details',
      putKey: 'personal_details',
    },
    home_address: {
      formName: 'address_details',
      endpoint: '/v1/employee/address',
      putKey: 'address_details',
    },
    bank_account: {
      formName: 'global_payroll_bank_account_details',
      endpoint: '/v1/employee/bank-account',
      putKey: 'bank_account_details',
    },
    federal_taxes: {
      formName: 'global_payroll_federal_taxes',
      endpoint: '/v1/employee/federal-taxes',
      putKey: 'federal_taxes',
    },
    state_taxes: {
      formName: 'global_payroll_state_taxes',
      endpoint: '/v1/employee/state-taxes/{jurisdiction}',
      putKey: 'state_taxes',
    },
  });
});
