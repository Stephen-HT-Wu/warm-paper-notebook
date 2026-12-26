import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  NotebookBackupV1,
  QuickView,
  TodoDraft,
  TodoFilterState,
  TodoItem,
  TodoStatus,
  ViewMode,
} from './types/todo';
import { useTheme } from './hooks/useTheme';
import { useTodos } from './hooks/useTodos';
import { loadViewMode, saveViewMode } from './utils/storage';
import { computeTodoStats, filterAndSortTodos } from './utils/todoFilters';
import { NotebookHeader } from './components/NotebookHeader';
import { Sidebar } from './components/Sidebar';
import { QuickAddBar } from './components/QuickAddBar';
import { FilterToolbar } from './components/FilterToolbar';
import { KanbanBoard } from './components/KanbanBoard';
import { TodoList } from './components/TodoList';
import { TodoEditModal } from './components/TodoEditModal';
import { BatchActionBar } from './components/BatchActionBar';
import { BackupModal } from './components/BackupModal';
import { NotionAuthModal } from './components/NotionAuthModal';
import { UndoToast } from './components/UndoToast';

const INITIAL_FILTER: TodoFilterState = {
  quickView: 'all',
  status: 'all',
  priority: 'all',
  tagId: null,
  search: '',
  sortMode: 'manual',
};

export function App() {
  const { theme, toggleTheme, setTheme } = useTheme();
  const {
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
    batchDelete,
    addTag,
    deleteTag,
    importBackup,
    undo,
    dismissUndo,
  } = useTodos();

  const [filter, setFilter] = useState<TodoFilterState>(INITIAL_FILTER);
  const [viewMode, setViewMode] = useState<ViewMode>(() => loadViewMode());
  const [editingTodo, setEditingTodo] = useState<TodoItem | null>(null);
  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [isNotionModalOpen, setIsNotionModalOpen] = useState(false);
  const [isBatchMode, setIsBatchMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    saveViewMode(viewMode);
  }, [viewMode]);

  const stats = useMemo(() => computeTodoStats(todos), [todos]);

  const tagCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const todo of todos) {
      for (const tagId of todo.tags) {
        counts[tagId] = (counts[tagId] ?? 0) + 1;
      }
    }
    return counts;
  }, [todos]);

  const visibleTodos = useMemo(
    () => filterAndSortTodos(todos, tags, filter),
    [todos, tags, filter],
  );

  const hasActiveFilters =
    filter.quickView !== 'all' ||
    filter.status !== 'all' ||
    filter.priority !== 'all' ||
    filter.tagId !== null ||
    filter.search.trim().length > 0;

  const updateFilter = useCallback((patch: Partial<TodoFilterState>) => {
    setFilter((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectQuickView = useCallback((view: QuickView) => {
    setFilter((prev) => ({ ...prev, quickView: view }));
  }, []);

  const handleSelectTag = useCallback((tagId: string | null) => {
    setFilter((prev) => ({ ...prev, tagId }));
  }, []);

  const handleDeleteTag = useCallback(
    (tagId: string) => {
      deleteTag(tagId);
      setFilter((prev) => (prev.tagId === tagId ? { ...prev, tagId: null } : prev));
    },
    [deleteTag],
  );

  const handleToggleBatchMode = useCallback(() => {
    setIsBatchMode((prev) => {
      if (prev) {
        setSelectedIds(new Set());
      }
      return !prev;
    });
  }, []);

  const handleToggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleSelectAllVisible = useCallback(() => {
    setSelectedIds((prev) => {
      const visibleIds = visibleTodos.map((t) => t.id);
      const allSelected =
        visibleIds.length > 0 && visibleIds.every((id) => prev.has(id));
      if (allSelected) {
        return new Set();
      }
      return new Set(visibleIds);
    });
  }, [visibleTodos]);

  const handleBatchSetStatus = useCallback(
    (status: TodoStatus) => {
      const ids = Array.from(selectedIds);
      if (ids.length === 0) return;
      batchSetStatus(ids, status);
      setSelectedIds(new Set());
    },
    [selectedIds, batchSetStatus],
  );

  const handleBatchDelete = useCallback(() => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    batchDelete(ids);
    setSelectedIds(new Set());
    setIsBatchMode(false);
  }, [selectedIds, batchDelete]);

  const handleSaveEdit = useCallback(
    (id: string, draft: TodoDraft) => {
      updateTodo(id, draft);
    },
    [updateTodo],
  );

  const handleImportBackup = useCallback(
    (payload: NotebookBackupV1, mode: 'merge' | 'replace', applyTheme: boolean) => {
      const result = importBackup(payload, mode);
      if (applyTheme && payload.theme) {
        setTheme(payload.theme);
      }
      setSelectedIds(new Set());
      return result;
    },
    [importBackup, setTheme],
  );

  const handleResetFilters = useCallback(() => {
    setFilter((prev) => ({
      ...INITIAL_FILTER,
      sortMode: prev.sortMode,
    }));
  }, []);

  const visibleSelectedCount = useMemo(() => {
    let count = 0;
    for (const todo of visibleTodos) {
      if (selectedIds.has(todo.id)) count += 1;
    }
    return count;
  }, [visibleTodos, selectedIds]);

  return (
    <div className="app-desk">
      <div className={`notebook-shell ${viewMode === 'board' ? 'is-board-view' : ''}`}>
        <NotebookHeader
          theme={theme}
          notionSync={notionSync}
          onToggleTheme={toggleTheme}
          onOpenBackup={() => setIsBackupOpen(true)}
          onOpenNotionSync={() => setIsNotionModalOpen(true)}
          onQuickSyncNotion={() => {
            void syncWithNotion();
          }}
          completedCount={stats.completed}
          totalCount={stats.total}
          completionRate={stats.completionRate}
        />

        <div className="notebook-body">
          <Sidebar
            quickView={filter.quickView}
            selectedTagId={filter.tagId}
            tags={tags}
            stats={stats}
            tagCounts={tagCounts}
            onSelectQuickView={handleSelectQuickView}
            onSelectTag={handleSelectTag}
            onAddTag={addTag}
            onDeleteTag={handleDeleteTag}
          />

          <main className="notebook-main" aria-label="待辦事項主頁">
            <QuickAddBar tags={tags} onAddTodo={addTodo} />

            <FilterToolbar
              filter={filter}
              viewMode={viewMode}
              isBatchMode={isBatchMode}
              completedCount={stats.completed}
              onUpdateFilter={updateFilter}
              onChangeViewMode={setViewMode}
              onToggleBatchMode={handleToggleBatchMode}
              onClearCompleted={clearCompleted}
            />

            {viewMode === 'board' ? (
              <KanbanBoard
                todos={visibleTodos}
                tags={tags}
                sortMode={filter.sortMode}
                statusFilter={filter.status}
                isBatchMode={isBatchMode}
                selectedIds={selectedIds}
                hasActiveFilters={hasActiveFilters}
                onToggleSelect={handleToggleSelect}
                onToggleComplete={toggleTodo}
                onChangeStatus={setTodoStatus}
                onEdit={setEditingTodo}
                onDelete={deleteTodo}
                onMoveStatusAndOrder={moveTodoStatusAndOrder}
                onResetFilters={handleResetFilters}
              />
            ) : (
              <TodoList
                todos={visibleTodos}
                tags={tags}
                sortMode={filter.sortMode}
                isBatchMode={isBatchMode}
                selectedIds={selectedIds}
                hasActiveFilters={hasActiveFilters}
                onToggleSelect={handleToggleSelect}
                onToggleComplete={toggleTodo}
                onChangeStatus={setTodoStatus}
                onEdit={setEditingTodo}
                onDelete={deleteTodo}
                onReorder={reorderVisibleTodos}
                onResetFilters={handleResetFilters}
              />
            )}
          </main>
        </div>
      </div>

      {isBatchMode && (
        <BatchActionBar
          selectedCount={visibleSelectedCount}
          totalVisibleCount={visibleTodos.length}
          onSelectAll={handleSelectAllVisible}
          onSetStatus={handleBatchSetStatus}
          onBatchDelete={handleBatchDelete}
          onExitBatchMode={handleToggleBatchMode}
        />
      )}

      <TodoEditModal
        todo={editingTodo}
        tags={tags}
        onSave={handleSaveEdit}
        onClose={() => setEditingTodo(null)}
      />

      <BackupModal
        isOpen={isBackupOpen}
        todos={todos}
        tags={tags}
        theme={theme}
        onImport={handleImportBackup}
        onClose={() => setIsBackupOpen(false)}
      />

      <NotionAuthModal
        isOpen={isNotionModalOpen}
        notionSync={notionSync}
        onUnlock={unlockNotion}
        onSyncNow={() => syncWithNotion()}
        onClearPasscode={lockNotion}
        onClose={() => setIsNotionModalOpen(false)}
      />

      <UndoToast snapshot={undoSnapshot} onUndo={undo} onDismiss={dismissUndo} />
    </div>
  );
}

export default App;
