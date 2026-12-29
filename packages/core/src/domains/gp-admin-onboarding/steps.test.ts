import { createStepState } from '../../steps/stepState';
import {
  buildGPAdminSteps,
  GP_ADMIN_FORM_BY_STEP,
  shouldSkipGPCountrySelection,
} from '../../index';

describe('buildGPAdminSteps', () => {
  it('lists the four steps in order with the country step visible', () => {
    const steps = buildGPAdminSteps(false);

    expect(Object.keys(steps)).toEqual([
      'select_country',
      'contract_details',
      'administrative_details',
      'invite',
    ]);
    expect(Object.values(steps).map((step) => step.index)).toEqual([
      0, 1, 2, 3,
    ]);
    expect(steps.select_country.visible).toBe(true);
    expect(steps.contract_details).not.toHaveProperty('visible');
    expect(steps.administrative_details).not.toHaveProperty('visible');
    expect(steps.invite).not.toHaveProperty('visible');
  });

  it('hides the country step when it is skipped', () => {
    expect(buildGPAdminSteps(true).select_country.visible).toBe(false);
  });

  it('starts on contract details when the country step is skipped', () => {
    expect(createStepState(buildGPAdminSteps(true)).currentStep.name).toBe(
      'contract_details',
    );
  });
});

describe('GP_ADMIN_FORM_BY_STEP', () => {
  it('shows a form on every step but invite', () => {
    expect(GP_ADMIN_FORM_BY_STEP).toEqual({
      select_country: 'global_payroll_basic_information',
      contract_details: 'global_payroll_contract_details',
      administrative_details: 'global_payroll_administrative_details',
    });
  });
});

describe('shouldSkipGPCountrySelection', () => {
  it('skips the country step only with both a country and an employment resumed at the start', () => {
    expect(
      shouldSkipGPCountrySelection({
        countryCode: 'PRT',
        initialEmploymentId: 'e1',
      }),
    ).toBe(true);
    expect(shouldSkipGPCountrySelection({ countryCode: 'PRT' })).toBe(false);
    expect(shouldSkipGPCountrySelection({ initialEmploymentId: 'e1' })).toBe(
      false,
    );
    expect(shouldSkipGPCountrySelection({})).toBe(false);
  });
});
