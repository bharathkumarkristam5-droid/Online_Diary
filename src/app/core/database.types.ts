/**
 * Typed schema for supabase-js, matching supabase/migrations.
 *
 * Mirrors the format of `supabase gen types typescript`; if you change the schema you can
 * regenerate it with:  npx supabase gen types typescript --project-id <ref> > database.types.ts
 * (then re-apply the narrower union types imported below).
 */
import type { ExpenseCategory, Mood, PaymentMethod, SummaryPeriod } from './models';

export interface Database {
  public: {
    Tables: {
      entries: {
        Row: {
          id: string;
          user_id: string;
          entry_date: string;
          title: string;
          content: string;
          mood: Mood | null;
          tags: string[];
          excerpt: string;
          search: unknown;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          entry_date: string;
          title?: string;
          content?: string;
          mood?: Mood | null;
          tags?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          entry_date?: string;
          title?: string;
          content?: string;
          mood?: Mood | null;
          tags?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      expenses: {
        Row: {
          id: string;
          user_id: string;
          entry_id: string | null;
          expense_date: string;
          amount: number;
          category: ExpenseCategory;
          payment_method: PaymentMethod;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          entry_id?: string | null;
          expense_date: string;
          amount: number;
          category: ExpenseCategory;
          payment_method: PaymentMethod;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          entry_id?: string | null;
          expense_date?: string;
          amount?: number;
          category?: ExpenseCategory;
          payment_method?: PaymentMethod;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'expenses_entry_id_fkey';
            columns: ['entry_id'];
            isOneToOne: false;
            referencedRelation: 'entries';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: Record<never, never>;
    Functions: {
      expense_summary: {
        Args: { p_date: string };
        Returns: {
          period: SummaryPeriod;
          category: ExpenseCategory;
          total: number;
          txn_count: number;
        }[];
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
}
