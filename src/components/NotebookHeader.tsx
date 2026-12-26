import { AlertCircle, Cloud, Download, Lock, Moon, RefreshCw, Sparkles, Sun } from 'lucide-react';
import type { NotionSyncState, ThemeMode } from '../types/todo';
import { formatNotebookHeaderDate } from '../utils/date';
import atelierHeaderArt from '../assets/korean-atelier-header.jpg';
import { BotanicalSparkleAccent } from './PastelIllustrations';

interface NotebookHeaderProps {
  theme: ThemeMode;
  notionSync: NotionSyncState;
  onToggleTheme: () => void;
  onOpenBackup: () => void;
  onOpenNotionSync: () => void;
  onQuickSyncNotion: () => void;
  completedCount: number;
  totalCount: number;
  completionRate: number;
}

export function NotebookHeader({
  theme,
  notionSync,
  onToggleTheme,
  onOpenBackup,
  onOpenNotionSync,
  onQuickSyncNotion,
  completedCount,
  totalCount,
  completionRate,
}: NotebookHeaderProps) {
  const { englishDate, zhDate, weekday } = formatNotebookHeaderDate();
  const isDark = theme === 'dark';

  return (
    <header className="notebook-header">
      <div className="header-brand">
        <div className="header-atelier-art" aria-hidden="true">
          <img
            src={atelierHeaderArt}
            alt=""
            className="header-atelier-img"
          />
        </div>
        <div className="header-titles">
          <div className="header-date-top">
            <span className="header-date-hand">{englishDate}</span>
            <BotanicalSparkleAccent className="header-botanical-accent" />
          </div>
          <div className="header-date-row">
            <h1 className="header-app-title">暖紙手帳</h1>
            <span className="header-studio-pill">
              <Sparkles size={11} aria-hidden="true" />
              <span>柔和粉彩畫室</span>
            </span>
          </div>
          <span className="header-date-zh">
            {zhDate} · {weekday}
          </span>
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
          {notionSync.status !== 'local' && (
            <button
              type="button"
              className={`btn notion-sync-btn is-sync-${notionSync.status}`}
              onClick={
                notionSync.status === 'synced'
                  ? onQuickSyncNotion
                  : onOpenNotionSync
              }
              aria-label={
                notionSync.status === 'locked'
                  ? '解鎖 Notion 同步'
                  : notionSync.status === 'unconfigured'
                    ? '設定 Notion 同步'
                    : notionSync.status === 'error'
                      ? 'Notion 同步失敗，點擊檢視'
                      : '與 Notion 重新同步'
              }
              title={
                notionSync.error
                  ? notionSync.error
                  : notionSync.lastSyncedAt
                    ? `上次同步：${new Date(notionSync.lastSyncedAt).toLocaleTimeString('zh-TW')}`
                    : 'Notion 雙向同步'
              }
              disabled={notionSync.status === 'syncing'}
            >
              {notionSync.status === 'locked' ? (
                <>
                  <Lock size={14} aria-hidden="true" />
                  <span>解鎖 Notion</span>
                </>
              ) : notionSync.status === 'unconfigured' ? (
                <>
                  <Cloud size={14} aria-hidden="true" />
                  <span>設定 Notion</span>
                </>
              ) : notionSync.status === 'error' ? (
                <>
                  <AlertCircle size={14} aria-hidden="true" />
                  <span>同步異常</span>
                </>
              ) : (
                <>
                  <RefreshCw
                    size={14}
                    aria-hidden="true"
                    className={notionSync.status === 'syncing' ? 'notion-sync-spin' : ''}
                  />
                  <span>{notionSync.status === 'syncing' ? '同步中…' : '已同步 Notion'}</span>
                </>
              )}
            </button>
          )}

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
            aria-label={isDark ? '切換至奶油畫室主題' : '切換至星夜畫室主題'}
            title={
              isDark
                ? '目前：星夜畫室（點擊切換奶油畫室）'
                : '目前：奶油畫室（點擊切換星夜畫室）'
            }
          >
            {isDark ? (
              <>
                <Sun size={15} aria-hidden="true" />
                <span>奶油畫室</span>
              </>
            ) : (
              <>
                <Moon size={15} aria-hidden="true" />
                <span>星夜畫室</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
