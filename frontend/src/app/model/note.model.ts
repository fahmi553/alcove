export interface NoteSummary {
  id: number;
  title: string;
  updated_at: string;
  pinned: boolean;
}

export interface Note extends NoteSummary {
  body: string;
}

export interface NoteDraft {
  title: string;
  body: string;
}

export interface NotePage {
  data: (NoteSummary & { excerpt?: string; deleted_at?: string })[];
  meta: { current_page: number; last_page: number };
}
