import { createFormEngine } from '../formEngine';
import type { FormValidation } from '../formEngine';
import type { FieldNode } from '../fieldTree';
import { FORM_SCENARIO_ENGINES, FORM_SCENARIOS } from './formScenarios';

function flattenFieldsets(nodes: FieldNode[]): FieldNode[] {
  return nodes.flatMap((node) =>
    node.kind === 'fieldset-flat' ? flattenFieldsets(node.children) : [node],
  );
}

describe.each(FORM_SCENARIO_ENGINES)(
  'form scenarios on the core form engine with $engine',
  ({ meta }) => {
    it.each(FORM_SCENARIOS)(
      '$name',
      async ({ schema, initialValues, changes, expected }) => {
        const engine = createFormEngine();
        const form = engine.sync(
          meta ? { ...schema, 'x-rmt-meta': meta } : schema,
          initialValues,
        );
        if (!form) {
          throw new Error('The scenario schema built no form');
        }

        let values = form.initialValues(initialValues ?? {});
        if (expected.initialFormValues) {
          expect(values).toEqual(expected.initialFormValues);
        }
        let validation: FormValidation | null = await engine.validate(values);
        for (const change of changes) {
          values = { ...values, [change.field]: change.value };
          validation = await engine.validate(values);
        }

        const fields = flattenFieldsets(form.nodes);
        for (const [name, presentation] of Object.entries(
          expected.fieldPresentation ?? {},
        )) {
          expect(
            fields.find((field) => field.name === name)?.meta(values),
          ).toMatchObject(presentation);
        }
        expect(
          fields
            .filter(
              (node) =>
                node.isVisible(values) && node.meta(values).type !== 'hidden',
            )
            .map((node) => node.name),
        ).toEqual(expected.visibleFields);
        expect(Object.keys(validation?.errors ?? {})).toEqual(
          expected.errorFields,
        );
        expect(await form.parse(values)).toEqual(expected.parsed);
        const hiddenFields = fields
          .filter(
            (node) =>
              node.kind === 'control' && node.meta(values).type === 'hidden',
          )
          .map((node): [string, unknown] => [
            node.name,
            node.lockedDefault(values),
          ])
          .sort(([left], [right]) => left.localeCompare(right));
        expect(hiddenFields).toEqual(
          Object.entries(expected.hiddenFields ?? {}).sort(([left], [right]) =>
            left.localeCompare(right),
          ),
        );
      },
    );
  },
);
