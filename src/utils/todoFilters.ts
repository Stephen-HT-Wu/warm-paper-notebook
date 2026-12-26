import type { Priority, TagDefinition, TodoFilterState, TodoItem } from '../types/todo';
import { getTodayDateString } from './date';

export interface TodoStats {
  total: number;
  active: number;
  completed: number;
  todayCount: number;
  overdueCount: number;
  completionRate: number;
}

const PRIORITY_RANK: Record<Priority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

function compareByCreatedAtDesc(a: TodoItem, b: TodoItem): number {
  const timeA = Date.parse(a.createdAt);
  const timeB = Date.parse(b.createdAt);
  if (Number.isFinite(timeA) && Number.isFinite(timeB) && timeA !== timeB) {
    return timeB - timeA;
  }
  const lex = b.createdAt.localeCompare(a.createdAt);
  if (lex !== 0) {
    return lex;
  }
  return a.order - b.order;
}

export function filterAndSortTodos(
  todos: TodoItem[],
  tags: TagDefinition[],
  filter: TodoFilterState,
  today: string = getTodayDateString(),
): TodoItem[] {
  const tagMap = new Map<string, TagDefinition>();
  for (const tag of tags) {
    tagMap.set(tag.id, tag);
  }

  const normalizedSearch = filter.search.trim().toLowerCase();

  const filtered = todos.filter((todo) => {
    if (filter.quickView === 'today') {
      if (todo.dueDate !== today) {
        return false;
      }
    } else if (filter.quickView === 'overdue') {
      if (todo.completed || todo.dueDate === null || todo.dueDate >= today) {
        return false;
      }
    }

    if (filter.status === 'active' && todo.completed) {
      return false;
    }
    if (filter.status === 'completed' && !todo.completed) {
      return false;
    }

    if (filter.priority !== 'all' && todo.priority !== filter.priority) {
      return false;
    }

    if (filter.tagId !== null && !todo.tags.includes(filter.tagId)) {
      return false;
    }

    if (normalizedSearch.length > 0) {
      const matchesTitle = todo.title.toLowerCase().includes(normalizedSearch);
      const matchesNotes = todo.notes.toLowerCase().includes(normalizedSearch);
      const matchesTag = todo.tags.some((tagId) => {
        const tag = tagMap.get(tagId);
        return tag ? tag.name.toLowerCase().includes(normalizedSearch) : false;
      });
      if (!matchesTitle && !matchesNotes && !matchesTag) {
        return false;
      }
    }

    return true;
  });

  const sorted = [...filtered];

  switch (filter.sortMode) {
    case 'manual':
      sorted.sort((a, b) => a.order - b.order);
      break;
    case 'dueDate':
      sorted.sort((a, b) => {
        if (a.dueDate === null && b.dueDate === null) {
          const priorityDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
          return priorityDiff !== 0 ? priorityDiff : a.order - b.order;
        }
        if (a.dueDate === null) {
          return 1;
        }
        if (b.dueDate === null) {
          return -1;
        }
        const dateDiff = a.dueDate.localeCompare(b.dueDate);
        if (dateDiff !== 0) {
          return dateDiff;
        }
        const priorityDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        return priorityDiff !== 0 ? priorityDiff : a.order - b.order;
      });
      break;
    case 'priority':
      sorted.sort((a, b) => {
        const priorityDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        return priorityDiff !== 0 ? priorityDiff : a.order - b.order;
      });
      break;
    case 'createdAt':
      sorted.sort(compareByCreatedAtDesc);
      break;
  }

  return sorted;
}

/**
 * Reorders activeId to overId's position within visibleIds, reassigning ONLY the
 * sorted order slots originally held by visibleIds so hidden items keep their exact
 * relative order. Returns a new array sorted by order ascending.
 */
export function reorderTodos(
  allTodos: TodoItem[],
  visibleIds: string[],
  activeId: string,
  overId: string,
): TodoItem[] {
  const sortedCopy = [...allTodos].sort((a, b) => a.order - b.order);

  if (activeId === overId) {
    return sortedCopy;
  }

  const todoById = new Map<string, TodoItem>();
  for (const todo of allTodos) {
    todoById.set(todo.id, todo);
  }

  const validVisibleIds = visibleIds.filter((id) => todoById.has(id));
  const oldIndex = validVisibleIds.indexOf(activeId);
  const newIndex = validVisibleIds.indexOf(overId);

  if (oldIndex === -1 || newIndex === -1) {
    return sortedCopy;
  }

  const sortedSlots = validVisibleIds
    .map((id) => todoById.get(id)!.order)
    .sort((a, b) => a - b);

  const reorderedVisibleIds = [...validVisibleIds];
  const [movedId] = reorderedVisibleIds.splice(oldIndex, 1);
  reorderedVisibleIds.splice(newIndex, 0, movedId);

  const newOrderById = new Map<string, number>();
  for (let i = 0; i < reorderedVisibleIds.length; i += 1) {
    newOrderById.set(reorderedVisibleIds[i], sortedSlots[i]);
  }

  return allTodos
    .map((todo) => {
      const assignedOrder = newOrderById.get(todo.id);
      if (assignedOrder === undefined || assignedOrder === todo.order) {
        return todo;
      }
      return {
        ...todo,
        order: assignedOrder,
      };
    })
    .sort((a, b) => a.order - b.order);
}

export function computeTodoStats(
  todos: TodoItem[],
  today: string = getTodayDateString(),
): TodoStats {
  const total = todos.length;
  let completed = 0;
  let todayCount = 0;
  let overdueCount = 0;

  for (const todo of todos) {
    if (todo.completed) {
      completed += 1;
    } else if (todo.dueDate !== null && todo.dueDate < today) {
      overdueCount += 1;
    }

    if (todo.dueDate === today) {
      todayCount += 1;
    }
  }

  const active = total - completed;
  const completionRate = total === 0 ? 0 : Math.round((completed / total) * 100);

  return {
    total,
    active,
    completed,
    todayCount,
    overdueCount,
    completionRate,
  };
}
