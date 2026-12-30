import { Component, inject, input, output } from '@angular/core';
import { injectPayrollAdminOnboarding } from './inject-payroll-admin-onboarding';
import type {
  PayrollAdminCommandFailure,
  PayrollAdminCommandSuccess,
  PayrollAdminOnboardingBag,
  PayrollAdminOnboardingConfig,
} from './types';

let flowCount = 0;

@Component({
  selector: 'rf-payroll-admin-onboarding-flow',
  exportAs: 'rfPayrollAdminOnboardingFlow',
  template: `<ng-content />`,
})
export class PayrollAdminOnboardingFlowComponent {
  readonly companyId =
    input.required<PayrollAdminOnboardingConfig['companyId']>();
  readonly countryCode = input<PayrollAdminOnboardingConfig['countryCode']>();
  readonly legalEntityId =
    input<PayrollAdminOnboardingConfig['legalEntityId']>();
  readonly employmentId = input<PayrollAdminOnboardingConfig['employmentId']>();
  readonly initialValues =
    input<PayrollAdminOnboardingConfig['initialValues']>();
  readonly options = input<PayrollAdminOnboardingConfig['options']>();
  readonly success = output<PayrollAdminCommandSuccess>();
  readonly error = output<PayrollAdminCommandFailure>();

  readonly formId = `rf-payroll-admin-onboarding-form-${flowCount++}`;
  readonly bag: PayrollAdminOnboardingBag = injectPayrollAdminOnboarding({
    companyId: this.companyId,
    countryCode: this.countryCode,
    legalEntityId: this.legalEntityId,
    employmentId: this.employmentId,
    initialValues: this.initialValues,
    options: this.options,
    onSuccess: (result) => this.success.emit(result),
    onError: (result) => this.error.emit(result),
  });
}

export function injectPayrollAdminOnboardingFlow() {
  const flow = inject(PayrollAdminOnboardingFlowComponent, { optional: true });
  if (!flow) {
    throw new Error(
      'The payroll admin onboarding form and buttons must be used inside <rf-payroll-admin-onboarding-flow>',
    );
  }
  return flow;
}
