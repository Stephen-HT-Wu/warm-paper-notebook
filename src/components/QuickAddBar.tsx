import { useState, type FormEvent } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Flag,
  Layers,
  Plus,
  StickyNote,
  Tag,
  User,
} from 'lucide-react';
import type { Priority, TagDefinition, TodoDraft, TodoStatus } from '../types/todo';
import { getRelativeDateString, getTodayDateString } from '../utils/date';

interface QuickAddBarProps {
  tags: TagDefinition[];
  onAddTodo: (draft: TodoDraft) => void;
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

export function QuickAddBar({ tags, onAddTodo }: QuickAddBarProps) {
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<TodoStatus>('todo');
  const [priority, setPriority] = useState<Priority>('medium');
  const [dueDate, setDueDate] = useState<string>('');
  const [assignee, setAssignee] = useState<string>('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);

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

    onAddTodo({
      title: trimmed,
      notes: notes.trim(),
      assignee: assignee.trim(),
      status,
      priority,
      dueDate: dueDate || null,
      tags: selectedTags,
    });

    setTitle('');
    setNotes('');
    setAssignee('');
    setStatus('todo');
    setPriority('medium');
    setDueDate('');
    setSelectedTags([]);
    setShowNotes(false);
  };

  return (
    <form className="quick-add-card" onSubmit={handleSubmit} aria-label="新增待辦事項">
      <div className="quick-add-main-row">
        <input
          type="text"
          className="quick-add-input"
          placeholder="寫下新的待辦事項..."
          aria-label="新增待辦標題"
          maxLength={50}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button
          type="submit"
          className="btn btn-primary"
          disabled={!title.trim()}
        >
          <Plus size={16} aria-hidden="true" />
          <span>新增</span>
        </button>
      </div>

      <div className="quick-add-options">
        <div className="option-group">
          <span className="option-label">
            <Layers size={13} aria-hidden="true" />
            狀態
          </span>
          <div className="pill-group" role="group" aria-label="新待辦狀態">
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

        <div className="option-group">
          <span className="option-label">
            <Flag size={13} aria-hidden="true" />
            優先級
          </span>
          <div className="pill-group" role="group" aria-label="新待辦優先級">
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

        <div className="option-group">
          <label className="option-label" htmlFor="quick-add-due-date">
            <Calendar size={13} aria-hidden="true" />
            到期日
          </label>
          <input
            id="quick-add-due-date"
            type="date"
            className="date-input"
            aria-label="新待辦到期日"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <button
            type="button"
            className={`quick-date-btn ${dueDate === todayStr ? 'is-active' : ''}`}
            onClick={() => setDueDate(dueDate === todayStr ? '' : todayStr)}
          >
            今天
          </button>
          <button
            type="button"
            className={`quick-date-btn ${dueDate === tomorrowStr ? 'is-active' : ''}`}
            onClick={() => setDueDate(dueDate === tomorrowStr ? '' : tomorrowStr)}
          >
            明天
          </button>
        </div>

        <div className="option-group">
          <label className="option-label" htmlFor="quick-add-assignee">
            <User size={13} aria-hidden="true" />
            負責人
          </label>
          <input
            id="quick-add-assignee"
            type="text"
            className="assignee-input"
            aria-label="新待辦負責人"
            placeholder="例如：小林"
            maxLength={30}
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
          />
        </div>

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setShowNotes((prev) => !prev)}
          aria-expanded={showNotes}
        >
          <StickyNote size={13} aria-hidden="true" />
          <span>備註</span>
          {showNotes ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}
        </button>
      </div>

      {tags.length > 0 && (
        <div className="quick-add-tags-row" role="group" aria-label="選擇新待辦標籤">
          <span className="option-label">
            <Tag size={13} aria-hidden="true" />
            標籤
          </span>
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
      )}

      {showNotes && (
        <textarea
          className="quick-add-notes"
          placeholder="補充細節、靈感或筆記..."
          aria-label="新待辦備註"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      )}
    </form>
  );
}
