import { createFormEngine } from '../formEngine';
import type { FormValidation } from '../formEngine';
import { FORM_SCENARIOS } from './formScenarios';

describe('form scenarios on the core form engine', () => {
  it.each(FORM_SCENARIOS)(
    '$name',
    async ({ schema, initialValues, changes, expected }) => {
      const engine = createFormEngine();
      const form = engine.sync(schema, initialValues);
      if (!form) {
        throw new Error('The scenario schema built no form');
      }

      let values = form.initialValues(initialValues ?? {});
      let validation: FormValidation | null = null;
      for (const change of changes) {
        values = { ...values, [change.field]: change.value };
        validation = await engine.validate(values);
      }

      expect(
        form.nodes
          .filter((node) => node.isVisible(values))
          .map((node) => node.name),
      ).toEqual(expected.visibleFields);
      expect(Object.keys(validation?.errors ?? {})).toEqual(
        expected.errorFields,
      );
      expect(await form.parse(values)).toEqual(expected.parsed);
    },
  );
});
