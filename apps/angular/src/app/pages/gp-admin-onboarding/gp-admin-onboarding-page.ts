import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { PayrollAdminOnboardingFlow } from '@remoteoss/remote-flows-angular';
import { Alert } from '../../ui/alert';

const STEP_TITLES: Record<string, string> = {
  basic_information: '1. Basic information',
  contract_details: '2. Contract details',
  administrative_details: '3. Administrative details',
  invite: '4. Invite the employee',
  done: 'Done',
};

@Component({
  selector: 'app-gp-admin-onboarding-page',
  imports: [
    Alert,
    PayrollAdminOnboardingFlow,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <h1>Global Payroll onboarding ({{ countryCode }})</h1>
    @if (companyId) {
      <rf-payroll-admin-onboarding-flow
        #flow="rfPayrollAdminOnboardingFlow"
        [companyId]="companyId"
        [countryCode]="countryCode"
      >
        <h2>{{ stepTitles[flow.bag.step()] }}</h2>
        @if (flow.bag.employmentId(); as id) {
          <p class="rf-mode">Employment: {{ id }}</p>
        }
        @if (flow.bag.loadError(); as error) {
          <app-alert severity="error">
            {{ error.message }}
          </app-alert>
        } @else if (flow.bag.isLoading()) {
          <mat-spinner diameter="32" />
        } @else if (flow.bag.isErrorLegalEntities()) {
          <app-alert severity="error">
            Could not load the legal entities of company {{ companyId }}.
          </app-alert>
        } @else if (flow.bag.legalEntities().length === 0) {
          <app-alert severity="error">
            Company {{ companyId }} has no legal entity with Global Payroll
            enabled.
          </app-alert>
        } @else {
          @switch (flow.bag.step()) {
            @case ('invite') {
              <div class="rf-actions">
                <button
                  mat-flat-button
                  [disabled]="flow.bag.isSubmitting()"
                  (click)="flow.bag.sendInvite()"
                >
                  Send invitation
                </button>
              </div>
            }
            @case ('done') {
              <app-alert severity="success"> Invitation sent. </app-alert>
            }
            @default {
              <rf-payroll-admin-onboarding-form />
              <div class="rf-actions">
                @if (flow.bag.step() === 'administrative_details') {
                  <button
                    mat-stroked-button
                    type="button"
                    (click)="flow.bag.goToStep('invite')"
                  >
                    Skip
                  </button>
                }
                <button mat-flat-button rfPayrollAdminOnboardingSubmit>
                  Continue
                </button>
              </div>
            }
          }
          @if (flow.bag.submitError(); as error) {
            <app-alert severity="error">
              {{ error.message }}
            </app-alert>
          }
        }
      </rf-payroll-admin-onboarding-flow>
    } @else {
      <p>Add ?flow=gp-admin&amp;companyId=&lt;id&gt; to the URL.</p>
    }
  `,
})
export class GpAdminOnboardingPage {
  private readonly params = new URLSearchParams(window.location.search);
  protected readonly companyId = this.params.get('companyId') ?? '';
  protected readonly countryCode = this.params.get('countryCode') ?? 'PRI';
  protected readonly stepTitles = STEP_TITLES;
}
