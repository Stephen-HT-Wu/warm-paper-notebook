import { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import type {
  SortMode,
  StatusFilter,
  TagDefinition,
  TodoItem,
  TodoStatus,
} from '../types/todo';
import emptyCatIllustration from '../assets/korean-empty-cat.jpg';
import {
  DoingColumnGlyph,
  DoneColumnGlyph,
  TodoColumnGlyph,
} from './PastelIllustrations';
import { TodoItemCard } from './TodoItemCard';

interface KanbanBoardProps {
  todos: TodoItem[];
  tags: TagDefinition[];
  sortMode: SortMode;
  statusFilter: StatusFilter;
  isBatchMode: boolean;
  selectedIds: Set<string>;
  hasActiveFilters: boolean;
  onToggleSelect: (id: string) => void;
  onToggleComplete: (id: string) => void;
  onChangeStatus: (id: string, status: TodoStatus) => void;
  onEdit: (todo: TodoItem) => void;
  onDelete: (id: string) => void;
  onMoveStatusAndOrder: (activeId: string, targetStatus: TodoStatus, overId?: string) => void;
  onResetFilters: () => void;
}

interface ColumnConfig {
  status: TodoStatus;
  title: string;
  subtitle: string;
  emptyHint: string;
}

const COLUMNS: ColumnConfig[] = [
  {
    status: 'todo',
    title: 'To Do',
    subtitle: '待辦準備',
    emptyHint: '把接下來要做的靈感與任務放在這裡',
  },
  {
    status: 'doing',
    title: 'Doing',
    subtitle: '專注進行中',
    emptyHint: '拖曳卡片到這裡，一次專心完成幾件事',
  },
  {
    status: 'done',
    title: 'Done',
    subtitle: '完成收藏',
    emptyHint: '完成的事會安心收在這裡，給自己一點掌聲',
  },
];

const COLUMN_PREFIX = 'column-';

function getColumnDroppableId(status: TodoStatus): string {
  return `${COLUMN_PREFIX}${status}`;
}

function parseColumnDroppableId(id: string): TodoStatus | null {
  if (!id.startsWith(COLUMN_PREFIX)) return null;
  const candidate = id.slice(COLUMN_PREFIX.length);
  if (candidate === 'todo' || candidate === 'doing' || candidate === 'done') {
    return candidate;
  }
  return null;
}

function ColumnGlyph({ status }: { status: TodoStatus }) {
  if (status === 'todo') return <TodoColumnGlyph className="kanban-col-glyph" />;
  if (status === 'doing') return <DoingColumnGlyph className="kanban-col-glyph" />;
  return <DoneColumnGlyph className="kanban-col-glyph" />;
}

interface KanbanColumnProps {
  config: ColumnConfig;
  items: TodoItem[];
  tagMap: Map<string, TagDefinition>;
  canDrag: boolean;
  isBatchMode: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onToggleComplete: (id: string) => void;
  onChangeStatus: (id: string, status: TodoStatus) => void;
  onEdit: (todo: TodoItem) => void;
  onDelete: (id: string) => void;
}

function KanbanColumn({
  config,
  items,
  tagMap,
  canDrag,
  isBatchMode,
  selectedIds,
  onToggleSelect,
  onToggleComplete,
  onChangeStatus,
  onEdit,
  onDelete,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: getColumnDroppableId(config.status),
    data: {
      type: 'column',
      status: config.status,
    },
  });

  const itemIds = useMemo(() => items.map((item) => item.id), [items]);

  return (
    <section
      ref={setNodeRef}
      className={`kanban-column is-col-${config.status} ${isOver ? 'is-drop-over' : ''}`}
      aria-label={`${config.title} ${config.subtitle}`}
      data-column-status={config.status}
    >
      <header className="kanban-column-header">
        <div className="kanban-column-title-wrap">
          <span className="kanban-column-icon">
            <ColumnGlyph status={config.status} />
          </span>
          <div className="kanban-column-heading-group">
            <h2 className="kanban-column-title">{config.title}</h2>
            <span className="kanban-column-subtitle">{config.subtitle}</span>
          </div>
        </div>
        <span className="kanban-column-count" aria-label={`${config.title} 共 ${items.length} 筆`}>
          {items.length}
        </span>
      </header>

      <SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
        <ul className="kanban-column-list" aria-label={`${config.title} 清單`}>
          {items.map((todo) => (
            <TodoItemCard
              key={todo.id}
              todo={todo}
              tagMap={tagMap}
              canDrag={canDrag}
              isBatchMode={isBatchMode}
              isSelected={selectedIds.has(todo.id)}
              layout="board"
              onToggleSelect={onToggleSelect}
              onToggleComplete={onToggleComplete}
              onChangeStatus={onChangeStatus}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}

          {items.length === 0 && (
            <li className="kanban-column-empty" aria-live="polite">
              <p>{config.emptyHint}</p>
            </li>
          )}
        </ul>
      </SortableContext>
    </section>
  );
}

export function KanbanBoard({
  todos,
  tags,
  sortMode,
  statusFilter,
  isBatchMode,
  selectedIds,
  hasActiveFilters,
  onToggleSelect,
  onToggleComplete,
  onChangeStatus,
  onEdit,
  onDelete,
  onMoveStatusAndOrder,
  onResetFilters,
}: KanbanBoardProps) {
  const canDrag = sortMode === 'manual' && !isBatchMode;
  const [activeId, setActiveId] = useState<string | null>(null);

  const tagMap = useMemo(() => {
    const map = new Map<string, TagDefinition>();
    for (const tag of tags) {
      map.set(tag.id, tag);
    }
    return map;
  }, [tags]);

  const todoById = useMemo(() => {
    const map = new Map<string, TodoItem>();
    for (const todo of todos) {
      map.set(todo.id, todo);
    }
    return map;
  }, [todos]);

  const grouped = useMemo(() => {
    const map: Record<TodoStatus, TodoItem[]> = {
      todo: [],
      doing: [],
      done: [],
    };
    for (const todo of todos) {
      map[todo.status].push(todo);
    }
    return map;
  }, [todos]);

  const visibleColumns = useMemo(() => {
    if (statusFilter === 'all') {
      return COLUMNS;
    }
    return COLUMNS.filter((col) => col.status === statusFilter);
  }, [statusFilter]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragStart = (event: DragStartEvent) => {
    if (!canDrag) return;
    setActiveId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    if (!canDrag) return;
    const { active, over } = event;
    if (!over) return;

    const draggedId = String(active.id);
    const overId = String(over.id);

    const droppedColumnStatus = parseColumnDroppableId(overId);
    if (droppedColumnStatus) {
      onMoveStatusAndOrder(draggedId, droppedColumnStatus);
      return;
    }

    const overTodo = todoById.get(overId);
    if (!overTodo) return;

    onMoveStatusAndOrder(draggedId, overTodo.status, overTodo.id);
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
            ? '試試調整搜尋關鍵字、標籤或狀態篩選，或重設回全部記事。'
            : '在上方寫下第一件待辦事項，排進 To Do、Doing、Done 的溫柔節奏吧。'}
        </p>
        {hasActiveFilters && (
          <button type="button" className="btn btn-sm" onClick={onResetFilters}>
            重設篩選條件
          </button>
        )}
      </div>
    );
  }

  const activeTodo = activeId ? todoById.get(activeId) ?? null : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div
        className={`kanban-board ${visibleColumns.length === 1 ? 'is-single-column' : ''}`}
        role="region"
        aria-label="三欄看板檢視"
      >
        {visibleColumns.map((col) => (
          <KanbanColumn
            key={col.status}
            config={col}
            items={grouped[col.status]}
            tagMap={tagMap}
            canDrag={canDrag}
            isBatchMode={isBatchMode}
            selectedIds={selectedIds}
            onToggleSelect={onToggleSelect}
            onToggleComplete={onToggleComplete}
            onChangeStatus={onChangeStatus}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>

      <DragOverlay>
        {activeTodo ? (
          <ul className="kanban-overlay-wrapper">
            <TodoItemCard
              todo={activeTodo}
              tagMap={tagMap}
              canDrag={false}
              isBatchMode={false}
              isSelected={false}
              layout="board"
              isOverlay
              onToggleSelect={onToggleSelect}
              onToggleComplete={onToggleComplete}
              onChangeStatus={onChangeStatus}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          </ul>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
