import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Modal,
  Button,
  Input,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  toast,
} from '@/components/shared';
import { useTeam } from '@/context/team-context';
import { joinTeamSchema, type JoinTeamFormValues } from '@/schemas/team';

interface JoinTeamDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const JoinTeamDialog: React.FC<JoinTeamDialogProps> = ({ open, onOpenChange }) => {
  const { joinTeamByCode } = useTeam();

  const form = useForm<JoinTeamFormValues>({
    resolver: zodResolver(joinTeamSchema),
    defaultValues: {
      code: '',
    },
  });

  const onSubmit = async (values: JoinTeamFormValues) => {
    const res = await joinTeamByCode(values.code);
    if (res.success) {
      toast.success(res.message || 'Ward team joined!');
      form.reset();
      onOpenChange(false);
    } else {
      toast.error(res.message || 'Failed to join ward team');
    }
  };

  return (
    <Modal
      open={open}
      onCancel={() => onOpenChange(false)}
      title="Join a Ward or Department"
      description="Enter the 6-character code provided by your ward supervisor or facility administrator."
      width={480}
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
            disabled={form.formState.isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="join-team-form"
            loading={form.formState.isSubmitting}
            disabled={!form.formState.isValid}
          >
            Join Ward
          </Button>
        </div>
      }
    >
      <Form {...form}>
        <form
          id="join-team-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-4 py-1"
        >
          <FormField
            control={form.control}
            name="code"
            render={({ field }) => (
              <FormItem>
                <FormLabel>6-Character Ward Code</FormLabel>
                <FormControl>
                  <Input
                    placeholder="e.g. ED4B92"
                    maxLength={6}
                    className="text-center font-mono tracking-widest uppercase text-lg"
                    autoFocus
                    {...field}
                    onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </Modal>
  );
};

export const JoinTeamModal = JoinTeamDialog;
