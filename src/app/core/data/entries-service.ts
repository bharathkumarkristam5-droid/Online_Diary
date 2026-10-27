import { inject, Injectable, signal } from '@angular/core';
import { toAppError } from '../errors';
import type { DiaryEntry, EntryInput, EntryListItem, IsoDate } from '../models';
import { SUPABASE } from '../supabase';

const ENTRY_COLUMNS = 'id, entry_date, title, content, mood, tags, created_at, updated_at';
const LIST_COLUMNS = 'id, entry_date, title, excerpt, mood, tags';

export interface EntrySearch {
  query?: string;
  tag?: string | null;
  limit?: number;
  offset?: number;
}

export interface EntryPage {
  items: EntryListItem[];
  total: number;
}

/** CRUD for diary entries. Ownership is enforced by RLS; queries never pass a user id. */
@Injectable({ providedIn: 'root' })
export class EntriesService {
  private readonly db = inject(SUPABASE);
  private readonly _revision = signal(0);

  /** Increments after every write so dependent views can refresh. */
  readonly revision = this._revision.asReadonly();

  async getByDate(date: IsoDate): Promise<DiaryEntry | null> {
    const { data, error } = await this.db
      .from('entries')
      .select(ENTRY_COLUMNS)
      .eq('entry_date', date)
      .maybeSingle();
    if (error) throw toAppError(error);
    return data;
  }

  async listRange(from: IsoDate, to: IsoDate): Promise<EntryListItem[]> {
    const { data, error } = await this.db
      .from('entries')
      .select(LIST_COLUMNS)
      .gte('entry_date', from)
      .lte('entry_date', to)
      .order('entry_date', { ascending: false });
    if (error) throw toAppError(error);
    return data;
  }

  async search({ query = '', tag = null, limit = 20, offset = 0 }: EntrySearch): Promise<EntryPage> {
    let request = this.db.from('entries').select(LIST_COLUMNS, { count: 'exact' });
    const q = query.trim();
    if (q) request = request.textSearch('search', q, { type: 'websearch', config: 'simple' });
    if (tag) request = request.contains('tags', [tag]);
    const { data, error, count } = await request
      .order('entry_date', { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) throw toAppError(error);
    return { items: data, total: count ?? data.length };
  }

  /** Creates or updates the entry for `input.entry_date` (one entry per day). */
  async save(input: EntryInput): Promise<DiaryEntry> {
    const { data, error } = await this.db
      .from('entries')
      .upsert(input, { onConflict: 'user_id,entry_date' })
      .select(ENTRY_COLUMNS)
      .single();
    if (error) throw toAppError(error, 'Could not save your entry.');
    this._revision.update((v) => v + 1);
    return data;
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.db.from('entries').delete().eq('id', id);
    if (error) throw toAppError(error, 'Could not delete the entry.');
    this._revision.update((v) => v + 1);
  }

  /** Every entry, for the JSON export in Settings. Pages through PostgREST's row limit. */
  async exportAll(): Promise<DiaryEntry[]> {
    const pageSize = 1000;
    const all: DiaryEntry[] = [];
    for (let from = 0; ; from += pageSize) {
      const { data, error } = await this.db
        .from('entries')
        .select(ENTRY_COLUMNS)
        .order('entry_date')
        .range(from, from + pageSize - 1);
      if (error) throw toAppError(error);
      all.push(...data);
      if (data.length < pageSize) return all;
    }
  }
}
