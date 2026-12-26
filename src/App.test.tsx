import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';
import type { NotebookBackupV1 } from './types/todo';
import { getRelativeDateString, getTodayDateString } from './utils/date';
import { STORAGE_KEYS } from './utils/storage';

describe('Warm Notebook Todo App integration tests', () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  it('renders Kanban board (To Do / Doing / Done) by default with sample todos, default tags, and accurate stats', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: '暖紙手帳' })).toBeInTheDocument();

    // Three Kanban columns rendered
    const board = screen.getByRole('region', { name: '三欄看板檢視' });
    expect(within(board).getByRole('heading', { name: 'To Do' })).toBeInTheDocument();
    expect(within(board).getByRole('heading', { name: 'Doing' })).toBeInTheDocument();
    expect(within(board).getByRole('heading', { name: 'Done' })).toBeInTheDocument();

    // 4 Notion todos + 3 seeded sample todos distributed across To Do (5), Doing (1), Done (1)
    const doingCol = within(board).getByRole('list', { name: 'Doing 清單' });
    const todoCol = within(board).getByRole('list', { name: 'To Do 清單' });
    const doneCol = within(board).getByRole('list', { name: 'Done 清單' });
    expect(within(doingCol).getByText('整理本週專案重點與待討論筆記')).toBeInTheDocument();
    expect(within(doneCol).getByText('繳信用卡費')).toBeInTheDocument();
    expect(within(todoCol).getByText('預約健康檢查')).toBeInTheDocument();
    expect(within(todoCol).getByText('回覆建商週報')).toBeInTheDocument();
    expect(within(todoCol).getByText('準備說明會簡報')).toBeInTheDocument();
    expect(within(todoCol).getByText('補充手沖咖啡豆與書桌便利貼')).toBeInTheDocument();
    expect(within(todoCol).getByText('閱讀設計文章並記錄三個靈感片段')).toBeInTheDocument();

    // Progress header and sidebar stats
    expect(screen.getByText('完成進度 1/7')).toBeInTheDocument();
    expect(screen.getByText('14%')).toBeInTheDocument();

    const summary = screen.getByLabelText('記事摘要');
    expect(within(summary).getByText('To Do').previousElementSibling).toHaveTextContent('5');
    expect(within(summary).getByText('Doing').previousElementSibling).toHaveTextContent('1');
    expect(within(summary).getByText('Done').previousElementSibling).toHaveTextContent('1');

    // Default 4 tags in sidebar
    const tagList = screen.getByRole('list', { name: '標籤篩選列表' });
    expect(within(tagList).getByText('工作')).toBeInTheDocument();
    expect(within(tagList).getByText('生活')).toBeInTheDocument();
    expect(within(tagList).getByText('學習')).toBeInTheDocument();
    expect(within(tagList).getByText('靈感')).toBeInTheDocument();
  });

  it('adds a new todo with status, priority, due date, tags, and notes', async () => {
    const user = userEvent.setup();
    render(<App />);

    const form = screen.getByRole('form', { name: '新增待辦事項' });
    const titleInput = within(form).getByLabelText('新增待辦標題');
    await user.type(titleInput, '寄出週報與確認設計稿');

    // Select Doing status
    const statusGroup = within(form).getByRole('group', { name: '新待辦狀態' });
    await user.click(within(statusGroup).getByRole('button', { name: 'Doing' }));

    // Select high priority
    const priorityGroup = within(form).getByRole('group', { name: '新待辦優先級' });
    await user.click(within(priorityGroup).getByRole('button', { name: '高' }));

    // Set due date to today via quick button
    await user.click(within(form).getByRole('button', { name: '今天' }));

    // Enter assignee
    await user.type(within(form).getByLabelText('新待辦負責人'), '小王');

    // Select tags: 工作 & 靈感
    const tagsGroup = within(form).getByRole('group', { name: '選擇新待辦標籤' });
    await user.click(within(tagsGroup).getByRole('button', { name: '工作' }));
    await user.click(within(tagsGroup).getByRole('button', { name: '靈感' }));

    // Expand notes and type
    await user.click(within(form).getByRole('button', { name: '備註' }));
    await user.type(within(form).getByLabelText('新待辦備註'), '附上最新版手帳色票連結');

    // Submit
    await user.click(within(form).getByRole('button', { name: '新增' }));

    // Verify rendered card inside Doing column
    const doingCol = screen.getByRole('list', { name: 'Doing 清單' });
    const newTitle = within(doingCol).getByText('寄出週報與確認設計稿');
    const card = newTitle.closest('li');
    expect(card).not.toBeNull();
    expect(within(card!).getByText('附上最新版手帳色票連結')).toBeInTheDocument();
    expect(within(card!).getByText('高優先')).toBeInTheDocument();
    expect(within(card!).getByText('今天到期')).toBeInTheDocument();
    expect(within(card!).getByText('小王')).toBeInTheDocument();
    expect(within(card!).getByText('工作')).toBeInTheDocument();
    expect(within(card!).getByText('靈感')).toBeInTheDocument();

    // Stats updated to 8 total (1 Done from Notion snapshot)
    expect(screen.getByText('完成進度 1/8')).toBeInTheDocument();
    expect(titleInput).toHaveValue('');
  });

  it('edits an existing todo including status via the edit modal', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: '編輯 補充手沖咖啡豆與書桌便利貼' }));

    const dialog = screen.getByRole('dialog', { name: '編輯記事' });
    const titleInput = within(dialog).getByLabelText('標題');
    await user.clear(titleInput);
    await user.type(titleInput, '購買中焙咖啡豆與紙膠帶');

    const notesInput = within(dialog).getByLabelText('備註');
    await user.clear(notesInput);
    await user.type(notesInput, '記得挑選鼠尾草綠和暖杏珊瑚款式');

    const statusGroup = within(dialog).getByRole('group', { name: '編輯狀態' });
    await user.click(within(statusGroup).getByRole('button', { name: 'Doing' }));

    const priorityGroup = within(dialog).getByRole('group', { name: '編輯優先級' });
    await user.click(within(priorityGroup).getByRole('button', { name: '高' }));

    await user.click(within(dialog).getByRole('button', { name: '明天' }));

    const tagGroup = within(dialog).getByRole('group', { name: '編輯標籤' });
    await user.click(within(tagGroup).getByRole('button', { name: '靈感' }));

    await user.click(within(dialog).getByRole('button', { name: '儲存變更' }));

    expect(screen.queryByRole('dialog', { name: '編輯記事' })).not.toBeInTheDocument();
    expect(screen.queryByText('補充手沖咖啡豆與書桌便利貼')).not.toBeInTheDocument();

    const doingCol = screen.getByRole('list', { name: 'Doing 清單' });
    const updatedCard = within(doingCol).getByText('購買中焙咖啡豆與紙膠帶').closest('li');
    expect(updatedCard).not.toBeNull();
    expect(within(updatedCard!).getByText('記得挑選鼠尾草綠和暖杏珊瑚款式')).toBeInTheDocument();
    expect(within(updatedCard!).getByText('高優先')).toBeInTheDocument();
    expect(within(updatedCard!).getByText('明天到期')).toBeInTheDocument();
    expect(within(updatedCard!).getByText('靈感')).toBeInTheDocument();
  });

  it('switches card statuses across To Do / Doing / Done, toggles board/list view, and filters by status tabs', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Move a todo card to Doing via inline card status switcher
    const switcher = screen.getByRole('group', {
      name: '變更「補充手沖咖啡豆與書桌便利貼」狀態',
    });
    await user.click(within(switcher).getByRole('button', { name: 'Doing' }));

    const doingCol = screen.getByRole('list', { name: 'Doing 清單' });
    expect(within(doingCol).getByText('補充手沖咖啡豆與書桌便利貼')).toBeInTheDocument();

    // Toggle completion via checkbox (moves to Done)
    const completeBtn = screen.getByRole('checkbox', {
      name: '標記「整理本週專案重點與待討論筆記」為已完成',
    });
    await user.click(completeBtn);

    const doneCol = screen.getByRole('list', { name: 'Done 清單' });
    expect(within(doneCol).getByText('整理本週專案重點與待討論筆記')).toBeInTheDocument();
    expect(screen.getByText('完成進度 2/7')).toBeInTheDocument();
    expect(screen.getByText('29%')).toBeInTheDocument();

    // Switch to List view and verify persistence
    const viewToggle = screen.getByRole('group', { name: '檢視模式切換' });
    await user.click(within(viewToggle).getByRole('button', { name: '清單' }));
    expect(screen.getByRole('list', { name: '待辦事項列表' })).toBeInTheDocument();
    expect(window.localStorage.getItem(STORAGE_KEYS.VIEW_MODE)).toBe('list');

    // Filter by status tabs (To Do / Doing / Done / 全部)
    const statusTabs = screen.getByRole('group', { name: '狀態篩選' });

    await user.click(within(statusTabs).getByRole('button', { name: 'Doing' }));
    expect(screen.getByText('補充手沖咖啡豆與書桌便利貼')).toBeInTheDocument();
    expect(screen.queryByText('整理本週專案重點與待討論筆記')).not.toBeInTheDocument();

    await user.click(within(statusTabs).getByRole('button', { name: 'Done' }));
    expect(screen.getByText('整理本週專案重點與待討論筆記')).toBeInTheDocument();
    expect(screen.queryByText('補充手沖咖啡豆與書桌便利貼')).not.toBeInTheDocument();

    await user.click(within(statusTabs).getByRole('button', { name: '全部' }));
    expect(screen.getByText('整理本週專案重點與待討論筆記')).toBeInTheDocument();
    expect(screen.getByText('補充手沖咖啡豆與書桌便利貼')).toBeInTheDocument();
    expect(screen.getByText('閱讀設計文章並記錄三個靈感片段')).toBeInTheDocument();
  });

  it('supports real-time search across title, notes, and tags', async () => {
    const user = userEvent.setup();
    render(<App />);

    const searchInput = screen.getByLabelText('搜尋待辦事項');

    // Search by title
    await user.type(searchInput, '咖啡豆');
    expect(screen.getByText('補充手沖咖啡豆與書桌便利貼')).toBeInTheDocument();
    expect(screen.queryByText('整理本週專案重點與待討論筆記')).not.toBeInTheDocument();
    expect(screen.queryByText('閱讀設計文章並記錄三個靈感片段')).not.toBeInTheDocument();

    // Clear via clear button
    await user.click(screen.getByRole('button', { name: '清除搜尋關鍵字' }));
    expect(screen.getByText('整理本週專案重點與待討論筆記')).toBeInTheDocument();

    // Search by notes
    await user.type(searchInput, '字體搭配');
    expect(screen.getByText('閱讀設計文章並記錄三個靈感片段')).toBeInTheDocument();
    expect(screen.queryByText('補充手沖咖啡豆與書桌便利貼')).not.toBeInTheDocument();

    // Search by tag name
    await user.clear(searchInput);
    await user.type(searchInput, '工作');
    expect(screen.getByText('整理本週專案重點與待討論筆記')).toBeInTheDocument();
    expect(screen.queryByText('補充手沖咖啡豆與書桌便利貼')).not.toBeInTheDocument();
    expect(screen.queryByText('閱讀設計文章並記錄三個靈感片段')).not.toBeInTheDocument();

    // Search by assignee
    await user.clear(searchInput);
    await user.type(searchInput, '小陳');
    expect(screen.getByText('回覆建商週報')).toBeInTheDocument();
    expect(screen.queryByText('準備說明會簡報')).not.toBeInTheDocument();
  });

  it('creates a custom tag, attaches it to a new todo, and filters by that tag', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Open add tag form in sidebar
    await user.click(screen.getByRole('button', { name: '新增標籤' }));
    await user.type(screen.getByLabelText('新標籤名稱'), '旅行');
    await user.click(screen.getByRole('radio', { name: '蜜桃玫瑰' }));
    await user.click(screen.getByRole('button', { name: '建立標籤' }));

    const tagList = screen.getByRole('list', { name: '標籤篩選列表' });
    expect(within(tagList).getByText('旅行')).toBeInTheDocument();

    // Add a todo with the new tag
    const form = screen.getByRole('form', { name: '新增待辦事項' });
    await user.type(within(form).getByLabelText('新增待辦標題'), '整理首爾畫室探訪行程');
    const tagsGroup = within(form).getByRole('group', { name: '選擇新待辦標籤' });
    await user.click(within(tagsGroup).getByRole('button', { name: '旅行' }));
    await user.click(within(form).getByRole('button', { name: '新增' }));

    // Filter by custom tag in sidebar
    await user.click(within(tagList).getByRole('button', { name: /^旅行/ }));
    expect(screen.getByText('整理首爾畫室探訪行程')).toBeInTheDocument();
    expect(screen.queryByText('整理本週專案重點與待討論筆記')).not.toBeInTheDocument();
    expect(screen.queryByText('補充手沖咖啡豆與書桌便利貼')).not.toBeInTheDocument();

    // Reset tag filter via 全部標籤
    await user.click(within(tagList).getByRole('button', { name: '全部標籤' }));
    expect(screen.getByText('整理本週專案重點與待討論筆記')).toBeInTheDocument();
  });

  it('clears completed todos and restores them via Undo toast', async () => {
    const user = userEvent.setup();
    render(<App />);

    const clearBtn = screen.getByRole('button', { name: '清除已完成' });
    expect(clearBtn).toBeEnabled();

    // Mark another todo complete (total 2 completed)
    await user.click(
      screen.getByRole('checkbox', {
        name: '標記「補充手沖咖啡豆與書桌便利貼」為已完成',
      }),
    );
    expect(clearBtn).toBeEnabled();

    // Clear completed
    await user.click(clearBtn);
    expect(screen.queryByText('補充手沖咖啡豆與書桌便利貼')).not.toBeInTheDocument();
    expect(screen.queryByText('繳信用卡費')).not.toBeInTheDocument();
    expect(screen.getByText('完成進度 0/5')).toBeInTheDocument();
    expect(clearBtn).toBeDisabled();

    // Undo toast appears -> click 復原
    const undoBtn = screen.getByRole('button', { name: '復原' });
    await user.click(undoBtn);

    expect(screen.getByText('補充手沖咖啡豆與書桌便利貼')).toBeInTheDocument();
    expect(screen.getByText('繳信用卡費')).toBeInTheDocument();
    expect(screen.getByText('完成進度 2/7')).toBeInTheDocument();
  });

  it('supports batch select mode for batch status updates and batch deletion with undo', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Enter batch mode
    await user.click(screen.getByRole('button', { name: '多選模式' }));

    const batchBar = screen.getByRole('region', { name: '批次操作工具列' });
    expect(within(batchBar).getByText('已選取 0 項')).toBeInTheDocument();

    // Select two items
    await user.click(screen.getByRole('checkbox', { name: '選取 整理本週專案重點與待討論筆記' }));
    await user.click(screen.getByRole('checkbox', { name: '選取 補充手沖咖啡豆與書桌便利貼' }));
    expect(within(batchBar).getByText('已選取 2 項')).toBeInTheDocument();

    // Batch complete (plus 1 already Done -> 3/7)
    await user.click(within(batchBar).getByRole('button', { name: '標記完成' }));
    expect(screen.getByText('完成進度 3/7')).toBeInTheDocument();
    expect(within(batchBar).getByText('已選取 0 項')).toBeInTheDocument();

    // Select all visible and batch delete
    await user.click(within(batchBar).getByRole('button', { name: '全選' }));
    expect(within(batchBar).getByText('已選取 7 項')).toBeInTheDocument();

    await user.click(within(batchBar).getByRole('button', { name: '批次刪除' }));
    expect(screen.queryByRole('region', { name: '批次操作工具列' })).not.toBeInTheDocument();
    expect(screen.getByText('完成進度 0/0')).toBeInTheDocument();

    // Empty state cat illustration appears
    expect(screen.getByText('今天的畫室還很安靜')).toBeInTheDocument();

    // Undo batch delete restores all 7 items
    await user.click(screen.getByRole('button', { name: '復原' }));
    expect(screen.getByText('完成進度 3/7')).toBeInTheDocument();
    expect(screen.getByText('整理本週專案重點與待討論筆記')).toBeInTheDocument();
  });

  it('switches between light (奶油畫室) and dark (星夜畫室) themes and persists selection', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem(STORAGE_KEYS.THEME)).toBe('light');

    const toDarkBtn = screen.getByRole('button', { name: '切換至星夜畫室主題' });
    await user.click(toDarkBtn);

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem(STORAGE_KEYS.THEME)).toBe('dark');

    const toLightBtn = screen.getByRole('button', { name: '切換至奶油畫室主題' });
    await user.click(toLightBtn);

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem(STORAGE_KEYS.THEME)).toBe('light');
  });

  it('opens BackupModal, rejects invalid JSON files, and imports valid JSON backups', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: '備份與還原' }));
    const dialog = screen.getByRole('dialog', { name: '備份與還原' });

    const fileInput = within(dialog).getByLabelText('選擇 JSON 備份檔') as HTMLInputElement;

    // 1. Reject invalid JSON file
    const badFile = new File(['{ not valid json'], 'corrupted.json', {
      type: 'application/json',
    });
    fireEvent.change(fileInput, { target: { files: [badFile] } });

    const errorAlert = await within(dialog).findByRole('alert');
    expect(errorAlert).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: '合併至現有資料' })).not.toBeInTheDocument();

    // 2. Import valid JSON backup (merge mode)
    const today = getTodayDateString();
    const tomorrow = getRelativeDateString(1);
    const validBackup: NotebookBackupV1 = {
      version: 1,
      exportedAt: new Date().toISOString(),
      theme: 'dark',
      tags: [{ id: 'tag-imported', name: '手作', color: 'blush' }],
      todos: [
        {
          id: 'imported-todo-1',
          title: '整理水彩手帳貼紙收藏',
          notes: '按季節分類收納',
          status: 'doing',
          completed: false,
          priority: 'high',
          dueDate: today,
          tags: ['tag-imported'],
          order: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'imported-todo-2',
          title: '寫一張明信片寄給老朋友',
          notes: '',
          status: 'done',
          completed: true,
          priority: 'low',
          dueDate: tomorrow,
          tags: [],
          order: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
    };

    const goodFile = new File([JSON.stringify(validBackup)], 'notebook-backup.json', {
      type: 'application/json',
    });
    fireEvent.change(fileInput, { target: { files: [goodFile] } });

    expect(await within(dialog).findByText('將匯入 2 筆待辦、1 個標籤')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: '合併至現有資料' }));

    expect(
      await within(dialog).findByText(/已合併匯入：新增 2 筆待辦、1 個標籤（目前共 9 筆）/),
    ).toBeInTheDocument();

    // Theme restored from backup
    expect(document.documentElement.dataset.theme).toBe('dark');

    // Close modal and verify imported todos & tag appear in the app
    await user.click(within(dialog).getByRole('button', { name: '關閉' }));
    expect(screen.queryByRole('dialog', { name: '備份與還原' })).not.toBeInTheDocument();

    expect(screen.getByText('整理水彩手帳貼紙收藏')).toBeInTheDocument();
    expect(screen.getByText('寫一張明信片寄給老朋友')).toBeInTheDocument();
    expect(screen.getByText('完成進度 2/9')).toBeInTheDocument();

    const tagList = screen.getByRole('list', { name: '標籤篩選列表' });
    expect(within(tagList).getByText('手作')).toBeInTheDocument();
  });

  it('merges Notion snapshot todos once into pre-existing localStorage without re-adding deleted items', async () => {
    const user = userEvent.setup();
    const now = new Date().toISOString();
    window.localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
    window.localStorage.setItem(
      STORAGE_KEYS.ITEMS,
      JSON.stringify([
        {
          id: 'existing-1',
          title: '原有自訂任務',
          notes: '',
          status: 'todo',
          completed: false,
          priority: 'medium',
          dueDate: null,
          tags: ['tag-work'],
          order: 0,
          createdAt: now,
          updatedAt: now,
        },
      ]),
    );

    const { unmount } = render(<App />);

    expect(screen.getByText('原有自訂任務')).toBeInTheDocument();
    expect(screen.getByText('繳信用卡費')).toBeInTheDocument();
    expect(screen.getByText('預約健康檢查')).toBeInTheDocument();
    expect(screen.getByText('回覆建商週報')).toBeInTheDocument();
    expect(screen.getByText('準備說明會簡報')).toBeInTheDocument();
    expect(screen.getByText('完成進度 1/5')).toBeInTheDocument();

    // Delete one Notion item and re-mount to verify it is not re-added
    await user.click(screen.getByRole('button', { name: '刪除 繳信用卡費' }));
    expect(screen.queryByText('繳信用卡費')).not.toBeInTheDocument();

    unmount();
    render(<App />);
    expect(screen.queryByText('繳信用卡費')).not.toBeInTheDocument();
    expect(screen.getByText('完成進度 0/4')).toBeInTheDocument();
  });
});
