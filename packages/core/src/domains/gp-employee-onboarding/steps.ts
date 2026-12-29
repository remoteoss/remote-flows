export const GP_EMPLOYEE_STEPS = [
  'personal_details',
  'home_address',
  'bank_account',
  'federal_taxes',
  'state_taxes',
] as const;

export type GPEmployeeStepName = (typeof GP_EMPLOYEE_STEPS)[number];

export const GP_EMPLOYEE_STEP_METADATA = {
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
} as const satisfies Record<
  GPEmployeeStepName,
  { formName: string; endpoint: `/v1/employee/${string}`; putKey: string }
>;

export type GPEmployeeFormName =
  (typeof GP_EMPLOYEE_STEP_METADATA)[GPEmployeeStepName]['formName'];
