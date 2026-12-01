import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Modal,
  Button,
  Input,
  Label,
  TimePicker,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/shared';
import { useCreateShiftTypeMutation } from '@/hooks/queries/use-shift-types';
import {
  createShiftTypeFormSchema,
  type CreateShiftTypeFormValues,
} from '@/schemas/shift-type';
import { formatTimeRange12Hr } from '@/lib/roster-utils';
import { Moon, Sparkles } from 'lucide-react';

interface CreateShiftTypeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  teamId?: string;
}

const COLOR_PRESETS = [
  { name: 'Sky Blue', bg: '#E0F2FE', text: '#0284C7' },
  { name: 'Amber Gold', bg: '#FEF3C7', text: '#D97706' },
  { name: 'Purple Night', bg: '#EDE9FE', text: '#7C3AED' },
  { name: 'Emerald Care', bg: '#D1FAE5', text: '#059669' },
  { name: 'Rose Red', bg: '#FFE4E6', text: '#E11D48' },
  { name: 'Indigo Deep', bg: '#E0E7FF', text: '#4338CA' },
  { name: 'Slate Neutral', bg: '#F1F5F9', text: '#475569' },
];

export const CreateShiftTypeDialog: React.FC<CreateShiftTypeDialogProps> = ({
  open,
  onOpenChange,
  teamId,
}) => {
  const createMutation = useCreateShiftTypeMutation(teamId);

  const form = useForm<CreateShiftTypeFormValues>({
    resolver: zodResolver(createShiftTypeFormSchema),
    defaultValues: {
      name: '',
      shortCode: '',
      startTime: '07:00',
      endTime: '15:30',
      durationHours: 8.5,
      isOvernight: false,
      colorBg: '#E0F2FE',
      colorText: '#0284C7',
      description: '',
    },
  });

  const startTime = form.watch('startTime');
  const endTime = form.watch('endTime');
  const selectedBg = form.watch('colorBg');
  const selectedText = form.watch('colorText');
  const previewName = form.watch('name') || 'Shift Name';
  const previewCode = form.watch('shortCode') || 'SH';
  const previewStart = startTime || '07:00';
  const previewEnd = endTime || '15:30';

  // Automatically calculate duration & overnight status when start or end time changes
  useEffect(() => {
    if (!startTime || !endTime) return;
    try {
      const parseHMParts = (timeStr: string) => {
        const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})/);
        if (!match) return null;
        let h = parseInt(match[1], 10);
        const m = parseInt(match[2], 10);
        if (/pm$/i.test(timeStr.trim()) && h < 12) h += 12;
        if (/am$/i.test(timeStr.trim()) && h === 12) h = 0;
        return { h, m };
      };

      const start = parseHMParts(startTime);
      const end = parseHMParts(endTime);
      if (!start || !end) return;

      let diffMinutes = (end.h * 60 + end.m) - (start.h * 60 + start.m);
      let isOvernight = false;
      if (diffMinutes <= 0) {
        diffMinutes += 24 * 60;
        isOvernight = true;
      }
      const hours = Math.round((diffMinutes / 60) * 100) / 100;
      form.setValue('durationHours', hours, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
      form.setValue('isOvernight', isOvernight, { shouldDirty: true });
    } catch {
      // ignore
    }
  }, [startTime, endTime, form]);

  const onSubmit = async (values: CreateShiftTypeFormValues) => {
    if (!teamId) return;
    await createMutation.mutateAsync({
      ...values,
      teamId,
      shortCode: values.shortCode.trim().toUpperCase(),
    });
    form.reset();
    onOpenChange(false);
  };

  return (
    <Modal
      open={open}
      onCancel={() => onOpenChange(false)}
      title="Create Shift Template"
      description="Define a reusable shift template with clinical timing and visual styling for your ward."
      width={520}
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
            disabled={createMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-shift-type-form"
            variant="accent"
            loading={createMutation.isPending}
            className="gap-1.5"
          >
            <Sparkles className="h-4 w-4" />
            <span>Create Shift Template</span>
          </Button>
        </div>
      }
    >
      <Form {...form}>
        <form
          id="create-shift-type-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-4 py-1"
        >
          {/* Live Preview Pill */}
          <div className="p-3 rounded-[var(--radius-input)] border border-brand/20 bg-brand-surface flex items-center justify-between">
            <span className="text-xs text-muted-foreground font-medium">Badge Preview:</span>
            <div
              className="px-2.5 py-1 rounded-[var(--radius-input)] text-xs font-semibold flex items-center gap-1.5 transition-colors"
              style={{ backgroundColor: selectedBg, color: selectedText }}
            >
              <span className="font-mono font-semibold fig">{previewCode}</span>
              <span>{previewName}</span>
              <span className="text-xs opacity-80 fig">({formatTimeRange12Hr(previewStart, previewEnd)})</span>
            </div>
          </div>

          {/* Name & Short Code */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Shift Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Day Shift, ICU Triage" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div>
              <FormField
                control={form.control}
                name="shortCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Code</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. M, D, N"
                        maxLength={5}
                        className="font-mono text-center font-semibold fig"
                        {...field}
                        onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>

          {/* Times & Duration */}
          <div className="grid grid-cols-3 gap-3">
            <FormField
              control={form.control}
              name="startTime"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Start Time</FormLabel>
                  <FormControl>
                    <TimePicker
                      value={field.value}
                      onChange={(val) => {
                        const newStart = val || '07:00';
                        field.onChange(newStart);

                        // If current end time is <= new start time, automatically advance end time
                        const curEnd = form.getValues('endTime');
                        const [sh, sm] = newStart.split(':').map(Number);
                        const [eh, em] = (curEnd || '00:00').split(':').map(Number);
                        if (eh * 60 + em <= sh * 60 + sm) {
                          const nextMin = Math.min(sh * 60 + sm + 8 * 60, 23 * 60 + 59);
                          const nextH = Math.floor(nextMin / 60);
                          const nextM = nextMin % 60;
                          const nextEndStr = `${String(nextH).padStart(2, '0')}:${String(nextM).padStart(2, '0')}`;
                          form.setValue('endTime', nextEndStr, { shouldValidate: true, shouldDirty: true });
                        }
                      }}
                      format="HH:mm"
                      displayFormat="hh:mm A"
                      use12Hours={true}
                      placeholder="07:00 AM"
                      className="font-medium"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="endTime"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>End Time</FormLabel>
                  <FormControl>
                    <TimePicker
                      value={field.value}
                      minTime={startTime}
                      onChange={(val) => {
                        if (!val) return;
                        field.onChange(val);
                      }}
                      format="HH:mm"
                      displayFormat="hh:mm A"
                      use12Hours={true}
                      placeholder="03:30 PM"
                      className="font-medium"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="durationHours"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Duration (Hrs)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.25"
                      min="0.5"
                      max="24"
                      {...field}
                      value={field.value ?? ''}
                      onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {/* Overnight Toggle */}
          <FormField
            control={form.control}
            name="isOvernight"
            render={({ field }) => (
              <div className="flex items-center justify-between p-3 rounded-[var(--radius-input)] border border-rule bg-paper-2">
                <div className="flex items-center gap-2.5">
                  <Moon className="h-4 w-4 text-info" />
                  <div>
                    <Label className="cursor-pointer">Overnight Shift</Label>
                    <p className="text-[11px] text-ink-muted">Shift crosses past midnight into the following calendar day</p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={field.value}
                  onChange={(e) => field.onChange(e.target.checked)}
                  className="h-4 w-4 rounded border-rule-2 accent-board focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 cursor-pointer"
                />
              </div>
            )}
          />

          {/* Color Presets */}
          <div className="space-y-1.5">
            <Label>Shift Tag Color</Label>
            <div className="flex items-center gap-2 flex-wrap pt-0.5">
              {COLOR_PRESETS.map((p) => {
                const isSelected = selectedBg === p.bg && selectedText === p.text;
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => {
                      form.setValue('colorBg', p.bg);
                      form.setValue('colorText', p.text);
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-input)] text-xs font-medium border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-brand ring-1 ring-brand'
                        : 'border-border hover:border-brand/45'
                    }`}
                    style={{ backgroundColor: p.bg, color: p.text }}
                  >
                    <span>{p.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description */}
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Clinical Notes or Description{' '}
                  <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
                </FormLabel>
                <FormControl>
                  <Input placeholder="e.g. Standard 8-hour floor shift" {...field} />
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
