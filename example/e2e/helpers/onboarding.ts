import { Page } from '@playwright/test';
import { fillForm, submitAndWaitForSave } from './general';

interface fillOnboardingIntroductionFormOptions {
  company_id: string;
  employment_id?: string;
  external_id?: string;
}

export async function fillOnboardingIntroductionForm(
  page: Page,
  options: Partial<fillOnboardingIntroductionFormOptions>,
) {
  await fillForm(page, [
    ...(options.company_id
      ? [
          {
            type: 'textField' as const,
            value: options.company_id,
            name: 'companyId',
          },
        ]
      : []),
    {
      type: 'select',
      value: 'employee',
      name: 'type',
      options: { nativeSelect: true },
    },
    { type: 'textField', value: options.employment_id, name: 'employmentId' },
    { type: 'textField', value: options.external_id, name: 'externalId' },
  ]);

  await page.click('.onboarding-form-button');
  await page.getByText('Loading...').waitFor({ state: 'hidden' });
}

interface fillOnboardingStep1FormOptions {
  country_id?: string;
}

export async function fillOnboardingStep1Form(
  page: Page,
  options: Partial<fillOnboardingStep1FormOptions>,
) {
  await fillForm(page, [
    { type: 'select', value: options.country_id, name: 'country' },
  ]);

  await page.click('.submit-button');
  await page.getByText('Loading...').waitFor({ state: 'hidden' });
}

interface fillOnboardingStep2FormOptions {
  fullname?: string;
  login_email?: string;
  personal_email?: string;
  work_email?: string;
  mobile_number_country?: string;
  mobile_number?: string;
  job_title?: string;
  country_id?: string;
  tax_job_category?: string;
  provisional_start_date?: string;
  excluded_start_dates?: string[];
  has_seniority_date?: string;
  /** Basic information v7, Germany only. Leave undefined for countries without the field. */
  nationality?: string;
  second_nationality?: string;
}

export async function fillOnboardingStep2Form(
  page: Page,
  options: Partial<fillOnboardingStep2FormOptions>,
) {
  await fillForm(page, [
    { type: 'textField', value: options.fullname, name: 'name' },
    {
      type: 'radio',
      value: options.login_email,
      name: 'login_email',
    },
    {
      type: 'textField',
      value: options.personal_email,
      name: 'personal_email',
    },
    { type: 'textField', value: options.work_email, name: 'work_email' },
    {
      // Required for at least Germany; absent from Spain's schema entirely.
      type: 'tel',
      value: options.mobile_number,
      countryLabel: options.mobile_number_country,
      name: 'mobile_number',
      optional: true,
    },
    { type: 'textField', value: options.job_title, name: 'job_title' },
    ...(options.nationality
      ? [
          {
            type: 'comboBox' as const,
            value: options.nationality,
            name: 'nationality',
          },
        ]
      : []),
    ...(options.second_nationality
      ? [
          {
            type: 'comboBox' as const,
            value: options.second_nationality,
            name: 'second_nationality',
          },
        ]
      : []),
    {
      type: 'comboBox',
      value: options.country_id,
      name: 'tax_servicing_countries',
    },
    {
      type: 'comboBox',
      value: options.tax_job_category,
      name: 'tax_job_category',
    },
    {
      type: 'datepicker',
      value: options.provisional_start_date,
      testId: 'date-picker-button-provisional_start_date',
      excludedDates: options.excluded_start_dates,
    },
    {
      // Absent for at least Germany, where seniority is forced to "no" server-side and the
      // form shows a static "Previous seniority cannot be recognized" notice instead of an
      // interactive radio.
      type: 'radio',
      value: options.has_seniority_date,
      name: 'has_seniority_date',
      optional: true,
    },
  ]);

  await submitAndWaitForSave(page, 'POST', /^\/v1\/employments$/);
}

interface fillOnboardingEngagementAgreementDetailsGermanyFormOptions {
  has_business_presence?: string;
  has_similar_roles?: string;
}

/** Germany-specific: shown between Basic Information and Contract Details whenever the API
 * returns a non-empty engagement_agreement_details schema (gated by the `dynamic_steps`
 * feature in hooks.tsx). Its rendered step title is "Labor leasing in Germany", not the
 * generic "Engagement Agreement Details" label. Spain has no equivalent step. */
export async function fillOnboardingEngagementAgreementDetailsGermanyForm(
  page: Page,
  options: Partial<fillOnboardingEngagementAgreementDetailsGermanyFormOptions>,
) {
  await fillForm(page, [
    {
      type: 'radio',
      value: options.has_business_presence,
      name: 'has_business_presence',
    },
    {
      type: 'radio',
      value: options.has_similar_roles,
      name: 'has_similar_roles',
    },
  ]);

  await submitAndWaitForSave(
    page,
    'POST',
    /^\/v2\/employments\/[^/]+\/engagement-agreement-details$/,
  );
}

interface fillOnboardingStep3GermanyFormOptions {
  contract_end_date?: string;
  work_schedule?: string;
  probation_length_choice?: string;
  notice_period?: string;
  available_pto_type?: string;
  required_qualifications?: string;
  role_description?: string;
  experience_level?: string;
  role_requires_license?: string;
  work_address_is_home_address?: string;
  annual_gross_salary?: string;
  has_signing_bonus?: string;
  has_bonus?: string;
  has_commissions?: string;
  equity_compensation?: string;
  non_compete_clause_apply?: string;
  ancillary_positions_clause_apply?: string;
  work_equipment_provided?: string;
}

/**
 * Germany's contract_details, verified against the real rendered form - it differs from the
 * static schema fixture in a few places. Notably: work_schedule fills the "Daily Schedule"
 * widget's defaults rather than a separate work_hours_per_week input, and notice_period is a
 * plain number field (not a "recommended vs. custom" radio like probation_length_recommended).
 */
export async function fillOnboardingStep3GermanyForm(
  page: Page,
  options: Partial<fillOnboardingStep3GermanyFormOptions>,
) {
  await fillForm(page, [
    {
      type: 'datepicker',
      value: options.contract_end_date,
      testId: 'date-picker-button-contract_end_date',
    },
    {
      type: 'radio',
      value: options.work_schedule,
      name: 'work_schedule',
    },
    {
      type: 'radio',
      value: options.probation_length_choice,
      name: 'probation_length_recommended',
    },
    {
      type: 'textField',
      value: options.notice_period,
      name: 'notice_period',
    },
    {
      type: 'radio',
      value: options.available_pto_type,
      name: 'available_pto_type',
    },
    {
      type: 'comboBox',
      value: options.required_qualifications,
      name: 'required_qualifications',
    },
    {
      type: 'textField',
      value: options.role_description,
      name: 'role_description',
    },
    {
      type: 'radio',
      value: options.experience_level,
      name: 'experience_level',
    },
    {
      type: 'radio',
      value: options.role_requires_license,
      name: 'role_requires_license',
    },
    {
      type: 'radio',
      value: options.work_address_is_home_address,
      name: 'work_address.is_home_address',
    },
    {
      type: 'textField',
      value: options.annual_gross_salary,
      name: 'annual_gross_salary',
    },
    {
      type: 'radio',
      value: options.has_signing_bonus,
      name: 'has_signing_bonus',
    },
    {
      type: 'radio',
      value: options.has_bonus,
      name: 'has_bonus',
    },
    {
      type: 'radio',
      value: options.has_commissions,
      name: 'has_commissions',
    },
    {
      type: 'radio',
      value: options.equity_compensation,
      name: 'equity_compensation.offer_equity_compensation',
    },
    {
      type: 'radio',
      value: options.non_compete_clause_apply,
      name: 'non_compete_clause_apply',
    },
    {
      type: 'radio',
      value: options.ancillary_positions_clause_apply,
      name: 'ancillary_positions_clause_apply',
    },
    {
      type: 'radio',
      value: options.work_equipment_provided,
      name: 'work_equipment_provided',
    },
  ]);

  await submitAndWaitForSave(page, 'PATCH', /^\/v1\/employments\/[^/]+$/);
}

interface fillOnboardingStep3SpainFormOptions {
  work_schedule?: string;
  probation_length?: string;
  probation_length_ack?: boolean;
  available_pto_type?: string;
  available_pto?: string;
  role_description?: string;
  experience_level?: string;
  role_is_onsite?: string;
  role_requires_license?: string;
  work_address_is_home_address?: string;
  annual_gross_salary?: string;
  annual_bonus_ack?: boolean;
  salary_installments?: string;
  overtime_compensation_method?: string;
  allowances?: string;
  has_signing_bonus?: string;
  has_bonus?: string;
  has_commissions?: string;
  equity_compensation?: string;
  non_compete_clause_apply?: string;
  non_solicitation_employees?: string;
  non_solicitation_customers?: string;
  non_interference_apply?: string;
  // Required from contract_details v6: previously admin-only, cba_categories is now surfaced
  // to clients and enforced. cba_group and cba_level only render once the prior field is set.
  cba_area?: string;
  cba_group?: string;
  cba_level?: string;
  social_security_number_ack?: boolean;
  work_equipment?: string;
  compensation_expenses_ack?: boolean;
}

export async function fillOnboardingStep3SpainForm(
  page: Page,
  options: Partial<fillOnboardingStep3SpainFormOptions>,
) {
  await fillForm(page, [
    // contract_duration_type was removed from the v5 schema: Spain now only supports
    // indefinite contracts (Royal Decree-Law 32/2021), shown as static copy instead of a field.
    {
      type: 'radio',
      value: options.work_schedule,
      name: 'work_schedule',
    },
    {
      type: 'textField',
      value: options.probation_length,
      name: 'probation_length',
    },
    {
      type: 'checkbox',
      value: options.probation_length_ack ? 'yes' : '',
      name: 'probation_length_ack',
    },
    {
      type: 'radio',
      value: options.available_pto_type,
      name: 'available_pto_type',
    },
    {
      type: 'radio',
      value: options.overtime_compensation_method,
      name: 'overtime_compensation_method',
    },
    {
      type: 'textField',
      value: options.available_pto,
      name: 'available_pto',
    },
    {
      type: 'textField',
      value: options.role_description,
      name: 'role_description',
    },
    {
      type: 'radio',
      value: options.experience_level,
      name: 'experience_level',
    },
    // Contributed by the job-title eligibility check, which is gated per feature source on
    // `job_title_eligibility_check_v2_remote_api`. With the flag off the whole rule set drops
    // out and the form falls back to a standalone role description, so these two are absent —
    // a supported state, not a regression.
    {
      type: 'radio',
      value: options.role_is_onsite,
      name: 'role_is_onsite',
      optional: true,
    },
    {
      type: 'radio',
      value: options.role_requires_license,
      name: 'role_requires_license',
      optional: true,
    },
    {
      type: 'radio',
      value: options.work_address_is_home_address,
      name: 'work_address_is_home_address',
    },
    {
      type: 'textField',
      value: options.annual_gross_salary,
      name: 'annual_gross_salary',
    },
    {
      type: 'checkbox',
      value: options.annual_bonus_ack ? 'yes' : '',
      name: 'annual_bonus_ack',
    },
    {
      type: 'comboBox',
      value: options.salary_installments,
      name: 'is_salary_prorated',
    },
    {
      type: 'textField',
      value: options.allowances,
      name: 'allowances',
    },
    {
      type: 'radio',
      value: options.has_signing_bonus,
      name: 'has_signing_bonus',
    },
    {
      type: 'radio',
      value: options.has_bonus,
      name: 'has_bonus',
    },
    {
      type: 'radio',
      value: options.has_commissions,
      name: 'has_commissions',
    },
    {
      type: 'radio',
      value: options.equity_compensation,
      name: 'equity_compensation.offer_equity_compensation',
    },
    {
      type: 'radio',
      value: options.non_compete_clause_apply,
      name: 'non_compete_clause_apply',
    },
    {
      type: 'radio',
      value: options.non_solicitation_employees,
      name: 'non_solicitation_employees',
    },
    {
      type: 'radio',
      value: options.non_solicitation_customers,
      name: 'non_solicitation_customers',
    },
    {
      type: 'radio',
      value: options.non_interference_apply,
      name: 'non_interference_apply',
    },
    {
      type: 'radio',
      value: options.cba_area,
      name: 'cba_categories.cba_area',
    },
    {
      type: 'radio',
      value: options.cba_group,
      name: 'cba_categories.cba_group',
    },
    {
      type: 'radio',
      value: options.cba_level,
      name: 'cba_categories.cba_level',
    },
    {
      type: 'checkbox',
      value: options.social_security_number_ack ? 'yes' : '',
      name: 'social_security_number_ack',
    },
    {
      type: 'textField',
      value: options.work_equipment,
      name: 'work_equipment',
    },
    {
      type: 'checkbox',
      value: options.compensation_expenses_ack ? 'yes' : '',
      name: 'compensation_expenses_ack',
    },
  ]);

  await submitAndWaitForSave(page, 'PATCH', /^\/v1\/employments\/[^/]+$/);
}

interface fillOnboardingStep3PortugalFormOptions {
  contract_duration_type?: boolean;
  work_schedule?: string;
  working_hours_exemption?: string;
  has_probation_period?: string;
  available_pto_type?: string;
  available_pto?: string;
  role_description?: string;
  experience_level?: string;
  role_is_onsite?: string;
  role_requires_license?: string;
  work_address_is_home_address?: string;
  annual_gross_salary?: string;
  has_signing_bonus?: string;
  has_bonus?: string;
  has_commissions?: string;
  equity_compensation?: string;
  non_interference_apply?: string;
  non_solicitation_customers?: string;
  non_solicitation_employees?: string;
  non_compete_clause_apply?: string;
  work_from_home_allowance_ack?: boolean;
  annual_training_hours_ack?: boolean;
  salary_installments_confirmation?: boolean;
  offboarding_allowances_ack?: boolean;
  tax_and_social_security_numbers_ack?: boolean;
}

export async function fillOnboardingStep3PortugalForm(
  page: Page,
  options: Partial<fillOnboardingStep3PortugalFormOptions>,
) {
  await fillForm(page, [
    {
      type: 'checkbox',
      value: options.contract_duration_type ? 'yes' : '',
      name: 'contract_duration_type',
    },
    {
      type: 'radio',
      value: options.work_schedule,
      name: 'work_schedule',
    },
    {
      type: 'radio',
      value: options.working_hours_exemption,
      name: 'working_hours_exemption',
    },
    {
      type: 'radio',
      value: options.has_probation_period,
      name: 'has_probation_period',
    },
    {
      type: 'radio',
      value: options.available_pto_type,
      name: 'available_pto_type',
    },
    {
      type: 'textField',
      value: options.available_pto,
      name: 'available_pto',
    },
    {
      type: 'textField',
      value: options.role_description,
      name: 'role_description',
    },
    {
      type: 'radio',
      value: options.experience_level,
      name: 'experience_level',
    },
    {
      type: 'radio',
      value: options.role_is_onsite,
      name: 'role_is_onsite',
      optional: true,
    },
    {
      type: 'radio',
      value: options.role_requires_license,
      name: 'role_requires_license',
      optional: true,
    },
    {
      type: 'radio',
      value: options.work_address_is_home_address,
      name: 'work_address.is_home_address',
    },
    {
      type: 'textField',
      value: options.annual_gross_salary,
      name: 'annual_gross_salary',
    },
    {
      type: 'radio',
      value: options.has_signing_bonus,
      name: 'has_signing_bonus',
    },
    {
      type: 'radio',
      value: options.has_bonus,
      name: 'has_bonus',
    },
    {
      type: 'radio',
      value: options.has_commissions,
      name: 'has_commissions',
    },
    {
      type: 'radio',
      value: options.equity_compensation,
      name: 'equity_compensation.offer_equity_compensation',
    },
    {
      type: 'radio',
      value: options.non_interference_apply,
      name: 'non_interference_apply',
    },
    {
      type: 'radio',
      value: options.non_solicitation_customers,
      name: 'non_solicitation_customers',
    },
    {
      type: 'radio',
      value: options.non_solicitation_employees,
      name: 'non_solicitation_employees',
    },
    {
      type: 'radio',
      value: options.non_compete_clause_apply,
      name: 'non_compete_clause_apply',
    },
    {
      type: 'checkbox',
      value: options.work_from_home_allowance_ack ? 'yes' : '',
      name: 'work_from_home_allowance_ack',
    },
    {
      type: 'checkbox',
      value: options.annual_training_hours_ack ? 'yes' : '',
      name: 'annual_training_hours_ack',
    },
    {
      type: 'checkbox',
      value: options.salary_installments_confirmation ? 'yes' : '',
      name: 'salary_installments_confirmation',
    },
    {
      type: 'checkbox',
      value: options.offboarding_allowances_ack ? 'yes' : '',
      name: 'offboarding_allowances_ack',
    },
    {
      type: 'checkbox',
      value: options.tax_and_social_security_numbers_ack ? 'yes' : '',
      name: 'tax_and_social_security_numbers_ack',
    },
  ]);

  await submitAndWaitForSave(page, 'PATCH', /^\/v1\/employments\/[^/]+$/);
}
