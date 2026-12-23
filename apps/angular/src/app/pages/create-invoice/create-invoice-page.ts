import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  CreatedInvoiceSchedules,
  InvoiceScheduleError,
  InvoiceScheduleFlow,
  InvoiceSchedulePayload,
  InvoiceSchedulePreview,
} from '@remoteoss/remote-flows-angular';
import { Alert } from '../../ui/alert';
import { InvoicePreviewDialog } from './invoice-preview-dialog';

@Component({
  selector: 'app-create-invoice-page',
  imports: [
    Alert,
    FormsModule,
    InvoiceScheduleFlow,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <h1>Create invoice schedule</h1>
    @if (employmentId(); as employmentId) {
      <rf-invoice-schedule-flow
        #flow="rfInvoiceScheduleFlow"
        [employmentId]="employmentId"
      >
        @if (flow.bag.isLoading()) {
          <mat-spinner diameter="32" />
        } @else if (flow.bag.error(); as error) {
          <app-alert severity="error">
            Could not load the invoice schedule form: {{ error.message }}
          </app-alert>
        } @else {
          @if (flow.bag.isContractorOfRecord()) {
            <app-alert severity="info">
              Contractor of Record invoices are limited to one-off schedules.
            </app-alert>
          }
          <rf-invoice-schedule-form
            [beforeSubmit]="onSubmit"
            (created)="onSuccess($event)"
            (submitFailed)="onError($event)"
          />
          <div class="rf-actions">
            <button
              mat-stroked-button
              rfInvoiceSchedulePreview
              (previewed)="openPreview($event)"
              (previewFailed)="
                onPreviewError($event, flow.bag.previewError()?.message)
              "
            >
              {{
                flow.bag.isPreviewing()
                  ? 'Generating preview…'
                  : 'Preview invoice'
              }}
            </button>
            <button mat-flat-button rfInvoiceScheduleSubmit>
              Create invoice schedule
            </button>
          </div>
          @if (flow.bag.submitError(); as submitError) {
            <app-alert severity="error">
              Could not create the invoice schedule: {{ submitError.message }}
            </app-alert>
          }
          @if (flow.bag.createdScheduleId(); as id) {
            <app-alert severity="success">
              Invoice schedule created: {{ id }}
            </app-alert>
          }
        }
      </rf-invoice-schedule-flow>
    } @else {
      <form class="rf-form" (ngSubmit)="submit()">
        <mat-form-field class="rf-full">
          <mat-label>Employment ID</mat-label>
          <input
            matInput
            name="employmentId"
            [(ngModel)]="draft"
            placeholder="Enter employment ID"
          />
        </mat-form-field>
        <div class="rf-actions">
          <button mat-flat-button type="submit" [disabled]="!draft().trim()">
            Create invoice schedule
          </button>
        </div>
      </form>
    }
  `,
})
export class CreateInvoicePage {
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  protected openPreview(preview: InvoiceSchedulePreview) {
    this.dialog.open(InvoicePreviewDialog, {
      data: preview,
      width: '900px',
      maxWidth: '95vw',
    });
  }

  protected onPreviewError(error: InvoiceScheduleError, message?: string) {
    this.snackBar.open(
      `Could not preview the invoice: ${message ?? error.error.message}`,
      'Dismiss',
    );
  }

  protected readonly onSubmit = (payload: InvoiceSchedulePayload) => {
    console.log('onSubmit', payload);
  };

  protected onSuccess(response: CreatedInvoiceSchedules) {
    console.log('onSuccess', response);
  }

  protected onError(error: InvoiceScheduleError) {
    console.log('onError', error);
  }

  protected readonly employmentId = signal(
    new URLSearchParams(window.location.search).get('employmentId') ?? '',
  );
  protected readonly draft = signal('');

  protected submit() {
    const id = this.draft().trim();
    if (!id) {
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set('employmentId', id);
    window.history.replaceState(null, '', url);
    this.employmentId.set(id);
  }
}
