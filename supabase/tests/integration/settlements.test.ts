import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  anonClient, cleanup, completeProfile, createEvent, createUser, eventArgs, KYIV, ok, RIVNE, sql, type TestUser,
} from './helpers';

// Потрібен імпортований довідник: npm run db:settlements.
const anon = anonClient();
const search = async (p_query: string, p_limit?: number) =>
  ok(await anon.rpc('search_settlements', { p_query, ...(p_limit ? { p_limit } : {}) }))!;

let member: TestUser;
let village: string;
beforeAll(async () => {
  member = await createUser();
  village = (await search('Рівне')).find((s) => s.type === 'village')!.id;
});
afterAll(cleanup);

describe('пошук у довіднику', () => {
  it('точна назва й запущене місто — першими; однойменні села не зливаються', async () => {
    const rows = await search('Рівне');
    expect(rows[0]).toMatchObject({ id: RIVNE, type: 'city', is_launched: true });
    expect(rows.filter((s) => s.name === 'Рівне').length).toBeGreaterThan(5);
    expect(new Set(rows.map((s) => s.id)).size).toBe(rows.length);
  });

  it('друкарська помилка, апостроф, частина назви й уточнення областю', async () => {
    expect((await search('Рівввне'))[0]?.id).toBe(RIVNE);
    expect((await search('кам\'янець-поділ'))[0]?.name).toBe('Кам’янець-Подільський');
    expect((await search('  КАМ`ЯНЕЦЬ-ПОДІЛ '))[0]?.name).toBe('Кам’янець-Подільський');
    expect((await search('франківськ'))[0]?.name).toBe('Івано-Франківськ');
    const inOdesa = await search('Іванівка, одеськ');
    expect(inOdesa.length).toBeGreaterThan(0);
    expect(inOdesa.every((s) => s.region_name === 'Одеська область')).toBe(true);
  });

  it('порожній, один знак і символи шаблону нічого не повертають; кількість обмежена', async () => {
    for (const query of ['', ' ', 'р', '%%', '__']) expect(await search(query)).toEqual([]);
    expect(await search('ів', 1000)).toHaveLength(16);
  });

  it('нечинний запис зникає з пошуку', async () => {
    sql(`update public.settlements set is_active=false where id='${village}'`);
    try {
      expect((await search('Рівне')).map((s) => s.id)).not.toContain(village);
      expect((await completeProfile(member.client)).error).toBeNull();
      const chosen = await member.client.rpc('complete_profile', {
        p_display_name: 'Тест', p_settlement_id: village, p_terms_version: 'v1-draft', p_privacy_version: 'v1-draft',
      });
      expect(chosen.error?.message).toBe('INVALID_SETTLEMENT');
    } finally {
      sql(`update public.settlements set is_active=true where id='${village}'`);
    }
  });
});

describe('захист довідника й підміни id', () => {
  it('лише читання: ні гість, ні учасник не може змінити довідник', async () => {
    for (const client of [anon, member.client]) {
      expect((await client.from('settlements').update({ is_launched: true }).eq('id', KYIV)).error?.code).toBe('42501');
      expect((await client.from('settlements').delete().eq('id', KYIV)).error?.code).toBe('42501');
    }
    expect(sql(`select is_launched from public.settlements where id='${KYIV}'`)).toBe('f');
  });

  it('профіль приймає незапущений населений пункт, але не вигаданий код', async () => {
    const save = async (p_settlement_id: string) =>
      (await member.client.rpc('complete_profile', { p_display_name: 'Тест', p_settlement_id, p_terms_version: 'v1-draft', p_privacy_version: 'v1-draft' })).error?.message;
    expect(await save(village)).toBeUndefined();
    expect(await save('UA00000000000000000')).toBe('INVALID_SETTLEMENT');
    expect(await save('Рівне')).toBe('INVALID_SETTLEMENT');
    expect(await save(RIVNE)).toBeUndefined();
  });

  it('створити, перенести чи опублікувати зустріч у незапущеному пункті неможливо', async () => {
    for (const p_settlement_id of [village, KYIV]) {
      expect((await member.client.rpc('create_event', eventArgs({ p_settlement_id }))).error?.message).toBe('INVALID_SETTLEMENT');
    }
    const draft = await createEvent(member, {}, false);
    const moved = await member.client.rpc('update_event', { p_event_id: draft, ...eventArgs({ p_settlement_id: KYIV }) });
    expect(moved.error?.message).toBe('INVALID_SETTLEMENT');
    // Навіть якщо чернетка опинилась там в обхід RPC, публікацію сервер зупинить.
    sql(`update public.events set settlement_id='${KYIV}' where id='${draft}'`);
    expect((await member.client.rpc('publish_event', { p_event_id: draft })).error?.message).toBe('EVENT_NOT_AVAILABLE');
  });
});

describe('тимчасово окуповані', () => {
  const MARIUPOL = "select id from public.settlements where name='Маріуполь' and type='city'";

  it('їх немає в пошуку, а профіль сервер не приймає', async () => {
    const id = sql(MARIUPOL);
    expect((await search('Маріуполь')).map((s) => s.id)).not.toContain(id);
    expect((await search('Сімферополь, Крим')).length).toBe(0);
    const saved = await member.client.rpc('complete_profile', {
      p_display_name: 'Тест', p_settlement_id: id, p_terms_version: 'v1-draft', p_privacy_version: 'v1-draft',
    });
    expect(saved.error?.message).toBe('INVALID_SETTLEMENT');
    expect((await member.client.rpc('create_event', eventArgs({ p_settlement_id: id }))).error?.message).toBe('INVALID_SETTLEMENT');
  });

  it('прифронтові, але не окуповані міста лишаються', async () => {
    for (const name of ['Херсон', 'Запоріжжя', 'Краматорськ', 'Харків']) {
      expect((await search(name))[0]).toMatchObject({ name, type: 'city' });
    }
  });
});
