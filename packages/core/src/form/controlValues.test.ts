import {
  blankRowControlValues,
  initialFormControlValues,
  initialPickerControlValue,
  toFormEngineValues,
} from './controlValues';
import { createFormEngine } from './formEngine';

it('normalizes a blank multi-select control without changing a single select', () => {
  expect(
    initialPickerControlValue({ type: 'multi-select', multiple: true }, ''),
  ).toEqual([]);
  expect(
    initialPickerControlValue({ type: 'select', multiple: false }, ''),
  ).toBeUndefined();
});

const picker = {
  type: 'array',
  items: { type: 'string', enum: ['red', 'blue'] },
  'x-jsf-presentation': {
    inputType: 'countries',
    options: [
      { label: 'Red', value: 'red' },
      { label: 'Blue', value: 'blue' },
    ],
  },
};

it('omits untouched empty pickers but preserves explicitly cleared and populated selections', async () => {
  const form = createFormEngine().sync({
    type: 'object',
    'x-rmt-meta': { jsfVersion: '1' },
    properties: { untouched: picker, cleared: picker, filled: picker },
  });
  if (!form) {
    throw new Error('Missing form');
  }
  const initial = form.initialValues({});
  const [first] = form.nodes;
  const empty = initialPickerControlValue(
    first.meta(initial),
    initial.untouched,
  );
  expect(empty).toEqual([]);

  const controlValues = { untouched: empty, cleared: [], filled: ['blue'] };
  const engineValues = toFormEngineValues(form.nodes, controlValues);
  expect(await form.parse(engineValues)).toEqual({
    cleared: [],
    filled: ['blue'],
  });
  expect(controlValues.untouched).toEqual([]);
});

it('distinguishes synthesized row picker blanks from supplied empty selections', async () => {
  const form = createFormEngine().sync({
    type: 'object',
    'x-rmt-meta': { jsfVersion: '1' },
    properties: {
      items: {
        type: 'array',
        'x-jsf-presentation': { inputType: 'group-array' },
        items: {
          type: 'object',
          properties: {
            colors: {
              ...picker,
              'x-jsf-presentation': { inputType: 'select', multiple: true },
            },
          },
        },
      },
    },
  });
  const config = form?.nodes[0]?.array;
  if (!form || !config) {
    throw new Error('Missing group array');
  }

  const supplied = { items: [{}, { colors: [] }] };
  const initial = initialFormControlValues(
    form.nodes,
    form.initialValues(supplied),
    supplied,
  );
  expect(initial).toEqual({ items: [{ colors: '' }, { colors: [] }] });

  const added = blankRowControlValues(config);
  const colors = initialPickerControlValue(
    config.itemFields[0].meta(added),
    added.colors,
  );
  expect(colors).toEqual([]);
  expect(
    await form.parse(
      toFormEngineValues(form.nodes, { items: [{ colors }, { colors: [] }] }),
    ),
  ).toEqual({ items: [{}, { colors: [] }] });
});
