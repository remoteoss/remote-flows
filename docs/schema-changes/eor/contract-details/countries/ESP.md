# Spain (ESP)

Schema versions for employee onboarding in Spain.

## Current Version

**Contract Details:** v10

## Contract Details

### v10 - Current

**Type of change:** compliance

**What changed:**

- Minimum annual gross salary and maximum probation period are now derived from the employee's collective bargaining agreement classification (`cba_categories`) instead of `experience_level`. The minimum salary comes from the area, group and level; the probation cap comes from the area and group only (3 or 4 months for some combinations).
- `experience_level` is no longer chosen by hand: it is hidden in the onboarding form, filled in from `cba_group`, and still required. Partners with a custom UI must send the `experience_level` option matching `cba_group` (e.g. group `A` → `"Group Level A - …"`), along with a valid `cba_categories` area, group and level combination (group `A` has level `1`; groups `B` and `E` have levels `1` to `2`; groups `C` and `D` have levels `1` to `3`). Mismatched, missing or `null` values are rejected.
- Part-time contracts are now subject to the minimum salary as well, prorated from the annual CBA minimum by `work_hours_per_week` against a 40-hour full-time comparator and floored to whole cents.

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      ESP: { contract_details: 10 },
    },
  }}
/>
```

---

### v9

**Type of change:** compliance

**What changed:**

- The required `has_social_security_number` yes/no question is replaced by `social_security_number_ack`, a required checkbox (`const: "acknowledged"`) confirming that the employee must have a Spanish Social Security number before their employment can begin.
- `has_social_security_number` is now deprecated and read-only, is no longer required, and accepts `"yes"`, `"no"` or `null`.
- Custom UIs must render the `social_security_number_ack` checkbox and send `"acknowledged"` when the schema requires it, and stop asking for `has_social_security_number`. Stored answers stay readable and are preserved when the field is omitted on save. Do not convert old answers into acknowledgments.
- Existing employments that already have a saved `has_social_security_number` answer and no saved acknowledgment may omit `social_security_number_ack` or send `null`; once an acknowledgment is saved it stays required.
- Pin to `contract_details: 8` to keep the previous shape.

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      ESP: { contract_details: 9 },
    },
  }}
/>
```

---

### v8

**What changed:**

- Probation can no longer be set when the employee has a recognized seniority date (`has_seniority_date: "yes"`), so the probation length field is not available for those employments. Flag-gated, and employments created before the cutoff date are unaffected — no action required for existing contracts.

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      ESP: { contract_details: 8 },
    },
  }}
/>
```

---

### v7

**Type of change:** compliance

**What changed:**

- Added an acknowledgement step for extreme high salaries: if annual salary is at/above ~USD 1M equivalent, a warning message and a required confirmation checkbox now appear. Additive / flag-gated change — no action required for existing contracts.

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      ESP: { contract_details: 7 },
    },
  }}
/>
```

---

### v6

**Type of change:** compliance

**What changed:**

- Collective bargaining classification (`cba_categories`: area, group, level) is now visible to clients and required. Previously it was only visible to Remote admins. Omitting it fails validation; pin to `contract_details: 5` or below to keep the old behaviour.

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      ESP: { contract_details: 6 },
    },
  }}
/>
```

---

### v5

**Type of change:** compliance, product, technical

**What changed:**

- Removed `contract_duration_type` — Spain now only supports indefinite contracts (Royal Decree-Law 32/2021). Duration is shown as static copy instead of a selectable field.
- PTO copy update
- High-salary reserve messaging (additive; no action)
- JSON Schema Form v1 engine (internal change)

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      ESP: { contract_details: 5 },
    },
  }}
/>
```

---

### v1

Initial version with basic contract details fields, including a selectable `contract_duration_type` (indefinite vs fixed-term).
