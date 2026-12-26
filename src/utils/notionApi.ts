import type { Priority, TagDefinition, TodoStatus } from '../types/todo';
import { safeGetItem, safeSetItem } from './storage';

export type NotionCategory = '工作' | '生活';

export interface NotionTodoDTO {
  id: string;
  notionPageId: string;
  title: string;
  priority: Priority;
  category: NotionCategory | null;
  status: TodoStatus;
  assignee: string;
  createdAt: string;
  updatedAt: string;
}

export type NotionHealthResult =
  | { mode: 'local' }
  | {
      mode: 'worker';
      configured: boolean;
      passcodeRequired: boolean;
      authenticated: boolean;
    };

export type ApiCallResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; message: string };

const PASSCODE_STORAGE_KEY = 'notebook-todo-api-passcode';
const PASSCODE_HEADER = 'X-Notebook-Passcode';

export function loadSavedPasscode(): string {
  return safeGetItem(PASSCODE_STORAGE_KEY) ?? '';
}

export function savePasscode(passcode: string): void {
  const trimmed = passcode.trim();
  if (!trimmed) {
    try {
      window.localStorage.removeItem(PASSCODE_STORAGE_KEY);
    } catch {
      // ignore
    }
    return;
  }
  safeSetItem(PASSCODE_STORAGE_KEY, trimmed);
}

export function extractNotionCategory(
  tagIds: string[],
  tags: TagDefinition[],
): NotionCategory | null {
  const tagMap = new Map(tags.map((tag) => [tag.id, tag.name.trim()]));
  for (const tagId of tagIds) {
    const name = tagMap.get(tagId);
    if (name === '工作' || name === '生活') {
      return name;
    }
    if (tagId === 'tag-work') return '工作';
    if (tagId === 'tag-life') return '生活';
  }
  return null;
}

function buildHeaders(passcode?: string, hasBody = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (hasBody) {
    headers['Content-Type'] = 'application/json';
  }
  const activePasscode = (passcode ?? loadSavedPasscode()).trim();
  if (activePasscode) {
    headers[PASSCODE_HEADER] = activePasscode;
  }
  return headers;
}

async function requestJson<T>(
  path: string,
  options: { method?: string; body?: unknown; passcode?: string } = {},
): Promise<ApiCallResult<T>> {
  if (typeof fetch !== 'function') {
    return { ok: false, status: 0, code: 'unavailable', message: '目前環境不支援網路請求' };
  }

  try {
    const response = await fetch(path, {
      method: options.method ?? 'GET',
      headers: buildHeaders(options.passcode, options.body !== undefined),
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        status: response.status,
        code: 'not_api',
        message: '目前為純靜態模式（無後端 API）',
      };
    }

    const payload = (await response.json()) as Record<string, unknown>;
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        code: typeof payload.error === 'string' ? payload.error : 'api_error',
        message:
          typeof payload.message === 'string'
            ? payload.message
            : `同步失敗（HTTP ${response.status}）`,
      };
    }

    return { ok: true, data: payload as T };
  } catch {
    return {
      ok: false,
      status: 0,
      code: 'network_error',
      message: '無法連線至同步伺服器，請確認網路或稍後再試',
    };
  }
}

export async function fetchNotionHealth(passcode?: string): Promise<NotionHealthResult> {
  const result = await requestJson<{
    ok: boolean;
    configured: boolean;
    passcodeRequired: boolean;
    authenticated: boolean;
  }>('/api/health', { passcode });

  if (!result.ok || !result.data?.ok) {
    return { mode: 'local' };
  }

  return {
    mode: 'worker',
    configured: Boolean(result.data.configured),
    passcodeRequired: Boolean(result.data.passcodeRequired),
    authenticated: Boolean(result.data.authenticated),
  };
}

export async function fetchNotionTodos(
  passcode?: string,
): Promise<ApiCallResult<{ todos: NotionTodoDTO[]; syncedAt: string }>> {
  return requestJson<{ todos: NotionTodoDTO[]; syncedAt: string }>('/api/todos', { passcode });
}

export async function createNotionTodo(
  input: {
    title: string;
    priority: Priority;
    category: NotionCategory | null;
    status: TodoStatus;
    assignee: string;
  },
  passcode?: string,
): Promise<ApiCallResult<{ todo: NotionTodoDTO | null }>> {
  return requestJson<{ todo: NotionTodoDTO | null }>('/api/todos', {
    method: 'POST',
    body: input,
    passcode,
  });
}

export async function updateNotionTodo(
  pageId: string,
  input: {
    title?: string;
    priority?: Priority;
    category?: NotionCategory | null;
    status?: TodoStatus;
    assignee?: string;
  },
  passcode?: string,
): Promise<ApiCallResult<{ todo: NotionTodoDTO | null }>> {
  return requestJson<{ todo: NotionTodoDTO | null }>(
    `/api/todos/${encodeURIComponent(pageId)}`,
    {
      method: 'PATCH',
      body: input,
      passcode,
    },
  );
}

export async function deleteNotionTodo(
  pageId: string,
  passcode?: string,
): Promise<ApiCallResult<{ deleted: boolean; notionPageId: string }>> {
  return requestJson<{ deleted: boolean; notionPageId: string }>(
    `/api/todos/${encodeURIComponent(pageId)}`,
    {
      method: 'DELETE',
      passcode,
    },
  );
}

export async function restoreNotionTodo(
  pageId: string,
  passcode?: string,
): Promise<ApiCallResult<{ todo: NotionTodoDTO | null }>> {
  return requestJson<{ todo: NotionTodoDTO | null }>(
    `/api/todos/${encodeURIComponent(pageId)}/restore`,
    {
      method: 'POST',
      passcode,
    },
  );
}
