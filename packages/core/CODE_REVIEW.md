## Core package

This workspace package holds framework-neutral logic only. Report any import of React, the DOM, Node-only APIs or the build environment; those belong in src/ and are passed into core as parameters. Core has no stability promise, but the React package re-exports much of it, so check what src/ re-exports before calling a change safe. Never hand-edit generated client files.
