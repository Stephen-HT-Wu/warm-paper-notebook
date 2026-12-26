import { useEffect, useState, type FormEvent } from 'react';
import { Cloud, KeyRound, Lock, RefreshCw, X } from 'lucide-react';
import type { NotionSyncState } from '../types/todo';

interface NotionAuthModalProps {
  isOpen: boolean;
  notionSync: NotionSyncState;
  onUnlock: (passcode: string) => Promise<{ ok: boolean; error?: string }>;
  onSyncNow: () => Promise<{ ok: boolean; error?: string }>;
  onClearPasscode: () => void;
  onClose: () => void;
}

export function NotionAuthModal({
  isOpen,
  notionSync,
  onUnlock,
  onSyncNow,
  onClearPasscode,
  onClose,
}: NotionAuthModalProps) {
  const [passcode, setPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLocalError(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleUnlockSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = passcode.trim();
    if (!trimmed) return;
    setSubmitting(true);
    setLocalError(null);
    const result = await onUnlock(trimmed);
    setSubmitting(false);
    if (result.ok) {
      setPasscode('');
      onClose();
    } else {
      setLocalError(result.error ?? '驗證失敗，請確認密碼是否正確');
    }
  };

  const handleRetrySync = async () => {
    setSubmitting(true);
    setLocalError(null);
    const result = await onSyncNow();
    setSubmitting(false);
    if (result.ok) {
      onClose();
    } else if (result.error) {
      setLocalError(result.error);
    }
  };

  const errorMessage = localError ?? notionSync.error;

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
        aria-labelledby="notion-auth-modal-title"
      >
        <div className="modal-header">
          <h2 id="notion-auth-modal-title" className="modal-title">
            {notionSync.status === 'locked' ? (
              <Lock size={18} aria-hidden="true" />
            ) : (
              <Cloud size={18} aria-hidden="true" />
            )}
            <span>Notion 雙向同步設定</span>
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="關閉 Notion 同步視窗"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body">
          {notionSync.status === 'unconfigured' ? (
            <div className="notion-setup-guide">
              <p className="notion-guide-lead">
                Cloudflare Worker API 已就緒，但尚未設定 <code>NOTION_TOKEN</code>。
              </p>
              <ol className="notion-guide-list">
                <li>
                  前往 Notion Integrations 建立 Internal Integration 並取得{' '}
                  <code>ntn_...</code> Token。
                </li>
                <li>
                  打開 Notion 的 <strong>To-do list</strong> 資料庫 → 右上角{' '}
                  <code>...</code> → <strong>Connections</strong> → 連結該 Integration。
                </li>
                <li>
                  本地開發請將 <code>.dev.vars.example</code> 複製為 <code>.dev.vars</code>{' '}
                  並填入 <code>NOTION_TOKEN</code> 與 <code>API_PASSCODE</code>；正式部署則使用
                  Worker Secrets。
                </li>
              </ol>
            </div>
          ) : (
            <form onSubmit={handleUnlockSubmit} className="notion-passcode-form">
              <p className="notion-guide-lead">
                {notionSync.status === 'locked'
                  ? '此站點已啟用密碼保護，請輸入存取密碼以啟用 Notion 即時雙向同步（驗證成功後會記在此瀏覽器）。'
                  : '已連線至 Notion 資料庫。可立即重新拉取最新資料，或重新設定本地儲存的密碼。'}
              </p>

              {(notionSync.status === 'locked' || notionSync.passcodeRequired) && (
                <div className="form-field">
                  <label className="form-label" htmlFor="notion-passcode-input">
                    <KeyRound size={13} aria-hidden="true" /> 存取密碼
                  </label>
                  <input
                    id="notion-passcode-input"
                    type="password"
                    className="form-input"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="輸入 API_PASSCODE..."
                    autoFocus={notionSync.status === 'locked'}
                  />
                </div>
              )}

              {errorMessage && (
                <div className="notion-error-alert" role="alert">
                  {errorMessage}
                </div>
              )}

              <div className="notion-modal-actions">
                {notionSync.status === 'locked' ? (
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitting || !passcode.trim()}
                  >
                    <Lock size={14} aria-hidden="true" />
                    <span>{submitting ? '驗證中…' : '解鎖並同步 Notion'}</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={handleRetrySync}
                      disabled={submitting}
                    >
                      <RefreshCw size={14} aria-hidden="true" />
                      <span>{submitting ? '同步中…' : '立即從 Notion 同步'}</span>
                    </button>
                    {notionSync.passcodeRequired && (
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => {
                          onClearPasscode();
                          setPasscode('');
                        }}
                      >
                        清除已儲存密碼
                      </button>
                    )}
                  </>
                )}
              </div>
            </form>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            關閉
          </button>
        </div>
      </div>
    </div>
  );
}
