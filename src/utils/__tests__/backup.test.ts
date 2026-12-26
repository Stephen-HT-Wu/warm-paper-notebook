import { describe, expect, it } from 'vitest';
import type { NotebookBackupV1, TagDefinition, TodoItem } from '../../types/todo';
import {
  createBackupPayload,
  mergeBackupData,
  parseAndValidateBackup,
} from '../backup';

const SAMPLE_TAGS: TagDefinition[] = [
  { id: 'tag-work', name: '工作', color: 'inkBlue' },
  { id: 'tag-life', name: '生活', color: 'forest' },
];

const SAMPLE_TODOS: TodoItem[] = [
  {
    id: 'todo-1',
    title: '寫週報',
    notes: '整理本週交付',
    status: 'doing',
    completed: false,
    priority: 'high',
    dueDate: '2026-12-26',
    tags: ['tag-work'],
    order: 0,
    createdAt: '2026-12-25T10:00:00.000Z',
    updatedAt: '2026-12-25T10:00:00.000Z',
  },
];

describe('backup utils', () => {
  describe('createBackupPayload & parseAndValidateBackup', () => {
    it('round-trips a valid backup payload cleanly', () => {
      const payload = createBackupPayload(SAMPLE_TODOS, SAMPLE_TAGS, 'dark');
      const result = parseAndValidateBackup(JSON.stringify(payload));

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.version).toBe(1);
        expect(result.data.theme).toBe('dark');
        expect(result.data.tags).toEqual(SAMPLE_TAGS);
        expect(result.data.todos).toEqual(SAMPLE_TODOS);
      }
    });

    it('migrates legacy v1 backups without status field using completed boolean', () => {
      const legacyPayload = {
        version: 1,
        exportedAt: '2026-12-25T10:00:00.000Z',
        theme: 'light',
        tags: SAMPLE_TAGS,
        todos: [
          {
            id: 'legacy-1',
            title: '舊版未完成事項',
            notes: '',
            completed: false,
            priority: 'medium',
            dueDate: null,
            tags: ['tag-work'],
            order: 0,
            createdAt: '2026-12-25T10:00:00.000Z',
            updatedAt: '2026-12-25T10:00:00.000Z',
          },
          {
            id: 'legacy-2',
            title: '舊版已完成事項',
            notes: '',
            completed: true,
            priority: 'low',
            dueDate: null,
            tags: [],
            order: 1,
            createdAt: '2026-12-25T10:00:00.000Z',
            updatedAt: '2026-12-25T10:00:00.000Z',
          },
        ],
      };

      const result = parseAndValidateBackup(JSON.stringify(legacyPayload));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.todos[0].status).toBe('todo');
        expect(result.data.todos[0].completed).toBe(false);
        expect(result.data.todos[1].status).toBe('done');
        expect(result.data.todos[1].completed).toBe(true);
      }
    });

    it('rejects malformed JSON and non-object payloads', () => {
      const badJson = parseAndValidateBackup('{broken');
      expect(badJson.ok).toBe(false);

      const arrayPayload = parseAndValidateBackup('[]');
      expect(arrayPayload.ok).toBe(false);

      const empty = parseAndValidateBackup('   ');
      expect(empty.ok).toBe(false);
    });

    it('rejects unsupported version, invalid status, invalid priority, invalid dueDate, and invalid tag color', () => {
      const base = createBackupPayload(SAMPLE_TODOS, SAMPLE_TAGS, 'light');

      const badVersion = parseAndValidateBackup(JSON.stringify({ ...base, version: 2 }));
      expect(badVersion.ok).toBe(false);

      const badStatus = parseAndValidateBackup(
        JSON.stringify({
          ...base,
          todos: [{ ...SAMPLE_TODOS[0], status: 'archived' }],
        }),
      );
      expect(badStatus.ok).toBe(false);

      const badPriority = parseAndValidateBackup(
        JSON.stringify({
          ...base,
          todos: [{ ...SAMPLE_TODOS[0], priority: 'urgent' }],
        }),
      );
      expect(badPriority.ok).toBe(false);

      const badDueDate = parseAndValidateBackup(
        JSON.stringify({
          ...base,
          todos: [{ ...SAMPLE_TODOS[0], dueDate: '2026-02-30' }],
        }),
      );
      expect(badDueDate.ok).toBe(false);

      const badTagColor = parseAndValidateBackup(
        JSON.stringify({
          ...base,
          tags: [{ id: 't1', name: 'Bad', color: 'neonGreen' }],
        }),
      );
      expect(badTagColor.ok).toBe(false);
    });
  });

  describe('mergeBackupData', () => {
    it('deduplicates todos by id, deduplicates tags by case-insensitive name, remaps todo tag refs, and normalizes order', () => {
      const current = {
        tags: [
          { id: 'tag-work', name: 'Work', color: 'inkBlue' as const },
          { id: 'tag-life', name: '生活', color: 'forest' as const },
        ],
        todos: [
          {
            ...SAMPLE_TODOS[0],
            id: 'todo-1',
            order: 5,
          },
        ],
      };

      const incoming: NotebookBackupV1 = {
        version: 1,
        exportedAt: '2026-12-26T00:00:00.000Z',
        tags: [
          // Same name (different case & id) -> should remap to 'tag-work'
          { id: 'imported-work', name: 'work', color: 'terracotta' },
          // Brand new tag -> should be added
          { id: 'imported-study', name: '學習', color: 'amber' },
        ],
        todos: [
          // Duplicate id -> should be skipped
          {
            ...SAMPLE_TODOS[0],
            id: 'todo-1',
            title: '不應該覆蓋原標題',
            order: 0,
          },
          // New todo referencing remapped tag + new tag + unknown dangling tag
          {
            id: 'todo-2',
            title: '閱讀 TypeScript 手冊',
            notes: '',
            status: 'todo',
            completed: false,
            priority: 'medium',
            dueDate: '2026-12-28',
            tags: ['imported-work', 'imported-study', 'nonexistent-tag'],
            order: 10,
            createdAt: '2026-12-26T01:00:00.000Z',
            updatedAt: '2026-12-26T01:00:00.000Z',
          },
        ],
      };

      const merged = mergeBackupData(current, incoming);

      expect(merged.addedTags).toBe(1);
      expect(merged.addedTodos).toBe(1);
      expect(merged.tags).toEqual([
        { id: 'tag-work', name: 'Work', color: 'inkBlue' },
        { id: 'tag-life', name: '生活', color: 'forest' },
        { id: 'imported-study', name: '學習', color: 'amber' },
      ]);
      expect(merged.todos).toHaveLength(2);
      expect(merged.todos[0].id).toBe('todo-1');
      expect(merged.todos[0].title).toBe('寫週報');
      expect(merged.todos[0].order).toBe(0);
      expect(merged.todos[1].id).toBe('todo-2');
      expect(merged.todos[1].tags).toEqual(['tag-work', 'imported-study']);
      expect(merged.todos[1].order).toBe(1);
    });
  });
});
