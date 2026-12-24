import { Component, inject, input, output } from '@angular/core';
import {
  injectPayrollAdminOnboarding,
  type PayrollAdminCommandFailure,
  type PayrollAdminCommandSuccess,
  type PayrollAdminInitialValues,
} from './inject-payroll-admin-onboarding';

let flowCount = 0;

@Component({
  selector: 'rf-payroll-admin-onboarding-flow',
  exportAs: 'rfPayrollAdminOnboardingFlow',
  template: `<ng-content />`,
})
export class PayrollAdminOnboardingFlowComponent {
  readonly companyId = input.required<string>();
  readonly countryCode = input<string | undefined>(undefined);
  readonly legalEntityId = input<string | undefined>(undefined);
  readonly employmentId = input<string | undefined>(undefined);
  readonly initialValues = input<PayrollAdminInitialValues | undefined>(
    undefined,
  );
  readonly success = output<PayrollAdminCommandSuccess>();
  readonly error = output<PayrollAdminCommandFailure>();

  readonly formId = `rf-payroll-admin-onboarding-form-${flowCount++}`;
  readonly bag = injectPayrollAdminOnboarding({
    companyId: this.companyId,
    countryCode: this.countryCode,
    legalEntityId: this.legalEntityId,
    employmentId: this.employmentId,
    initialValues: this.initialValues,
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
