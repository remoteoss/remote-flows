import {
  getBlankRowValues,
  getInitialValues,
} from '@remoteoss/remote-flows-core';
import { createHeadlessForm } from '@/src/common/createHeadlessForm';
import { $TSFixMe } from '@/src/types/remoteFlows';
import { groupArraySchema as schema } from './fixtures';

const buildFields = (
  values: Record<string, unknown> = {},
  schemaToBuild: Record<string, unknown> = schema,
) => createHeadlessForm(schemaToBuild as $TSFixMe, values).fields as $TSFixMe[];

const jsfV0GroupArraySchema = {
  ...schema,
  'x-rmt-meta': { jsfOldVersion: true },
};

describe('group-array values', () => {
  describe('getInitialValues', () => {
    it('seeds as many blank rows as the minimum asks for', () => {
      expect(getInitialValues(buildFields(), {})).toEqual({
        items: [{ description: '', amount: '' }],
      });
    });

    it('turns saved rows into form values, converting money from cents', () => {
      const saved = {
        items: [
          { description: 'Design work', amount: 250000 },
          { description: 'Hosting', amount: 7550 },
        ],
      };

      expect(getInitialValues(buildFields(saved), saved)).toEqual({
        items: [
          { description: 'Design work', amount: 2500 },
          { description: 'Hosting', amount: 75.5 },
        ],
      });
    });

    it('turns saved rows into form values when jsf v0 returns fields as a function', () => {
      const saved = {
        items: [
          { description: 'Design work', amount: 250000 },
          { description: 'Hosting', amount: 7550 },
        ],
      };

      expect(
        getInitialValues(buildFields(saved, jsfV0GroupArraySchema), saved),
      ).toEqual({
        items: [
          { description: 'Design work', amount: 2500 },
          { description: 'Hosting', amount: 75.5 },
        ],
      });
    });

    it('seeds blank rows when fields is a function and minItems is set', () => {
      const group = {
        name: 'items',
        type: 'group-array',
        minItems: 1,
        fields: () => [
          { name: 'items.description', nameKey: 'description', type: 'text' },
          { name: 'tags', type: 'select', multiple: true },
        ],
      };

      expect(getInitialValues([group] as $TSFixMe, {})).toEqual({
        items: [{ description: '', tags: [] }],
      });
    });
  });

  describe('multiple selects', () => {
    const tagsField = {
      name: 'tags',
      type: 'select',
      multiple: true,
    };

    it('seeds an empty array, not a string, in a blank row', () => {
      expect(
        getBlankRowValues([tagsField, { name: 'note', type: 'text' }]),
      ).toEqual({ tags: [], note: '' });
    });

    it('seeds an empty array for rows created from the minimum', () => {
      const group = {
        name: 'items',
        type: 'group-array',
        minItems: 1,
        fields: [tagsField],
      };

      expect(getInitialValues([group] as $TSFixMe, {})).toEqual({
        items: [{ tags: [] }],
      });
    });
  });
});
