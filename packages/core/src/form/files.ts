import { resolveGroupArrayFields } from './fieldHelpers';
import type { GroupArrayFields } from './fieldHelpers';
import { isFieldLocked } from './form';
import type { FileConverter } from './form';
import { getIn, setIn } from './path';
import type { Path } from './path';
import type { JSFFields, UploadedFileReference } from '../types';

type SelectedFile = { name: string };

function isFileCollection(value: unknown): value is Iterable<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    Symbol.iterator in value &&
    typeof value[Symbol.iterator] === 'function'
  );
}

function asFileArray(selection: unknown): unknown[] {
  return Array.isArray(selection)
    ? selection
    : isFileCollection(selection)
      ? Array.from(selection)
      : [selection];
}

export function normalizeFileSelections(
  values: Record<string, unknown>,
  fields: JSFFields,
): Record<string, unknown> {
  let normalized = values;

  function visit(fields: JSFFields, prefix: Path) {
    for (const field of fields) {
      if (
        field.type === 'fieldset' &&
        field.valueGroupingDisabled &&
        Array.isArray(field.fields)
      ) {
        visit(field.fields, prefix);
        continue;
      }
      if (typeof field.name !== 'string') {
        continue;
      }
      const path = [...prefix, field.name];
      if (field.type === 'fieldset' && Array.isArray(field.fields)) {
        visit(field.fields, path);
      } else if (field.type === 'group-array') {
        const rows = getIn(values, path);
        if (Array.isArray(rows)) {
          const children = resolveGroupArrayFields(
            field.fields as GroupArrayFields<
              JSFFields[number] & { name?: string }
            >,
          );
          for (let index = 0; index < rows.length; index++) {
            visit(children, [...path, index]);
          }
        }
      } else if (field.type === 'file') {
        const selection = getIn(values, path);
        if (selection && !Array.isArray(selection)) {
          normalized = setIn(normalized, path, asFileArray(selection));
        }
      }
    }
  }

  visit(fields, []);
  return normalized;
}

export async function convertLockedFileDefaults(
  values: Record<string, unknown>,
  fields: JSFFields,
  convertFiles: FileConverter,
): Promise<Record<string, unknown>> {
  let converted = values;

  async function visit(
    currentFields: JSFFields,
    prefix: Path,
    ancestorLockedDefault = false,
  ) {
    for (const field of currentFields) {
      if (
        field.type === 'fieldset' &&
        field.valueGroupingDisabled &&
        Array.isArray(field.fields)
      ) {
        await visit(field.fields, prefix, ancestorLockedDefault);
        continue;
      }
      if (typeof field.name !== 'string') {
        continue;
      }
      const path = [...prefix, field.name];
      const lockedDefault =
        ancestorLockedDefault ||
        (isFieldLocked(field) && field.default !== undefined);
      if (field.type === 'fieldset' && Array.isArray(field.fields)) {
        if (getIn(converted, path) !== undefined) {
          await visit(field.fields, path, ancestorLockedDefault);
        }
      } else if (field.type === 'group-array') {
        const rows = getIn(converted, path);
        if (Array.isArray(rows)) {
          const children = resolveGroupArrayFields(
            field.fields as GroupArrayFields<
              JSFFields[number] & { name?: string }
            >,
          );
          for (let index = 0; index < rows.length; index++) {
            await visit(children, [...path, index], lockedDefault);
          }
        }
      } else if (field.type === 'file' && lockedDefault) {
        const selection = getIn(converted, path);
        if (selection != null) {
          converted = setIn(
            converted,
            path,
            await convertFiles(asFileArray(selection)),
          );
        }
      }
    }
  }

  await visit(fields, []);
  return converted;
}

function isUploadedReference(value: unknown): value is UploadedFileReference {
  return (
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    typeof value.name === 'string' &&
    'id' in value &&
    typeof value.id === 'string'
  );
}

function base64Content(result: string): string {
  if (!result.startsWith('data:')) {
    return result;
  }
  const prefix = /^data:[^,]*;base64,/.exec(result);
  if (!prefix) {
    throw new Error('Could not read selected file.');
  }
  return result.slice(prefix[0].length);
}

export function createFileConverter<T extends SelectedFile>(
  isSelectedFile: (value: unknown) => value is T,
  readFile: (file: T) => Promise<string>,
) {
  return (selection: unknown) =>
    Promise.all(
      asFileArray(selection).map(async (file) => {
        if (isSelectedFile(file)) {
          return {
            name: file.name,
            content: base64Content(await readFile(file)),
          };
        }
        if (isUploadedReference(file)) {
          return { name: file.name, id: file.id };
        }
        throw new Error(
          'Expected a selected file or an uploaded file reference.',
        );
      }),
    );
}
