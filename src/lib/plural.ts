const rules = new Intl.PluralRules('uk-UA');

/** plural(2, ['подія', 'події', 'подій']) → «події» */
export function plural(count: number, [one, few, many]: [string, string, string]): string {
  const rule = rules.select(count);
  return rule === 'one' ? one : rule === 'few' ? few : many;
}
