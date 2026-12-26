import type { Priority, TodoItem } from '../types/todo';

export interface NotionTodoSourceRecord {
  notionPageId: string;
  title: string;
  priority: Priority;
  category: '工作' | '生活';
  status: 'todo' | 'doing' | 'done';
  assignee: string;
}

export const NOTION_SEED_VERSION = '2026-12-26-v2';

/**
 * Snapshot imported from the Notion "To-do list" database
 * (database id: 442d9d56-a831-80c2-a860-d11b4baf192b).
 */
export const NOTION_TODO_SNAPSHOT: NotionTodoSourceRecord[] = [
  {
    notionPageId: '442d9d56-a831-8120-9d1a-ca7802515db6',
    title: '繳信用卡費',
    priority: 'high',
    category: '生活',
    status: 'done',
    assignee: '小林',
  },
  {
    notionPageId: '442d9d56-a831-81fa-acca-e3778a543ef6',
    title: '預約健康檢查',
    priority: 'medium',
    category: '生活',
    status: 'todo',
    assignee: '小林',
  },
  {
    notionPageId: '442d9d56-a831-81ff-b58d-c8d2e7e414cc',
    title: '回覆建商週報',
    priority: 'high',
    category: '工作',
    status: 'todo',
    assignee: '小陳',
  },
  {
    notionPageId: '442d9d56-a831-8129-8354-eda5c6b7db53',
    title: '準備說明會簡報',
    priority: 'high',
    category: '工作',
    status: 'todo',
    assignee: '小林',
  },
];

export function mapCategoryToDefaultTagId(category: '工作' | '生活'): string {
  return category === '工作' ? 'tag-work' : 'tag-life';
}

export function normalizeNotionCompactId(pageId: string): string {
  return pageId.replace(/-/g, '').toLowerCase();
}

export function createNotionSeedTodos(
  now: Date = new Date(),
  startOrder = 0,
  resolveTagId: (category: '工作' | '生活') => string = mapCategoryToDefaultTagId,
): TodoItem[] {
  const timestamp = now.toISOString();

  return NOTION_TODO_SNAPSHOT.map((record, index) => ({
    id: `notion-${normalizeNotionCompactId(record.notionPageId)}`,
    notionPageId: record.notionPageId,
    title: record.title,
    notes: '',
    assignee: record.assignee,
    status: record.status,
    completed: record.status === 'done',
    priority: record.priority,
    dueDate: null,
    tags: [resolveTagId(record.category)],
    order: startOrder + index,
    createdAt: timestamp,
    updatedAt: timestamp,
  }));
}
