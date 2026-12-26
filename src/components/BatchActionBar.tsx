import { CheckCheck, CheckSquare, Circle, Trash2, X } from 'lucide-react';

interface BatchActionBarProps {
  selectedCount: number;
  totalVisibleCount: number;
  onSelectAll: () => void;
  onMarkCompleted: () => void;
  onMarkActive: () => void;
  onBatchDelete: () => void;
  onExitBatchMode: () => void;
}

export function BatchActionBar({
  selectedCount,
  totalVisibleCount,
  onSelectAll,
  onMarkCompleted,
  onMarkActive,
  onBatchDelete,
  onExitBatchMode,
}: BatchActionBarProps) {
  const allSelected = totalVisibleCount > 0 && selectedCount === totalVisibleCount;
  const hasSelection = selectedCount > 0;

  return (
    <div className="batch-bar" role="region" aria-label="批次操作工具列">
      <span className="batch-count">已選取 {selectedCount} 項</span>

      <div className="batch-actions">
        <button
          type="button"
          className="btn btn-sm"
          onClick={onSelectAll}
          disabled={totalVisibleCount === 0}
        >
          <CheckSquare size={14} aria-hidden="true" />
          <span>{allSelected ? '取消全選' : '全選'}</span>
        </button>

        <button
          type="button"
          className="btn btn-sm"
          onClick={onMarkCompleted}
          disabled={!hasSelection}
        >
          <CheckCheck size={14} aria-hidden="true" />
          <span>標記完成</span>
        </button>

        <button
          type="button"
          className="btn btn-sm"
          onClick={onMarkActive}
          disabled={!hasSelection}
        >
          <Circle size={14} aria-hidden="true" />
          <span>取消完成</span>
        </button>

        <button
          type="button"
          className="btn btn-sm btn-soft-danger"
          onClick={onBatchDelete}
          disabled={!hasSelection}
        >
          <Trash2 size={14} aria-hidden="true" />
          <span>批次刪除</span>
        </button>

        <button type="button" className="btn btn-sm btn-primary" onClick={onExitBatchMode}>
          <X size={14} aria-hidden="true" />
          <span>完成多選</span>
        </button>
      </div>
    </div>
  );
}
