import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleApiRequest, mapNotionPageToTodo } from '../index';

describe('Cloudflare Worker Notion API', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('maps Notion page properties to NotionTodoDTO accurately', () => {
    const mapped = mapNotionPageToTodo({
      id: '442d9d56-a831-81ff-b58d-c8d2e7e414cc',
      created_time: '2026-12-26T03:47:00.000Z',
      last_edited_time: '2026-12-26T04:00:00.000Z',
      properties: {
        Name: { type: 'title', title: [{ plain_text: '回覆建商週報' }] },
        優先度: { type: 'select', select: { name: 'High' } },
        分類: { type: 'select', select: { name: '工作' } },
        狀態: { type: 'status', status: { name: 'Doing' } },
        負責人: { type: 'rich_text', rich_text: [{ plain_text: '小陳' }] },
      },
    });

    expect(mapped).toEqual({
      id: 'notion-442d9d56a83181ffb58dc8d2e7e414cc',
      notionPageId: '442d9d56-a831-81ff-b58d-c8d2e7e414cc',
      title: '回覆建商週報',
      priority: 'high',
      category: '工作',
      status: 'doing',
      assignee: '小陳',
      createdAt: '2026-12-26T03:47:00.000Z',
      updatedAt: '2026-12-26T04:00:00.000Z',
    });
  });

  it('reports health status and enforces API_PASSCODE when configured', async () => {
    const env = { NOTION_TOKEN: 'ntn_test_token', API_PASSCODE: 'secret-123' };

    const healthLocked = await handleApiRequest(
      new Request('https://example.com/api/health'),
      env,
    );
    expect(healthLocked.status).toBe(200);
    expect(await healthLocked.json()).toEqual({
      ok: true,
      configured: true,
      passcodeRequired: true,
      authenticated: false,
    });

    const unauthorized = await handleApiRequest(
      new Request('https://example.com/api/todos', {
        headers: { 'X-Notebook-Passcode': 'wrong-pass' },
      }),
      env,
    );
    expect(unauthorized.status).toBe(401);

    const healthUnlocked = await handleApiRequest(
      new Request('https://example.com/api/health', {
        headers: { 'X-Notebook-Passcode': 'secret-123' },
      }),
      env,
    );
    expect(await healthUnlocked.json()).toEqual({
      ok: true,
      configured: true,
      passcodeRequired: true,
      authenticated: true,
    });
  });

  it('queries, creates, updates, deletes, and restores Notion todos with Notion-Version 2025-09-03', async () => {
    const env = {
      NOTION_TOKEN: 'ntn_test_token',
      NOTION_DATA_SOURCE_ID: '442d9d56-a831-8065-95ea-000be9473fe8',
      API_PASSCODE: 'pass-999',
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const headers = new Headers(init?.headers);
      expect(headers.get('Authorization')).toBe('Bearer ntn_test_token');
      expect(headers.get('Notion-Version')).toBe('2025-09-03');

      if (url.endsWith('/data_sources/442d9d56-a831-8065-95ea-000be9473fe8/query')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                id: '442d9d56-a831-8120-9d1a-ca7802515db6',
                created_time: '2026-12-26T03:47:00.000Z',
                last_edited_time: '2026-12-26T03:47:00.000Z',
                properties: {
                  Name: { type: 'title', title: [{ plain_text: '繳信用卡費' }] },
                  優先度: { type: 'select', select: { name: 'High' } },
                  分類: { type: 'select', select: { name: '生活' } },
                  狀態: { type: 'status', status: { name: 'Done' } },
                  負責人: { type: 'rich_text', rich_text: [{ plain_text: '小林' }] },
                },
              },
            ],
            has_more: false,
            next_cursor: null,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url.endsWith('/pages') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as {
          parent: { type: string; data_source_id: string };
          properties: Record<string, unknown>;
        };
        expect(body.parent).toEqual({
          type: 'data_source_id',
          data_source_id: '442d9d56-a831-8065-95ea-000be9473fe8',
        });
        return new Response(
          JSON.stringify({
            id: '442d9d56-a831-81aa-aaaa-aaaaaaaaaaaa',
            created_time: '2026-12-26T05:00:00.000Z',
            last_edited_time: '2026-12-26T05:00:00.000Z',
            properties: {
              Name: { type: 'title', title: [{ plain_text: '買濾紙' }] },
              優先度: { type: 'select', select: { name: 'Low' } },
              分類: { type: 'select', select: { name: '生活' } },
              狀態: { type: 'status', status: { name: 'Todo' } },
              負責人: { type: 'rich_text', rich_text: [{ plain_text: '小林' }] },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url.includes('/pages/442d9d56-a831-81aa-aaaa-aaaaaaaaaaaa') && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body)) as { in_trash?: boolean };
        if (body.in_trash === true) {
          return new Response(JSON.stringify({ id: '442d9d56-a831-81aa-aaaa-aaaaaaaaaaaa', in_trash: true }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(
          JSON.stringify({
            id: '442d9d56-a831-81aa-aaaa-aaaaaaaaaaaa',
            created_time: '2026-12-26T05:00:00.000Z',
            last_edited_time: '2026-12-26T05:05:00.000Z',
            properties: {
              Name: { type: 'title', title: [{ plain_text: '買濾紙' }] },
              優先度: { type: 'select', select: { name: 'Low' } },
              分類: { type: 'select', select: { name: '生活' } },
              狀態: { type: 'status', status: { name: 'Doing' } },
              負責人: { type: 'rich_text', rich_text: [{ plain_text: '小林' }] },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      throw new Error(`Unexpected fetch URL: ${url}`);
    });

    const authHeaders = {
      'X-Notebook-Passcode': 'pass-999',
      'Content-Type': 'application/json',
    };

    // GET /api/todos
    const listRes = await handleApiRequest(
      new Request('https://example.com/api/todos', { headers: authHeaders }),
      env,
    );
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()) as { todos: Array<{ title: string; status: string }> };
    expect(listData.todos).toHaveLength(1);
    expect(listData.todos[0].title).toBe('繳信用卡費');
    expect(listData.todos[0].status).toBe('done');

    // POST /api/todos
    const createRes = await handleApiRequest(
      new Request('https://example.com/api/todos', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          title: '買濾紙',
          priority: 'low',
          category: '生活',
          status: 'todo',
          assignee: '小林',
        }),
      }),
      env,
    );
    expect(createRes.status).toBe(201);

    // PATCH /api/todos/:pageId
    const updateRes = await handleApiRequest(
      new Request('https://example.com/api/todos/442d9d56-a831-81aa-aaaa-aaaaaaaaaaaa', {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ status: 'doing' }),
      }),
      env,
    );
    expect(updateRes.status).toBe(200);

    // DELETE /api/todos/:pageId
    const deleteRes = await handleApiRequest(
      new Request('https://example.com/api/todos/442d9d56-a831-81aa-aaaa-aaaaaaaaaaaa', {
        method: 'DELETE',
        headers: authHeaders,
      }),
      env,
    );
    expect(deleteRes.status).toBe(200);

    // POST /api/todos/:pageId/restore
    const restoreRes = await handleApiRequest(
      new Request('https://example.com/api/todos/442d9d56-a831-81aa-aaaa-aaaaaaaaaaaa/restore', {
        method: 'POST',
        headers: authHeaders,
      }),
      env,
    );
    expect(restoreRes.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it('rejects titles exceeding 50 characters and invalid page IDs', async () => {
    const env = { NOTION_TOKEN: 'ntn_test_token' };

    const tooLong = await handleApiRequest(
      new Request('https://example.com/api/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: '這是一段超過五十個字元的測試標題'.repeat(4) }),
      }),
      env,
    );
    expect(tooLong.status).toBe(400);

    const invalidId = await handleApiRequest(
      new Request('https://example.com/api/todos/not-a-valid-uuid', {
        method: 'DELETE',
      }),
      env,
    );
    expect(invalidId.status).toBe(400);
  });
});
