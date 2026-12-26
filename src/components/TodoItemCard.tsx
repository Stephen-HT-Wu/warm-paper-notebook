import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertTriangle,
  Calendar,
  Check,
  GripVertical,
  Pencil,
  Trash2,
  User,
} from 'lucide-react';
import type { Priority, TagDefinition, TodoItem, TodoStatus } from '../types/todo';
import { getDueStatus } from '../utils/date';

interface TodoItemCardProps {
  todo: TodoItem;
  tagMap: Map<string, TagDefinition>;
  canDrag: boolean;
  isBatchMode: boolean;
  isSelected: boolean;
  layout?: 'list' | 'board';
  isOverlay?: boolean;
  onToggleSelect: (id: string) => void;
  onToggleComplete: (id: string) => void;
  onChangeStatus: (id: string, status: TodoStatus) => void;
  onEdit: (todo: TodoItem) => void;
  onDelete: (id: string) => void;
}

const PRIORITY_LABEL: Record<Priority, string> = {
  high: '高優先',
  medium: '中優先',
  low: '低優先',
};

const STATUS_OPTIONS: { value: TodoStatus; label: string }[] = [
  { value: 'todo', label: 'To Do' },
  { value: 'doing', label: 'Doing' },
  { value: 'done', label: 'Done' },
];

export function TodoItemCard({
  todo,
  tagMap,
  canDrag,
  isBatchMode,
  isSelected,
  layout = 'list',
  isOverlay = false,
  onToggleSelect,
  onToggleComplete,
  onChangeStatus,
  onEdit,
  onDelete,
}: TodoItemCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: todo.id,
    disabled: !canDrag || isOverlay,
    data: {
      type: 'todo',
      status: todo.status,
    },
  });

  const style = isOverlay
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        transition,
      };

  const isCompleted = todo.status === 'done';
  const dueInfo = getDueStatus(todo.dueDate, isCompleted);
  const resolvedTags = todo.tags
    .map((id) => tagMap.get(id))
    .filter((tag): tag is TagDefinition => Boolean(tag));

  return (
    <li
      ref={isOverlay ? undefined : setNodeRef}
      style={style}
      className={[
        'todo-card',
        `is-status-${todo.status}`,
        layout === 'board' ? 'is-board-card' : '',
        isCompleted ? 'is-completed' : '',
        isBatchMode && isSelected ? 'is-selected' : '',
        isDragging ? 'is-dragging' : '',
        isOverlay ? 'is-drag-overlay' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      data-todo-id={todo.id}
      data-todo-status={todo.status}
    >
      <div className="todo-card-top">
        <div className="todo-leading">
          {isBatchMode ? (
            <input
              type="checkbox"
              className="batch-checkbox"
              checked={isSelected}
              onChange={() => onToggleSelect(todo.id)}
              aria-label={`選取 ${todo.title}`}
            />
          ) : canDrag ? (
            <button
              type="button"
              className="drag-handle"
              aria-label={`拖曳排序 ${todo.title}`}
              title="拖曳以調整順序或跨欄移動"
              {...attributes}
              {...listeners}
            >
              <GripVertical size={15} aria-hidden="true" />
            </button>
          ) : null}

          <button
            type="button"
            className={`todo-check-btn ${isCompleted ? 'is-checked' : ''}`}
            onClick={() => onToggleComplete(todo.id)}
            role="checkbox"
            aria-checked={isCompleted}
            aria-label={
              isCompleted
                ? `標記「${todo.title}」為未完成`
                : `標記「${todo.title}」為已完成`
            }
          >
            <Check size={13} strokeWidth={3} className="todo-check-icon" aria-hidden="true" />
          </button>
        </div>

        <div className="todo-content">
          <div className="todo-title-row">
            <span className="todo-title">{todo.title}</span>
          </div>

          {todo.notes && <p className="todo-notes">{todo.notes}</p>}

          <div className="todo-meta-row">
            <span className={`priority-badge priority-${todo.priority}`}>
              {PRIORITY_LABEL[todo.priority]}
            </span>

            {todo.dueDate && dueInfo.label && (
              <span
                className={`due-badge ${
                  dueInfo.status === 'overdue'
                    ? 'due-overdue'
                    : dueInfo.status === 'today'
                      ? 'due-today'
                      : ''
                }`}
              >
                {dueInfo.status === 'overdue' ? (
                  <AlertTriangle size={12} aria-hidden="true" />
                ) : (
                  <Calendar size={12} aria-hidden="true" />
                )}
                <span>{dueInfo.label}</span>
              </span>
            )}

            {todo.assignee && (
              <span className="assignee-badge" aria-label={`負責人 ${todo.assignee}`}>
                <User size={11} aria-hidden="true" />
                <span>{todo.assignee}</span>
              </span>
            )}

            {resolvedTags.map((tag) => (
              <span key={tag.id} className={`washi-chip tag-tone-${tag.color}`}>
                {tag.name}
              </span>
            ))}
          </div>
        </div>

        <div className="todo-actions">
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={() => onEdit(todo)}
            aria-label={`編輯 ${todo.title}`}
            title="編輯"
          >
            <Pencil size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={() => onDelete(todo.id)}
            aria-label={`刪除 ${todo.title}`}
            title="刪除"
          >
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="todo-card-footer">
        <div
          className="status-switcher"
          role="group"
          aria-label={`變更「${todo.title}」狀態`}
        >
          {STATUS_OPTIONS.map((opt) => {
            const isCurrent = todo.status === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                className={`status-pill-btn is-tone-${opt.value} ${
                  isCurrent ? 'is-current' : ''
                }`}
                aria-pressed={isCurrent}
                onClick={() => onChangeStatus(todo.id, opt.value)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </li>
  );
}
