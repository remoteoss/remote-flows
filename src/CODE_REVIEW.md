## SDK source

Review changed or added code only. The package is consumed by external partners, so prefer additive changes. No `any`: use $TSFixMe only for a genuine workaround. Only console.warn and console.error are allowed. Import order: react, other external packages, @remoteoss packages, absolute @/ imports, then relative imports. API client options (auth, proxy, environment, credentials) are read once at construction. Report inline comments that only restate what the code does.
