# Uruguay (URY)

Schema versions for employee onboarding in Uruguay.

## Current Version

**Contract Details:** v7

## Contract Details

### v7 - Current

**Type of change:** compliance

**What changed:**

- Adds a minimum `annual_gross_salary` for part-time contracts (`work_schedule: "part_time"`) paid in UYU or USD, from 2026-07-01. The minimum is UYU 126.92 x `work_hours_per_week` x 52. For USD, the UYU 126.92 is converted at the latest UYU to USD close and rounded to the cent before multiplying. The minimum is computed in the schema, so a form built from it shows it and blocks lower salaries. Full-time contracts are unchanged
- Partners with a custom UI must send a part-time `annual_gross_salary` at or above the minimum for its `work_hours_per_week` and `compensation_currency_code`, including on updates to existing part-time employments
- The `annual_gross_salary` money presentation currency changes from `USD` to `UYU`. No fields are added or removed

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      URY: { contract_details: 7 },
    },
  }}
/>
```

---

### v6

**Type of change:** compliance

**What changed:**

- `contract_duration_type` no longer offers `fixed_term`, and `contract_end_date` is rejected, when the employee has a recognized seniority date (`has_seniority_date: "yes"`). Only `indefinite` is valid then. Gated by the `eor_seniority_block` and `eor_seniority_block_v2_ftc` feature flags for Uruguay, and employments created before the cutoff date are unaffected. Remote Admins can still override the block.
- `contract_end_date` is now typed as a plain `string` instead of a one-item list, and the `contract_duration_type` help-center call to action is reworded. No action is required.

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      URY: { contract_details: 6 },
    },
  }}
/>
```

---

### v5

**Type of change:** compliance

**What changed:**

- Adds `extreme_salary_warning` and a required `extreme_salary_acknowledgement` checkbox. They appear when the annual gross salary is at or above the USD 1,000,000 equivalent and stay hidden below it. Additive and flag-gated, so no action is required unless a submitted salary crosses that threshold.

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      URY: { contract_details: 5 },
    },
  }}
/>
```

---

### v4

**Type of change:** compliance

**What changed:**

- Adds the display-only `salary_overview` field, which notes the salary at or above which a reserve payment is requested. Render it but never submit it. `annual_gross_salary.description` is dropped from the schema in favour of it. Additive and flag-gated, so no action is required.

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      URY: { contract_details: 4 },
    },
  }}
/>
```

---

### v3 - jsf v1

**Type of change:** compliance, technical

**What changed:**

- The schema is now marked as the newer form engine version (`x-rmt-meta.jsfVersion` is `"1"`). Partners pinning this version or later get the newer engine path; validation and form generation follow JSON Schema Form v1 semantics.
- Adds a required `available_pto_type` (`"fixed"` or `"unlimited"`). `available_pto` is now conditional on it, defaults to 20 and has a minimum of 0. Partners using a custom UI must render and submit `available_pto_type`.
- Adds the `daily_schedule` component with its `schedule_type`, `selected_days`, `start_time`, `end_time` and `break_duration_minutes` fields and one object per weekday. `work_hours_per_week` is now owned by the component and arrives hidden, so provide it through the schedule instead of a standalone field. `work_schedule` is now fixed to `full_time`.
- Adds required `overtime_compensation_type` and `third_party_work`, plus `third_party_work_activities` when third-party work is allowed.
- Adds required `non_interference_apply`, `non_solicitation_customers` and `non_solicitation_employees`, with `non_interference_halt_period`, `non_solicitation_customer_number_of_months` and `non_solicitation_employees_number_of_months` asked when the matching answer is `"yes"`.

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      URY: { contract_details: 3 },
    },
  }}
/>
```

---

### v2

**Type of change:** compliance, technical

**What changed:**

- Marks the schema as the previous form engine version (`x-rmt-meta.jsfOldVersion` is `true`).
- Adds required `non_compete_clause_apply`. When it is `"yes"`, `non_compete_clause_halt_period_months` and one of `non_compete_clause_compensation_amount` or `non_compete_clause_compensation_percentage` are asked. Partners using a custom UI must render and submit them.

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      URY: { contract_details: 2 },
    },
  }}
/>
```

---

### v1 (SDK 1.0.0)

Initial version with basic contract details fields.
