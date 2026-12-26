import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  NotebookBackupV1,
  TagColorKey,
  TagDefinition,
  TodoDraft,
  TodoItem,
  TodoStatus,
  UndoSnapshot,
} from '../types/todo';
import { mergeBackupData } from '../utils/backup';
import { loadInitialNotebookData, saveTags, saveTodos } from '../utils/storage';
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

export function useTodos() {
  const initialDataRef = useRef<{ todos: TodoItem[]; tags: TagDefinition[] } | null>(null);
  if (initialDataRef.current === null) {
    initialDataRef.current = loadInitialNotebookData();
  }

  const [todos, setTodos] = useState<TodoItem[]>(() => initialDataRef.current!.todos);
  const [tags, setTags] = useState<TagDefinition[]>(() => initialDataRef.current!.tags);
  const [undoSnapshot, setUndoSnapshot] = useState<UndoSnapshot | null>(null);

  const todosRef = useRef<TodoItem[]>(todos);
  const tagsRef = useRef<TagDefinition[]>(tags);
  const undoSnapshotRef = useRef<UndoSnapshot | null>(undoSnapshot);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    return () => {
      clearUndoTimer();
    };
  }, [clearUndoTimer]);

  const pushUndoSnapshot = useCallback(
    (label: string, snapshotTodos: TodoItem[], snapshotTags: TagDefinition[]) => {
      clearUndoTimer();
      const snapshot: UndoSnapshot = {
        label,
        todos: snapshotTodos.map((todo) => ({ ...todo, tags: [...todo.tags] })),
        tags: snapshotTags.map((tag) => ({ ...tag })),
      };
      undoSnapshotRef.current = snapshot;
      setUndoSnapshot(snapshot);
      undoTimerRef.current = setTimeout(() => {
        undoSnapshotRef.current = null;
        setUndoSnapshot(null);
        undoTimerRef.current = null;
      }, UNDO_TIMEOUT_MS);
    },
    [clearUndoTimer],
  );

  const dismissUndo = useCallback(() => {
    clearUndoTimer();
    undoSnapshotRef.current = null;
    setUndoSnapshot(null);
  }, [clearUndoTimer]);

  const undo = useCallback(() => {
    const snapshot = undoSnapshotRef.current;
    if (!snapshot) {
      return;
    }
    clearUndoTimer();
    const restoredTodos = snapshot.todos.map((todo) => ({
      ...todo,
      tags: [...todo.tags],
    }));
    const restoredTags = snapshot.tags.map((tag) => ({ ...tag }));
    todosRef.current = restoredTodos;
    tagsRef.current = restoredTags;
    undoSnapshotRef.current = null;
    setTodos(restoredTodos);
    setTags(restoredTags);
    setUndoSnapshot(null);
  }, [clearUndoTimer]);

  const addTodo = useCallback((draft: TodoDraft): TodoItem | null => {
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

    const newTodo: TodoItem = {
      id: generateId('todo'),
      title: trimmedTitle,
      notes: (draft.notes ?? '').trim(),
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
    return newTodo;
  }, []);

  const updateTodo = useCallback((id: string, updates: TodoUpdates) => {
    const now = new Date().toISOString();
    const validTagIds = new Set(tagsRef.current.map((tag) => tag.id));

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

      return {
        ...todo,
        ...updates,
        title: nextTitle,
        notes: updates.notes !== undefined ? updates.notes : todo.notes,
        status: nextStatus,
        completed: nextStatus === 'done',
        tags: nextTags,
        updatedAt: now,
      };
    });

    todosRef.current = nextTodos;
    setTodos(nextTodos);
  }, []);

  const setTodoStatus = useCallback((id: string, status: TodoStatus) => {
    const now = new Date().toISOString();
    const nextTodos = todosRef.current.map((todo) =>
      todo.id === id && todo.status !== status
        ? { ...todo, status, completed: status === 'done', updatedAt: now }
        : todo,
    );
    todosRef.current = nextTodos;
    setTodos(nextTodos);
  }, []);

  const toggleTodo = useCallback((id: string) => {
    const now = new Date().toISOString();
    const nextTodos = todosRef.current.map((todo) => {
      if (todo.id !== id) return todo;
      const nextStatus: TodoStatus = todo.status === 'done' ? 'todo' : 'done';
      return {
        ...todo,
        status: nextStatus,
        completed: nextStatus === 'done',
        updatedAt: now,
      };
    });
    todosRef.current = nextTodos;
    setTodos(nextTodos);
  }, []);

  const deleteTodo = useCallback(
    (id: string) => {
      const currentTodos = todosRef.current;
      const target = currentTodos.find((todo) => todo.id === id);
      if (!target) {
        return;
      }

      pushUndoSnapshot(
        `已刪除「${truncateLabelTitle(target.title)}」`,
        currentTodos,
        tagsRef.current,
      );

      const nextTodos = currentTodos
        .filter((todo) => todo.id !== id)
        .map((todo, index) => ({ ...todo, order: index }));

      todosRef.current = nextTodos;
      setTodos(nextTodos);
    },
    [pushUndoSnapshot],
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
      const nextTodos = moveTodoToStatus(todosRef.current, activeId, targetStatus, overId);
      todosRef.current = nextTodos;
      setTodos(nextTodos);
    },
    [],
  );

  const clearCompleted = useCallback((): number => {
    const currentTodos = todosRef.current;
    const completedCount = currentTodos.filter((todo) => todo.status === 'done').length;
    if (completedCount === 0) {
      return 0;
    }

    pushUndoSnapshot(
      `已清除 ${completedCount} 筆已完成事項`,
      currentTodos,
      tagsRef.current,
    );

    const nextTodos = currentTodos
      .filter((todo) => todo.status !== 'done')
      .map((todo, index) => ({ ...todo, order: index }));

    todosRef.current = nextTodos;
    setTodos(nextTodos);
    return completedCount;
  }, [pushUndoSnapshot]);

  const batchSetStatus = useCallback((ids: string[], status: TodoStatus) => {
    if (ids.length === 0) {
      return;
    }
    const idSet = new Set(ids);
    const now = new Date().toISOString();

    const nextTodos = todosRef.current.map((todo) =>
      idSet.has(todo.id) && todo.status !== status
        ? { ...todo, status, completed: status === 'done', updatedAt: now }
        : todo,
    );

    todosRef.current = nextTodos;
    setTodos(nextTodos);
  }, []);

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
      const deleteCount = currentTodos.filter((todo) => idSet.has(todo.id)).length;
      if (deleteCount === 0) {
        return;
      }

      pushUndoSnapshot(
        `已刪除 ${deleteCount} 筆待辦事項`,
        currentTodos,
        tagsRef.current,
      );

      const nextTodos = currentTodos
        .filter((todo) => !idSet.has(todo.id))
        .map((todo, index) => ({ ...todo, order: index }));

      todosRef.current = nextTodos;
      setTodos(nextTodos);
    },
    [pushUndoSnapshot],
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
