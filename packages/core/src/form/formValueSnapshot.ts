function isRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function snapshotFormValue(
  value: unknown,
): (current: unknown) => boolean {
  if (Array.isArray(value)) {
    const items = Array.from(value, snapshotFormValue);
    return (current) =>
      Array.isArray(current) &&
      current.length === items.length &&
      items.every((matches, index) => matches(current[index]));
  }
  if (isRecord(value)) {
    const entries = Object.entries(value).map(
      ([key, item]) => [key, snapshotFormValue(item)] as const,
    );
    return (current) =>
      isRecord(current) &&
      Object.keys(current).length === entries.length &&
      entries.every(
        ([key, matches]) =>
          Object.prototype.hasOwnProperty.call(current, key) &&
          matches(current[key]),
      );
  }
  return (current) => Object.is(value, current);
}
