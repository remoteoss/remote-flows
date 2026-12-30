# Payroll admin onboarding

## JSON Schema versions

Pass `options` to `PayrollAdminOnboardingFlow` or `usePayrollAdminOnboarding` to pin a form to a specific JSON Schema version. Both `jsonSchemaVersion` and each country entry in `jsonSchemaVersionByCountry` accept these form keys:

- `global_payroll_basic_information`
- `global_payroll_contract_details`
- `global_payroll_administrative_details`

Each value is a version number or `'latest'`. For each form, the selected country's override takes precedence over the global setting. If neither is set, the flow uses `'latest'`. The same version is used to load the form and submit it.

If you're using the headless hook, wait for the active form to load after changing the country or version before calling `onSubmit`.

```tsx
const adminBag = usePayrollAdminOnboarding({
  companyId,
  options: {
    jsonSchemaVersion: { global_payroll_contract_details: 2 },
    jsonSchemaVersionByCountry: {
      FRA: { global_payroll_contract_details: 3 },
    },
  },
});
```
