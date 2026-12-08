---
description: Where a React Query call's options come from (a core factory and selector), and when to wrap them in a custom hook
paths:
  - 'src/**/api.ts'
  - 'src/common/api/**'
  - 'src/flows/**/hooks.{ts,tsx}'
  - 'src/flows/**/hooks/**'
---

# React Query Abstractions Rule

## Philosophy: core options, bound once, composed at the call site

Every new API call starts in core: a factory in `packages/core/src/api/` that returns a plain object (`queryKey` and `queryFn` for a query, `mutationFn` for a mutation), and a selector next to it for the rules that read the response. The React package binds the factory to the client once, in the flow's `api.ts` (or `src/common/api/` when several flows use it), with `withClient` or `createClientMutation`. Don't call the generated SDK (`sdk.gen`, `@/src/client`) from React in new code. [core-package](core-package.md) has the factory and selector rules, and how the existing direct calls migrate.

On the React side, the queryOptions idea still decides the shape: hand out options that callers spread into `useQuery` and add their own `select`, `enabled` or other options to, and write a custom hook only when the transformation is fixed for every caller (see the Decision Guide below).

**Reference:** [Creating Query Abstractions by TkDodo](https://tkdodo.eu/blog/creating-query-abstractions)

## Why options over hooks?

1. **Works everywhere** - The core factory is a plain object, so it also works outside components (prefetching, `useQueries`) and in the Angular package
2. **Maximum composability** - Callers add any React Query option at usage sites
3. **Type inference** - The factory's return type gives the selector and `select` their types without manual generics
4. **Reusable** - Works with `useQuery`, `useSuspenseQuery`, `useQueries`, and imperative functions

## Pattern to Follow

### ❌ DON'T: Custom Hook with Limited Options

```typescript
export const useInvoices = (options?: { enabled?: boolean }) => {
  const { client } = useClient();
  return useQuery({
    queryKey: ['invoices'],
    queryFn: () => fetchInvoices(client),
    enabled: options?.enabled,
  });
};
```

**Problems:**

- The request lives in React, so Angular has to write it again
- Can only be used in components
- Limited configurability (only accepts `enabled`)
- Cannot use with `useSuspenseQuery` or `useQueries`

### ✅ DO: Core Factory and Selector, Bound in React

In core, next to the other API files (`packages/core/src/api/contractorCurrencies.ts`):

```typescript
export const contractorCurrenciesOptions = (
  client: Client,
  employmentId: string,
) => ({
  queryKey: ['contractor-currencies', employmentId] as const,
  queryFn: () =>
    getV1ContractorsEmploymentsEmploymentIdContractorCurrencies({
      client,
      path: { employment_id: employmentId },
      query: { restrict_to_guaranteed_pay_out_currencies: false },
    }),
});

export const selectContractorCurrencyCodes = (
  response: ContractorCurrenciesResponse,
) => selectContractorCurrencies(response)?.map((currency) => currency.code);
```

In React, bound once (`src/common/api/contractor-contract-details.ts`):

```typescript
export const useContractorCurrenciesOptions = withClient(
  contractorCurrenciesOptions,
);
```

**Usage:**

```typescript
// In a component, with full composability
const { data } = useQuery({
  ...useContractorCurrenciesOptions(employmentId),
  enabled: Boolean(employmentId),
  staleTime: 5000,
  select: selectContractorCurrencyCodes,
});

// Works with useSuspenseQuery
const { data } = useSuspenseQuery(useContractorCurrenciesOptions(employmentId));

// useQueries and prefetching: call the core factory with the client from context,
// since a bound `useXOptions` hook can't be called in a loop or a callback
const { client } = useClient();
const queries = useQueries({
  queries: employmentIds.map((id) =>
    contractorCurrenciesOptions(client as Client, id),
  ),
});
await queryClient.prefetchQuery(
  contractorCurrenciesOptions(client as Client, employmentId),
);
```

Wrap the bound options with `queryOptions(...)` only when you need a typed key, for example for `queryClient.getQueryData`.

## Implementation Guidelines

### 1. One Factory per Operation, in Core

The factory takes the client first and the operation's own arguments after it. Keep query keys stable: React and Angular share them.

### 2. Keep It Minimal

**The best abstractions are not configurable** - the factory only holds what every caller shares:

```typescript
// ✅ GOOD - Only shared configuration
export const countriesOptions = (client: Client) => ({
  queryKey: ['countries'] as const,
  retry: false as const, // Always disabled for this endpoint
  queryFn: () => getV1Countries({ client }),
});

// ❌ BAD - Options every caller can already add itself
export const countriesOptions = (
  client: Client,
  options: { retry?: boolean; staleTime?: number },
) => ({
  queryKey: ['countries'] as const,
  retry: options.retry,
  staleTime: options.staleTime,
  queryFn: () => getV1Countries({ client }),
});
```

### 3. Response Rules Are Selectors, Not Inline `select`

A rule that reads the response and isn't specific to one caller (unwrapping `data?.data`, picking codes from a list, which statuses count as editable) is a selector exported next to the factory in core and tested there. React passes it as `select: selectX`. Write an inline `select` only for something that belongs to one caller.

### 4. Compose at Usage Sites

Callers spread the bound options and add `enabled`, `select`, `staleTime` and the rest themselves.

### 5. Mutations

Bind a core mutation factory with `createClientMutation`. The hook returns the mutation plus a memoized `mutateAsyncOrThrow`: flow hooks use it and read `isPending` from the same object.

```typescript
export const useCreateInvoiceSchedule = createClientMutation(
  createInvoiceScheduleMutation,
);
```

## Decision Guide: Custom Hook vs Exported Options

### Use Custom Hook When:

**The data transformation is always the same** - When every caller wants the same selector and identical behavior.

```typescript
// ✅ Good: Always returns same shape, no customization needed
const useIdentityOptions = withClient(identityOptions);

export const useIdentity = ({ enabled }: { enabled?: boolean } = {}) =>
  useQuery({
    ...useIdentityOptions(),
    enabled,
    select: selectIdentity,
  });
```

**When to use custom hooks:**

- Fixed data transformation that never varies
- Idempotent usage everywhere - every caller needs identical behavior
- No need for composability or customization
- The hook adds business logic beyond just query configuration
- The hook composes multiple queries/mutations together

### Export the Bound Options Hook When:

**Different callers need different transformations** - When `select` varies by usage or callers need to add their own options. `useContractorCurrenciesOptions` is spread with `selectContractorCurrencies` in `useContractorCurrencies`, and with `selectContractorCurrencyCodes` in the invoice schedule form.

**When to export the bound hook:**

- Different callers need different data transformations
- Need composability (enabled, select, staleTime, etc.)
- Callers are React components or custom hooks

The result of `withClient` is a hook because it calls `useClient`. Call it only at the top level of a React component or custom hook, never in a loader, loop or event callback.

### Use the Plain Core Factory Outside Hooks

For loaders, imperative prefetching and event callbacks, call the plain core factory with an explicitly supplied client, as in the `useQueries` and prefetching example above. The factory does not read React context and can run outside a component. Exporting a bound `useXOptions` hook does not make that hook usable in these places.

## Existing Direct SDK Calls

Most flows still build their queries around direct SDK calls in `api.ts` and `src/common/api/` (for example `src/common/api/countries.ts`). That is the old pattern: don't copy it. A bug fix in one of them stays in place, and the call moves to core when its flow migrates (see [core-package](core-package.md)). To move one:

1. Create the factory and selector in core, with a test next to them, keeping the same query key
2. Bind the factory with `withClient` or `createClientMutation` in the flow's `api.ts`
3. Update usages to spread the bound options and pass the selector as `select`
4. Remove the old hook or options once nothing uses them

## Examples in Codebase

**Core factories and selectors:**

- `packages/core/src/api/contractorCurrencies.ts` - Query factory with two selectors
- `packages/core/src/api/invoiceSchedules.ts` - Query and mutation factories, with a business rule in a selector

**Bound in React:**

- `src/common/api/identity.ts` - Custom hook with a fixed selector
- `src/common/api/contractor-contract-details.ts` - Exported bound options (`useContractorCurrenciesOptions`)
- `src/common/invoice-schedules/api.ts` - Bound options and mutations (`useInvoiceSchedulesOptions`, `useCreateInvoiceSchedule`)

## Key Takeaway

**New API calls go through a core factory and selector.** Then choose the React shape by usage: a custom hook when the transformation is always identical, exported bound options when callers need to add their own transformations or options.
