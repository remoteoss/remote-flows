import {
  blankRowControlValues,
  createFormEngine,
  initialFormControlValues,
  initialPickerControlValue,
  pickerControlValue,
  syncInitialControlValues,
  syncInitialDisplayValues,
  toFormEngineValues,
} from '../index';

it('normalizes a blank multi-select control without changing a single select', () => {
  expect(
    pickerControlValue({ type: 'multi-select', multiple: true }, ''),
  ).toEqual({ selected: [], unset: true });
  expect(
    pickerControlValue({ type: 'multi-select', multiple: true }, []),
  ).toEqual({ selected: [], unset: false });
  expect(
    pickerControlValue({ type: 'select', multiple: false }, ''),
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

it('omits the legacy untouched picker but preserves explicit clears and selections', async () => {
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
  const untouched = initialPickerControlValue(
    first.meta(initial),
    initial.untouched,
  );
  expect(untouched).toEqual([]);

  const controlValues = { untouched, cleared: [], filled: ['blue'] };
  expect(
    await form.parse(toFormEngineValues(form.nodes, controlValues)),
  ).toEqual({
    cleared: [],
    filled: ['blue'],
  });
  expect(controlValues.untouched).toEqual([]);
});

it('normalizes legacy picker blanks only inside group-array rows', async () => {
  const form = createFormEngine().sync({
    type: 'object',
    'x-rmt-meta': { jsfVersion: '1' },
    properties: {
      colors: picker,
      items: {
        type: 'array',
        'x-jsf-presentation': { inputType: 'group-array' },
        items: { type: 'object', properties: { colors: picker } },
      },
    },
  });
  const config = form?.nodes.find(({ name }) => name === 'items')?.array;
  if (!form || !config) {
    throw new Error('Missing group array');
  }

  const values = { colors: [], items: [{ colors: [] }, { colors: [] }] };
  const supplied = { items: [{}, { colors: [] }] };
  expect(initialFormControlValues(form.nodes, values, supplied)).toEqual({
    colors: [],
    items: [{ colors: '' }, { colors: [] }],
  });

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

it('distinguishes blank row pickers from saved, partner, and draft empty selections', async () => {
  const schema = {
    type: 'object',
    'x-rmt-meta': { jsfVersion: '1' },
    properties: {
      items: {
        type: 'array',
        minItems: 1,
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
  };
  const engine = createFormEngine();
  expect(syncInitialDisplayValues(engine, schema, {}, {})?.values).toEqual({
    items: [{ colors: [] }],
  });
  const blank = syncInitialControlValues(engine, schema, {}, {});
  const config = blank?.nodes[0]?.array;
  if (!blank || !config) {
    throw new Error('Missing group array');
  }
  expect(blank.values).toEqual({ items: [{ colors: '' }] });
  expect(blankRowControlValues(config)).toEqual({ colors: '' });

  const selections = { items: [{}, { colors: [] }] };
  const other = { items: [{ colors: ['blue'] }] };
  const candidates = [
    syncInitialControlValues(engine, schema, selections, { partner: other }),
    syncInitialControlValues(engine, schema, {}, { partner: selections }),
    syncInitialControlValues(engine, schema, other, { draft: selections }),
  ];
  for (const form of candidates) {
    if (!form) {
      throw new Error('Missing form');
    }
    expect(form.values).toEqual({ items: [{ colors: '' }, { colors: [] }] });
    expect(await form.parse(form.values)).toEqual({
      items: [{}, { colors: [] }],
    });
  }
});
