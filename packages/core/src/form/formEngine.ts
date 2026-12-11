import { toFieldNodes } from './fieldTree';
import type { FieldNode } from './fieldTree';
import { getInitialValues, parseJSFToValidate } from './form';
import type { HeadlessFormOptions } from './headlessForm';
import { createHeadlessFormController } from './headlessFormController';

type Values = Record<string, unknown>;
type Schema = Record<string, unknown>;
type JsfFields = Parameters<typeof getInitialValues>[0];
type FormErrors = Record<string, unknown>;

export type SyncedForm = {
  nodes: FieldNode[];
  initialValues: (defaults: Values) => Values;
  parse: (values: Values) => Promise<Values>;
};

export type FormValidation = {
  errors: FormErrors;
  isCurrent: boolean;
  parse: (values: Values) => Promise<Values>;
};

export type FormEngine = {
  sync: (
    schema: Schema | undefined,
    initialValues?: Values,
  ) => SyncedForm | null;
  validate: (values: Values) => Promise<FormValidation | null>;
};

const parseWith = (fields: JsfFields) => (values: Values) =>
  parseJSFToValidate(values, fields, {
    convertFiles: async (files) => files,
  });

export function createFormEngine(options?: HeadlessFormOptions): FormEngine {
  const controller = createHeadlessFormController();

  return {
    sync: (schema, initialValues) => {
      const form = controller.sync({ schema, initialValues, options });
      if (!form) {
        return null;
      }
      const fields = form.fields as unknown as JsfFields;
      return {
        nodes: toFieldNodes(
          () =>
            form.fields as unknown as ReturnType<
              Parameters<typeof toFieldNodes>[0]
            >,
        ),
        initialValues: (defaults) => getInitialValues(fields, defaults),
        parse: parseWith(fields),
      };
    },
    validate: async (values) => {
      const outcome = await controller.validate(values);
      if (!outcome) {
        return null;
      }
      const result = outcome.result as { formErrors?: FormErrors };
      return {
        errors: result.formErrors ?? {},
        isCurrent: outcome.isCurrent,
        parse: outcome.parse,
      };
    },
  };
}
