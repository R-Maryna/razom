import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  anonClient, cleanup, completeProfile, createEvent, createUser, eventArgs, eventRow, future, KYIV, ok, sql, type TestUser,
} from './helpers';

let a: TestUser, b: TestUser, c: TestUser;
let published: string, draft: string;

beforeAll(async () => {
  [a, b, c] = await Promise.all([createUser({ name: 'Анна' }), createUser({ name: 'Богдан' }), createUser({ name: 'Віра' })]);
  published = await createEvent(a);
  draft = await createEvent(a, {}, false);
});
afterAll(cleanup);

describe('анонім', () => {
  const anon = anonClient();

  it('бачить опубліковані, але не чернетки', async () => {
    const rows = ok(await anon.from('events').select('id').in('id', [published, draft]));
    expect(rows).toEqual([{ id: published }]);
  });

  it.each(['event_participants', 'reports', 'profile_consents', 'bookmarks', 'blocked_users'] as const)(
    'не читає %s',
    async (table) => {
      expect((await anon.from(table).select('*')).error?.code).toBe('42501');
    },
  );

  it('не викликає жодної mutation RPC', async () => {
    const id = published;
    const calls = [
      completeProfile(anon),
      anon.rpc('create_event', eventArgs()),
      anon.rpc('update_event', { p_event_id: id, ...eventArgs() }),
      anon.rpc('set_event_cover', { p_event_id: id, p_path: null as unknown as string }),
      anon.rpc('publish_event', { p_event_id: id }),
      anon.rpc('discard_draft', { p_event_id: id }),
      anon.rpc('cancel_event', { p_event_id: id }),
      anon.rpc('join_event', { p_event_id: id }),
      anon.rpc('leave_event', { p_event_id: id }),
      anon.rpc('report_event', { p_event_id: id, p_reason: 'spam' }),
      anon.rpc('has_current_profile'),
    ];
    for (const result of await Promise.all(calls)) expect(result.error?.code).toBe('42501');
  });
});

describe('профіль і згода', () => {
  it('без профілю не можна створити, приєднатися чи зберегти', async () => {
    const user = await createUser({ profile: false });
    expect((await user.client.rpc('create_event', eventArgs())).error?.message).toBe('PROFILE_REQUIRED');
    expect((await user.client.rpc('join_event', { p_event_id: published })).error?.message).toBe('PROFILE_REQUIRED');
    expect((await user.client.from('bookmarks').insert({ event_id: published })).error).not.toBeNull();

    expect((await completeProfile(user.client, 'Гліб', 'v0-old')).error?.message).toBe('INVALID_POLICY_VERSION');
    expect((await completeProfile(user.client, ' ')).error?.message).toBe('INVALID_NAME');
    const inactive = await user.client.rpc('complete_profile', {
      p_display_name: 'Гліб', p_settlement_id: 'UA00000000000000000', p_terms_version: 'v1-draft', p_privacy_version: 'v1-draft',
    });
    expect(inactive.error?.message).toBe('INVALID_SETTLEMENT');

    ok(await completeProfile(user.client, 'Гліб'));
    expect(ok(await user.client.rpc('join_event', { p_event_id: published }))).toBeGreaterThan(1);
    ok(await user.client.rpc('leave_event', { p_event_id: published }));
  });

  it('нова версія умов вимагає повторної згоди', async () => {
    const user = await createUser();
    sql("update public.app_policy_versions set terms_version='v2-test'");
    try {
      expect((await user.client.rpc('join_event', { p_event_id: published })).error?.message).toBe('PROFILE_REQUIRED');
    } finally {
      sql("update public.app_policy_versions set terms_version='v1-draft'");
    }
  });

  it('сесія з непідтвердженою поштою відхиляється', async () => {
    const user = await createUser();
    sql(`update auth.users set email_confirmed_at=null where id='${user.id}'`);
    expect((await user.client.rpc('join_event', { p_event_id: published })).error?.message).toBe('AUTH_REQUIRED');
  });

  it('публічний профіль не містить email чи телефону', async () => {
    const [profile] = ok(await anonClient().from('profiles').select('*').eq('id', a.id))!;
    expect(Object.keys(profile!).sort()).toEqual(['created_at', 'display_name', 'id', 'settlement_id']);
  });
});

describe('видимість профілів', () => {
  const sees = async (client: ReturnType<typeof anonClient>, ids: string[]) =>
    ok(await client.from('profiles').select('id').in('id', ids))!.map((p) => p.id).sort();

  it('гість і сторонній бачать лише організаторів публічних зустрічей', async () => {
    const [organizer, cancelled, drafter, hidden, plain, viewer] = await Promise.all(
      Array.from({ length: 6 }, () => createUser()),
    );
    await createEvent(organizer!);
    ok(await cancelled!.client.rpc('cancel_event', { p_event_id: await createEvent(cancelled!) }));
    await createEvent(drafter!, {}, false);
    const hiddenId = await createEvent(hidden!);
    sql(`update public.events set status='hidden' where id='${hiddenId}'`);

    const ids = [organizer!, cancelled!, drafter!, hidden!, plain!].map((u) => u.id);
    const expected = [organizer!.id, cancelled!.id].sort();
    expect(await sees(anonClient(), ids)).toEqual(expected);
    expect(await sees(viewer!.client, ids)).toEqual(expected);
    expect(await sees(plain!.client, [plain!.id])).toEqual([plain!.id]);
  });

  it('організатор бачить учасника лише доки той записаний', async () => {
    const [organizer, member, other] = await Promise.all([createUser(), createUser(), createUser()]);
    const id = await createEvent(organizer);
    expect(await sees(organizer.client, [member.id])).toEqual([]);
    ok(await member.client.rpc('join_event', { p_event_id: id }));
    expect(await sees(organizer.client, [member.id])).toEqual([member.id]);
    expect(await sees(other.client, [member.id])).toEqual([]);
    expect(await sees(anonClient(), [member.id])).toEqual([]);
    ok(await member.client.rpc('leave_event', { p_event_id: id }));
    expect(await sees(organizer.client, [member.id])).toEqual([]);
  });
});

describe('власність зустрічі', () => {
  it('B не читає й не змінює чернетку A', async () => {
    expect(ok(await b.client.from('events').select('id').eq('id', draft))).toEqual([]);
    const id = draft;
    for (const call of [
      b.client.rpc('update_event', { p_event_id: id, ...eventArgs({ p_title: 'Чужа' }) }),
      b.client.rpc('publish_event', { p_event_id: id }),
      b.client.rpc('discard_draft', { p_event_id: id }),
      b.client.rpc('cancel_event', { p_event_id: published }),
      b.client.rpc('set_event_cover', { p_event_id: id, p_path: null as unknown as string }),
    ]) {
      expect((await call).error?.message).toBe('FORBIDDEN');
    }
    expect(eventRow(id)).toMatchObject({ title: 'Тестова зустріч', status: 'draft' });
  });

  it('прямі записи в таблиці заборонені навіть власнику', async () => {
    const attempts = [
      a.client.from('events').update({ owner_id: b.id, status: 'published', participant_count: 1 }).eq('id', draft),
      a.client.from('events').delete().eq('id', draft),
      a.client.from('event_participants').insert({ event_id: published, user_id: b.id }),
      a.client.from('profiles').update({ display_name: 'Х' }).eq('id', a.id),
    ];
    for (const result of await Promise.all(attempts)) expect(result.error?.code).toBe('42501');
  });

  it('не приймає минулу дату, неактивне місто й зайві місця', async () => {
    const attempt = async (args: Parameters<typeof eventArgs>[0]) => (await a.client.rpc('create_event', eventArgs(args))).error;
    expect((await attempt({ p_starts_at: future(-1) }))?.message).toBe('INVALID_DATE');
    expect((await attempt({ p_settlement_id: KYIV }))?.message).toBe('INVALID_SETTLEMENT');
    expect((await attempt({ p_capacity: 51 }))?.code).toBe('23514');
    expect((await attempt({ p_title: 'аб' }))?.code).toBe('23514');
  });
});

describe('участь', () => {
  it('останнє місце дістається лише одному з двох одночасних запитів', async () => {
    for (let round = 0; round < 10; round++) {
      const id = await createEvent(a, { p_capacity: 2 });
      const results = await Promise.all([b, c].map((u) => u.client.rpc('join_event', { p_event_id: id })));
      expect(results.filter((r) => !r.error)).toHaveLength(1);
      expect(results.find((r) => r.error)?.error?.message).toBe('EVENT_FULL');
      expect(eventRow(id)?.participant_count).toBe(2);
    }
  });

  it('подвійний запис не дублюється; leave і повторний join працюють', async () => {
    const id = await createEvent(a, { p_capacity: 3 });
    const twice = await Promise.all([1, 2].map(() => b.client.rpc('join_event', { p_event_id: id })));
    expect(twice.map((r) => ok(r))).toEqual([2, 2]);
    expect(ok(await b.client.rpc('leave_event', { p_event_id: id }))).toBe(1);
    expect(ok(await b.client.rpc('leave_event', { p_event_id: id }))).toBe(1);
    expect(ok(await b.client.rpc('join_event', { p_event_id: id }))).toBe(2);
    expect((await a.client.rpc('join_event', { p_event_id: id })).error?.message).toBe('IS_ORGANIZER');
    expect((await a.client.rpc('leave_event', { p_event_id: id })).error?.message).toBe('IS_ORGANIZER');
  });

  it('після запису учасників не можна зменшити місця чи змінити місце й час', async () => {
    const starts = future(10);
    const id = await createEvent(a, { p_capacity: 3, p_starts_at: starts });
    ok(await b.client.rpc('join_event', { p_event_id: id }));
    ok(await c.client.rpc('join_event', { p_event_id: id }));
    const update = async (args: Parameters<typeof eventArgs>[0]) =>
      (await a.client.rpc('update_event', { p_event_id: id, ...eventArgs({ p_capacity: 3, p_starts_at: starts, ...args }) })).error?.message;
    expect(await update({ p_capacity: 2 })).toBe('INVALID_CAPACITY');
    expect(await update({ p_place: 'Інше місце' })).toBe('EVENT_HAS_PARTICIPANTS');
    expect(await update({ p_starts_at: future(11) })).toBe('EVENT_HAS_PARTICIPANTS');
    expect(await update({ p_title: 'Нова назва', p_capacity: 4 })).toBeUndefined();
  });

  it('скасована й прихована зустрічі недоступні для запису', async () => {
    const cancelled = await createEvent(a);
    ok(await a.client.rpc('cancel_event', { p_event_id: cancelled }));
    expect((await b.client.rpc('join_event', { p_event_id: cancelled })).error?.message).toBe('EVENT_NOT_AVAILABLE');

    const hidden = await createEvent(a);
    sql(`update public.events set status='hidden' where id='${hidden}'`);
    expect((await b.client.rpc('join_event', { p_event_id: hidden })).error?.message).toBe('EVENT_NOT_AVAILABLE');
    expect(ok(await b.client.from('events').select('id').eq('id', hidden))).toEqual([]);
    expect(ok(await anonClient().from('events').select('id').eq('id', hidden))).toEqual([]);
    expect((await a.client.rpc('publish_event', { p_event_id: hidden })).error?.message).toBe('EVENT_NOT_AVAILABLE');
  });
});

describe('приватні дані', () => {
  it('учасників бачать лише сам учасник і організатор', async () => {
    const id = await createEvent(a);
    ok(await b.client.rpc('join_event', { p_event_id: id }));
    const see = async (u: TestUser) => ok(await u.client.from('event_participants').select('user_id').eq('event_id', id));
    expect(await see(a)).toEqual([{ user_id: b.id }]);
    expect(await see(b)).toEqual([{ user_id: b.id }]);
    expect(await see(c)).toEqual([]);
  });

  it('B не читає й не видаляє bookmarks, consent, report, block користувача C', async () => {
    ok(await c.client.from('bookmarks').insert({ event_id: published }));
    ok(await c.client.from('blocked_users').insert({ blocked_id: b.id }));
    ok(await c.client.rpc('report_event', { p_event_id: published, p_reason: 'spam', p_details: 'тест' }));
    for (const table of ['bookmarks', 'blocked_users', 'profile_consents', 'reports'] as const) {
      expect(JSON.stringify(ok(await b.client.from(table).select('*')))).not.toContain(c.id);
      expect(JSON.stringify(ok(await c.client.from(table).select('*')))).toContain(c.id);
    }
    await b.client.from('bookmarks').delete().eq('user_id', c.id);
    await b.client.from('blocked_users').delete().eq('user_id', c.id);
    expect(sql(`select (select count(*) from public.bookmarks where user_id='${c.id}') + (select count(*) from public.blocked_users where user_id='${c.id}')`)).toBe('2');

    expect((await b.client.from('bookmarks').insert({ event_id: published, user_id: c.id })).error?.code).toBe('42501');
    expect((await b.client.from('blocked_users').insert({ blocked_id: a.id, user_id: c.id })).error?.code).toBe('42501');
    expect((await b.client.from('reports').update({ status: 'dismissed' }).eq('reporter_id', c.id)).error?.code).toBe('42501');
    ok(await c.client.from('blocked_users').delete().eq('blocked_id', b.id));
  });

  it('повторна скарга не створює дубля; на власну зустріч скаржитися не можна', async () => {
    const id = await createEvent(a);
    const first = ok(await b.client.rpc('report_event', { p_event_id: id, p_reason: 'unsafe' }));
    expect(ok(await b.client.rpc('report_event', { p_event_id: id, p_reason: 'spam' }))).toBe(first);
    expect((await a.client.rpc('report_event', { p_event_id: id, p_reason: 'spam' })).error?.message).toBe('EVENT_NOT_AVAILABLE');
  });

  it('блокування забороняє запис в обох напрямах, каталог лишається публічним', async () => {
    const [organizer, member] = await Promise.all([createUser(), createUser()]);
    const id = await createEvent(organizer);
    for (const [blocker, blocked] of [[member, organizer], [organizer, member]] as const) {
      ok(await blocker.client.from('blocked_users').insert({ blocked_id: blocked.id }));
      expect((await member.client.rpc('join_event', { p_event_id: id })).error?.message).toBe('EVENT_NOT_AVAILABLE');
      expect(ok(await member.client.from('events').select('id').eq('id', id))).toHaveLength(1);
      ok(await blocker.client.from('blocked_users').delete().eq('blocked_id', blocked.id));
    }
    ok(await member.client.rpc('join_event', { p_event_id: id }));
  });
});
