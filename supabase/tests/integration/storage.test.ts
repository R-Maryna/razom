import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  admin, anonClient, asUser, cleanup, coverPath, createEvent, createUser, eventRow, fileExists, jpeg, ok,
  removeUserFiles, sql, sqlAsync, upload, userFiles, waitForSleep, type TestUser,
} from './helpers';

let a: TestUser, b: TestUser;
let eventA: string, eventB: string;

beforeAll(async () => {
  [a, b] = await Promise.all([createUser(), createUser()]);
  eventA = await createEvent(a, {}, false);
  eventB = await createEvent(b, {}, false);
});
afterAll(cleanup);

const bucket = (u: TestUser) => u.client.storage.from('event-covers');
const attach = (u: TestUser, id: string, path: string | null) =>
  u.client.rpc('set_event_cover', { p_event_id: id, p_path: path as string });

async function uploaded(user = a, eventId = eventA) {
  const path = coverPath(user, eventId);
  ok(await upload(user, path));
  return path;
}

describe('доступ до файлів', () => {
  it('власник завантажує, прикріплює й публікує; гість читає за URL', async () => {
    const id = await createEvent(a, {}, false);
    const path = await uploaded(a, id);
    ok(await attach(a, id, path));
    ok(await a.client.rpc('publish_event', { p_event_id: id }));
    const { publicUrl } = anonClient().storage.from('event-covers').getPublicUrl(path).data;
    expect((await fetch(publicUrl)).status).toBe(200);
  });

  it('відхиляє чужий шлях, чужу подію, гостя та перезапис', async () => {
    expect((await upload(b, coverPath(a, eventA))).error).not.toBeNull();
    expect((await upload(b, coverPath(b, eventA))).error).not.toBeNull();
    expect((await upload(a, `${a.id}/${eventA}/photo.jpg`)).error).not.toBeNull();
    expect((await anonClient().storage.from('event-covers').upload(coverPath(a, eventA), jpeg())).error).not.toBeNull();
    const path = await uploaded();
    expect((await upload(a, path)).error).not.toBeNull();
    expect((await a.client.storage.from('event-covers').upload(path, jpeg(), { upsert: true })).error).not.toBeNull();
  });

  it('відхиляє понад 1 МБ та інший MIME', async () => {
    expect((await upload(a, coverPath(a, eventA), jpeg(1024 * 1024 + 1))).error).not.toBeNull();
    const png = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' });
    expect((await upload(a, coverPath(a, eventA), png, 'image/png')).error).not.toBeNull();
  });

  // Відома прогалина (launch gate): bucket вірить заявленому MIME і не перевіряє вміст.
  it('ПРОГАЛИНА: не-зображення з MIME image/jpeg приймається', async () => {
    const fake = new Blob(['<html>not an image</html>'], { type: 'image/jpeg' });
    expect((await upload(a, coverPath(a, eventA), fake)).error).toBeNull();
  });

  it('не прикріплює відсутній чи чужий файл', async () => {
    expect((await attach(a, eventA, coverPath(a, eventA))).error?.message).toBe('INVALID_COVER');
    const foreign = await uploaded(b, eventB);
    expect((await attach(a, eventA, foreign)).error?.message).toBe('INVALID_COVER');
    await bucket(a).remove([foreign]);
    expect(fileExists(foreign)).toBe(true);
  });

  it('прикріплене фото не видаляється; після відкріплення видаляється', async () => {
    const path = await uploaded();
    ok(await attach(a, eventA, path));
    await bucket(a).remove([path]);
    expect(fileExists(path)).toBe(true);
    expect((await a.client.rpc('discard_draft', { p_event_id: eventA })).error?.message).toBe('REMOVE_COVER_FIRST');
    ok(await attach(a, eventA, null));
    ok(await bucket(a).remove([path]));
    expect(fileExists(path)).toBe(false);
  });

  it('чернетку з файлами не видалити, доки їх не прибрано', async () => {
    const id = await createEvent(a, {}, false);
    const path = await uploaded(a, id);
    expect((await a.client.rpc('discard_draft', { p_event_id: id })).error?.message).toBe('REMOVE_COVER_FIRST');
    ok(await bucket(a).remove([path]));
    ok(await a.client.rpc('discard_draft', { p_event_id: id }));
    expect(eventRow(id)).toBeNull();
  });
});

describe('гонка прикріплення й видалення', () => {
  it('видалення під час незавершеного прикріплення не знищує файл', async () => {
    const path = await uploaded();
    const attaching = sqlAsync(asUser(a.id, `select public.set_event_cover('${eventA}', '${path}'); select pg_sleep(2)`));
    await waitForSleep();
    await bucket(a).remove([path]);
    await attaching;
    expect(eventRow(eventA)?.cover_path).toBe(path);
    expect(fileExists(path)).toBe(true);
    ok(await attach(a, eventA, null));
  });

  it('прикріплення під час незавершеного видалення відхиляється', async () => {
    const path = await uploaded();
    const deleting = sqlAsync(
      asUser(a.id, `select set_config('storage.allow_delete_query', 'true', true); delete from storage.objects where bucket_id='event-covers' and name='${path}'; select pg_sleep(2)`),
    );
    await waitForSleep();
    const result = await attach(a, eventA, path);
    await deleting;
    expect(result.error?.message).toBe('INVALID_COVER');
    expect(eventRow(eventA)?.cover_path).toBeNull();
  });
});

describe('видалення акаунта', () => {
  it('учасник: лічильник зменшується', async () => {
    const [owner, member] = await Promise.all([createUser(), createUser()]);
    const id = await createEvent(owner);
    ok(await member.client.rpc('join_event', { p_event_id: id }));
    ok(await member.client.from('bookmarks').insert({ event_id: id }));
    expect((await admin.auth.admin.deleteUser(member.id)).error).toBeNull();
    expect(eventRow(id)?.participant_count).toBe(1);
    expect(sql(`select count(*) from public.profile_consents where user_id='${member.id}'`)).toBe('0');
  });

  it('організатор: після очищення Storage не лишається зустрічей, записів і файлів', async () => {
    const [owner, member] = await Promise.all([createUser(), createUser()]);
    const id = await createEvent(owner, {}, false);
    const path = await uploaded(owner, id);
    ok(await attach(owner, id, path));
    ok(await owner.client.rpc('publish_event', { p_event_id: id }));
    ok(await member.client.rpc('join_event', { p_event_id: id }));

    await removeUserFiles(owner.id);
    expect((await admin.auth.admin.deleteUser(owner.id)).error).toBeNull();
    expect(eventRow(id)).toBeNull();
    expect(userFiles(owner.id)).toEqual([]);
    expect(sql(`select count(*) from public.event_participants where event_id='${id}'`)).toBe('0');
  });
});
