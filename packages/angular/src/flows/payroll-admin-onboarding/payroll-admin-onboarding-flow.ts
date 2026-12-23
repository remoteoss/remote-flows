import { Component, inject, input, output } from '@angular/core';
import type { GPStepError } from '@remoteoss/remote-flows-core';
import {
  injectPayrollAdminOnboarding,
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
  readonly success = output<unknown>();
  readonly error = output<GPStepError>();

  readonly formId = `rf-payroll-admin-onboarding-form-${flowCount++}`;
  readonly bag = injectPayrollAdminOnboarding({
    companyId: this.companyId,
    countryCode: this.countryCode,
    legalEntityId: this.legalEntityId,
    employmentId: this.employmentId,
    initialValues: this.initialValues,
    onSuccess: (data) => this.success.emit(data),
    onError: (error) => this.error.emit(error),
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
