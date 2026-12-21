import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { PayrollAdminOnboardingFlow } from '@remoteoss/remote-flows-angular';
import { Alert } from '../../ui/alert';

const STEP_TITLES: Record<string, string> = {
  select_country: '1. Basic information',
  contract_details: '2. Contract details',
  administrative_details: '3. Administrative details',
  invite: '4. Invite the employee',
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
        @if (flow.bag.isErrorLegalEntities()) {
          <app-alert severity="error">
            Could not load the legal entities of company {{ companyId }}.
          </app-alert>
        } @else if (
          !flow.bag.isLoading() && flow.bag.legalEntities().length === 0
        ) {
          <app-alert severity="error">
            Company {{ companyId }} has no legal entity with Global Payroll
            enabled.
          </app-alert>
        } @else if (flow.bag.isComplete()) {
          <app-alert severity="success"> Invitation sent. </app-alert>
        } @else {
          @if (flow.bag.loadError(); as error) {
            <app-alert severity="error">
              {{ error.message }}
            </app-alert>
          } @else if (flow.bag.isLoading()) {
            <mat-spinner diameter="32" />
          } @else {
            @if (flow.bag.onboardingStatusError(); as error) {
              <app-alert severity="error">
                {{ error.message }}
                <button
                  mat-stroked-button
                  type="button"
                  [disabled]="
                    flow.bag.isFetchingOnboardingStatus() ||
                    flow.bag.isSubmitting()
                  "
                  (click)="flow.bag.refreshOnboardingStatus()"
                >
                  Retry status
                </button>
              </app-alert>
            }
            @switch (flow.bag.step()) {
              @case ('invite') {
                @if (flow.bag.isInvitationAccepted()) {
                  <p>
                    Invitation sent. Onboarding completion has not been
                    confirmed.
                  </p>
                }
              }
              @default {
                <rf-payroll-admin-onboarding-form />
              }
            }
          }
          @if (
            flow.bag.step() !== 'select_country' ||
            (!flow.bag.loadError() && !flow.bag.isLoading())
          ) {
            <div class="rf-actions">
              @if (flow.bag.step() !== 'select_country') {
                <button
                  mat-stroked-button
                  type="button"
                  [disabled]="flow.bag.isSubmitting()"
                  (click)="flow.bag.back()"
                >
                  Back
                </button>
              }
              @if (!flow.bag.loadError() && !flow.bag.isLoading()) {
                @if (flow.bag.step() === 'invite') {
                  @if (
                    flow.bag.isInvitationAccepted() &&
                    !flow.bag.onboardingStatusError()
                  ) {
                    <button
                      mat-stroked-button
                      type="button"
                      [disabled]="
                        flow.bag.isFetchingOnboardingStatus() ||
                        flow.bag.isSubmitting()
                      "
                      (click)="flow.bag.refreshOnboardingStatus()"
                    >
                      Refresh status
                    </button>
                  } @else if (
                    !flow.bag.isInvitationAccepted() &&
                    !flow.bag.onboardingStatusError()
                  ) {
                    <button
                      mat-flat-button
                      [disabled]="
                        flow.bag.isSubmitting() ||
                        flow.bag.isFetchingOnboardingStatus()
                      "
                      (click)="flow.bag.sendInvite()"
                    >
                      Send invitation
                    </button>
                  }
                } @else {
                  @if (flow.bag.step() === 'administrative_details') {
                    <button
                      mat-stroked-button
                      type="button"
                      [disabled]="flow.bag.isSubmitting()"
                      (click)="flow.bag.goToStep('invite')"
                    >
                      Skip
                    </button>
                  }
                  <button mat-flat-button rfPayrollAdminOnboardingSubmit>
                    Continue
                  </button>
                }
              }
            </div>
          }
          @if (
            !flow.bag.loadError() &&
              !flow.bag.isLoading() &&
              flow.bag.submitError();
            as error
          ) {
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
