import { useEffect, useState, type ChangeEvent } from 'react';
import { AlertCircle, CheckCircle2, Download, FileJson, Upload, X } from 'lucide-react';
import type { NotebookBackupV1, TagDefinition, ThemeMode, TodoItem } from '../types/todo';
import {
  createBackupPayload,
  downloadJsonBackup,
  parseAndValidateBackup,
} from '../utils/backup';

interface BackupModalProps {
  isOpen: boolean;
  todos: TodoItem[];
  tags: TagDefinition[];
  theme: ThemeMode;
  onImport: (
    payload: NotebookBackupV1,
    mode: 'merge' | 'replace',
    applyTheme: boolean,
  ) => { addedTodos: number; totalTodos: number; addedTags: number };
  onClose: () => void;
}

function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('無法讀取檔案'));
    reader.readAsText(file);
  });
}

export function BackupModal({
  isOpen,
  todos,
  tags,
  theme,
  onImport,
  onClose,
}: BackupModalProps) {
  const [parsedBackup, setParsedBackup] = useState<NotebookBackupV1 | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [applyTheme, setApplyTheme] = useState(true);

  useEffect(() => {
    if (!isOpen) {
      setParsedBackup(null);
      setErrorMessage(null);
      setSuccessMessage(null);
      setApplyTheme(true);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleExport = () => {
    const payload = createBackupPayload(todos, tags, theme);
    downloadJsonBackup(payload);
    setSuccessMessage(`已匯出 ${todos.length} 筆待辦與 ${tags.length} 個標籤的備份檔。`);
    setErrorMessage(null);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setSuccessMessage(null);
    if (!file) {
      setParsedBackup(null);
      setErrorMessage(null);
      return;
    }

    try {
      const text = await readFileAsText(file);
      const result = parseAndValidateBackup(text);
      if (!result.ok) {
        setParsedBackup(null);
        setErrorMessage(result.error);
      } else {
        setParsedBackup(result.data);
        setErrorMessage(null);
      }
    } catch {
      setParsedBackup(null);
      setErrorMessage('無法讀取所選檔案，請確認檔案格式正確。');
    }
  };

  const handleConfirmImport = (mode: 'merge' | 'replace') => {
    if (!parsedBackup) return;
    const summary = onImport(parsedBackup, mode, applyTheme);
    setSuccessMessage(
      mode === 'merge'
        ? `已合併匯入：新增 ${summary.addedTodos} 筆待辦、${summary.addedTags} 個標籤（目前共 ${summary.totalTodos} 筆）。`
        : `已覆蓋還原為 ${summary.totalTodos} 筆待辦。`,
    );
    setParsedBackup(null);
    setErrorMessage(null);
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
        aria-labelledby="backup-modal-title"
      >
        <div className="modal-header">
          <h2 id="backup-modal-title" className="modal-title">
            <FileJson size={18} aria-hidden="true" />
            <span>備份與還原</span>
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="關閉備份與還原視窗"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body">
          <section className="backup-section">
            <h3 className="backup-section-title">
              <Download size={16} aria-hidden="true" />
              <span>匯出資料備份</span>
            </h3>
            <p className="backup-section-desc">
              將目前所有的待辦事項（{todos.length} 筆）、標籤（{tags.length}{' '}
              個）與主題設定打包下載為 JSON 檔案，方便留存或移轉至其他裝置。
            </p>
            <div>
              <button type="button" className="btn btn-primary" onClick={handleExport}>
                <Download size={15} aria-hidden="true" />
                <span>下載 JSON 備份檔</span>
              </button>
            </div>
          </section>

          <section className="backup-section">
            <h3 className="backup-section-title">
              <Upload size={16} aria-hidden="true" />
              <span>從備份檔還原</span>
            </h3>
            <p className="backup-section-desc">
              選擇先前匯出的 `.json` 備份檔，系統會自動驗證格式並顯示預覽。
            </p>

            <div className="file-input-wrap">
              <input
                type="file"
                accept=".json,application/json"
                className="file-input-native"
                aria-label="選擇 JSON 備份檔"
                onChange={handleFileChange}
              />
            </div>

            {errorMessage && (
              <div className="alert-box alert-error" role="alert">
                <AlertCircle size={16} aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            {parsedBackup && (
              <>
                <div className="alert-box alert-info" role="status">
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>
                    將匯入 {parsedBackup.todos.length} 筆待辦、{parsedBackup.tags.length}{' '}
                    個標籤
                  </span>
                </div>

                {parsedBackup.theme && (
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={applyTheme}
                      onChange={(e) => setApplyTheme(e.target.checked)}
                    />
                    <span>
                      同時套用備份中的主題（
                      {parsedBackup.theme === 'dark' ? '深夜書桌' : '日光紙本'}）
                    </span>
                  </label>
                )}

                <div className="form-row-inline">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleConfirmImport('merge')}
                  >
                    合併至現有資料
                  </button>
                  <button
                    type="button"
                    className="btn btn-soft-danger"
                    onClick={() => handleConfirmImport('replace')}
                  >
                    覆蓋全部資料
                  </button>
                </div>
              </>
            )}

            {successMessage && (
              <div className="alert-box alert-success" role="status">
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>{successMessage}</span>
              </div>
            )}
          </section>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            關閉
          </button>
        </div>
      </div>
    </div>
  );
}
