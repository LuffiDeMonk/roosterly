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
import { createTeamSchema, type CreateTeamFormValues } from '@/schemas/team';

interface CreateTeamDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const CreateTeamDialog: React.FC<CreateTeamDialogProps> = ({ open, onOpenChange }) => {
  const { createTeam } = useTeam();

  const form = useForm<CreateTeamFormValues>({
    resolver: zodResolver(createTeamSchema),
    defaultValues: {
      name: '',
      department: '',
    },
  });

  const onSubmit = async (values: CreateTeamFormValues) => {
    const res = await createTeam(values.name, values.department || undefined);
    if (res.success && res.team) {
      toast.success(`Ward "${res.team.name}" created! Join code: ${res.team.code}`);
      form.reset();
      onOpenChange(false);
    } else {
      toast.error(res.message || 'Failed to create ward');
    }
  };

  return (
    <Modal
      open={open}
      onCancel={() => onOpenChange(false)}
      title="Create Ward or Shift Team"
      description="Set up a new clinical ward, nursing unit, or department with its own shift schedule."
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
            form="create-team-form"
            loading={form.formState.isSubmitting}
            disabled={!form.formState.isValid}
          >
            Create Ward
          </Button>
        </div>
      }
    >
      <Form {...form}>
        <form
          id="create-team-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-4 py-1"
        >
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Ward / Unit Name</FormLabel>
                <FormControl>
                  <Input
                    placeholder="e.g. Ward 4B – Acute Medicine"
                    autoFocus
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="department"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Department <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
                </FormLabel>
                <FormControl>
                  <Input
                    placeholder="e.g. Internal Medicine / ICU"
                    {...field}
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

export const CreateTeamModal = CreateTeamDialog;
