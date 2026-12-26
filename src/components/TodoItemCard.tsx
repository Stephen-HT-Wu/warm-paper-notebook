import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertTriangle,
  Calendar,
  Check,
  GripVertical,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { Priority, TagDefinition, TodoItem } from '../types/todo';
import { getDueStatus } from '../utils/date';

interface TodoItemCardProps {
  todo: TodoItem;
  tagMap: Map<string, TagDefinition>;
  canDrag: boolean;
  isBatchMode: boolean;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  onToggleComplete: (id: string) => void;
  onEdit: (todo: TodoItem) => void;
  onDelete: (id: string) => void;
}

const PRIORITY_LABEL: Record<Priority, string> = {
  high: '高優先',
  medium: '中優先',
  low: '低優先',
};

export function TodoItemCard({
  todo,
  tagMap,
  canDrag,
  isBatchMode,
  isSelected,
  onToggleSelect,
  onToggleComplete,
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
    disabled: !canDrag,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const dueInfo = getDueStatus(todo.dueDate, todo.completed);
  const resolvedTags = todo.tags
    .map((id) => tagMap.get(id))
    .filter((tag): tag is TagDefinition => Boolean(tag));

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={[
        'todo-card',
        todo.completed ? 'is-completed' : '',
        isBatchMode && isSelected ? 'is-selected' : '',
        isDragging ? 'is-dragging' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      data-todo-id={todo.id}
    >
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
            title="拖曳以調整順序"
            {...attributes}
            {...listeners}
          >
            <GripVertical size={16} aria-hidden="true" />
          </button>
        ) : null}

        <button
          type="button"
          className={`todo-check-btn ${todo.completed ? 'is-checked' : ''}`}
          onClick={() => onToggleComplete(todo.id)}
          role="checkbox"
          aria-checked={todo.completed}
          aria-label={todo.completed ? `標記「${todo.title}」為未完成` : `標記「${todo.title}」為已完成`}
        >
          <Check size={14} strokeWidth={3} className="todo-check-icon" aria-hidden="true" />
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
          <Pencil size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={() => onDelete(todo.id)}
          aria-label={`刪除 ${todo.title}`}
          title="刪除"
        >
          <Trash2 size={15} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}
