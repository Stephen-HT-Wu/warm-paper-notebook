import type {
  Priority,
  TagColorKey,
  TagDefinition,
  ThemeMode,
  TodoItem,
  TodoStatus,
  ViewMode,
} from '../types/todo';
import {
  createNotionSeedTodos,
  mapCategoryToDefaultTagId,
  NOTION_SEED_VERSION,
} from '../data/notionTodos';
import { getRelativeDateString, getTodayDateString, isValidDateString } from './date';

export const STORAGE_KEYS = {
  ITEMS: 'notebook-todo-items',
  TAGS: 'notebook-todo-tags',
  THEME: 'notebook-todo-theme',
  VIEW_MODE: 'notebook-todo-view-mode',
  INITIALIZED: 'notebook-todo-initialized',
  NOTION_SEED_VERSION: 'notebook-todo-notion-seed-version',
} as const;

export const DEFAULT_TAGS: TagDefinition[] = [
  { id: 'tag-work', name: '工作', color: 'inkBlue' },
  { id: 'tag-life', name: '生活', color: 'forest' },
  { id: 'tag-study', name: '學習', color: 'amber' },
  { id: 'tag-idea', name: '靈感', color: 'lavender' },
];

const VALID_PRIORITIES = new Set<Priority>(['high', 'medium', 'low']);
const VALID_STATUSES = new Set<TodoStatus>(['todo', 'doing', 'done']);
const VALID_TAG_COLORS = new Set<TagColorKey>([
  'terracotta',
  'amber',
  'forest',
  'inkBlue',
  'lavender',
  'blush',
]);

export function resolveTodoStatus(rawStatus: unknown, rawCompleted: unknown): TodoStatus {
  if (typeof rawStatus === 'string' && VALID_STATUSES.has(rawStatus as TodoStatus)) {
    return rawStatus as TodoStatus;
  }
  return Boolean(rawCompleted) ? 'done' : 'todo';
}

export function createSeedTodos(now: Date = new Date()): TodoItem[] {
  const timestamp = now.toISOString();
  const today = getTodayDateString(now);
  const yesterday = getRelativeDateString(-1, now);
  const inTwoDays = getRelativeDateString(2, now);
  const notionTodos = createNotionSeedTodos(now, 0);
  const offset = notionTodos.length;

  return [
    ...notionTodos,
    {
      id: 'seed-todo-1',
      title: '整理本週專案重點與待討論筆記',
      notes: '把關鍵進度與需要確認的細節寫下來，讓今天的節奏更從容。',
      status: 'doing',
      completed: false,
      priority: 'high',
      dueDate: today,
      tags: ['tag-work'],
      order: offset,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'seed-todo-2',
      title: '補充手沖咖啡豆與書桌便利貼',
      notes: '順路逛逛文具店，挑一捲柔和色系的紙膠帶。',
      status: 'todo',
      completed: false,
      priority: 'medium',
      dueDate: yesterday,
      tags: ['tag-life'],
      order: offset + 1,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'seed-todo-3',
      title: '閱讀設計文章並記錄三個靈感片段',
      notes: '把喜歡的字體搭配與插畫配色細節收進靈感清單。',
      status: 'todo',
      completed: false,
      priority: 'low',
      dueDate: inTwoDays,
      tags: ['tag-study', 'tag-idea'],
      order: offset + 2,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ];
}

export function safeGetItem(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeSetItem(key: string, value: string): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeReadJson<T>(key: string, fallback: T): T {
  const raw = safeGetItem(key);
  if (raw === null) {
    return fallback;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeWriteJson(key: string, value: unknown): boolean {
  try {
    return safeSetItem(key, JSON.stringify(value));
  } catch {
    return false;
  }
}

function sanitizeTags(raw: unknown): TagDefinition[] | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const result: TagDefinition[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) {
      continue;
    }
    const candidate = item as Record<string, unknown>;
    if (
      typeof candidate.id === 'string' &&
      candidate.id.trim().length > 0 &&
      typeof candidate.name === 'string' &&
      candidate.name.trim().length > 0 &&
      typeof candidate.color === 'string' &&
      VALID_TAG_COLORS.has(candidate.color as TagColorKey) &&
      !seen.has(candidate.id)
    ) {
      seen.add(candidate.id);
      result.push({
        id: candidate.id,
        name: candidate.name.trim(),
        color: candidate.color as TagColorKey,
      });
    }
  }
  return result;
}

function sanitizeTodos(raw: unknown): TodoItem[] | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const result: TodoItem[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (typeof item !== 'object' || item === null) {
      continue;
    }
    const candidate = item as Record<string, unknown>;
    if (
      typeof candidate.id !== 'string' ||
      candidate.id.trim().length === 0 ||
      seen.has(candidate.id) ||
      typeof candidate.title !== 'string' ||
      candidate.title.trim().length === 0
    ) {
      continue;
    }

    const priority: Priority =
      typeof candidate.priority === 'string' && VALID_PRIORITIES.has(candidate.priority as Priority)
        ? (candidate.priority as Priority)
        : 'medium';

    const status = resolveTodoStatus(candidate.status, candidate.completed);

    const dueDate =
      typeof candidate.dueDate === 'string' && isValidDateString(candidate.dueDate)
        ? candidate.dueDate
        : null;

    const tags = Array.isArray(candidate.tags)
      ? Array.from(new Set(candidate.tags.filter((t): t is string => typeof t === 'string')))
      : [];

    const order =
      typeof candidate.order === 'number' && Number.isFinite(candidate.order)
        ? candidate.order
        : i;

    const fallbackIso = new Date().toISOString();
    const createdAt =
      typeof candidate.createdAt === 'string' && candidate.createdAt.length > 0
        ? candidate.createdAt
        : fallbackIso;
    const updatedAt =
      typeof candidate.updatedAt === 'string' && candidate.updatedAt.length > 0
        ? candidate.updatedAt
        : createdAt;

    let notes = typeof candidate.notes === 'string' ? candidate.notes : '';
    let assignee =
      typeof candidate.assignee === 'string' ? candidate.assignee.trim() : '';

    // Seamless one-time migration from legacy "負責人：..." note format
    if (!assignee) {
      const legacyMatch = notes.trim().match(/^負責人[：:]\s*(.+)$/);
      if (legacyMatch) {
        assignee = legacyMatch[1].trim();
        notes = '';
      }
    }

    const notionPageId =
      typeof candidate.notionPageId === 'string' && candidate.notionPageId.trim().length > 0
        ? candidate.notionPageId.trim()
        : undefined;

    seen.add(candidate.id);
    result.push({
      id: candidate.id,
      title: candidate.title.trim(),
      notes,
      assignee,
      ...(notionPageId ? { notionPageId } : {}),
      status,
      completed: status === 'done',
      priority,
      dueDate,
      tags,
      order,
      createdAt,
      updatedAt,
    });
  }
  return result.sort((a, b) => a.order - b.order);
}

function mergeNotionSnapshotOnce(
  existingTodos: TodoItem[],
  existingTags: TagDefinition[],
): { todos: TodoItem[]; tags: TagDefinition[]; changed: boolean } {
  const nextTags = existingTags.map((tag) => ({ ...tag }));
  let tagsChanged = false;

  const ensureCategoryTag = (category: '工作' | '生活'): string => {
    const byName = nextTags.find((tag) => tag.name.trim() === category);
    if (byName) {
      return byName.id;
    }
    const defaultId = mapCategoryToDefaultTagId(category);
    const byId = nextTags.find((tag) => tag.id === defaultId);
    if (byId) {
      return byId.id;
    }
    const defaultDef = DEFAULT_TAGS.find((tag) => tag.id === defaultId);
    if (defaultDef) {
      nextTags.push({ ...defaultDef });
      tagsChanged = true;
      return defaultDef.id;
    }
    return defaultId;
  };

  const incomingNotionTodos = createNotionSeedTodos(new Date(), 0, ensureCategoryTag);
  const incomingById = new Map(incomingNotionTodos.map((todo) => [todo.id, todo]));
  let updatedExisting = false;

  // Backfill notionPageId & assignee on already-imported Notion seed rows if missing
  const patchedExisting = existingTodos.map((todo) => {
    const matched = incomingById.get(todo.id);
    if (!matched) {
      return todo;
    }
    const needsPageId = !todo.notionPageId && Boolean(matched.notionPageId);
    const needsAssignee = !todo.assignee && Boolean(matched.assignee);
    if (!needsPageId && !needsAssignee) {
      return todo;
    }
    updatedExisting = true;
    return {
      ...todo,
      ...(matched.notionPageId ? { notionPageId: matched.notionPageId } : {}),
      assignee: todo.assignee || matched.assignee || '',
    };
  });

  const existingIds = new Set(patchedExisting.map((todo) => todo.id));
  const existingTitles = new Set(patchedExisting.map((todo) => todo.title.trim()));

  const toPrepend = incomingNotionTodos.filter(
    (todo) => !existingIds.has(todo.id) && !existingTitles.has(todo.title.trim()),
  );

  if (toPrepend.length === 0) {
    return {
      todos: patchedExisting,
      tags: nextTags,
      changed: tagsChanged || updatedExisting,
    };
  }

  const mergedTodos = [...toPrepend, ...patchedExisting].map((todo, index) => ({
    ...todo,
    order: index,
  }));

  return { todos: mergedTodos, tags: nextTags, changed: true };
}

export function loadInitialNotebookData(): { todos: TodoItem[]; tags: TagDefinition[] } {
  const initialized = safeGetItem(STORAGE_KEYS.INITIALIZED) === 'true';
  const rawItems = safeReadJson<unknown>(STORAGE_KEYS.ITEMS, null);
  const rawTags = safeReadJson<unknown>(STORAGE_KEYS.TAGS, null);

  if (!initialized && rawItems === null && rawTags === null) {
    const seedTags = DEFAULT_TAGS.map((tag) => ({ ...tag }));
    const seedTodos = createSeedTodos();
    safeWriteJson(STORAGE_KEYS.TAGS, seedTags);
    safeWriteJson(STORAGE_KEYS.ITEMS, seedTodos);
    safeSetItem(STORAGE_KEYS.INITIALIZED, 'true');
    safeSetItem(STORAGE_KEYS.NOTION_SEED_VERSION, NOTION_SEED_VERSION);
    return { todos: seedTodos, tags: seedTags };
  }

  const parsedTags = sanitizeTags(rawTags);
  const parsedTodos = sanitizeTodos(rawItems);

  let tags = parsedTags !== null ? parsedTags : DEFAULT_TAGS.map((tag) => ({ ...tag }));
  let todos = parsedTodos !== null ? parsedTodos : [];

  if (!initialized) {
    safeSetItem(STORAGE_KEYS.INITIALIZED, 'true');
  }

  const syncedNotionVersion = safeGetItem(STORAGE_KEYS.NOTION_SEED_VERSION);
  if (syncedNotionVersion !== NOTION_SEED_VERSION) {
    const merged = mergeNotionSnapshotOnce(todos, tags);
    todos = merged.todos;
    tags = merged.tags;
    if (merged.changed) {
      safeWriteJson(STORAGE_KEYS.TAGS, tags);
      safeWriteJson(STORAGE_KEYS.ITEMS, todos);
    }
    safeSetItem(STORAGE_KEYS.NOTION_SEED_VERSION, NOTION_SEED_VERSION);
  }

  return { todos, tags };
}

export function saveTodos(todos: TodoItem[]): boolean {
  safeSetItem(STORAGE_KEYS.INITIALIZED, 'true');
  return safeWriteJson(STORAGE_KEYS.ITEMS, todos);
}

export function saveTags(tags: TagDefinition[]): boolean {
  safeSetItem(STORAGE_KEYS.INITIALIZED, 'true');
  return safeWriteJson(STORAGE_KEYS.TAGS, tags);
}

export function loadTheme(): ThemeMode {
  const stored = safeGetItem(STORAGE_KEYS.THEME);
  if (stored === 'light' || stored === 'dark') {
    return stored;
  }

  if (typeof document !== 'undefined') {
    const attr = document.documentElement.dataset.theme;
    if (attr === 'light' || attr === 'dark') {
      return attr;
    }
  }

  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch {
      // Ignore matchMedia errors in constrained environments
    }
  }

  return 'light';
}

export function saveTheme(theme: ThemeMode): boolean {
  return safeSetItem(STORAGE_KEYS.THEME, theme);
}

export function loadViewMode(): ViewMode {
  const stored = safeGetItem(STORAGE_KEYS.VIEW_MODE);
  if (stored === 'board' || stored === 'list') {
    return stored;
  }
  return 'board';
}

export function saveViewMode(mode: ViewMode): boolean {
  return safeSetItem(STORAGE_KEYS.VIEW_MODE, mode);
}
