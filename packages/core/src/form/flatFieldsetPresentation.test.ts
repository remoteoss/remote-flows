import { createFormEngine } from './formEngine';
import { planFlatFieldsets } from './flatFieldsetPresentation';
import {
  flatFieldsetExpectedPayload,
  flatFieldsetInitialValues,
  flatFieldsetSchema,
} from './scenarios/flatFieldsetScenario';

it('keeps declared member order and appends groups without owned fields', () => {
  const first = { name: 'first' };
  const second = { name: 'second' };
  const standalone = { name: 'standalone' };
  const fields = planFlatFieldsets([first, standalone, second], {
    reordered: { title: 'Reordered', propertiesByName: ['second', 'first'] },
    claimed: { title: 'Already claimed', propertiesByName: ['second'] },
    notice: { title: 'Notice', description: 'Read this', propertiesByName: [] },
  });

  expect(
    fields.map((field) => [
      field.name,
      'fields' in field ? field.fields : undefined,
    ]),
  ).toEqual([
    ['standalone', undefined],
    ['reordered', [second, first]],
    ['claimed', []],
    ['notice', []],
  ]);
});

it('plans ordered wrappers while settling and validating their members at flat paths', async () => {
  const engine = createFormEngine();
  const form = engine.sync(flatFieldsetSchema, flatFieldsetInitialValues);

  expect(
    form?.nodes.map(({ name, kind, children }) => [
      name,
      kind,
      children.map((child) => child.name),
    ]),
  ).toEqual([
    ['show_note', 'control', []],
    ['details', 'control', []],
    ['fieldset-flat:details', 'control', []],
    ['details', 'fieldset-flat', ['note', 'currency']],
    ['other_details', 'fieldset-flat', ['other']],
    ['extra_details', 'fieldset-flat', ['extra_note', 'locale']],
  ]);

  const hidden = await engine.settle(flatFieldsetInitialValues);
  expect(hidden?.fields['fieldset-flat:details'].meta.type).toBe('text');
  expect(hidden?.flatFieldsets?.details.meta.type).toBe('fieldset-flat');
  expect(hidden?.flatFieldsets?.details.visible).toBe(true);
  expect(hidden?.flatFieldsets?.extra_details.visible).toBe(false);
  expect(hidden?.fields.note.visible).toBe(false);
  expect(hidden?.fields.currency.visible).toBe(false);

  const invalid = await engine.settle({
    ...flatFieldsetInitialValues,
    show_note: 'yes',
  });
  expect(Object.keys(invalid?.errors ?? {})).toEqual(['note']);
  expect(invalid?.fields.note.visible).toBe(true);
  expect(invalid?.flatFieldsets?.extra_details.visible).toBe(true);
  expect(invalid?.fields.currency.meta.type).toBe('forced-value');
  expect(invalid?.forcedPaths).toEqual([['currency'], ['locale']]);

  const valid = await engine.settle({
    ...flatFieldsetExpectedPayload,
    currency: 'USD',
  });
  expect(valid?.errors).toEqual({});
  expect(valid && (await valid.parse(valid.values))).toEqual(
    flatFieldsetExpectedPayload,
  );
});
