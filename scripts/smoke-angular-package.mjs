import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

const browser = 'dist/browser';
const resolveFromApp = createRequire(resolve('package.json')).resolve;
const unusedFlow = /rf-payroll-admin-onboarding-flow/;
assert.match(
  readFileSync(resolveFromApp('@remoteoss/remote-flows-angular'), 'utf8'),
  unusedFlow,
);
const bundle = readdirSync(browser)
  .filter((file) => file.endsWith('.js'))
  .map((file) => readFileSync(resolve(browser, file), 'utf8'))
  .join('\n');
assert.match(bundle, /rf-invoice-schedule-flow/);
assert.doesNotMatch(bundle, unusedFlow);

const dom = new JSDOM(readFileSync(resolve(browser, 'index.html'), 'utf8'), {
  url: 'https://consumer.test',
});
const { window } = dom;
const { document } = window;
Object.assign(globalThis, { window, document, Node: window.Node });

const server = setupServer(
  http.get('https://gateway.test/v1/employments/smoke-employment', () =>
    HttpResponse.json({
      data: { employment: { contractor_type: 'standard' } },
    }),
  ),
  http.get(
    'https://gateway.test/v1/contractors/employments/smoke-employment/contractor-currencies',
    () => HttpResponse.json({ data: [{ code: 'USD' }] }),
  ),
);
server.listen({ onUnhandledRequest: 'error' });

let observer;
let timer;
try {
  const entry = document.querySelector('script[type="module"][src]');
  assert.ok(entry, 'No module entry in built index.html');
  await import(pathToFileURL(resolve(browser, entry.getAttribute('src'))).href);
  await new Promise((resolveSmoke, rejectSmoke) => {
    const expected = {
      host: 'host data',
      currencies: 'USD',
      'sdk-cache': 'true',
    };
    const rendered = () =>
      Object.fromEntries(
        Object.keys(expected).map((id) => [
          id,
          document.getElementById(id)?.textContent,
        ]),
      );
    const check = () => {
      const actual = rendered();
      if (
        Object.entries(expected).every(([name, text]) => actual[name] === text)
      ) {
        resolveSmoke();
      }
    };
    observer = new window.MutationObserver(check);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    timer = setTimeout(
      () =>
        rejectSmoke(
          new Error(`Unexpected smoke output: ${JSON.stringify(rendered())}`),
        ),
      5000,
    );
    check();
  });
  process.stdout.write(
    'Invoice Schedule rendered using the host cache; Payroll Onboarding was tree-shaken.\n',
  );
} finally {
  clearTimeout(timer);
  observer?.disconnect();
  server.close();
  window.close();
}
