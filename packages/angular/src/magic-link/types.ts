import type { Signal } from '@angular/core';

export interface IdentityCompany {
  readonly id: string;
  readonly name: string;
}

export interface IdentityUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly status: string;
}

export interface IdentityIntegration {
  readonly name: string;
  readonly display_name: string;
  readonly contact_email: string;
}

export type Identity =
  | {
      readonly client_id: string;
      readonly integration: IdentityIntegration;
      readonly company?: never;
      readonly user?: never;
    }
  | {
      readonly client_id: string;
      readonly integration: IdentityIntegration;
      readonly company: IdentityCompany;
      readonly user: IdentityUser;
    }
  | {
      readonly company: IdentityCompany;
      readonly user: IdentityUser;
      readonly client_id?: never;
      readonly integration?: never;
    };

export interface IdentityFacade {
  readonly data: Signal<Identity | undefined>;
  readonly error: Signal<Error | null>;
  readonly isPending: Signal<boolean>;
  readonly isFetching: Signal<boolean>;
  readonly isSuccess: Signal<boolean>;
  readonly refresh: () => Promise<void>;
}

export type MagicLinkOptions = { path?: string } & (
  | { user_id: string; employment_id?: never }
  | { employment_id: string; user_id?: never }
);

export interface MagicLinkFacade {
  readonly url: Signal<string | undefined>;
  readonly error: Signal<Error | null>;
  readonly isPending: Signal<boolean>;
  readonly isSuccess: Signal<boolean>;
  readonly generate: (options: MagicLinkOptions) => Promise<string>;
  readonly reset: () => void;
}
