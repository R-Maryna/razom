import type { SupabaseClient } from '@supabase/supabase-js';
import { SETTLEMENT_COLUMNS, toSettlement } from '@/features/settlements/supabaseSettlementsApi';
import type { Database } from '@/types/database.generated';
import type { EventInput, EventsApi } from './api';
import { EventsFailure, toFailure } from './errors';
import type { EventSummary } from './types';

const BUCKET = 'event-covers';
const COLUMNS =
  `settlement:settlements!events_settlement_id_fkey(${SETTLEMENT_COLUMNS}), id, owner_id, category_id, title, description, place, starts_at, capacity, participant_count, accessibility_note, cover_path, status, organizer:profiles!events_owner_id_fkey(display_name)` as const;
const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw toFailure(result.error.message);
  return result.data;
}

const rpcArgs = (input: EventInput) => ({
  p_settlement_id: input.settlementId,
  p_category_id: input.categoryId,
  p_title: input.title,
  p_description: input.description,
  p_place: input.place,
  p_starts_at: input.startsAt,
  p_capacity: input.capacity,
  p_accessibility_note: input.accessibilityNote,
});

export function createSupabaseEventsApi(client: SupabaseClient<Database>): EventsApi {
  const select = () => client.from('events').select(COLUMNS);
  type Row = NonNullable<Awaited<ReturnType<typeof select>>['data']>[number];

  const toEvent = (row: Row): EventSummary => ({
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    description: row.description,
    categoryId: row.category_id,
    settlement: toSettlement(row.settlement),
    place: row.place,
    startsAt: row.starts_at,
    capacity: row.capacity,
    participantCount: row.participant_count,
    organizerName: row.organizer?.display_name ?? 'Організатор',
    accessibilityNote: row.accessibility_note,
    coverFile: row.cover_path,
    coverPath: row.cover_path ? client.storage.from(BUCKET).getPublicUrl(row.cover_path).data.publicUrl : null,
    status: row.status,
  });

  const userId = async () => {
    const { data } = await client.auth.getSession();
    if (!data.session) throw new EventsFailure('AUTH_REQUIRED');
    return data.session.user.id;
  };

  const attach = async (id: string, path: string | null) =>
    check(await client.rpc('set_event_cover', { p_event_id: id, p_path: path as string }));

  return {
    async listUpcoming() {
      // Для пілоту фільтруємо в браузері; сервер віддає щонайбільше 1000 рядків.
      const rows = check(
        await select().eq('status', 'published').gt('starts_at', new Date().toISOString()).order('starts_at').order('id'),
      );
      return (rows ?? []).map(toEvent);
    },
    async listByIds(ids) {
      const valid = ids.filter(isUuid);
      if (valid.length === 0) return [];
      return (check(await select().in('id', valid).order('starts_at').order('id')) ?? []).map(toEvent);
    },
    async getById(id) {
      if (!isUuid(id)) return null;
      const row = check(await select().eq('id', id).maybeSingle());
      return row ? toEvent(row) : null;
    },

    async join(id) {
      check(await client.rpc('join_event', { p_event_id: id }));
    },
    async leave(id) {
      check(await client.rpc('leave_event', { p_event_id: id }));
    },
    async createDraft(input) {
      return check(await client.rpc('create_event', rpcArgs(input)))!;
    },
    async update(id, input) {
      check(await client.rpc('update_event', { p_event_id: id, ...rpcArgs(input) }));
    },
    async setCover(id, photo, previousFile) {
      let path: string | null = null;
      if (photo) {
        // Шлях не залежить від назви файлу користувача.
        path = `${await userId()}/${id}/${crypto.randomUUID()}.jpg`;
        const { error } = await client.storage.from(BUCKET).upload(path, photo, { contentType: 'image/jpeg', upsert: false });
        if (error) throw new EventsFailure('UPLOAD_FAILED');
      }
      try {
        await attach(id, path);
      } catch (error) {
        if (path) await client.storage.from(BUCKET).remove([path]);
        throw error;
      }
      // Старий файл уже не використовується; невдале прибирання не скасовує заміну.
      if (previousFile) await client.storage.from(BUCKET).remove([previousFile]);
    },
    async publish(id) {
      check(await client.rpc('publish_event', { p_event_id: id }));
    },
    async cancel(id) {
      check(await client.rpc('cancel_event', { p_event_id: id }));
    },
    async discardDraft(id) {
      const folder = `${await userId()}/${id}`;
      await attach(id, null);
      const { data: files } = await client.storage.from(BUCKET).list(folder);
      if (files?.length) await client.storage.from(BUCKET).remove(files.map((f) => `${folder}/${f.name}`));
      check(await client.rpc('discard_draft', { p_event_id: id }));
    },
    async participants(id) {
      const rows = check(await client.from('event_participants').select('user_id, profiles(display_name)').eq('event_id', id).order('joined_at'));
      return (rows ?? []).map((r) => ({ id: r.user_id, name: r.profiles?.display_name ?? 'Учасник' }));
    },

    async listBookmarks() {
      return (check(await client.from('bookmarks').select('event_id').order('created_at')) ?? []).map((r) => r.event_id);
    },
    async addBookmark(id) {
      const { error } = await client.from('bookmarks').insert({ event_id: id });
      // 23505 — уже збережено.
      if (error && error.code !== '23505') throw toFailure(error.code === '42501' ? 'EVENT_NOT_AVAILABLE' : error.message);
    },
    async removeBookmark(id) {
      check(await client.from('bookmarks').delete().eq('event_id', id));
    },

    async report(id, reason, details) {
      check(await client.rpc('report_event', { p_event_id: id, p_reason: reason, p_details: details }));
    },
    async listBlocked() {
      const rows = check(await client.from('blocked_users').select('blocked_id, profiles!blocked_users_blocked_id_fkey(display_name)'));
      return (rows ?? []).map((r) => ({ id: r.blocked_id, name: r.profiles?.display_name ?? 'Організатор' }));
    },
    async block(blockedId) {
      const { error } = await client.from('blocked_users').insert({ blocked_id: blockedId });
      if (error && error.code !== '23505') throw toFailure(error.message);
    },
    async unblock(blockedId) {
      check(await client.from('blocked_users').delete().eq('blocked_id', blockedId));
    },
  };
}
