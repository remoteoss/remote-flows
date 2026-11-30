import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
  injectIdentity,
  injectMagicLink,
} from '@remoteoss/remote-flows-angular';
import { Alert } from '../../ui/alert';

@Component({
  selector: 'app-magic-link-page',
  imports: [
    Alert,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <h1>Magic link</h1>
    <mat-form-field class="rf-full">
      <mat-label>Custom path</mat-label>
      <input matInput [(ngModel)]="path" placeholder="/dashboard/..." />
    </mat-form-field>
    <div class="rf-actions">
      <button mat-flat-button [disabled]="disabled()" (click)="generate()">
        @if (magicLink.isPending()) {
          <mat-spinner diameter="18" />
        }
        Generate
      </button>
    </div>
    @if (magicLink.isSuccess()) {
      <app-alert severity="success">
        Magic link generated and opened in a new tab.
      </app-alert>
    }
    @if (error(); as message) {
      <app-alert severity="error">
        {{ message }}
      </app-alert>
    }
  `,
})
export class MagicLinkPage {
  protected readonly identity = injectIdentity();
  protected readonly magicLink = injectMagicLink();
  protected readonly path = signal('/dashboard/company-settings/payments');
  private readonly userId = computed(() => {
    const data = this.identity.data();
    return data && 'user' in data ? data.user.id : undefined;
  });
  protected readonly disabled = computed(
    () => this.magicLink.isPending() || !this.userId(),
  );
  protected readonly error = computed(() => {
    if (this.identity.isSuccess() && !this.userId()) {
      return 'The token has no user, so there is nobody to log in as';
    }
    return (
      this.identity.error()?.message ?? this.magicLink.error()?.message ?? null
    );
  });

  protected generate() {
    const userId = this.userId();
    if (!userId) {
      return;
    }
    const tab = window.open('', '_blank');
    if (tab) {
      tab.opener = null;
    }
    this.magicLink.mutate(
      { path: this.path(), user_id: userId },
      {
        onSuccess: (url) => {
          if (tab) {
            tab.location.href = url;
          } else {
            window.open(url, '_blank', 'noopener,noreferrer');
          }
        },
        onError: () => tab?.close(),
      },
    );
  }
}
