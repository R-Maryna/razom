import { sql } from './helpers';

/** Тести створюють багато зустрічей від однієї людини: добовий ліміт піднімаємо лише на час прогону. */
export default function setup() {
  const before = sql("select string_agg(action || '=' || per_day, ',') from private.limits");
  sql('update private.limits set per_day=1000');
  return () => {
    for (const pair of before.split(',')) {
      const [action, value] = pair.split('=');
      sql(`update private.limits set per_day=${Number(value)} where action='${action}'`);
    }
  };
}
