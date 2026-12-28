import { afterAll, describe, expect, it } from 'vitest';
import {
  anonClient, cleanup, coverPath, createEvent, createUser, eventArgs, eventRow, fileExists, ok, sql, upload, userFiles,
  type TestUser,
} from './helpers';

afterAll(async () => {
  await cleanup();
  sql('delete from public.reports where reporter_id is null');
});

const remove = async (user: TestUser) => {
  const result = await user.client.functions.invoke('delete-account', { method: 'POST' });
  return result.error ? (result.error as { context: Response }).context.status : 200;
};
const exists = (user: TestUser) => sql(`select count(*) from auth.users where id='${user.id}'`) === '1';
const report = async (by: TestUser, eventId: string) =>
  ok(await by.client.rpc('report_event', { p_event_id: eventId, p_reason: 'unsafe', p_details: 'Подробиці' })) as string;
const reportRow = (id: string) =>
  JSON.parse(sql(`select row_to_json(r) from public.reports r where id='${id}'`)) as {
    reporter_id: string | null; event_id: string | null; event_title: string | null; expires_at: string | null;
  };

describe('видалення акаунта', () => {
  it('гість і застарілий вхід нічого не видаляють', async () => {
    const anonymous = await anonClient().functions.invoke('delete-account', { method: 'POST' });
    expect((anonymous.error as { context: Response }).context.status).toBe(401);

    const user = await createUser();
    sql(`update auth.mfa_amr_claims set created_at=now()-interval '1 hour', updated_at=now()-interval '1 hour'
      where session_id in (select id from auth.sessions where user_id='${user.id}')`);
    ok(await user.client.auth.refreshSession());
    expect(await remove(user)).toBe(403);
    expect(exists(user)).toBe(true);
  });

  it('пряме видалення даних через API заборонене, чужий id у запиті ігнорується', async () => {
    const [a, b] = await Promise.all([createUser(), createUser()]);
    for (const client of [anonClient(), a.client]) {
      expect((await client.rpc('delete_account_data', { p_user: b.id })).error?.code).toBe('42501');
    }
    await a.client.functions.invoke('delete-account', { method: 'POST', body: { user_id: b.id, p_user: b.id } });
    expect(exists(b)).toBe(true);
    expect(exists(a)).toBe(false);
  });

  it('організатор із записаними людьми спершу скасовує; потім зникають дані й фото, скарга лишається', async () => {
    const [owner, member] = await Promise.all([createUser(), createUser()]);
    const id = await createEvent(owner, {}, false);
    const path = coverPath(owner, id);
    ok(await upload(owner, path));
    ok(await owner.client.rpc('set_event_cover', { p_event_id: id, p_path: path }));
    ok(await owner.client.rpc('publish_event', { p_event_id: id }));
    ok(await member.client.rpc('join_event', { p_event_id: id }));
    const complaint = await report(member, id);

    expect(await remove(owner)).toBe(409);
    expect(exists(owner)).toBe(true);
    expect(fileExists(path)).toBe(true);
    expect(eventRow(id)).not.toBeNull();

    ok(await owner.client.rpc('cancel_event', { p_event_id: id }));
    expect(await remove(owner)).toBe(200);
    expect(exists(owner)).toBe(false);
    expect(eventRow(id)).toBeNull();
    expect(userFiles(owner.id)).toEqual([]);
    expect(sql(`select count(*) from public.profiles where id='${owner.id}'`)).toBe('0');
    expect(sql(`select count(*) from public.profile_consents where user_id='${owner.id}'`)).toBe('0');

    const kept = reportRow(complaint);
    expect(kept).toMatchObject({ reporter_id: null, event_id: null, event_title: 'Тестова зустріч' });
    const months = (Date.parse(kept.expires_at!) - Date.now()) / 86_400_000 / 30;
    expect(months).toBeGreaterThan(5.5);
    expect(months).toBeLessThan(6.5);
    // Прострочене прибирає щоденне завдання.
    sql(`update public.reports set expires_at=now()-interval '1 day' where id='${complaint}'; select private.purge_expired_reports()`);
    expect(sql(`select count(*) from public.reports where id='${complaint}'`)).toBe('0');
  });

  it('учасник: звільняє місце, а його скарга лишається без імені', async () => {
    const [owner, member] = await Promise.all([createUser(), createUser()]);
    const id = await createEvent(owner);
    ok(await member.client.rpc('join_event', { p_event_id: id }));
    const complaint = await report(member, id);
    expect(await remove(member)).toBe(200);
    expect(eventRow(id)?.participant_count).toBe(1);
    expect(reportRow(complaint)).toMatchObject({ reporter_id: null, event_id: id });
  });
});

describe('модерація та ліміти', () => {
  it('приховану зустріч не бачать інші; API не має доступу до модерації', async () => {
    const [owner, member] = await Promise.all([createUser(), createUser()]);
    const id = await createEvent(owner);
    const complaint = await report(member, id);
    expect(sql(`select count(*) from private.moderation_queue where report_id='${complaint}'`)).toBe('1');
    for (const role of ['anon', 'authenticated']) {
      expect(sql(`select has_function_privilege('${role}','private.hide_event(uuid)','execute') or has_table_privilege('${role}','private.moderation_queue','select')`)).toBe('f');
    }

    sql(`select private.hide_event('${id}')`);
    for (const client of [anonClient(), member.client]) {
      expect(ok(await client.from('events').select('id').eq('id', id))).toEqual([]);
    }
    expect((await member.client.rpc('join_event', { p_event_id: id })).error?.message).toBe('EVENT_NOT_AVAILABLE');
    expect((await owner.client.rpc('publish_event', { p_event_id: id })).error?.message).toBe('EVENT_NOT_AVAILABLE');
    expect(sql(`select status from public.reports where id='${complaint}'`)).toBe('resolved');
    sql(`select private.restore_event('${id}')`);
    expect(ok(await anonClient().from('events').select('id').eq('id', id))).toHaveLength(1);
  });

  it('добовий ліміт зустрічей тримається і при одночасних запитах', async () => {
    const user = await createUser();
    sql("update private.limits set per_day=3 where action='events'");
    try {
      const results = await Promise.all(Array.from({ length: 6 }, () => user.client.rpc('create_event', eventArgs())));
      expect(results.filter((r) => !r.error)).toHaveLength(3);
      expect(results.find((r) => r.error)?.error?.message).toBe('TOO_MANY');
    } finally {
      sql("update private.limits set per_day=1000 where action='events'");
    }
  });

  it('ліміт скарг', async () => {
    const [owner, member] = await Promise.all([createUser(), createUser()]);
    const [first, second] = [await createEvent(owner), await createEvent(owner)];
    sql("update private.limits set per_day=1 where action='reports'");
    try {
      await report(member, first);
      expect((await member.client.rpc('report_event', { p_event_id: second, p_reason: 'spam' })).error?.message).toBe('TOO_MANY');
    } finally {
      sql("update private.limits set per_day=1000 where action='reports'");
      sql(`delete from public.reports where reporter_id='${member.id}'`);
    }
  });
});

describe('фото іншого власника', () => {
  it('чужий файл не прочитати списком, не видалити й не перезаписати', async () => {
    const [a, b] = await Promise.all([createUser(), createUser()]);
    const id = await createEvent(a, {}, false);
    const path = coverPath(a, id);
    ok(await upload(a, path));
    expect(ok(await b.client.storage.from('event-covers').list(`${a.id}/${id}`))).toEqual([]);
    await b.client.storage.from('event-covers').remove([path]);
    expect(fileExists(path)).toBe(true);
    expect((await upload(b, path)).error).not.toBeNull();
  });
});
