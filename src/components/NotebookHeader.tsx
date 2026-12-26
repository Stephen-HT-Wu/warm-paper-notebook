import { BookOpen, Download, Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../types/todo';
import { formatNotebookHeaderDate } from '../utils/date';

interface NotebookHeaderProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenBackup: () => void;
  completedCount: number;
  totalCount: number;
  completionRate: number;
}

export function NotebookHeader({
  theme,
  onToggleTheme,
  onOpenBackup,
  completedCount,
  totalCount,
  completionRate,
}: NotebookHeaderProps) {
  const { englishDate, zhDate, weekday } = formatNotebookHeaderDate();
  const isDark = theme === 'dark';

  return (
    <header className="notebook-header">
      <div className="header-brand">
        <div className="header-emblem" aria-hidden="true">
          <BookOpen size={22} />
        </div>
        <div className="header-titles">
          <span className="header-date-hand">{englishDate}</span>
          <div className="header-date-row">
            <h1 className="header-app-title">暖紙手帳</h1>
            <span className="header-date-zh">
              {zhDate} · {weekday}
            </span>
          </div>
        </div>
      </div>

      <div className="header-right">
        <div className="header-progress" aria-label={`完成進度 ${completionRate}%`}>
          <div className="header-progress-meta">
            <span>
              完成進度 {completedCount}/{totalCount}
            </span>
            <span className="header-progress-pct">{completionRate}%</span>
          </div>
          <div
            className="progress-track"
            role="progressbar"
            aria-valuenow={completionRate}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="progress-fill" style={{ width: `${completionRate}%` }} />
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn"
            onClick={onOpenBackup}
            aria-label="備份與還原"
          >
            <Download size={15} aria-hidden="true" />
            <span>備份與還原</span>
          </button>

          <button
            type="button"
            className="btn"
            onClick={onToggleTheme}
            aria-label={isDark ? '切換至日光紙本主題' : '切換至深夜書桌主題'}
            title={isDark ? '目前：深夜書桌（點擊切換日光紙本）' : '目前：日光紙本（點擊切換深夜書桌）'}
          >
            {isDark ? (
              <>
                <Sun size={15} aria-hidden="true" />
                <span>日光紙本</span>
              </>
            ) : (
              <>
                <Moon size={15} aria-hidden="true" />
                <span>深夜書桌</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
