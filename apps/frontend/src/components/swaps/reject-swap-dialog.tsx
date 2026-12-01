import React, { useState } from 'react';
import { Modal, Button, Input, Label } from '@/components/shared';
import { XCircle } from 'lucide-react';

interface RejectSwapDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading?: boolean;
  onConfirmReject: (remarks: string) => Promise<void> | void;
}

export const RejectSwapDialog: React.FC<RejectSwapDialogProps> = ({
  open,
  onOpenChange,
  loading = false,
  onConfirmReject,
}) => {
  const [remarks, setRemarks] = useState('');

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      setRemarks('');
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = remarks.trim();
    if (!trimmed) return;
    await onConfirmReject(trimmed);
    setRemarks('');
    onOpenChange(false);
  };

  return (
    <Modal
      open={open}
      onCancel={() => handleClose(false)}
      title={
        <div className="flex items-center gap-2 text-base font-semibold text-destructive">
          <XCircle className="h-4 w-4" />
          <span>Reject Shift Swap</span>
        </div>
      }
      description="Provide supervisor remarks explaining why this swap cannot be approved."
      width={440}
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => handleClose(false)}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="reject-swap-remarks-form"
            variant="destructive"
            size="sm"
            loading={loading}
            disabled={!remarks.trim()}
          >
            Confirm Rejection
          </Button>
        </div>
      }
    >
      <form id="reject-swap-remarks-form" onSubmit={handleSubmit} className="space-y-3 py-1">
        <div className="space-y-1.5">
          <Label>Rejection Remarks (Required)</Label>
          <Input
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="e.g. Violates minimum 11-hour rest turnaround..."
            autoFocus
          />
        </div>
      </form>
    </Modal>
  );
};
