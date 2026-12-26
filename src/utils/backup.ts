import type {
  NotebookBackupV1,
  Priority,
  TagColorKey,
  TagDefinition,
  ThemeMode,
  TodoItem,
  TodoStatus,
} from '../types/todo';
import { getTodayDateString, isValidDateString } from './date';

export type ParseBackupResult =
  | { ok: true; data: NotebookBackupV1 }
  | { ok: false; error: string };

export interface MergeBackupResult {
  todos: TodoItem[];
  tags: TagDefinition[];
  addedTodos: number;
  addedTags: number;
}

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
const VALID_THEMES = new Set<ThemeMode>(['light', 'dark']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function createBackupPayload(
  todos: TodoItem[],
  tags: TagDefinition[],
  theme: ThemeMode,
): NotebookBackupV1 {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    theme,
    tags: tags.map((tag) => ({ ...tag })),
    todos: todos.map((todo) => ({
      ...todo,
      completed: todo.status === 'done',
      tags: [...todo.tags],
    })),
  };
}

export function downloadJsonBackup(payload: NotebookBackupV1): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const filename = `notebook-todos-${getTodayDateString()}.json`;

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function parseAndValidateBackup(rawText: string): ParseBackupResult {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return {
      ok: false,
      error: '備份檔內容為空，請選擇有效的 JSON 備份檔案。',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: '檔案內容不是有效的 JSON 格式，請確認選擇正確的備份檔。',
    };
  }

  if (!isPlainObject(parsed)) {
    return {
      ok: false,
      error: '備份檔結構無效，最外層必須為 JSON 物件。',
    };
  }

  if (parsed.version !== 1) {
    return {
      ok: false,
      error: '不支援的備份檔版本（僅支援 version: 1）。',
    };
  }

  if (typeof parsed.exportedAt !== 'string' || parsed.exportedAt.trim().length === 0) {
    return {
      ok: false,
      error: '備份檔缺少有效的匯出時間（exportedAt）。',
    };
  }

  let theme: ThemeMode | undefined;
  if (parsed.theme !== undefined) {
    if (typeof parsed.theme !== 'string' || !VALID_THEMES.has(parsed.theme as ThemeMode)) {
      return {
        ok: false,
        error: '備份檔中的主題設定（theme）無效，必須為 light 或 dark。',
      };
    }
    theme = parsed.theme as ThemeMode;
  }

  if (!Array.isArray(parsed.tags)) {
    return {
      ok: false,
      error: '備份檔缺少有效的標籤清單（tags 必須為陣列）。',
    };
  }

  const validatedTags: TagDefinition[] = [];
  const seenTagIds = new Set<string>();
  for (let i = 0; i < parsed.tags.length; i += 1) {
    const rawTag = parsed.tags[i];
    if (!isPlainObject(rawTag)) {
      return {
        ok: false,
        error: `第 ${i + 1} 個標籤格式錯誤，必須為物件。`,
      };
    }
    if (typeof rawTag.id !== 'string' || rawTag.id.trim().length === 0) {
      return {
        ok: false,
        error: `第 ${i + 1} 個標籤缺少有效的 id。`,
      };
    }
    if (typeof rawTag.name !== 'string' || rawTag.name.trim().length === 0) {
      return {
        ok: false,
        error: `第 ${i + 1} 個標籤缺少有效的名稱（name）。`,
      };
    }
    if (
      typeof rawTag.color !== 'string' ||
      !VALID_TAG_COLORS.has(rawTag.color as TagColorKey)
    ) {
      return {
        ok: false,
        error: `第 ${i + 1} 個標籤的顏色（color）無效。`,
      };
    }

    if (!seenTagIds.has(rawTag.id)) {
      seenTagIds.add(rawTag.id);
      validatedTags.push({
        id: rawTag.id,
        name: rawTag.name.trim(),
        color: rawTag.color as TagColorKey,
      });
    }
  }

  if (!Array.isArray(parsed.todos)) {
    return {
      ok: false,
      error: '備份檔缺少有效的待辦事項清單（todos 必須為陣列）。',
    };
  }

  const validatedTodos: TodoItem[] = [];
  for (let i = 0; i < parsed.todos.length; i += 1) {
    const rawTodo = parsed.todos[i];
    if (!isPlainObject(rawTodo)) {
      return {
        ok: false,
        error: `第 ${i + 1} 筆待辦事項格式錯誤，必須為物件。`,
      };
    }
    if (typeof rawTodo.id !== 'string' || rawTodo.id.trim().length === 0) {
      return {
        ok: false,
        error: `第 ${i + 1} 筆待辦事項缺少有效的 id。`,
      };
    }
    if (typeof rawTodo.title !== 'string' || rawTodo.title.trim().length === 0) {
      return {
        ok: false,
        error: `第 ${i + 1} 筆待辦事項缺少有效的標題（title）。`,
      };
    }
    if (typeof rawTodo.notes !== 'string') {
      return {
        ok: false,
        error: `第 ${i + 1} 筆待辦事項的備註（notes）必須為字串。`,
      };
    }
    if (typeof rawTodo.completed !== 'boolean') {
      return {
        ok: false,
        error: `第 ${i + 1} 筆待辦事項的完成狀態（completed）必須為布林值。`,
      };
    }

    let status: TodoStatus;
    if (rawTodo.status !== undefined) {
      if (
        typeof rawTodo.status !== 'string' ||
        !VALID_STATUSES.has(rawTodo.status as TodoStatus)
      ) {
        return {
          ok: false,
          error: `第 ${i + 1} 筆待辦事項的狀態（status）無效，必須為 todo、doing 或 done。`,
        };
      }
      status = rawTodo.status as TodoStatus;
    } else {
      status = rawTodo.completed ? 'done' : 'todo';
    }

    if (
      typeof rawTodo.priority !== 'string' ||
      !VALID_PRIORITIES.has(rawTodo.priority as Priority)
    ) {
      return {
        ok: false,
        error: `第 ${i + 1} 筆待辦事項的優先級（priority）無效，必須為 high、medium 或 low。`,
      };
    }
    if (
      rawTodo.dueDate !== null &&
      (typeof rawTodo.dueDate !== 'string' || !isValidDateString(rawTodo.dueDate))
    ) {
      return {
        ok: false,
        error: `第 ${i + 1} 筆待辦事項的到期日（dueDate）格式無效，必須為 null 或 YYYY-MM-DD。`,
      };
    }
    if (
      !Array.isArray(rawTodo.tags) ||
      !rawTodo.tags.every((tagId) => typeof tagId === 'string')
    ) {
      return {
        ok: false,
        error: `第 ${i + 1} 筆待辦事項的標籤欄位（tags）必須為字串陣列。`,
      };
    }
    if (typeof rawTodo.order !== 'number' || !Number.isFinite(rawTodo.order)) {
      return {
        ok: false,
        error: `第 ${i + 1} 筆待辦事項的排序值（order）必須為有效數字。`,
      };
    }
    if (typeof rawTodo.createdAt !== 'string' || rawTodo.createdAt.trim().length === 0) {
      return {
        ok: false,
        error: `第 ${i + 1} 筆待辦事項缺少有效的建立時間（createdAt）。`,
      };
    }
    if (typeof rawTodo.updatedAt !== 'string' || rawTodo.updatedAt.trim().length === 0) {
      return {
        ok: false,
        error: `第 ${i + 1} 筆待辦事項缺少有效的更新時間（updatedAt）。`,
      };
    }

    if (rawTodo.assignee !== undefined && typeof rawTodo.assignee !== 'string') {
      return {
        ok: false,
        error: `第 ${i + 1} 筆待辦事項的負責人（assignee）必須為字串。`,
      };
    }
    if (rawTodo.notionPageId !== undefined && typeof rawTodo.notionPageId !== 'string') {
      return {
        ok: false,
        error: `第 ${i + 1} 筆待辦事項的 notionPageId 必須為字串。`,
      };
    }

    validatedTodos.push({
      id: rawTodo.id,
      title: rawTodo.title.trim(),
      notes: rawTodo.notes,
      ...(typeof rawTodo.assignee === 'string'
        ? { assignee: rawTodo.assignee.trim() }
        : {}),
      ...(typeof rawTodo.notionPageId === 'string' && rawTodo.notionPageId.trim()
        ? { notionPageId: rawTodo.notionPageId.trim() }
        : {}),
      status,
      completed: status === 'done',
      priority: rawTodo.priority as Priority,
      dueDate: rawTodo.dueDate,
      tags: Array.from(new Set(rawTodo.tags)),
      order: rawTodo.order,
      createdAt: rawTodo.createdAt,
      updatedAt: rawTodo.updatedAt,
    });
  }

  const data: NotebookBackupV1 = {
    version: 1,
    exportedAt: parsed.exportedAt,
    tags: validatedTags,
    todos: validatedTodos,
  };

  if (theme !== undefined) {
    data.theme = theme;
  }

  return { ok: true, data };
}

export function mergeBackupData(
  current: { todos: TodoItem[]; tags: TagDefinition[] },
  incoming: NotebookBackupV1,
): MergeBackupResult {
  const mergedTags: TagDefinition[] = current.tags.map((tag) => ({ ...tag }));
  const existingTagById = new Map<string, TagDefinition>();
  const existingTagByLowerName = new Map<string, TagDefinition>();

  for (const tag of mergedTags) {
    existingTagById.set(tag.id, tag);
    existingTagByLowerName.set(tag.name.trim().toLowerCase(), tag);
  }

  const tagIdRemap = new Map<string, string>();
  let addedTags = 0;

  for (const incTag of incoming.tags) {
    const normalizedName = incTag.name.trim();
    const lowerName = normalizedName.toLowerCase();

    const matchedById = existingTagById.get(incTag.id);
    if (matchedById) {
      tagIdRemap.set(incTag.id, matchedById.id);
      continue;
    }

    const matchedByName = existingTagByLowerName.get(lowerName);
    if (matchedByName) {
      tagIdRemap.set(incTag.id, matchedByName.id);
      continue;
    }

    const newTag: TagDefinition = {
      id: incTag.id,
      name: normalizedName,
      color: incTag.color,
    };
    mergedTags.push(newTag);
    existingTagById.set(newTag.id, newTag);
    existingTagByLowerName.set(lowerName, newTag);
    tagIdRemap.set(incTag.id, newTag.id);
    addedTags += 1;
  }

  const validTagIds = new Set(mergedTags.map((tag) => tag.id));
  const sortedCurrentTodos = [...current.todos]
    .sort((a, b) => a.order - b.order)
    .map((todo) => ({ ...todo, tags: [...todo.tags] }));

  const existingTodoIds = new Set(sortedCurrentTodos.map((todo) => todo.id));
  const sortedIncomingTodos = [...incoming.todos].sort((a, b) => a.order - b.order);

  const mergedTodos: TodoItem[] = [...sortedCurrentTodos];
  let addedTodos = 0;

  for (const incTodo of sortedIncomingTodos) {
    if (existingTodoIds.has(incTodo.id)) {
      continue;
    }

    const remappedTags = Array.from(
      new Set(
        incTodo.tags
          .map((tagId) => tagIdRemap.get(tagId) ?? tagId)
          .filter((tagId) => validTagIds.has(tagId)),
      ),
    );

    mergedTodos.push({
      ...incTodo,
      completed: incTodo.status === 'done',
      tags: remappedTags,
    });
    existingTodoIds.add(incTodo.id);
    addedTodos += 1;
  }

  const normalizedTodos = mergedTodos.map((todo, index) => ({
    ...todo,
    order: index,
  }));

  return {
    todos: normalizedTodos,
    tags: mergedTags,
    addedTodos,
    addedTags,
  };
}
