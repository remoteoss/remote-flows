## Angular demo app

- This demo is what partners copy: src/app is the code a partner writes and the field components use Angular Material. Review changed code for secrets committed to the repo, for tokens exposed to the browser, and for use of internal APIs instead of the public package entry points.
- The browser never holds Remote credentials; the proxy in api/ calls Remote with a token and must stay behind the Vercel password protection.
- Keep the page and field components accessible, and render schema-provided strings safely.
- The demo should exercise the public Angular field contract, with one component per field type, rather than reaching into package internals, and keep the zoneless and zone.js builds equivalent.
