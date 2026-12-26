import { useEffect, useState, type FormEvent } from 'react';
import { Pencil, X } from 'lucide-react';
import type {
  Priority,
  TagDefinition,
  TodoDraft,
  TodoItem,
  TodoStatus,
} from '../types/todo';
import { getRelativeDateString, getTodayDateString } from '../utils/date';

interface TodoEditModalProps {
  todo: TodoItem | null;
  tags: TagDefinition[];
  onSave: (id: string, draft: TodoDraft) => void;
  onClose: () => void;
}

const PRIORITIES: { value: Priority; label: string }[] = [
  { value: 'high', label: '高' },
  { value: 'medium', label: '中' },
  { value: 'low', label: '低' },
];

const STATUSES: { value: TodoStatus; label: string }[] = [
  { value: 'todo', label: 'To Do' },
  { value: 'doing', label: 'Doing' },
  { value: 'done', label: 'Done' },
];

export function TodoEditModal({ todo, tags, onSave, onClose }: TodoEditModalProps) {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [assignee, setAssignee] = useState('');
  const [status, setStatus] = useState<TodoStatus>('todo');
  const [priority, setPriority] = useState<Priority>('medium');
  const [dueDate, setDueDate] = useState<string>('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  useEffect(() => {
    if (!todo) return;
    setTitle(todo.title);
    setNotes(todo.notes);
    setAssignee(todo.assignee ?? '');
    setStatus(todo.status);
    setPriority(todo.priority);
    setDueDate(todo.dueDate ?? '');
    setSelectedTags(todo.tags);
  }, [todo]);

  useEffect(() => {
    if (!todo) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [todo, onClose]);

  if (!todo) return null;

  const todayStr = getTodayDateString();
  const tomorrowStr = getRelativeDateString(1);

  const toggleTag = (tagId: string) => {
    setSelectedTags((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId],
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onSave(todo.id, {
      title: trimmed,
      notes: notes.trim(),
      assignee: assignee.trim(),
      status,
      priority,
      dueDate: dueDate || null,
      tags: selectedTags,
    });
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-todo-modal-title"
      >
        <div className="modal-header">
          <h2 id="edit-todo-modal-title" className="modal-title">
            <Pencil size={18} aria-hidden="true" />
            <span>編輯記事</span>
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="關閉編輯視窗"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-field">
              <label className="form-label" htmlFor="edit-todo-title">
                標題
              </label>
              <input
                id="edit-todo-title"
                type="text"
                className="form-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="輸入待辦標題..."
                maxLength={50}
                autoFocus
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="edit-todo-assignee">
                負責人
              </label>
              <input
                id="edit-todo-assignee"
                type="text"
                className="form-input"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                placeholder="例如：小林、小陳"
                maxLength={30}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="edit-todo-notes">
                備註
              </label>
              <textarea
                id="edit-todo-notes"
                className="form-textarea"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="寫下相關細節、連結或步驟..."
              />
            </div>

            <div className="form-field">
              <span className="form-label">狀態</span>
              <div className="pill-group" role="group" aria-label="編輯狀態">
                {STATUSES.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    className={`pill-btn is-status-${s.value} ${
                      status === s.value ? 'is-active' : ''
                    }`}
                    aria-pressed={status === s.value}
                    onClick={() => setStatus(s.value)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-field">
              <span className="form-label">優先級</span>
              <div className="pill-group" role="group" aria-label="編輯優先級">
                {PRIORITIES.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    className={`pill-btn is-priority-${p.value} ${
                      priority === p.value ? 'is-active' : ''
                    }`}
                    aria-pressed={priority === p.value}
                    onClick={() => setPriority(p.value)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="edit-todo-due-date">
                到期日
              </label>
              <div className="form-row-inline">
                <input
                  id="edit-todo-due-date"
                  type="date"
                  className="date-input"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
                <button
                  type="button"
                  className={`quick-date-btn ${dueDate === todayStr ? 'is-active' : ''}`}
                  onClick={() => setDueDate(todayStr)}
                >
                  今天
                </button>
                <button
                  type="button"
                  className={`quick-date-btn ${dueDate === tomorrowStr ? 'is-active' : ''}`}
                  onClick={() => setDueDate(tomorrowStr)}
                >
                  明天
                </button>
                <button
                  type="button"
                  className="quick-date-btn"
                  onClick={() => setDueDate('')}
                  disabled={!dueDate}
                >
                  清除
                </button>
              </div>
            </div>

            {tags.length > 0 && (
              <div className="form-field">
                <span className="form-label">標籤</span>
                <div className="quick-add-tags-row" role="group" aria-label="編輯標籤">
                  {tags.map((tag) => {
                    const isSelected = selectedTags.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        className={`washi-chip washi-chip-btn tag-tone-${tag.color} ${
                          isSelected ? 'is-selected' : ''
                        }`}
                        aria-pressed={isSelected}
                        onClick={() => toggleTag(tag.id)}
                      >
                        {tag.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="btn btn-primary" disabled={!title.trim()}>
              儲存變更
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
