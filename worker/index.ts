export type TodoPriority = 'high' | 'medium' | 'low';
export type TodoStatus = 'todo' | 'doing' | 'done';
export type TodoCategory = '工作' | '生活';

export interface NotionTodoDTO {
  id: string;
  notionPageId: string;
  title: string;
  priority: TodoPriority;
  category: TodoCategory | null;
  status: TodoStatus;
  assignee: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkerEnv {
  NOTION_TOKEN?: string;
  NOTION_DATA_SOURCE_ID?: string;
  API_PASSCODE?: string;
}

const NOTION_API_BASE = 'https://api.notion.com/v1';
const NOTION_VERSION = '2025-09-03';
const DEFAULT_DATA_SOURCE_ID = '442d9d56-a831-8065-95ea-000be9473fe8';
const PASSCODE_HEADER = 'x-notebook-passcode';
const MAX_TITLE_LENGTH = 50;

const PAGE_ID_PATTERN = /^[0-9a-fA-F]{32}$|^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const PRIORITY_TO_NOTION: Record<TodoPriority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const STATUS_TO_NOTION: Record<TodoStatus, string> = {
  todo: 'Todo',
  doing: 'Doing',
  done: 'Done',
};

const VALID_PRIORITIES = new Set<string>(['high', 'medium', 'low']);
const VALID_STATUSES = new Set<string>(['todo', 'doing', 'done']);
const VALID_CATEGORIES = new Set<string>(['工作', '生活']);

interface NotionRichTextPart {
  plain_text?: string;
}

interface NotionPropertyValue {
  type?: string;
  title?: NotionRichTextPart[];
  rich_text?: NotionRichTextPart[];
  select?: { name?: string } | null;
  status?: { name?: string } | null;
}

interface NotionPageObject {
  id: string;
  created_time?: string;
  last_edited_time?: string;
  archived?: boolean;
  in_trash?: boolean;
  properties?: Record<string, NotionPropertyValue>;
}

interface NotionQueryResponse {
  results?: NotionPageObject[];
  has_more?: boolean;
  next_cursor?: string | null;
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function logEvent(level: 'info' | 'warn' | 'error', event: string, details?: Record<string, unknown>) {
  console.log(
    JSON.stringify({
      level,
      event,
      timestamp: new Date().toISOString(),
      ...details,
    }),
  );
}

async function constantTimeEqual(a: string, b: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ]);
  const bytesA = new Uint8Array(hashA);
  const bytesB = new Uint8Array(hashB);
  let diff = 0;
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

function normalizeCompactId(pageId: string): string {
  return pageId.replace(/-/g, '').toLowerCase();
}

function extractPlainText(parts?: NotionRichTextPart[]): string {
  if (!Array.isArray(parts)) {
    return '';
  }
  return parts.map((part) => part.plain_text ?? '').join('').trim();
}

function parsePriority(raw?: string): TodoPriority {
  const normalized = (raw ?? '').trim().toLowerCase();
  if (normalized === 'high') return 'high';
  if (normalized === 'low') return 'low';
  return 'medium';
}

function parseStatus(raw?: string): TodoStatus {
  const normalized = (raw ?? '').trim().toLowerCase();
  if (normalized === 'doing' || normalized === 'in progress') return 'doing';
  if (normalized === 'done' || normalized === 'complete' || normalized === 'completed') return 'done';
  return 'todo';
}

function parseCategory(prop?: NotionPropertyValue): TodoCategory | null {
  const raw = prop?.select?.name ?? extractPlainText(prop?.rich_text);
  const trimmed = raw.trim();
  if (trimmed === '工作' || trimmed === '生活') {
    return trimmed;
  }
  return null;
}

export function mapNotionPageToTodo(page: NotionPageObject): NotionTodoDTO | null {
  if (page.in_trash || page.archived) {
    return null;
  }

  const props = page.properties ?? {};
  const titleProp =
    props['Name'] ??
    Object.values(props).find((value) => value?.type === 'title');
  const title = extractPlainText(titleProp?.title);
  if (!title) {
    return null;
  }

  const priorityRaw = props['優先度']?.select?.name;
  const statusRaw = props['狀態']?.status?.name ?? props['狀態']?.select?.name;
  const category = parseCategory(props['分類']);
  const assignee = extractPlainText(props['負責人']?.rich_text);
  const nowIso = new Date().toISOString();

  return {
    id: `notion-${normalizeCompactId(page.id)}`,
    notionPageId: page.id,
    title,
    priority: parsePriority(priorityRaw),
    category,
    status: parseStatus(statusRaw),
    assignee,
    createdAt: page.created_time ?? nowIso,
    updatedAt: page.last_edited_time ?? page.created_time ?? nowIso,
  };
}

function buildNotionProperties(input: {
  title?: string;
  priority?: TodoPriority;
  category?: TodoCategory | null;
  status?: TodoStatus;
  assignee?: string;
}): Record<string, unknown> {
  const properties: Record<string, unknown> = {};

  if (input.title !== undefined) {
    properties['Name'] = {
      title: [{ text: { content: input.title } }],
    };
  }
  if (input.priority !== undefined) {
    properties['優先度'] = {
      select: { name: PRIORITY_TO_NOTION[input.priority] },
    };
  }
  if (input.category !== undefined) {
    properties['分類'] = input.category
      ? { select: { name: input.category } }
      : { select: null };
  }
  if (input.status !== undefined) {
    properties['狀態'] = {
      status: { name: STATUS_TO_NOTION[input.status] },
    };
  }
  if (input.assignee !== undefined) {
    properties['負責人'] = {
      rich_text: input.assignee
        ? [{ text: { content: input.assignee } }]
        : [],
    };
  }

  return properties;
}

async function notionRequest<T>(
  token: string,
  path: string,
  init: { method: string; body?: unknown },
): Promise<{ ok: true; data: T } | { ok: false; status: number; message: string }> {
  const response = await fetch(`${NOTION_API_BASE}${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });

  if (!response.ok) {
    let message = `Notion API 錯誤（HTTP ${response.status}）`;
    try {
      const errJson = (await response.json()) as { message?: string; code?: string };
      if (errJson?.message) {
        message = errJson.message;
      }
    } catch {
      // ignore non-JSON error body
    }
    return { ok: false, status: response.status, message };
  }

  const data = (await response.json()) as T;
  return { ok: true, data };
}

async function queryAllNotionTodos(
  token: string,
  dataSourceId: string,
): Promise<{ ok: true; todos: NotionTodoDTO[] } | { ok: false; status: number; message: string }> {
  const todos: NotionTodoDTO[] = [];
  let startCursor: string | undefined;

  for (let pageCount = 0; pageCount < 10; pageCount += 1) {
    const body: Record<string, unknown> = { page_size: 100 };
    if (startCursor) {
      body.start_cursor = startCursor;
    }

    const result = await notionRequest<NotionQueryResponse>(
      token,
      `/data_sources/${encodeURIComponent(dataSourceId)}/query`,
      { method: 'POST', body },
    );

    if (!result.ok) {
      return result;
    }

    for (const page of result.data.results ?? []) {
      const mapped = mapNotionPageToTodo(page);
      if (mapped) {
        todos.push(mapped);
      }
    }

    if (!result.data.has_more || !result.data.next_cursor) {
      break;
    }
    startCursor = result.data.next_cursor;
  }

  return { ok: true, todos };
}

function validateTodoInput(
  raw: unknown,
  requireTitle: boolean,
):
  | {
      ok: true;
      value: {
        title?: string;
        priority?: TodoPriority;
        category?: TodoCategory | null;
        status?: TodoStatus;
        assignee?: string;
      };
    }
  | { ok: false; error: string } {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, error: '請求內容必須為 JSON 物件' };
  }

  const body = raw as Record<string, unknown>;
  const value: {
    title?: string;
    priority?: TodoPriority;
    category?: TodoCategory | null;
    status?: TodoStatus;
    assignee?: string;
  } = {};

  if (body.title !== undefined) {
    if (typeof body.title !== 'string') {
      return { ok: false, error: '標題必須為文字' };
    }
    const trimmed = body.title.trim();
    if (!trimmed) {
      return { ok: false, error: '標題不可為空' };
    }
    if (trimmed.length > MAX_TITLE_LENGTH) {
      return { ok: false, error: `標題長度不可超過 ${MAX_TITLE_LENGTH} 字` };
    }
    value.title = trimmed;
  } else if (requireTitle) {
    return { ok: false, error: '請提供待辦標題' };
  }

  if (body.priority !== undefined) {
    if (typeof body.priority !== 'string' || !VALID_PRIORITIES.has(body.priority)) {
      return { ok: false, error: '優先度只能是 high、medium 或 low' };
    }
    value.priority = body.priority as TodoPriority;
  }

  if (body.status !== undefined) {
    if (typeof body.status !== 'string' || !VALID_STATUSES.has(body.status)) {
      return { ok: false, error: '狀態只能是 todo、doing 或 done' };
    }
    value.status = body.status as TodoStatus;
  }

  if (body.category !== undefined) {
    if (body.category === null || body.category === '') {
      value.category = null;
    } else if (typeof body.category === 'string' && VALID_CATEGORIES.has(body.category)) {
      value.category = body.category as TodoCategory;
    } else {
      return { ok: false, error: '分類只能是「工作」或「生活」' };
    }
  }

  if (body.assignee !== undefined) {
    if (typeof body.assignee !== 'string') {
      return { ok: false, error: '負責人必須為文字' };
    }
    value.assignee = body.assignee.trim().slice(0, 50);
  }

  return { ok: true, value };
}

async function checkPasscode(request: Request, env: WorkerEnv): Promise<{
  required: boolean;
  authenticated: boolean;
}> {
  const configuredPasscode = env.API_PASSCODE?.trim() ?? '';
  if (!configuredPasscode) {
    return { required: false, authenticated: true };
  }
  const provided = request.headers.get(PASSCODE_HEADER)?.trim() ?? '';
  if (!provided) {
    return { required: true, authenticated: false };
  }
  const matched = await constantTimeEqual(provided, configuredPasscode);
  return { required: true, authenticated: matched };
}

export async function handleApiRequest(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  const token = env.NOTION_TOKEN?.trim() ?? '';
  const dataSourceId = env.NOTION_DATA_SOURCE_ID?.trim() || DEFAULT_DATA_SOURCE_ID;
  const auth = await checkPasscode(request, env);

  if (pathname === '/api/health' && method === 'GET') {
    return jsonResponse({
      ok: true,
      configured: token.length > 0,
      passcodeRequired: auth.required,
      authenticated: auth.authenticated,
    });
  }

  if (!auth.authenticated) {
    logEvent('warn', 'api_unauthorized', { pathname, method });
    return jsonResponse(
      {
        error: 'passcode_required',
        message: '請輸入正確的存取密碼以同步 Notion',
      },
      401,
    );
  }

  if (!token) {
    logEvent('warn', 'notion_not_configured', { pathname, method });
    return jsonResponse(
      {
        error: 'notion_not_configured',
        message: '尚未設定 NOTION_TOKEN，請先於 .dev.vars 或 Worker Secrets 設定 Notion Integration Token。',
      },
      503,
    );
  }

  if (pathname === '/api/todos' && method === 'GET') {
    const result = await queryAllNotionTodos(token, dataSourceId);
    if (!result.ok) {
      logEvent('error', 'notion_query_failed', { status: result.status });
      return jsonResponse({ error: 'notion_error', message: result.message }, 502);
    }
    return jsonResponse({ todos: result.todos, syncedAt: new Date().toISOString() });
  }

  if (pathname === '/api/todos' && method === 'POST') {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return jsonResponse({ error: 'invalid_json', message: '無法解析請求 JSON' }, 400);
    }

    const validated = validateTodoInput(rawBody, true);
    if (!validated.ok) {
      return jsonResponse({ error: 'validation_error', message: validated.error }, 400);
    }

    const properties = buildNotionProperties({
      title: validated.value.title,
      priority: validated.value.priority ?? 'medium',
      category: validated.value.category ?? null,
      status: validated.value.status ?? 'todo',
      assignee: validated.value.assignee ?? '',
    });

    const created = await notionRequest<NotionPageObject>(token, '/pages', {
      method: 'POST',
      body: {
        parent: {
          type: 'data_source_id',
          data_source_id: dataSourceId,
        },
        properties,
      },
    });

    if (!created.ok) {
      logEvent('error', 'notion_create_failed', { status: created.status });
      return jsonResponse({ error: 'notion_error', message: created.message }, 502);
    }

    const todo = mapNotionPageToTodo(created.data);
    return jsonResponse({ todo }, 201);
  }

  const restoreMatch = pathname.match(/^\/api\/todos\/([^/]+)\/restore$/);
  if (restoreMatch && method === 'POST') {
    const pageId = decodeURIComponent(restoreMatch[1]);
    if (!PAGE_ID_PATTERN.test(pageId)) {
      return jsonResponse({ error: 'invalid_page_id', message: '無效的 Notion Page ID' }, 400);
    }

    const restored = await notionRequest<NotionPageObject>(
      token,
      `/pages/${encodeURIComponent(pageId)}`,
      {
        method: 'PATCH',
        body: { in_trash: false },
      },
    );

    if (!restored.ok) {
      logEvent('error', 'notion_restore_failed', { status: restored.status });
      return jsonResponse({ error: 'notion_error', message: restored.message }, 502);
    }

    return jsonResponse({ todo: mapNotionPageToTodo(restored.data) });
  }

  const itemMatch = pathname.match(/^\/api\/todos\/([^/]+)$/);
  if (itemMatch) {
    const pageId = decodeURIComponent(itemMatch[1]);
    if (!PAGE_ID_PATTERN.test(pageId)) {
      return jsonResponse({ error: 'invalid_page_id', message: '無效的 Notion Page ID' }, 400);
    }

    if (method === 'PATCH') {
      let rawBody: unknown;
      try {
        rawBody = await request.json();
      } catch {
        return jsonResponse({ error: 'invalid_json', message: '無法解析請求 JSON' }, 400);
      }

      const validated = validateTodoInput(rawBody, false);
      if (!validated.ok) {
        return jsonResponse({ error: 'validation_error', message: validated.error }, 400);
      }

      const properties = buildNotionProperties(validated.value);
      if (Object.keys(properties).length === 0) {
        return jsonResponse({ error: 'empty_update', message: '沒有需要更新的欄位' }, 400);
      }

      const updated = await notionRequest<NotionPageObject>(
        token,
        `/pages/${encodeURIComponent(pageId)}`,
        {
          method: 'PATCH',
          body: { properties },
        },
      );

      if (!updated.ok) {
        logEvent('error', 'notion_update_failed', { status: updated.status });
        return jsonResponse({ error: 'notion_error', message: updated.message }, 502);
      }

      return jsonResponse({ todo: mapNotionPageToTodo(updated.data) });
    }

    if (method === 'DELETE') {
      const trashed = await notionRequest<NotionPageObject>(
        token,
        `/pages/${encodeURIComponent(pageId)}`,
        {
          method: 'PATCH',
          body: { in_trash: true },
        },
      );

      if (!trashed.ok) {
        logEvent('error', 'notion_delete_failed', { status: trashed.status });
        return jsonResponse({ error: 'notion_error', message: trashed.message }, 502);
      }

      return jsonResponse({ deleted: true, notionPageId: pageId });
    }
  }

  return jsonResponse({ error: 'not_found', message: '找不到對應的 API 路徑' }, 404);
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      return handleApiRequest(request, env);
    }
    return new Response('Not Found', { status: 404 });
  },
};
