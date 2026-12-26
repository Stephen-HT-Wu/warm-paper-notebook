import {
  CheckSquare,
  Columns3,
  Info,
  List,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Priority,
  SortMode,
  StatusFilter,
  TodoFilterState,
  ViewMode,
} from '../types/todo';

interface FilterToolbarProps {
  filter: TodoFilterState;
  viewMode: ViewMode;
  isBatchMode: boolean;
  completedCount: number;
  onUpdateFilter: (patch: Partial<TodoFilterState>) => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onToggleBatchMode: () => void;
  onClearCompleted: () => void;
}

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'todo', label: 'To Do' },
  { value: 'doing', label: 'Doing' },
  { value: 'done', label: 'Done' },
];

export function FilterToolbar({
  filter,
  viewMode,
  isBatchMode,
  completedCount,
  onUpdateFilter,
  onChangeViewMode,
  onToggleBatchMode,
  onClearCompleted,
}: FilterToolbarProps) {
  return (
    <section className="filter-toolbar" aria-label="篩選與排序工具列">
      <div className="filter-top-row">
        <div className="search-box">
          <Search size={15} className="search-icon" aria-hidden="true" />
          <input
            type="search"
            className="search-input"
            placeholder="搜尋標題、備註或標籤..."
            aria-label="搜尋待辦事項"
            value={filter.search}
            onChange={(e) => onUpdateFilter({ search: e.target.value })}
          />
          {filter.search && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => onUpdateFilter({ search: '' })}
              aria-label="清除搜尋關鍵字"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="segmented-tabs view-mode-tabs" role="group" aria-label="檢視模式切換">
          <button
            type="button"
            className={`segmented-tab view-mode-btn ${viewMode === 'board' ? 'is-active' : ''}`}
            aria-pressed={viewMode === 'board'}
            onClick={() => onChangeViewMode('board')}
          >
            <Columns3 size={14} aria-hidden="true" />
            <span>看板</span>
          </button>
          <button
            type="button"
            className={`segmented-tab view-mode-btn ${viewMode === 'list' ? 'is-active' : ''}`}
            aria-pressed={viewMode === 'list'}
            onClick={() => onChangeViewMode('list')}
          >
            <List size={14} aria-hidden="true" />
            <span>清單</span>
          </button>
        </div>
      </div>

      <div className="filter-controls-row">
        <div className="filter-left-controls">
          <div className="segmented-tabs" role="tablist" aria-label="狀態篩選">
            {STATUS_TABS.map((tab) => {
              const isActive = filter.status === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`segmented-tab is-tab-${tab.value} ${isActive ? 'is-active' : ''}`}
                  onClick={() => onUpdateFilter({ status: tab.value })}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <select
            className="notebook-select"
            aria-label="優先級篩選"
            value={filter.priority}
            onChange={(e) =>
              onUpdateFilter({ priority: e.target.value as Priority | 'all' })
            }
          >
            <option value="all">所有優先級</option>
            <option value="high">高優先級</option>
            <option value="medium">中優先級</option>
            <option value="low">低優先級</option>
          </select>

          <select
            className="notebook-select"
            aria-label="排序方式"
            value={filter.sortMode}
            onChange={(e) =>
              onUpdateFilter({ sortMode: e.target.value as SortMode })
            }
          >
            <option value="manual">手動排序</option>
            <option value="dueDate">依到期日</option>
            <option value="priority">依優先級</option>
            <option value="createdAt">依建立時間</option>
          </select>
        </div>

        <div className="filter-right-controls">
          <button
            type="button"
            className={`btn btn-sm ${isBatchMode ? 'btn-active' : ''}`}
            onClick={onToggleBatchMode}
            aria-pressed={isBatchMode}
          >
            <CheckSquare size={14} aria-hidden="true" />
            <span>多選模式</span>
          </button>

          <button
            type="button"
            className="btn btn-sm btn-soft-danger"
            onClick={onClearCompleted}
            disabled={completedCount === 0}
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>清除已完成</span>
          </button>
        </div>
      </div>

      {filter.sortMode !== 'manual' && (
        <div className="sort-hint-pill" role="status">
          <Info size={13} aria-hidden="true" />
          <span>切換回手動排序即可拖曳卡片調整順序或跨欄移動</span>
        </div>
      )}
    </section>
  );
}
