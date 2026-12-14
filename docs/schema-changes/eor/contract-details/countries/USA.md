# United States (USA)

Schema versions for employee onboarding in United States.

## Current Version

**Contract Details:** v10

## Contract Details

### v10 - Current

**Type of change:** product

**What changed:**

- `has_notice_period` is now optional on indefinite contracts and accepts `null` (`N/A`) in addition to `"yes"` and `"no"`. When it is `"yes"`, `notice_period_weeks` is required
- The `notice_period_weeks` description now recommends against notice periods in the US, and the warning about a reserve payment is replaced by a note that one may be requested for custom notice periods
- Fixed-term severance and Montana probation rules are unchanged. No action is required unless you want to offer the optional notice period

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      USA: { contract_details: 10 },
    },
  }}
/>
```

---

### v9

**What changed:**

- Blocks the probation period for Montana employments with a recognized seniority date, the same way the fixed-term seniority block already works. Once the employment has a recognized seniority date, `probation_length_recommended` is locked to `"custom"` and `probation_length` to 0, and any other submitted value is rejected. No action is required for other states
- `work_address_is_home_address` accepts `null` (`N/A`) in addition to `"yes"` / `"no"`. It stays deprecated and read-only

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      USA: { contract_details: 9 },
    },
  }}
/>
```

---

### v8

**Type of change:** compliance

**What changed:**

- Adds a required `work_arrangement` (`"remote"`, `"hybrid"` or `"office"`) and a required `other_work_locations` (`"yes"` / `"no"`, whether the role needs regular travel).
- For `"hybrid"` or `"office"`, `work_address_is_headquarters_address` (`"yes"` / `"no"`) is required. If it's `"no"`, the `work_address` fieldset (`address`, `city`, `state`, `postal_code`; `address_line_2` optional) is required too.
- `work_address_is_home_address` is deprecated and read-only. It's no longer required, and new submissions shouldn't send it.

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      USA: { contract_details: 8 },
    },
  }}
/>
```

---

### v7

**Type of change:** compliance

**What changed:**

- Adds an extreme-salary acknowledgement: a warning plus a required checkbox when the annual salary is USD 1,000,000 or more.

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      USA: { contract_details: 7 },
    },
  }}
/>
```

---

### v6

**Type of change:** compliance

**What changed:**

- Adds `non_compete_severance_amount`, required for Virginia employees when `non_compete_clause_apply` is `"yes"`, under Virginia SB 170 (effective 2026-07-01).

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      USA: { contract_details: 6 },
    },
  }}
/>
```

---

### v5

**Type of change:** compliance

**What changed:**

- Outside Montana, fixed-term contracts are removed and `contract_duration_type` only accepts `"indefinite"`, because US employment is at-will.

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      USA: { contract_details: 5 },
    },
  }}
/>
```

---

### v4

**Type of change:** compliance

**What changed:**

- Adds a high-salary reserve message to the annual gross salary field.

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      USA: { contract_details: 4 },
    },
  }}
/>
```

---

### v3

**Type of change:** product

**What changed:**

- Employee schedule added
- Wage type field added

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      USA: { contract_details: 3 },
    },
  }}
/>
```

---

### v2

**Type of change:** technical

**What changed:**

- non compete fields migrated

**Migration:**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      USA: { contract_details: 2 },
    },
  }}
/>
```

---

### v1

Initial version with basic contract details fields.
