import React from 'react';
import { Modal } from '@/components/shared';
import { Repeat } from 'lucide-react';
import { SwapProposeForm } from './swap-propose-form';

interface CreateSwapDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialAssignmentId?: string;
  weekDate?: string;
}

export const CreateSwapDialog: React.FC<CreateSwapDialogProps> = ({
  open,
  onOpenChange,
  initialAssignmentId,
}) => {
  return (
    <Modal
      open={open}
      onCancel={() => onOpenChange(false)}
      title={
        <div className="flex items-center gap-2 text-base font-semibold">
          <Repeat className="h-4 w-4 text-primary" />
          <span>Propose Shift Swap / Coverage</span>
        </div>
      }
      description="Eligible shifts come from published rosters within the next 28 days."
      width={560}
      footer={null}
    >
      <SwapProposeForm
        initialAssignmentId={initialAssignmentId}
        enabled={open}
        formId="modal-propose-swap-form"
        onCancel={() => onOpenChange(false)}
        onSuccess={() => onOpenChange(false)}
      />
    </Modal>
  );
};

export const CreateSwapModal = CreateSwapDialog;
