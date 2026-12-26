import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  NotebookBackupV1,
  NotionSyncState,
  TagColorKey,
  TagDefinition,
  TodoDraft,
  TodoItem,
  TodoStatus,
  UndoSnapshot,
} from '../types/todo';
import { mergeBackupData } from '../utils/backup';
import {
  createNotionTodo,
  deleteNotionTodo,
  extractNotionCategory,
  fetchNotionHealth,
  fetchNotionTodos,
  restoreNotionTodo,
  savePasscode,
  updateNotionTodo,
  type NotionCategory,
  type NotionTodoDTO,
} from '../utils/notionApi';
import { DEFAULT_TAGS, loadInitialNotebookData, saveTags, saveTodos } from '../utils/storage';
import { moveTodoToStatus, reorderTodos } from '../utils/todoFilters';

export interface ImportBackupSummary {
  addedTodos: number;
  totalTodos: number;
  addedTags: number;
}

export type TodoUpdates = Partial<Omit<TodoItem, 'id' | 'createdAt'>>;

const UNDO_TIMEOUT_MS = 6000;

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${randomPart}`;
}

function truncateLabelTitle(title: string, maxLength = 22): string {
  if (title.length <= maxLength) {
    return title;
  }
  return `${title.slice(0, maxLength)}…`;
}

function normalizeNotionPageId(pageId?: string): string {
  return (pageId ?? '').replace(/-/g, '').toLowerCase();
}

function isCategoryTag(tagId: string, tags: TagDefinition[]): boolean {
  if (tagId === 'tag-work' || tagId === 'tag-life') {
    return true;
  }
  const found = tags.find((tag) => tag.id === tagId);
  const name = found?.name.trim();
  return name === '工作' || name === '生活';
}

function reconcileRemoteNotionTodos(
  remoteTodos: NotionTodoDTO[],
  currentTodos: TodoItem[],
  currentTags: TagDefinition[],
): { todos: TodoItem[]; tags: TagDefinition[] } {
  const nextTags = currentTags.map((tag) => ({ ...tag }));

  const ensureCategoryTagId = (category: NotionCategory): string => {
    const byName = nextTags.find((tag) => tag.name.trim() === category);
    if (byName) return byName.id;
    const defaultId = category === '工作' ? 'tag-work' : 'tag-life';
    const byId = nextTags.find((tag) => tag.id === defaultId);
    if (byId) return byId.id;
    const defaultDef = DEFAULT_TAGS.find((tag) => tag.id === defaultId);
    if (defaultDef) {
      nextTags.push({ ...defaultDef });
      return defaultDef.id;
    }
    return defaultId;
  };

  const localByNormalizedPageId = new Map<string, TodoItem>();
  for (const todo of currentTodos) {
    if (todo.notionPageId) {
      localByNormalizedPageId.set(normalizeNotionPageId(todo.notionPageId), todo);
    } else if (todo.id.startsWith('notion-')) {
      localByNormalizedPageId.set(todo.id.slice('notion-'.length).toLowerCase(), todo);
    }
  }

  const syncedTodos: TodoItem[] = remoteTodos.map((remote, index) => {
    const normKey = normalizeNotionPageId(remote.notionPageId);
    const existing = localByNormalizedPageId.get(normKey);
    const nonCategoryTags = existing
      ? existing.tags.filter((tagId) => !isCategoryTag(tagId, nextTags))
      : [];
    const categoryTagIds = remote.category ? [ensureCategoryTagId(remote.category)] : [];

    return {
      id: existing?.id ?? remote.id,
      notionPageId: remote.notionPageId,
      title: remote.title,
      notes: existing?.notes ?? '',
      assignee: remote.assignee,
      status: remote.status,
      completed: remote.status === 'done',
      priority: remote.priority,
      dueDate: existing?.dueDate ?? null,
      tags: Array.from(new Set([...categoryTagIds, ...nonCategoryTags])),
      order: existing?.order ?? index,
      createdAt: remote.createdAt,
      updatedAt: remote.updatedAt,
    };
  });

  // Preserve purely local items (no notionPageId and not notion-* id)
  const localOnlyTodos = currentTodos.filter(
    (todo) => !todo.notionPageId && !todo.id.startsWith('notion-'),
  );

  const combined = [...syncedTodos, ...localOnlyTodos]
    .sort((a, b) => a.order - b.order)
    .map((todo, index) => ({ ...todo, order: index }));

  return { todos: combined, tags: nextTags };
}

export function useTodos() {
  const initialDataRef = useRef<{ todos: TodoItem[]; tags: TagDefinition[] } | null>(null);
  if (initialDataRef.current === null) {
    initialDataRef.current = loadInitialNotebookData();
  }

  const [todos, setTodos] = useState<TodoItem[]>(() => initialDataRef.current!.todos);
  const [tags, setTags] = useState<TagDefinition[]>(() => initialDataRef.current!.tags);
  const [undoSnapshot, setUndoSnapshot] = useState<UndoSnapshot | null>(null);
  const [notionSync, setNotionSync] = useState<NotionSyncState>({
    status: 'local',
    lastSyncedAt: null,
    error: null,
    passcodeRequired: false,
  });

  const todosRef = useRef<TodoItem[]>(todos);
  const tagsRef = useRef<TagDefinition[]>(tags);
  const undoSnapshotRef = useRef<UndoSnapshot | null>(undoSnapshot);
  const deletedNotionPageIdsRef = useRef<string[]>([]);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notionConnectedRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);

  todosRef.current = todos;
  tagsRef.current = tags;
  undoSnapshotRef.current = undoSnapshot;

  useEffect(() => {
    saveTodos(todos);
  }, [todos]);

  useEffect(() => {
    saveTags(tags);
  }, [tags]);

  const clearUndoTimer = useCallback(() => {
    if (undoTimerRef.current !== null) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearUndoTimer();
    };
  }, [clearUndoTimer]);

  const handleApiFailure = useCallback((status: number, code: string, message: string) => {
    if (status === 401 || code === 'passcode_required') {
      notionConnectedRef.current = false;
      setNotionSync((prev) => ({
        ...prev,
        status: 'locked',
        passcodeRequired: true,
        error: message,
      }));
      return;
    }
    if (status === 503 || code === 'notion_not_configured') {
      notionConnectedRef.current = false;
      setNotionSync((prev) => ({
        ...prev,
        status: 'unconfigured',
        error: message,
      }));
      return;
    }
    setNotionSync((prev) => ({
      ...prev,
      status: 'error',
      error: message,
    }));
  }, []);

  const syncWithNotion = useCallback(
    async (passcodeOverride?: string): Promise<{ ok: boolean; error?: string }> => {
      const health = await fetchNotionHealth(passcodeOverride);
      if (!isMountedRef.current) {
        return { ok: false };
      }

      if (health.mode === 'local') {
        notionConnectedRef.current = false;
        setNotionSync((prev) =>
          prev.status === 'local' && !prev.error && !prev.passcodeRequired && !prev.lastSyncedAt
            ? prev
            : {
                status: 'local',
                lastSyncedAt: null,
                error: null,
                passcodeRequired: false,
              },
        );
        return { ok: false };
      }

      if (!health.configured) {
        notionConnectedRef.current = false;
        setNotionSync({
          status: 'unconfigured',
          lastSyncedAt: null,
          error: '尚未設定 NOTION_TOKEN（請於 .dev.vars 或 Cloudflare Worker Secrets 設定）',
          passcodeRequired: health.passcodeRequired,
        });
        return { ok: false, error: '尚未設定 NOTION_TOKEN' };
      }

      if (health.passcodeRequired && !health.authenticated) {
        notionConnectedRef.current = false;
        setNotionSync({
          status: 'locked',
          lastSyncedAt: null,
          error: passcodeOverride ? '密碼不正確，請重新輸入' : null,
          passcodeRequired: true,
        });
        return { ok: false, error: '密碼不正確，請重新輸入' };
      }

      if (passcodeOverride !== undefined) {
        savePasscode(passcodeOverride);
      }

      setNotionSync((prev) => ({
        ...prev,
        status: 'syncing',
        error: null,
        passcodeRequired: health.passcodeRequired,
      }));

      const res = await fetchNotionTodos(passcodeOverride);
      if (!res.ok) {
        handleApiFailure(res.status, res.code, res.message);
        return { ok: false, error: res.message };
      }

      const reconciled = reconcileRemoteNotionTodos(
        res.data.todos,
        todosRef.current,
        tagsRef.current,
      );
      todosRef.current = reconciled.todos;
      tagsRef.current = reconciled.tags;
      setTodos(reconciled.todos);
      setTags(reconciled.tags);

      notionConnectedRef.current = true;
      setNotionSync({
        status: 'synced',
        lastSyncedAt: res.data.syncedAt,
        error: null,
        passcodeRequired: health.passcodeRequired,
      });

      return { ok: true };
    },
    [handleApiFailure],
  );

  useEffect(() => {
    void syncWithNotion();
  }, [syncWithNotion]);

  const unlockNotion = useCallback(
    async (passcode: string): Promise<{ ok: boolean; error?: string }> => {
      return syncWithNotion(passcode.trim());
    },
    [syncWithNotion],
  );

  const lockNotion = useCallback(() => {
    savePasscode('');
    notionConnectedRef.current = false;
    setNotionSync((prev) => ({
      ...prev,
      status: prev.passcodeRequired ? 'locked' : prev.status,
      error: null,
    }));
  }, []);

  const syncTodoUpdateToNotion = useCallback(
    (
      todo: TodoItem,
      patch: {
        title?: string;
        priority?: TodoItem['priority'];
        category?: NotionCategory | null;
        status?: TodoStatus;
        assignee?: string;
      },
    ) => {
      if (!notionConnectedRef.current || !todo.notionPageId) {
        return;
      }
      const pageId = todo.notionPageId;
      void updateNotionTodo(pageId, patch).then((res) => {
        if (!res.ok) {
          handleApiFailure(res.status, res.code, res.message);
          return;
        }
        setNotionSync((prev) => ({
          ...prev,
          status: 'synced',
          lastSyncedAt: new Date().toISOString(),
          error: null,
        }));
      });
    },
    [handleApiFailure],
  );

  const pushUndoSnapshot = useCallback(
    (
      label: string,
      snapshotTodos: TodoItem[],
      snapshotTags: TagDefinition[],
      deletedNotionPageIds: string[] = [],
    ) => {
      clearUndoTimer();
      const snapshot: UndoSnapshot = {
        label,
        todos: snapshotTodos.map((todo) => ({ ...todo, tags: [...todo.tags] })),
        tags: snapshotTags.map((tag) => ({ ...tag })),
      };
      undoSnapshotRef.current = snapshot;
      deletedNotionPageIdsRef.current = deletedNotionPageIds;
      setUndoSnapshot(snapshot);
      undoTimerRef.current = setTimeout(() => {
        undoSnapshotRef.current = null;
        deletedNotionPageIdsRef.current = [];
        setUndoSnapshot(null);
        undoTimerRef.current = null;
      }, UNDO_TIMEOUT_MS);
    },
    [clearUndoTimer],
  );

  const dismissUndo = useCallback(() => {
    clearUndoTimer();
    undoSnapshotRef.current = null;
    deletedNotionPageIdsRef.current = [];
    setUndoSnapshot(null);
  }, [clearUndoTimer]);

  const undo = useCallback(() => {
    const snapshot = undoSnapshotRef.current;
    if (!snapshot) {
      return;
    }
    const pageIdsToRestore = [...deletedNotionPageIdsRef.current];
    clearUndoTimer();
    const restoredTodos = snapshot.todos.map((todo) => ({
      ...todo,
      tags: [...todo.tags],
    }));
    const restoredTags = snapshot.tags.map((tag) => ({ ...tag }));
    todosRef.current = restoredTodos;
    tagsRef.current = restoredTags;
    undoSnapshotRef.current = null;
    deletedNotionPageIdsRef.current = [];
    setTodos(restoredTodos);
    setTags(restoredTags);
    setUndoSnapshot(null);

    if (notionConnectedRef.current && pageIdsToRestore.length > 0) {
      void Promise.all(pageIdsToRestore.map((pageId) => restoreNotionTodo(pageId))).then(
        (results) => {
          const failed = results.find((res) => !res.ok);
          if (failed && !failed.ok) {
            handleApiFailure(failed.status, failed.code, failed.message);
            return;
          }
          setNotionSync((prev) => ({
            ...prev,
            status: 'synced',
            lastSyncedAt: new Date().toISOString(),
            error: null,
          }));
        },
      );
    }
  }, [clearUndoTimer, handleApiFailure]);

  const addTodo = useCallback(
    (draft: TodoDraft): TodoItem | null => {
      const trimmedTitle = draft.title.trim();
      if (!trimmedTitle) {
        return null;
      }

      const now = new Date().toISOString();
      const validTagIds = new Set(tagsRef.current.map((tag) => tag.id));
      const cleanedTags = Array.from(
        new Set((draft.tags ?? []).filter((tagId) => validTagIds.has(tagId))),
      );
      const initialStatus: TodoStatus = draft.status ?? 'todo';
      const cleanedAssignee = (draft.assignee ?? '').trim();

      const newTodo: TodoItem = {
        id: generateId('todo'),
        title: trimmedTitle,
        notes: (draft.notes ?? '').trim(),
        assignee: cleanedAssignee,
        status: initialStatus,
        completed: initialStatus === 'done',
        priority: draft.priority ?? 'medium',
        dueDate: draft.dueDate ?? null,
        tags: cleanedTags,
        order: 0,
        createdAt: now,
        updatedAt: now,
      };

      const nextTodos = [
        newTodo,
        ...todosRef.current.map((todo, index) => ({
          ...todo,
          order: index + 1,
        })),
      ];

      todosRef.current = nextTodos;
      setTodos(nextTodos);

      if (notionConnectedRef.current) {
        const category = extractNotionCategory(cleanedTags, tagsRef.current);
        void createNotionTodo({
          title: trimmedTitle.slice(0, 50),
          priority: newTodo.priority,
          category,
          status: initialStatus,
          assignee: cleanedAssignee,
        }).then((res) => {
          if (!res.ok) {
            handleApiFailure(res.status, res.code, res.message);
            return;
          }
          const createdRemote = res.data.todo;
          if (createdRemote) {
            const attached = todosRef.current.map((item) =>
              item.id === newTodo.id
                ? {
                    ...item,
                    notionPageId: createdRemote.notionPageId,
                    updatedAt: createdRemote.updatedAt,
                  }
                : item,
            );
            todosRef.current = attached;
            setTodos(attached);
          }
          setNotionSync((prev) => ({
            ...prev,
            status: 'synced',
            lastSyncedAt: new Date().toISOString(),
            error: null,
          }));
        });
      }

      return newTodo;
    },
    [handleApiFailure],
  );

  const updateTodo = useCallback(
    (id: string, updates: TodoUpdates) => {
      const now = new Date().toISOString();
      const validTagIds = new Set(tagsRef.current.map((tag) => tag.id));
      let updatedTarget: TodoItem | null = null;

      const nextTodos = todosRef.current.map((todo) => {
        if (todo.id !== id) {
          return todo;
        }

        const nextTitle =
          updates.title !== undefined
            ? updates.title.trim() || todo.title
            : todo.title;

        const nextTags =
          updates.tags !== undefined
            ? Array.from(new Set(updates.tags.filter((tagId) => validTagIds.has(tagId))))
            : todo.tags;

        let nextStatus = todo.status;
        if (updates.status !== undefined) {
          nextStatus = updates.status;
        } else if (updates.completed !== undefined) {
          nextStatus = updates.completed ? 'done' : 'todo';
        }

        const nextAssignee =
          updates.assignee !== undefined
            ? updates.assignee.trim()
            : (todo.assignee ?? '');

        const nextItem: TodoItem = {
          ...todo,
          ...updates,
          title: nextTitle,
          notes: updates.notes !== undefined ? updates.notes : todo.notes,
          assignee: nextAssignee,
          status: nextStatus,
          completed: nextStatus === 'done',
          tags: nextTags,
          updatedAt: now,
        };
        updatedTarget = nextItem;
        return nextItem;
      });

      todosRef.current = nextTodos;
      setTodos(nextTodos);

      if (updatedTarget) {
        const target = updatedTarget as TodoItem;
        syncTodoUpdateToNotion(target, {
          title: target.title.slice(0, 50),
          priority: target.priority,
          category: extractNotionCategory(target.tags, tagsRef.current),
          status: target.status,
          assignee: target.assignee ?? '',
        });
      }
    },
    [syncTodoUpdateToNotion],
  );

  const setTodoStatus = useCallback(
    (id: string, status: TodoStatus) => {
      const now = new Date().toISOString();
      let changedItem: TodoItem | null = null;
      const nextTodos = todosRef.current.map((todo) => {
        if (todo.id === id && todo.status !== status) {
          const updated = { ...todo, status, completed: status === 'done', updatedAt: now };
          changedItem = updated;
          return updated;
        }
        return todo;
      });
      todosRef.current = nextTodos;
      setTodos(nextTodos);

      if (changedItem) {
        syncTodoUpdateToNotion(changedItem, { status });
      }
    },
    [syncTodoUpdateToNotion],
  );

  const toggleTodo = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      let changedItem: TodoItem | null = null;
      const nextTodos = todosRef.current.map((todo) => {
        if (todo.id !== id) return todo;
        const nextStatus: TodoStatus = todo.status === 'done' ? 'todo' : 'done';
        const updated = {
          ...todo,
          status: nextStatus,
          completed: nextStatus === 'done',
          updatedAt: now,
        };
        changedItem = updated;
        return updated;
      });
      todosRef.current = nextTodos;
      setTodos(nextTodos);

      if (changedItem) {
        const target = changedItem as TodoItem;
        syncTodoUpdateToNotion(target, { status: target.status });
      }
    },
    [syncTodoUpdateToNotion],
  );

  const deleteTodo = useCallback(
    (id: string) => {
      const currentTodos = todosRef.current;
      const target = currentTodos.find((todo) => todo.id === id);
      if (!target) {
        return;
      }

      const deletedPageIds = target.notionPageId ? [target.notionPageId] : [];
      pushUndoSnapshot(
        `已刪除「${truncateLabelTitle(target.title)}」`,
        currentTodos,
        tagsRef.current,
        deletedPageIds,
      );

      const nextTodos = currentTodos
        .filter((todo) => todo.id !== id)
        .map((todo, index) => ({ ...todo, order: index }));

      todosRef.current = nextTodos;
      setTodos(nextTodos);

      if (notionConnectedRef.current && target.notionPageId) {
        void deleteNotionTodo(target.notionPageId).then((res) => {
          if (!res.ok) {
            handleApiFailure(res.status, res.code, res.message);
            return;
          }
          setNotionSync((prev) => ({
            ...prev,
            status: 'synced',
            lastSyncedAt: new Date().toISOString(),
            error: null,
          }));
        });
      }
    },
    [pushUndoSnapshot, handleApiFailure],
  );

  const reorderVisibleTodos = useCallback(
    (visibleIds: string[], activeId: string, overId: string) => {
      const nextTodos = reorderTodos(todosRef.current, visibleIds, activeId, overId);
      todosRef.current = nextTodos;
      setTodos(nextTodos);
    },
    [],
  );

  const moveTodoStatusAndOrder = useCallback(
    (activeId: string, targetStatus: TodoStatus, overId?: string) => {
      const previous = todosRef.current.find((todo) => todo.id === activeId);
      const nextTodos = moveTodoToStatus(todosRef.current, activeId, targetStatus, overId);
      todosRef.current = nextTodos;
      setTodos(nextTodos);

      if (previous && previous.status !== targetStatus) {
        const moved = nextTodos.find((todo) => todo.id === activeId);
        if (moved) {
          syncTodoUpdateToNotion(moved, { status: targetStatus });
        }
      }
    },
    [syncTodoUpdateToNotion],
  );

  const clearCompleted = useCallback((): number => {
    const currentTodos = todosRef.current;
    const completedTodos = currentTodos.filter((todo) => todo.status === 'done');
    const completedCount = completedTodos.length;
    if (completedCount === 0) {
      return 0;
    }

    const deletedPageIds = completedTodos
      .map((todo) => todo.notionPageId)
      .filter((pageId): pageId is string => Boolean(pageId));

    pushUndoSnapshot(
      `已清除 ${completedCount} 筆已完成事項`,
      currentTodos,
      tagsRef.current,
      deletedPageIds,
    );

    const nextTodos = currentTodos
      .filter((todo) => todo.status !== 'done')
      .map((todo, index) => ({ ...todo, order: index }));

    todosRef.current = nextTodos;
    setTodos(nextTodos);

    if (notionConnectedRef.current && deletedPageIds.length > 0) {
      void Promise.all(deletedPageIds.map((pageId) => deleteNotionTodo(pageId))).then(
        (results) => {
          const failed = results.find((res) => !res.ok);
          if (failed && !failed.ok) {
            handleApiFailure(failed.status, failed.code, failed.message);
            return;
          }
          setNotionSync((prev) => ({
            ...prev,
            status: 'synced',
            lastSyncedAt: new Date().toISOString(),
            error: null,
          }));
        },
      );
    }

    return completedCount;
  }, [pushUndoSnapshot, handleApiFailure]);

  const batchSetStatus = useCallback(
    (ids: string[], status: TodoStatus) => {
      if (ids.length === 0) {
        return;
      }
      const idSet = new Set(ids);
      const now = new Date().toISOString();
      const changedItems: TodoItem[] = [];

      const nextTodos = todosRef.current.map((todo) => {
        if (idSet.has(todo.id) && todo.status !== status) {
          const updated = { ...todo, status, completed: status === 'done', updatedAt: now };
          changedItems.push(updated);
          return updated;
        }
        return todo;
      });

      todosRef.current = nextTodos;
      setTodos(nextTodos);

      for (const item of changedItems) {
        syncTodoUpdateToNotion(item, { status });
      }
    },
    [syncTodoUpdateToNotion],
  );

  const batchSetCompleted = useCallback(
    (ids: string[], completed: boolean) => {
      batchSetStatus(ids, completed ? 'done' : 'todo');
    },
    [batchSetStatus],
  );

  const batchDelete = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) {
        return;
      }
      const idSet = new Set(ids);
      const currentTodos = todosRef.current;
      const toDelete = currentTodos.filter((todo) => idSet.has(todo.id));
      const deleteCount = toDelete.length;
      if (deleteCount === 0) {
        return;
      }

      const deletedPageIds = toDelete
        .map((todo) => todo.notionPageId)
        .filter((pageId): pageId is string => Boolean(pageId));

      pushUndoSnapshot(
        `已刪除 ${deleteCount} 筆待辦事項`,
        currentTodos,
        tagsRef.current,
        deletedPageIds,
      );

      const nextTodos = currentTodos
        .filter((todo) => !idSet.has(todo.id))
        .map((todo, index) => ({ ...todo, order: index }));

      todosRef.current = nextTodos;
      setTodos(nextTodos);

      if (notionConnectedRef.current && deletedPageIds.length > 0) {
        void Promise.all(deletedPageIds.map((pageId) => deleteNotionTodo(pageId))).then(
          (results) => {
            const failed = results.find((res) => !res.ok);
            if (failed && !failed.ok) {
              handleApiFailure(failed.status, failed.code, failed.message);
              return;
            }
            setNotionSync((prev) => ({
              ...prev,
              status: 'synced',
              lastSyncedAt: new Date().toISOString(),
              error: null,
            }));
          },
        );
      }
    },
    [pushUndoSnapshot, handleApiFailure],
  );

  const addTag = useCallback((name: string, color: TagColorKey): TagDefinition | null => {
    const trimmed = name.trim();
    if (!trimmed) {
      return null;
    }

    const lower = trimmed.toLowerCase();
    const duplicate = tagsRef.current.find(
      (tag) => tag.name.trim().toLowerCase() === lower,
    );
    if (duplicate) {
      return null;
    }

    const newTag: TagDefinition = {
      id: generateId('tag'),
      name: trimmed,
      color,
    };

    const nextTags = [...tagsRef.current, newTag];
    tagsRef.current = nextTags;
    setTags(nextTags);
    return newTag;
  }, []);

  const deleteTag = useCallback((id: string) => {
    const nextTags = tagsRef.current.filter((tag) => tag.id !== id);
    if (nextTags.length === tagsRef.current.length) {
      return;
    }

    const now = new Date().toISOString();
    const nextTodos = todosRef.current.map((todo) =>
      todo.tags.includes(id)
        ? {
            ...todo,
            tags: todo.tags.filter((tagId) => tagId !== id),
            updatedAt: now,
          }
        : todo,
    );

    tagsRef.current = nextTags;
    todosRef.current = nextTodos;
    setTags(nextTags);
    setTodos(nextTodos);
  }, []);

  const importBackup = useCallback(
    (payload: NotebookBackupV1, mode: 'merge' | 'replace'): ImportBackupSummary => {
      dismissUndo();

      if (mode === 'replace') {
        const nextTags = payload.tags.map((tag) => ({ ...tag }));
        const validTagIds = new Set(nextTags.map((tag) => tag.id));
        const seenTodoIds = new Set<string>();
        const nextTodos = [...payload.todos]
          .sort((a, b) => a.order - b.order)
          .filter((todo) => {
            if (seenTodoIds.has(todo.id)) {
              return false;
            }
            seenTodoIds.add(todo.id);
            return true;
          })
          .map((todo, index) => ({
            ...todo,
            completed: todo.status === 'done',
            tags: todo.tags.filter((tagId) => validTagIds.has(tagId)),
            order: index,
          }));

        tagsRef.current = nextTags;
        todosRef.current = nextTodos;
        setTags(nextTags);
        setTodos(nextTodos);

        return {
          addedTodos: nextTodos.length,
          totalTodos: nextTodos.length,
          addedTags: nextTags.length,
        };
      }

      const merged = mergeBackupData(
        { todos: todosRef.current, tags: tagsRef.current },
        payload,
      );

      tagsRef.current = merged.tags;
      todosRef.current = merged.todos;
      setTags(merged.tags);
      setTodos(merged.todos);

      return {
        addedTodos: merged.addedTodos,
        totalTodos: merged.todos.length,
        addedTags: merged.addedTags,
      };
    },
    [dismissUndo],
  );

  return {
    todos,
    tags,
    undoSnapshot,
    notionSync,
    syncWithNotion,
    unlockNotion,
    lockNotion,
    addTodo,
    updateTodo,
    setTodoStatus,
    toggleTodo,
    deleteTodo,
    reorderVisibleTodos,
    moveTodoStatusAndOrder,
    clearCompleted,
    batchSetStatus,
    batchSetCompleted,
    batchDelete,
    addTag,
    deleteTag,
    importBackup,
    undo,
    dismissUndo,
  };
}
