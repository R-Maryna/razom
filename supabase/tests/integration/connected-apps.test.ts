import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, completeProfile, connectApp, coverPath, createEvent, createUser, eventArgs, eventRow, ok, RIVNE, type TestUser } from './helpers';

afterAll(cleanup);

describe('токен підключеного застосунку', () => {
  let owner: TestUser, guest: TestUser, eventId: string, othersId: string;
  let app: Awaited<ReturnType<typeof connectApp>>;
  beforeAll(async () => {
    [owner, guest] = await Promise.all([createUser({ name: 'Власниця' }), createUser({ name: 'Прихований Учасник' })]);
    eventId = await createEvent(owner);
    othersId = await createEvent(guest);
    ok(await guest.client.rpc('join_event', { p_event_id: eventId }));
    app = await connectApp(owner);
  });

  it('створює, публікує, скасовує, записує й відписує людину', async () => {
    const id = ok(await app.client.rpc('create_event', eventArgs())) as string;
    ok(await app.client.rpc('publish_event', { p_event_id: id }));
    ok(await app.client.rpc('cancel_event', { p_event_id: id }));
    expect(eventRow(id)?.status).toBe('cancelled');
    const draft = ok(await app.client.rpc('create_event', eventArgs())) as string;
    ok(await app.client.rpc('discard_draft', { p_event_id: draft }));
    expect(ok(await app.client.rpc('join_event', { p_event_id: othersId }))).toBe(2);
    expect(ok(await app.client.from('event_participants').select('event_id'))).toEqual([{ event_id: othersId }]);
    expect(ok(await app.client.rpc('leave_event', { p_event_id: othersId }))).toBe(1);
  });

  it('не бачить учасників, згод і скарг, хоча сама людина бачить', async () => {
    ok(await owner.client.rpc('report_event', { p_event_id: othersId, p_reason: 'other' }));
    const read = async (client: TestUser['client']) => [
      ok(await client.from('event_participants').select('user_id').eq('event_id', eventId))!.length,
      ok(await client.from('profile_consents').select('user_id'))!.length,
      ok(await client.from('reports').select('id'))!.length,
    ];
    expect(await read(owner.client)).toEqual([1, 1, 1]);
    expect(await read(app.client)).toEqual([0, 0, 0]);
    // Третя людина нічого не організовує: її імʼя видно організаторці лише через участь.
    const third = await createUser({ name: 'Лише Учасник' });
    ok(await third.client.rpc('join_event', { p_event_id: eventId }));
    const name = (client: TestUser['client']) => client.from('profiles').select('display_name').eq('id', third.id);
    expect(ok(await name(owner.client))).toHaveLength(1);
    expect(ok(await name(app.client))).toHaveLength(0);
  });

  it('не змінює профіль, вміст зустрічі, збережене, блокування, скарги й фото', async () => {
    const before = eventRow(eventId);
    const refused = [
      await completeProfile(app.client, 'Інше імʼя'),
      await app.client.rpc('update_event', { p_event_id: othersId, ...eventArgs() }),
      await app.client.rpc('update_event', { p_event_id: eventId, ...eventArgs({ p_title: 'Змінена назва', p_starts_at: before!.starts_at }) }),
      await app.client.rpc('set_event_cover', { p_event_id: eventId, p_path: null as unknown as string }),
      await app.client.rpc('report_event', { p_event_id: othersId, p_reason: 'spam' }),
      await app.client.from('bookmarks').insert({ event_id: othersId }),
      await app.client.from('blocked_users').insert({ blocked_id: guest.id }),
    ];
    expect(refused.map((r) => r.error?.code)).toEqual(refused.map(() => '42501'));
    expect(eventRow(eventId)).toEqual(before);
    const file = await app.client.storage.from('event-covers').upload(coverPath(owner, eventId), new Blob(['x'], { type: 'image/jpeg' }));
    expect(file.error).not.toBeNull();

    ok(await owner.client.from('bookmarks').insert({ event_id: othersId }));
    ok(await app.client.from('bookmarks').delete().eq('event_id', othersId));
    expect(ok(await owner.client.from('bookmarks').select('event_id'))).toHaveLength(1);
  });

  it('не змінює пошту чи пароль і не видаляє акаунт; після відключення токен недійсний', async () => {
    const headers = { Authorization: `Bearer ${app.token}` };
    const removed = await app.client.functions.invoke('delete-account', { method: 'POST', headers });
    expect((removed.error as { context: Response }).context.status).toBe(403);
    expect((await app.client.auth.getUser(app.token)).data.user?.id).toBe(owner.id);
    ok(await owner.client.auth.oauth.revokeGrant({ clientId: app.clientId }));
    expect((await app.client.auth.getUser(app.token)).data.user).toBeNull();
    expect((await app.client.rpc('create_event', eventArgs())).error?.message).toBe('AUTH_REQUIRED');
    expect((await app.client.rpc('leave_event', { p_event_id: othersId })).error?.message).toBe('AUTH_REQUIRED');
  });

  it('звичайний вхід на сайті працює, як раніше', async () => {
    ok(await completeProfile(owner.client, 'Власниця'));
    const id = await createEvent(owner, { p_settlement_id: RIVNE }, false);
    ok(await owner.client.rpc('update_event', { p_event_id: id, ...eventArgs({ p_title: 'Нова назва' }) }));
    expect(eventRow(id)?.title).toBe('Нова назва');
  });
});
