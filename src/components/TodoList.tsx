import { useMemo } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import type { SortMode, TagDefinition, TodoItem, TodoStatus } from '../types/todo';
import emptyCatIllustration from '../assets/korean-empty-cat.jpg';
import { TodoItemCard } from './TodoItemCard';

interface TodoListProps {
  todos: TodoItem[];
  tags: TagDefinition[];
  sortMode: SortMode;
  isBatchMode: boolean;
  selectedIds: Set<string>;
  hasActiveFilters: boolean;
  onToggleSelect: (id: string) => void;
  onToggleComplete: (id: string) => void;
  onChangeStatus: (id: string, status: TodoStatus) => void;
  onEdit: (todo: TodoItem) => void;
  onDelete: (id: string) => void;
  onReorder: (visibleIds: string[], activeId: string, overId: string) => void;
  onResetFilters: () => void;
}

export function TodoList({
  todos,
  tags,
  sortMode,
  isBatchMode,
  selectedIds,
  hasActiveFilters,
  onToggleSelect,
  onToggleComplete,
  onChangeStatus,
  onEdit,
  onDelete,
  onReorder,
  onResetFilters,
}: TodoListProps) {
  const canDrag = sortMode === 'manual' && !isBatchMode;

  const tagMap = useMemo(() => {
    const map = new Map<string, TagDefinition>();
    for (const tag of tags) {
      map.set(tag.id, tag);
    }
    return map;
  }, [tags]);

  const visibleIds = useMemo(() => todos.map((t) => t.id), [todos]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    if (!canDrag) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    onReorder(visibleIds, String(active.id), String(over.id));
  };

  if (todos.length === 0) {
    return (
      <div className="empty-state" role="status">
        <div className="empty-state-illustration-frame">
          <img
            src={emptyCatIllustration}
            alt="在柔霧粉彩手帳旁安靜小憩的奶油貓插畫"
            className="empty-state-illustration"
          />
        </div>
        <h3 className="empty-state-title">
          {hasActiveFilters ? '沒有符合條件的記事' : '今天的畫室還很安靜'}
        </h3>
        <p className="empty-state-desc">
          {hasActiveFilters
            ? '試試調整搜尋關鍵字、標籤或篩選條件，或重設回全部記事。'
            : '在上方寫下第一件待辦事項，開始整理今天的小計畫吧。'}
        </p>
        {hasActiveFilters && (
          <button type="button" className="btn btn-sm" onClick={onResetFilters}>
            重設篩選條件
          </button>
        )}
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={visibleIds} strategy={verticalListSortingStrategy}>
        <ul className="todo-list" aria-label="待辦事項列表">
          {todos.map((todo) => (
            <TodoItemCard
              key={todo.id}
              todo={todo}
              tagMap={tagMap}
              canDrag={canDrag}
              isBatchMode={isBatchMode}
              isSelected={selectedIds.has(todo.id)}
              layout="list"
              onToggleSelect={onToggleSelect}
              onToggleComplete={onToggleComplete}
              onChangeStatus={onChangeStatus}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
