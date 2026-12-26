import { RotateCcw, X } from 'lucide-react';
import type { UndoSnapshot } from '../types/todo';

interface UndoToastProps {
  snapshot: UndoSnapshot | null;
  onUndo: () => void;
  onDismiss: () => void;
}

export function UndoToast({ snapshot, onUndo, onDismiss }: UndoToastProps) {
  if (!snapshot) return null;

  return (
    <div className="undo-toast" role="status" aria-live="polite">
      <span className="undo-toast-text">{snapshot.label}</span>
      <div className="undo-toast-actions">
        <button type="button" className="btn btn-sm btn-primary" onClick={onUndo}>
          <RotateCcw size={13} aria-hidden="true" />
          <span>復原</span>
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={onDismiss}
          aria-label="關閉復原提示"
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
