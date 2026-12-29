import type { JSFModify } from '../../types';
import type { GPEmployeeStepName } from './steps';

const PERSONAL_DETAILS_JSF_MODIFY_USA: JSFModify = {
  fields: {
    mobile_number: {
      description: 'Enter 10 digits, no country code (e.g. 5389274785)',
    },
  },
};

const PERSONAL_DETAILS_JSF_MODIFY_INTL: JSFModify = {
  fields: {
    mobile_number: { 'x-jsf-presentation': { inputType: 'tel' } },
  },
};

export function createGPEmployeeJsfModify(
  countryCode: string | undefined,
  step: GPEmployeeStepName,
): JSFModify | undefined {
  if (step !== 'personal_details') {
    return undefined;
  }
  return countryCode === 'USA'
    ? PERSONAL_DETAILS_JSF_MODIFY_USA
    : PERSONAL_DETAILS_JSF_MODIFY_INTL;
}
