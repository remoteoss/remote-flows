## Angular package

- The Angular package is an alpha wrapper around packages/core, with no stability promise yet. Keep framework-neutral logic, API factories and selectors in packages/core; the Angular package keeps only its configuration, TanStack bindings, component/form bridge, components and field contract.
- New API calls go through a core factory and selector, bound with injectQuery or injectMutation, never the generated SDK directly. Do not import React, the DOM, Node-only APIs or the build environment into core; pass what it needs in as parameters. Core exports that src/ imports keep their signature, query key and behaviour until React migrates the flow that uses them.
- There are no default components: partners provide one FieldComponent per field type and receive a real FormControl, FormGroup or FormArray plus field metadata from core.
- Build against Angular 20, the lowest supported version, and support zone.js and zoneless apps.
- Its public API is packages/angular/src/index.ts and everything partners reach through it, including what a flow exposes on its exported bag (exportAs) and the inputs a FieldComponent receives. Breaking changes to it are allowed during the alpha, but list each one under a "Breaking changes" heading in the merge request description so it reaches the release notes.
