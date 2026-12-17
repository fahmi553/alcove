export interface NoteTag {
  id: number;
  name: string;
}

export interface WorkspaceNoteTag extends NoteTag {
  notes_count: number;
}

export interface NoteSummary {
  id: number;
  title: string;
  updated_at: string;
  pinned: boolean;
  can_edit?: boolean;
  can_trash?: boolean;
  tags?: NoteTag[];
}

export interface Note extends NoteSummary {
  body: string;
  tags: NoteTag[];
}

export interface NoteDraft {
  title: string;
  body: string;
  tags: string[];
}

export interface NotePage {
  data: (NoteSummary & { excerpt?: string; deleted_at?: string })[];
  meta: { current_page: number; last_page: number };
  tags?: WorkspaceNoteTag[];
}
