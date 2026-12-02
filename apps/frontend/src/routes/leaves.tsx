import { createFileRoute } from '@tanstack/react-router';
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '@/context/auth-context';
import { useTeam } from '@/context/team-context';
import {
  useLeavesQuery,
  useCreateLeaveMutation,
  useReviewLeaveMutation,
  useCancelLeaveMutation,
} from '@/hooks/queries/use-leaves';
import {
  useAvailabilityQuery,
  useUpdateAvailabilityMutation,
} from '@/hooks/queries/use-availability';
import {
  createLeaveFormSchema,
  type CreateLeaveFormValues,
} from '@/schemas/leave';
import {
  Button,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Tabs,
  Modal,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Select,
  DatePicker,
  Tooltip,
  Label,
  Spinner,
} from '@/components/shared';
import { cn } from '@/lib/utils';
import {
  CalendarDays,
  PlusCircle,
  CheckCircle2,
  XCircle,
  CalendarOff,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';

import { ProtectedRoute } from '@/components/auth/protected-route';
import { requireAuth } from '@/lib/auth-guard';

export const Route = createFileRoute('/leaves')({
  beforeLoad: ({ location }) => {
    requireAuth(location.href);
  },
  component: ProtectedLeavesRoute,
});

function ProtectedLeavesRoute() {
  return (
    <ProtectedRoute loadingMessage="Loading leave & availability…">
      <LeavesPage />
    </ProtectedRoute>
  );
}

const DAYS_OF_WEEK = [
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' },
  { day: 0, label: 'Sun' },
];

const LEAVE_TYPE_OPTIONS = [
  { label: 'Annual Leave / Vacation', value: 'ANNUAL' },
  { label: 'Sick Leave', value: 'SICK' },
  { label: 'Casual Absence', value: 'CASUAL' },
  { label: 'Maternity Leave', value: 'MATERNITY' },
  { label: 'Paternity Leave', value: 'PATERNITY' },
  { label: 'Unpaid Leave', value: 'UNPAID' },
  { label: 'Other / Compassionate', value: 'OTHER' },
];

export function LeavesPage() {
  const { isLoading: authLoading } = useAuth();
  const { currentTeam, isSupervisor, isLoading: teamLoading } = useTeam();

  const [activeTab, setActiveTab] = useState<'my' | 'review' | 'availability'>('my');
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  // Queries
  const {
    data: myLeaves = [],
    isLoading: myLeavesLoading,
    isFetching: myLeavesFetching,
    refetch: refetchMyLeaves,
  } = useLeavesQuery(currentTeam?._id, undefined, 'my');

  const {
    data: allLeaves = [],
    isLoading: allLeavesLoading,
    isFetching: allLeavesFetching,
    refetch: refetchAllLeaves,
  } = useLeavesQuery(currentTeam?._id, undefined, 'all');

  const isLeavesRefreshing = myLeavesFetching || allLeavesFetching;

  const {
    data: availability,
  } = useAvailabilityQuery();

  // Mutations
  const createLeaveMutation = useCreateLeaveMutation(currentTeam?._id);
  const reviewLeaveMutation = useReviewLeaveMutation();
  const cancelLeaveMutation = useCancelLeaveMutation();
  const updateAvailabilityMutation = useUpdateAvailabilityMutation();

  // Leave Form
  const leaveForm = useForm<CreateLeaveFormValues>({
    resolver: zodResolver(createLeaveFormSchema),
    defaultValues: {
      leaveType: 'ANNUAL',
      startDate: new Date().toISOString().split('T')[0],
      endDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      reason: '',
    },
  });

  const onSubmitLeave = async (values: CreateLeaveFormValues) => {
    if (!currentTeam?._id) return;
    await createLeaveMutation.mutateAsync({
      teamId: currentTeam._id,
      leaveType: values.leaveType,
      startDate: values.startDate,
      endDate: values.endDate,
      reason: values.reason,
    });
    setIsCreateOpen(false);
    leaveForm.reset();
  };

  // Availability Form
  const [preferredDays, setPreferredDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [maxHours, setMaxHours] = useState<number>(40);
  const [availNotes, setAvailNotes] = useState<string>('');

  useEffect(() => {
    if (availability) {
      if (availability.preferredWorkingDays) {
        setPreferredDays(availability.preferredWorkingDays);
      }
      if (availability.maxHoursPerWeek) {
        setMaxHours(availability.maxHoursPerWeek);
      }
      if (availability.notes) {
        setAvailNotes(availability.notes);
      }
    }
  }, [availability]);

  const toggleDay = (day: number) => {
    setPreferredDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSaveAvailability = () => {
    updateAvailabilityMutation.mutate({
      teamId: currentTeam?._id,
      unavailableDates: availability?.unavailableDates || [],
      preferredWorkingDays: preferredDays,
      avoidWorkingDays: [0, 1, 2, 3, 4, 5, 6].filter((d) => !preferredDays.includes(d)),
      preferredShiftTypeIds: [],
      avoidShiftTypeIds: [],
      maxHoursPerWeek: maxHours,
      notes: availNotes,
    });
  };

  const pendingReviewLeaves = allLeaves.filter((l) => l.status === 'PENDING');

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'APPROVED':
        return <Badge variant="success">Approved</Badge>;
      case 'PENDING':
        return <Badge variant="warning">Pending Review</Badge>;
      case 'REJECTED':
        return <Badge variant="destructive">Rejected</Badge>;
      case 'CANCELLED':
        return <Badge variant="outline">Cancelled</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  if (authLoading || (teamLoading && !currentTeam)) {
    return (
      <div className="hm-container py-24 text-center flex flex-col items-center justify-center space-y-3">
        <Spinner size="lg" className="text-primary" />
        <p className="text-xs text-ink-muted">Loading leave & availability…</p>
      </div>
    );
  }

  if (!currentTeam) {
    return (
      <div className="hm-container py-12 text-center">
        <div className="p-8 border border-dashed rounded-[var(--radius-card)] bg-card">
          <CalendarOff className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <h2 className="text-base font-semibold">No Ward Selected</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Please select a clinical ward from the header menu to manage leave requests and availability.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="hm-container py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2.5">
            <span className="p-1.5 rounded-[var(--radius-input)] bg-brand-soft text-brand">
              <CalendarDays className="h-4.5 w-4.5" />
            </span>
            <span>Leave & Availability Management</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Submit time-off requests, configure weekly shift availability, and supervise ward absences
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="accent"
            data-tour="leaves-request-btn"
            onClick={() => setIsCreateOpen(true)}
            className="gap-1.5 text-xs h-9"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Request Leave
          </Button>

          <Tooltip title="Refresh Leaves">
            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9"
              onClick={() => {
                refetchMyLeaves();
                refetchAllLeaves();
              }}
              disabled={isLeavesRefreshing}
              aria-label="Refresh leaves"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", isLeavesRefreshing && "animate-spin")} />
            </Button>
          </Tooltip>
        </div>
      </div>

      {/* Tabs */}
      <div data-tour="leaves-tabs">
      <Tabs
        activeKey={activeTab}
        onChange={(val) => setActiveTab(val as any)}
        className="space-y-4"
        items={[
          {
            key: 'my',
            label: `My Leave Requests (${myLeaves.length})`,
            children: (
              <div className="space-y-3">
                {myLeavesLoading ? (
                  <div className="p-8 text-center text-xs text-ink-muted">Loading your leave requests…</div>
                ) : myLeaves.length === 0 ? (
                  <Card className="border border-dashed">
                    <CardContent className="py-10 text-center space-y-2">
                      <CalendarDays className="h-8 w-8 text-muted-foreground mx-auto" />
                      <p className="text-xs text-muted-foreground">You have not submitted any leave requests yet.</p>
                      <Button size="sm" variant="outline" onClick={() => setIsCreateOpen(true)} className="text-xs">
                        Submit First Request
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {myLeaves.map((req) => (
                      <Card key={req._id} className="border border-border/80 shadow-2xs">
                        <CardHeader className="pb-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold capitalize text-ink-muted">
                                {req.leaveType.toLowerCase()} leave
                              </span>
                              <span className="text-xs font-semibold">({req.totalDays} day{req.totalDays > 1 ? 's' : ''})</span>
                            </div>
                            {getStatusBadge(req.status)}
                          </div>
                          <CardTitle className="text-sm font-medium pt-1">
                            {new Date(req.startDate).toLocaleDateString()} to {new Date(req.endDate).toLocaleDateString()}
                          </CardTitle>
                          <CardDescription className="text-xs italic">
                            "{req.reason}"
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="pt-2 flex items-center justify-between border-t border-border/50 text-[11px] text-muted-foreground">
                          <span>Submitted {new Date(req.createdAt).toLocaleDateString()}</span>
                          {req.status === 'PENDING' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs text-destructive hover:bg-destructive/10"
                              onClick={() => cancelLeaveMutation.mutate(req._id)}
                              loading={cancelLeaveMutation.isPending}
                            >
                              Cancel Request
                            </Button>
                          )}
                          {req.reviewNotes && (
                            <span className="text-xs text-foreground font-medium">
                              Supervisor note: {req.reviewNotes}
                            </span>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            ),
          },
          ...(isSupervisor
            ? [
                {
                  key: 'review',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <span>Supervisor Review Queue</span>
                      {pendingReviewLeaves.length > 0 && (
                        <span className="flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-signal text-[11px] text-signal-ink font-semibold fig">
                          {pendingReviewLeaves.length}
                        </span>
                      )}
                    </span>
                  ),
                  children: (
                    <div className="space-y-3">
                      {allLeavesLoading ? (
                        <div className="p-8 text-center text-xs text-ink-muted">Loading queue…</div>
                      ) : pendingReviewLeaves.length === 0 ? (
                        <Card className="border border-dashed">
                          <CardContent className="py-10 text-center space-y-2">
                            <ShieldCheck className="h-8 w-8 text-success mx-auto" />
                            <p className="text-xs font-semibold text-foreground">Queue Clear</p>
                            <p className="text-xs text-ink-muted">
                              There are no pending staff leave requests awaiting supervisor review.
                            </p>
                          </CardContent>
                        </Card>
                      ) : (
                        <div className="space-y-3">
                          {pendingReviewLeaves.map((req) => {
                            const emp = req.employeeId as any;
                            return (
                              <Card key={req._id} className="border border-rule">
                                <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                      <span className="text-sm font-semibold text-foreground">
                                        {emp?.name || 'Staff Member'}
                                      </span>
                                      <Badge variant="secondary" className="text-[11px] capitalize">
                                        {req.leaveType.toLowerCase()}
                                      </Badge>
                                      <span className="text-xs text-ink-muted font-medium">
                                        · {req.totalDays} day{req.totalDays > 1 ? 's' : ''}
                                      </span>
                                    </div>
                                    <p className="text-xs font-medium text-foreground">
                                      {new Date(req.startDate).toLocaleDateString()} to {new Date(req.endDate).toLocaleDateString()}
                                    </p>
                                    <p className="text-xs text-ink-muted italic">
                                      Reason: "{req.reason}"
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    <Button
                                      size="sm"
                                      className="text-xs h-8 gap-1"
                                      onClick={() =>
                                        reviewLeaveMutation.mutate({
                                          id: req._id,
                                          status: 'APPROVED',
                                        })
                                      }
                                      loading={reviewLeaveMutation.isPending}
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      Approve
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      className="text-xs h-8 gap-1"
                                      onClick={() =>
                                        reviewLeaveMutation.mutate({
                                          id: req._id,
                                          status: 'REJECTED',
                                          reviewNotes: 'Declined due to ward scheduling coverage',
                                        })
                                      }
                                      loading={reviewLeaveMutation.isPending}
                                    >
                                      <XCircle className="h-3.5 w-3.5" />
                                      Reject
                                    </Button>
                                  </div>
                                </CardContent>
                              </Card>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ),
                },
              ]
            : []),
          {
            key: 'availability',
            label: 'Availability & Working Days',
            children: (
              <div className="space-y-4">
                <Card className="border border-border/80 shadow-2xs">
                  <CardHeader>
                    <CardTitle className="text-sm font-semibold">Weekly Working Day Availability</CardTitle>
                    <CardDescription className="text-xs">
                      Select your preferred working days. Supervisors use this to balance schedules and prevent unwanted assignments.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <span className="text-xs font-medium text-foreground block mb-2">Preferred Days of Week:</span>
                      <div className="flex flex-wrap gap-2">
                        {DAYS_OF_WEEK.map(({ day, label }) => {
                          const isSelected = preferredDays.includes(day);
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => toggleDay(day)}
                              className={`h-9 px-4 rounded-[var(--radius-input)] border text-xs font-semibold transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-brand text-brand-ink border-brand shadow-xs'
                                  : 'bg-card text-ink-muted hover:bg-brand-surface hover:text-brand border-border'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      <div>
                        <Label className="text-xs font-medium text-foreground block mb-1.5">
                          Target Max Hours Per Week
                        </Label>
                        <Input
                          type="number"
                          min={1}
                          max={80}
                          value={maxHours}
                          onChange={(e) => setMaxHours(Number(e.target.value))}
                          size="sm"
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-medium text-foreground block mb-1.5">
                          Special Scheduling Notes / Constraints
                        </Label>
                        <Input
                          type="text"
                          placeholder="e.g., Clinical lab studies on Thursday mornings"
                          value={availNotes}
                          onChange={(e) => setAvailNotes(e.target.value)}
                          size="sm"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end">
                      <Button
                        size="sm"
                        onClick={handleSaveAvailability}
                        loading={updateAvailabilityMutation.isPending}
                        className="text-xs h-9"
                      >
                        Save Availability Preferences
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            ),
          },
        ]}
      />
      </div>

      {/* Request Leave Modal */}
      <Modal
        open={isCreateOpen}
        onCancel={() => setIsCreateOpen(false)}
        title="Submit Leave Request"
        description="Request planned absence or sick leave for review by ward supervisors."
        width={480}
        footer={
          <div className="flex w-full items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-leave-form"
              size="sm"
              loading={createLeaveMutation.isPending}
            >
              Submit Request
            </Button>
          </div>
        }
      >
        <Form {...leaveForm}>
          <form
            id="create-leave-form"
            onSubmit={leaveForm.handleSubmit(onSubmitLeave)}
            className="space-y-4 py-1"
          >
            <FormField
              control={leaveForm.control}
              name="leaveType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Leave Category</FormLabel>
                  <FormControl>
                    <Select
                      options={LEAVE_TYPE_OPTIONS}
                      value={field.value}
                      onValueChange={(val) => field.onChange(val || 'ANNUAL')}
                      placeholder="Select leave category…"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={leaveForm.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Start Date</FormLabel>
                    <FormControl>
                      <DatePicker
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Select start date…"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={leaveForm.control}
                name="endDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>End Date</FormLabel>
                    <FormControl>
                      <DatePicker
                        value={field.value}
                        onChange={field.onChange}
                        minDate={leaveForm.watch('startDate')}
                        placeholder="Select end date…"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={leaveForm.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason / Coverage Notes</FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      placeholder="e.g., Annual family leave, on-call replacement arranged"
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
    </div>
  );
}
