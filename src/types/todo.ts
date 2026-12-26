export type Priority = 'high' | 'medium' | 'low';

export type TodoStatus = 'todo' | 'doing' | 'done';

export type StatusFilter = 'all' | TodoStatus;

export type ViewMode = 'board' | 'list';

export type QuickView = 'all' | 'today' | 'overdue';

export type SortMode = 'manual' | 'dueDate' | 'priority' | 'createdAt';

export type ThemeMode = 'light' | 'dark';

export type TagColorKey =
  | 'terracotta'
  | 'amber'
  | 'forest'
  | 'inkBlue'
  | 'lavender'
  | 'blush';

export interface TagDefinition {
  id: string;
  name: string;
  color: TagColorKey;
}

export interface TodoItem {
  id: string;
  title: string;
  notes: string;
  assignee?: string;
  notionPageId?: string;
  status: TodoStatus;
  completed: boolean;
  priority: Priority;
  dueDate: string | null;
  tags: string[];
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface TodoDraft {
  title: string;
  notes?: string;
  assignee?: string;
  status?: TodoStatus;
  priority?: Priority;
  dueDate?: string | null;
  tags?: string[];
}

export type NotionSyncStatus =
  | 'local'
  | 'unconfigured'
  | 'locked'
  | 'syncing'
  | 'synced'
  | 'error';

export interface NotionSyncState {
  status: NotionSyncStatus;
  lastSyncedAt: string | null;
  error: string | null;
  passcodeRequired: boolean;
}

export interface TodoFilterState {
  quickView: QuickView;
  status: StatusFilter;
  priority: Priority | 'all';
  tagId: string | null;
  search: string;
  sortMode: SortMode;
}

export interface NotebookBackupV1 {
  version: 1;
  exportedAt: string;
  theme?: ThemeMode;
  tags: TagDefinition[];
  todos: TodoItem[];
}

export interface UndoSnapshot {
  label: string;
  todos: TodoItem[];
  tags: TagDefinition[];
}
