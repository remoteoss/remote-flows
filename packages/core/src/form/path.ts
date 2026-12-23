export type Path = readonly (string | number)[];

export function getIn(source: unknown, path: Path): unknown {
  return path.reduce<unknown>(
    (current, key) =>
      current !== null && typeof current === 'object'
        ? (current as Record<string | number, unknown>)[key]
        : undefined,
    source,
  );
}

function setAtIndex(
  current: unknown,
  path: Path,
  index: number,
  value: unknown,
): unknown {
  if (index >= path.length) {
    return value;
  }
  const segment = path[index];
  if (typeof segment === 'number') {
    const list = Array.isArray(current) ? [...current] : [];
    list[segment] = setAtIndex(list[segment], path, index + 1, value);
    return list;
  }
  const record =
    current !== null && typeof current === 'object' && !Array.isArray(current)
      ? { ...(current as Record<string, unknown>) }
      : {};
  record[segment] = setAtIndex(record[segment], path, index + 1, value);
  return record;
}

export function setIn(
  source: Record<string, unknown>,
  path: Path,
  value: unknown,
): Record<string, unknown> {
  if (path.length === 0) {
    return source;
  }
  return setAtIndex(source, path, 0, value) as Record<string, unknown>;
}
