import { describe, expect, it } from 'vitest';
import type { TagDefinition, TodoFilterState, TodoItem } from '../../types/todo';
import {
  computeTodoStats,
  filterAndSortTodos,
  moveTodoToStatus,
  reorderTodos,
} from '../todoFilters';

const TAGS: TagDefinition[] = [
  { id: 'tag-work', name: '工作', color: 'inkBlue' },
  { id: 'tag-life', name: '生活', color: 'forest' },
  { id: 'tag-idea', name: '靈感', color: 'lavender' },
];

const TODAY = '2026-12-26';

function makeTodo(overrides: Partial<TodoItem> & { id: string; order: number }): TodoItem {
  const status = overrides.status ?? (overrides.completed ? 'done' : 'todo');
  return {
    title: `Todo ${overrides.id}`,
    notes: '',
    status,
    completed: status === 'done',
    priority: 'medium',
    dueDate: null,
    tags: [],
    createdAt: '2026-12-20T08:00:00.000Z',
    updatedAt: '2026-12-20T08:00:00.000Z',
    ...overrides,
  };
}

const DEFAULT_FILTER: TodoFilterState = {
  quickView: 'all',
  status: 'all',
  priority: 'all',
  tagId: null,
  search: '',
  sortMode: 'manual',
};

describe('todoFilters utils', () => {
  const sampleTodos: TodoItem[] = [
    makeTodo({
      id: 't1',
      title: '完成季度簡報',
      notes: '加入圖表與重點摘要',
      status: 'doing',
      priority: 'high',
      dueDate: TODAY,
      tags: ['tag-work'],
      order: 0,
      createdAt: '2026-12-24T10:00:00.000Z',
    }),
    makeTodo({
      id: 't2',
      title: '購買咖啡豆',
      notes: '淺焙耶加雪菲',
      status: 'todo',
      priority: 'low',
      dueDate: '2026-12-24',
      tags: ['tag-life'],
      order: 1,
      createdAt: '2026-12-22T10:00:00.000Z',
    }),
    makeTodo({
      id: 't3',
      title: '整理閱讀摘錄',
      notes: '設計系統筆記',
      status: 'done',
      completed: true,
      priority: 'medium',
      dueDate: '2026-12-23',
      tags: ['tag-idea'],
      order: 2,
      createdAt: '2026-12-25T10:00:00.000Z',
    }),
    makeTodo({
      id: 't4',
      title: '預約牙醫回診',
      notes: '',
      status: 'todo',
      priority: 'high',
      dueDate: null,
      tags: ['tag-life'],
      order: 3,
      createdAt: '2026-12-26T09:00:00.000Z',
    }),
  ];

  describe('filterAndSortTodos', () => {
    it('filters by quickView today and overdue correctly', () => {
      const todayItems = filterAndSortTodos(
        sampleTodos,
        TAGS,
        { ...DEFAULT_FILTER, quickView: 'today' },
        TODAY,
      );
      expect(todayItems.map((t) => t.id)).toEqual(['t1']);

      // t3 is in the past but done, so only t2 should be overdue
      const overdueItems = filterAndSortTodos(
        sampleTodos,
        TAGS,
        { ...DEFAULT_FILTER, quickView: 'overdue' },
        TODAY,
      );
      expect(overdueItems.map((t) => t.id)).toEqual(['t2']);
    });

    it('filters by status (todo / doing / done), priority, and tagId', () => {
      const todoHigh = filterAndSortTodos(
        sampleTodos,
        TAGS,
        { ...DEFAULT_FILTER, status: 'todo', priority: 'high' },
        TODAY,
      );
      expect(todoHigh.map((t) => t.id)).toEqual(['t4']);

      const doingOnly = filterAndSortTodos(
        sampleTodos,
        TAGS,
        { ...DEFAULT_FILTER, status: 'doing' },
        TODAY,
      );
      expect(doingOnly.map((t) => t.id)).toEqual(['t1']);

      const doneOnly = filterAndSortTodos(
        sampleTodos,
        TAGS,
        { ...DEFAULT_FILTER, status: 'done' },
        TODAY,
      );
      expect(doneOnly.map((t) => t.id)).toEqual(['t3']);

      const lifeTag = filterAndSortTodos(
        sampleTodos,
        TAGS,
        { ...DEFAULT_FILTER, tagId: 'tag-life' },
        TODAY,
      );
      expect(lifeTag.map((t) => t.id)).toEqual(['t2', 't4']);
    });

    it('searches case-insensitively across title, notes, and tag name', () => {
      expect(
        filterAndSortTodos(
          sampleTodos,
          TAGS,
          { ...DEFAULT_FILTER, search: '簡報' },
          TODAY,
        ).map((t) => t.id),
      ).toEqual(['t1']);

      expect(
        filterAndSortTodos(
          sampleTodos,
          TAGS,
          { ...DEFAULT_FILTER, search: '耶加雪菲' },
          TODAY,
        ).map((t) => t.id),
      ).toEqual(['t2']);

      expect(
        filterAndSortTodos(
          sampleTodos,
          TAGS,
          { ...DEFAULT_FILTER, search: '靈感' },
          TODAY,
        ).map((t) => t.id),
      ).toEqual(['t3']);
    });

    it('sorts by dueDate (non-null asc, null last), priority, and createdAt (newest first)', () => {
      const byDueDate = filterAndSortTodos(
        sampleTodos,
        TAGS,
        { ...DEFAULT_FILTER, sortMode: 'dueDate' },
        TODAY,
      );
      expect(byDueDate.map((t) => t.id)).toEqual(['t3', 't2', 't1', 't4']);

      const byPriority = filterAndSortTodos(
        sampleTodos,
        TAGS,
        { ...DEFAULT_FILTER, sortMode: 'priority' },
        TODAY,
      );
      expect(byPriority.map((t) => t.id)).toEqual(['t1', 't4', 't3', 't2']);

      const byCreatedAt = filterAndSortTodos(
        sampleTodos,
        TAGS,
        { ...DEFAULT_FILTER, sortMode: 'createdAt' },
        TODAY,
      );
      expect(byCreatedAt.map((t) => t.id)).toEqual(['t4', 't3', 't1', 't2']);
    });
  });

  describe('reorderTodos', () => {
    it('reorders visible subset while preserving hidden items exact order slots', () => {
      const all: TodoItem[] = [
        makeTodo({ id: 'a', order: 0 }),
        makeTodo({ id: 'b', order: 1 }),
        makeTodo({ id: 'c', order: 2 }),
        makeTodo({ id: 'd', order: 3 }),
        makeTodo({ id: 'e', order: 4 }),
      ];

      const result = reorderTodos(all, ['a', 'c', 'e'], 'e', 'a');

      expect(result.map((t) => ({ id: t.id, order: t.order }))).toEqual([
        { id: 'e', order: 0 },
        { id: 'b', order: 1 },
        { id: 'a', order: 2 },
        { id: 'd', order: 3 },
        { id: 'c', order: 4 },
      ]);
    });

    it('returns sorted copy unchanged when activeId equals overId or ids are unknown', () => {
      const all: TodoItem[] = [
        makeTodo({ id: 'x', order: 2 }),
        makeTodo({ id: 'y', order: 0 }),
      ];
      expect(reorderTodos(all, ['y', 'x'], 'x', 'x').map((t) => t.id)).toEqual(['y', 'x']);
      expect(reorderTodos(all, ['y', 'x'], 'missing', 'x').map((t) => t.id)).toEqual([
        'y',
        'x',
      ]);
    });
  });

  describe('moveTodoToStatus', () => {
    it('moves a card across Kanban columns and syncs completed boolean', () => {
      const movedToDone = moveTodoToStatus(sampleTodos, 't2', 'done');
      const target = movedToDone.find((t) => t.id === 't2')!;
      expect(target.status).toBe('done');
      expect(target.completed).toBe(true);
      expect(movedToDone.map((t) => t.order)).toEqual([0, 1, 2, 3]);

      const movedBackToDoing = moveTodoToStatus(movedToDone, 't2', 'doing', 't1');
      const movedTarget = movedBackToDoing.find((t) => t.id === 't2')!;
      expect(movedTarget.status).toBe('doing');
      expect(movedTarget.completed).toBe(false);
    });
  });

  describe('computeTodoStats', () => {
    it('calculates counts per status and rounded completion rate accurately', () => {
      expect(computeTodoStats(sampleTodos, TODAY)).toEqual({
        total: 4,
        todoCount: 2,
        doingCount: 1,
        active: 3,
        completed: 1,
        todayCount: 1,
        overdueCount: 1,
        completionRate: 25,
      });
    });

    it('returns zeroed stats for an empty todo list', () => {
      expect(computeTodoStats([], TODAY)).toEqual({
        total: 0,
        todoCount: 0,
        doingCount: 0,
        active: 0,
        completed: 0,
        todayCount: 0,
        overdueCount: 0,
        completionRate: 0,
      });
    });
  });
});
