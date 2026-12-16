import type { GPAdminForm } from '../../api/gpAdminOnboarding';
import type { Step } from '../../steps/stepState';

export type GPAdminStepName =
  | 'select_country'
  | 'contract_details'
  | 'administrative_details'
  | 'invite';

export function buildGPAdminSteps(
  skipCountry: boolean,
): Record<GPAdminStepName, Step<GPAdminStepName>> {
  let index = 0;
  return {
    select_country: {
      index: index++,
      name: 'select_country',
      visible: !skipCountry,
    },
    contract_details: { index: index++, name: 'contract_details' },
    administrative_details: {
      index: index++,
      name: 'administrative_details',
    },
    invite: { index: index++, name: 'invite' },
  };
}

export const GP_ADMIN_FORM_BY_STEP: Readonly<
  Partial<Record<GPAdminStepName, GPAdminForm>>
> = {
  select_country: 'global_payroll_basic_information',
  contract_details: 'global_payroll_contract_details',
  administrative_details: 'global_payroll_administrative_details',
};

/**
 * Skips the country step only when both values are known. A country alone is
 * not enough: the flow would then have no employment, since the country step
 * is where it is created.
 * - `initialEmploymentId`: the employment the partner passes when the flow
 *   starts, to resume an existing onboarding. Never the one created in the flow.
 * - `countryCode`: the country the flow has now. At the start it is the one
 *   the partner passes, or else the one in the initial values
 *   (`basic_information.country_code`); after that, the one picked or changed
 *   in the country field. The caller keeps it up to date.
 */
export function shouldSkipGPCountrySelection({
  countryCode,
  initialEmploymentId,
}: {
  countryCode?: string;
  initialEmploymentId?: string;
}): boolean {
  return !!countryCode && !!initialEmploymentId;
}
