import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Bookmark,
  Calendar,
  Inbox,
  Plus,
  StickyNote,
  Tag,
  X,
} from 'lucide-react';
import type { QuickView, TagColorKey, TagDefinition } from '../types/todo';
import emptyCatIllustration from '../assets/korean-empty-cat.jpg';

interface SidebarProps {
  quickView: QuickView;
  selectedTagId: string | null;
  tags: TagDefinition[];
  stats: {
    total: number;
    todoCount: number;
    doingCount: number;
    active: number;
    completed: number;
    todayCount: number;
    overdueCount: number;
    completionRate: number;
  };
  tagCounts: Record<string, number>;
  onSelectQuickView: (view: QuickView) => void;
  onSelectTag: (tagId: string | null) => void;
  onAddTag: (name: string, color: TagColorKey) => TagDefinition | null;
  onDeleteTag: (tagId: string) => void;
}

const COLOR_OPTIONS: { key: TagColorKey; label: string }[] = [
  { key: 'terracotta', label: '暖杏珊瑚' },
  { key: 'amber', label: '奶油蜂蜜' },
  { key: 'forest', label: '鼠尾草綠' },
  { key: 'inkBlue', label: '霧感天藍' },
  { key: 'lavender', label: '柔霧薰衣草' },
  { key: 'blush', label: '蜜桃玫瑰' },
];

export function Sidebar({
  quickView,
  selectedTagId,
  tags,
  stats,
  tagCounts,
  onSelectQuickView,
  onSelectTag,
  onAddTag,
  onDeleteTag,
}: SidebarProps) {
  const [isAddingTag, setIsAddingTag] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState<TagColorKey>('terracotta');
  const [tagError, setTagError] = useState<string | null>(null);

  const handleCreateTag = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newTagName.trim();
    if (!trimmed) return;
    const created = onAddTag(trimmed, newTagColor);
    if (!created) {
      setTagError('已有相同名稱的標籤');
      return;
    }
    setNewTagName('');
    setNewTagColor('terracotta');
    setTagError(null);
    setIsAddingTag(false);
  };

  return (
    <aside className="notebook-sidebar" aria-label="手帳索引與標籤目錄">
      <section className="sidebar-section">
        <div className="sidebar-heading-row">
          <h2 className="sidebar-heading">書籤索引</h2>
        </div>

        <nav className="quick-view-list" aria-label="快速檢視">
          <button
            type="button"
            className={`quick-view-btn ${quickView === 'all' ? 'is-active' : ''}`}
            onClick={() => onSelectQuickView('all')}
            aria-current={quickView === 'all' ? 'page' : undefined}
          >
            <span className="quick-view-label">
              <Inbox size={16} aria-hidden="true" />
              <span>全部記事</span>
            </span>
            <span className="count-badge">{stats.total}</span>
          </button>

          <button
            type="button"
            className={`quick-view-btn ${quickView === 'today' ? 'is-active' : ''}`}
            onClick={() => onSelectQuickView('today')}
            aria-current={quickView === 'today' ? 'page' : undefined}
          >
            <span className="quick-view-label">
              <Calendar size={16} aria-hidden="true" />
              <span>今日到期</span>
            </span>
            <span className="count-badge">{stats.todayCount}</span>
          </button>

          <button
            type="button"
            className={`quick-view-btn ${quickView === 'overdue' ? 'is-active' : ''}`}
            onClick={() => onSelectQuickView('overdue')}
            aria-current={quickView === 'overdue' ? 'page' : undefined}
          >
            <span className="quick-view-label">
              <AlertCircle size={16} aria-hidden="true" />
              <span>已逾期</span>
            </span>
            <span className={`count-badge ${stats.overdueCount > 0 ? 'is-alert' : ''}`}>
              {stats.overdueCount}
            </span>
          </button>
        </nav>
      </section>

      <section className="sidebar-section">
        <div className="sidebar-heading-row">
          <h2 className="sidebar-heading">標籤目錄</h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setIsAddingTag((prev) => !prev)}
            aria-expanded={isAddingTag}
          >
            <Plus size={14} aria-hidden="true" />
            <span>新增標籤</span>
          </button>
        </div>

        {isAddingTag && (
          <form className="add-tag-form" onSubmit={handleCreateTag}>
            <input
              type="text"
              className="add-tag-input"
              placeholder="輸入標籤名稱..."
              aria-label="新標籤名稱"
              value={newTagName}
              onChange={(e) => {
                setNewTagName(e.target.value);
                if (tagError) setTagError(null);
              }}
              maxLength={20}
              autoFocus
            />

            {tagError && (
              <span className="add-tag-error" role="alert">
                {tagError}
              </span>
            )}

            <div className="color-swatch-row" role="radiogroup" aria-label="選擇標籤顏色">
              {COLOR_OPTIONS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  role="radio"
                  aria-checked={newTagColor === option.key}
                  aria-label={option.label}
                  className={`color-swatch-btn tag-tone-${option.key} ${
                    newTagColor === option.key ? 'is-selected' : ''
                  }`}
                  onClick={() => setNewTagColor(option.key)}
                />
              ))}
            </div>

            <div className="add-tag-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setIsAddingTag(false);
                  setNewTagName('');
                  setTagError(null);
                }}
              >
                取消
              </button>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={!newTagName.trim()}
              >
                建立標籤
              </button>
            </div>
          </form>
        )}

        <div className="tag-dir-list" role="list" aria-label="標籤篩選列表">
          <div className="tag-dir-row" role="listitem">
            <button
              type="button"
              className={`tag-dir-btn ${selectedTagId === null ? 'is-active' : ''}`}
              onClick={() => onSelectTag(null)}
            >
              <span className="tag-dir-name">
                <Bookmark size={14} aria-hidden="true" />
                <span>全部標籤</span>
              </span>
            </button>
          </div>

          {tags.map((tag) => {
            const isSelected = selectedTagId === tag.id;
            const count = tagCounts[tag.id] ?? 0;
            return (
              <div key={tag.id} className="tag-dir-row" role="listitem">
                <button
                  type="button"
                  className={`tag-dir-btn tag-tone-${tag.color} ${isSelected ? 'is-active' : ''}`}
                  onClick={() => onSelectTag(isSelected ? null : tag.id)}
                  aria-pressed={isSelected}
                >
                  <span className="tag-dir-name">
                    <span className="tag-swatch-dot" aria-hidden="true" />
                    <span>{tag.name}</span>
                  </span>
                  <span className="count-badge">{count}</span>
                </button>
                <button
                  type="button"
                  className="tag-delete-btn"
                  onClick={() => onDeleteTag(tag.id)}
                  aria-label={`刪除標籤 ${tag.name}`}
                  title={`刪除標籤 ${tag.name}`}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            );
          })}

          {tags.length === 0 && (
            <p className="empty-state-desc" style={{ padding: '4px 6px' }}>
              <Tag size={13} aria-hidden="true" /> 尚未建立任何標籤
            </p>
          )}
        </div>
      </section>

      <section className="summary-note-card" aria-label="記事摘要">
        <div className="summary-cat-vignette" aria-hidden="true">
          <img
            src={emptyCatIllustration}
            alt=""
            className="summary-cat-img"
          />
        </div>
        <h3 className="summary-note-title">
          <StickyNote size={15} aria-hidden="true" />
          <span>手帳進度統計</span>
        </h3>
        <div className="summary-stats-grid">
          <div className="summary-stat-box">
            <span className="summary-stat-value is-todo">{stats.todoCount}</span>
            <span className="summary-stat-label">To Do</span>
          </div>
          <div className="summary-stat-box">
            <span className="summary-stat-value is-doing">{stats.doingCount}</span>
            <span className="summary-stat-label">Doing</span>
          </div>
          <div className="summary-stat-box">
            <span className="summary-stat-value is-done">{stats.completed}</span>
            <span className="summary-stat-label">Done</span>
          </div>
        </div>
        <p className="summary-total-caption">
          共 {stats.total} 筆 · 尚有 {stats.active} 筆未完成
        </p>
      </section>
    </aside>
  );
}
