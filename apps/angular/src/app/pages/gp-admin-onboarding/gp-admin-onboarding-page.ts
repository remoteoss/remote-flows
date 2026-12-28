import { Component, DestroyRef, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
  PayrollAdminOnboardingFlow,
  type PayrollAdminStep,
} from '@remoteoss/remote-flows-angular';
import { Alert } from '../../ui/alert';

interface StepMeta {
  readonly id: PayrollAdminStep;
  readonly label: string;
  readonly description: string;
}

const STEPS: readonly StepMeta[] = [
  {
    id: 'select_country',
    label: 'Country & Basic Info',
    description:
      "Select the employee's country and fill in their basic information.",
  },
  {
    id: 'contract_details',
    label: 'Contract Details',
    description:
      'Define the employment contract terms for this Global Payroll employee.',
  },
  {
    id: 'administrative_details',
    label: 'Administrative Details',
    description:
      'Provide administrative details required for payroll processing.',
  },
  {
    id: 'invite',
    label: 'Send Invitation',
    description:
      'Send the invitation email so the employee can complete their self-onboarding.',
  },
];

@Component({
  selector: 'app-gp-admin-onboarding-page',
  imports: [
    Alert,
    PayrollAdminOnboardingFlow,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  styles: `
    .gp-steps {
      margin: 0 0 1.5rem;
    }

    .gp-steps__list {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem 0.75rem;
      list-style: none;
      margin: 0;
      padding: 0.875rem 1rem;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--mat-sys-corner-medium);
      background: var(--mat-sys-surface-container-lowest);
    }

    .gp-steps__item {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-label-large);
    }

    .gp-steps__item:not(:last-child) {
      flex: 1 1 auto;
    }

    .gp-steps__item:not(:last-child)::after {
      content: '';
      flex: 1 1 1rem;
      min-width: 0.75rem;
      height: 1px;
      margin-left: 0.25rem;
      background: var(--mat-sys-outline-variant);
    }

    .gp-steps__item--current {
      color: var(--mat-sys-primary);
    }

    .gp-steps__item--completed {
      color: var(--mat-sys-on-surface);
    }

    .gp-steps__badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 1.5rem;
      height: 1.5rem;
      flex-shrink: 0;
      border-radius: 999px;
      border: 1px solid var(--mat-sys-outline);
      font: var(--mat-sys-label-medium);
    }

    .gp-steps__item--current .gp-steps__badge {
      border-color: var(--mat-sys-primary);
      background: var(--mat-sys-primary);
      color: var(--mat-sys-on-primary);
    }

    .gp-steps__item--completed .gp-steps__badge {
      border-color: var(--mat-sys-secondary-container);
      background: var(--mat-sys-secondary-container);
      color: var(--mat-sys-on-secondary-container);
    }

    .gp-step-heading {
      margin: 0 0 0.25rem;
    }

    .gp-step-description {
      margin: 0 0 1.25rem;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-medium);
    }

    .gp-sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
      border: 0;
    }
  `,
  template: `
    <h1>Global Payroll onboarding</h1>
    @if (companyId(); as resolvedCompanyId) {
      <rf-payroll-admin-onboarding-flow
        #flow="rfPayrollAdminOnboardingFlow"
        [companyId]="resolvedCompanyId"
        [countryCode]="countryCode"
      >
        @if (
          !flow.bag.isErrorLegalEntities() &&
          (flow.bag.isLoading() || flow.bag.legalEntities().length > 0)
        ) {
          <nav class="gp-steps" aria-label="Onboarding steps">
            <ol class="gp-steps__list">
              @for (step of steps; track step.id; let index = $index) {
                @let state =
                  stepState(index, flow.bag.step(), flow.bag.isComplete());
                <li
                  class="gp-steps__item"
                  [class.gp-steps__item--current]="state === 'current'"
                  [class.gp-steps__item--completed]="state === 'completed'"
                  [attr.aria-current]="state === 'current' ? 'step' : null"
                >
                  <span class="gp-steps__badge" aria-hidden="true">
                    {{ state === 'completed' ? '✓' : index + 1 }}
                  </span>
                  <span>
                    {{ step.label }}
                    @if (state !== 'current') {
                      <span class="gp-sr-only"> ({{ state }})</span>
                    }
                  </span>
                </li>
              }
            </ol>
          </nav>
        }
        @if (flow.bag.isErrorLegalEntities()) {
          <app-alert severity="error">
            Could not load the legal entities of company
            {{ resolvedCompanyId }}.
          </app-alert>
        } @else if (
          !flow.bag.isLoading() && flow.bag.legalEntities().length === 0
        ) {
          <app-alert severity="error">
            Company {{ resolvedCompanyId }} has no legal entity with Global
            Payroll enabled.
          </app-alert>
        } @else if (flow.bag.isComplete()) {
          <app-alert severity="success"> Invitation sent. </app-alert>
        } @else {
          @let activeStep = currentStepMeta(flow.bag.step());
          <h2 class="gp-step-heading">{{ activeStep.label }}</h2>
          <p class="gp-step-description">{{ activeStep.description }}</p>
          @if (flow.bag.employmentId(); as id) {
            <p class="rf-mode">Employment: {{ id }}</p>
          }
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
    } @else if (loadingConfig()) {
      <mat-spinner diameter="32" />
    } @else {
      <p>
        Set VITE_COMPANY_ID in your .env file or add
        ?flow=gp-admin&amp;companyId=&lt;id&gt; to the URL.
      </p>
    }
  `,
})
export class GpAdminOnboardingPage {
  private readonly destroyRef = inject(DestroyRef);
  private readonly params = new URLSearchParams(window.location.search);
  private readonly hasCompanyIdParam = this.params.has('companyId');
  protected readonly companyId = signal(
    this.params.get('companyId')?.trim() ?? '',
  );
  protected readonly loadingConfig = signal(!this.hasCompanyIdParam);
  protected readonly countryCode = this.params.get('countryCode') || undefined;
  protected readonly steps = STEPS;

  constructor() {
    if (!this.hasCompanyIdParam) {
      void this.loadDefaultCompanyId();
    }
  }

  protected currentStepMeta(step: PayrollAdminStep): StepMeta {
    return STEPS.find((item) => item.id === step) ?? STEPS[0];
  }

  protected stepState(
    index: number,
    currentStep: PayrollAdminStep,
    isComplete: boolean,
  ): 'completed' | 'current' | 'upcoming' {
    if (isComplete) {
      return 'completed';
    }
    const activeIndex = STEPS.findIndex((item) => item.id === currentStep);
    if (index < activeIndex) {
      return 'completed';
    }
    return index === activeIndex ? 'current' : 'upcoming';
  }

  private async loadDefaultCompanyId() {
    const controller = new AbortController();
    this.destroyRef.onDestroy(() => controller.abort());

    try {
      const response = await fetch('/api/demo-config', {
        signal: controller.signal,
      });
      if (!response.ok) {
        return;
      }
      const config = (await response.json()) as { companyId?: unknown };
      if (typeof config.companyId === 'string' && config.companyId.trim()) {
        this.companyId.set(config.companyId.trim());
      }
    } catch {
      // Fall back to the URL-parameter instructions if config is unavailable.
    } finally {
      if (!controller.signal.aborted) {
        this.loadingConfig.set(false);
      }
    }
  }
}
