import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button, Modal } from '../ui';
import { useTasks } from '../../context/TaskContext';

export function ConfirmDeleteDialog() {
  const { deletingTask, cancelDeleteTask, confirmDeleteTask } = useTasks();

  return (
    <Modal
      open={Boolean(deletingTask)}
      onClose={cancelDeleteTask}
      title="Delete Task"
      maxWidth="max-w-sm"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-red-500">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <p className="text-sm text-[var(--text-secondary)]">
            Are you sure you want to permanently delete{' '}
            <span className="font-semibold text-[var(--text)]">"{deletingTask?.title}"</span>?
            This will also remove its subtasks and reminders.
          </p>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={cancelDeleteTask}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirmDeleteTask}>
            Delete Task
          </Button>
        </div>
      </div>
    </Modal>
  );
}
