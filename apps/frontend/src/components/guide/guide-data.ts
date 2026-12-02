export type GuideTrack = 'SETUP' | 'SUPERVISOR' | 'STAFF';

export type GuideHubTab = 'checklist' | 'sandbox' | 'legend';

export type TourPlacement = 'top' | 'bottom' | 'left' | 'right' | 'center';

export interface GuideTourStep {
  id: string;
  chapter: string;
  title: string;
  description: string;
  route?: string;
  target?: string;
  placement?: TourPlacement;
  actionHint?: string;
  rules?: string[];
  milestoneId?: string;
}

export interface GuideMilestone {
  id: string;
  title: string;
  description: string;
  route?: string;
  stepByTrack?: Partial<Record<GuideTrack, string>>;
  hubTab?: GuideHubTab;
  roles: ('SUPERVISOR' | 'STAFF' | 'SETUP')[];
}

export const GUIDE_TOUR_STEPS: Record<GuideTrack, GuideTourStep[]> = {
  SETUP: [
    {
      id: 'setup-ward-banner',
      chapter: '01 · Ward setup',
      title: 'Join or create a ward first',
      description:
        'Schedules, shift templates, and swaps are scoped to a ward. Enter a 6-character code from your supervisor to join an existing ward, or create a new ward to manage it yourself.',
      target: 'no-ward-banner',
      placement: 'bottom',
      actionHint:
        'Click "Join with Code" if you already have a ward code, or "Create Ward" to start a new unit.',
      rules: [
        'Joining a ward may wait in a pending queue until a supervisor approves your request.',
      ],
      milestoneId: 'ward_connected',
    },
    {
      id: 'setup-nav-overview',
      chapter: '02 · Navigation',
      title: 'Where each ward page lives',
      description:
        'The top navigation bar moves between your Weekly Roster, Shift Swaps, Leave & Availability, Ward Staff, and (for supervisors) In-Charge Oversight.',
      target: 'main-nav',
      placement: 'bottom',
      rules: [
        'A coral badge on Shift Swaps shows how many incoming offers or open notices need a response.',
      ],
    },
    {
      id: 'setup-user-menu',
      chapter: '03 · Ward menu',
      title: 'Switch wards and check your role',
      description:
        'Your avatar menu lists the wards you belong to, your role on the active ward, and options to join another ward or create a new one.',
      target: 'user-nav-trigger',
      placement: 'bottom',
      milestoneId: 'tour_completed',
    },
  ],
  SUPERVISOR: [
    {
      id: 'sup-roster-controls',
      chapter: '01 · Roster controls',
      title: 'Browse weeks, export, or publish',
      description:
        'Rosters run Monday through Sunday. New weeks start as drafts so you can place shifts privately, export CSV or landscape printouts, and publish when ready.',
      route: '/roster',
      target: 'roster-controls',
      placement: 'bottom',
      actionHint: 'Use the arrows to move to next week, or open Export for CSV and print views.',
      rules: [
        'Publishing sends shift notifications to ward staff and opens the next 28 days for peer swap requests.',
        'If blocking conflicts exist, publishing asks you to review or override them first.',
      ],
      milestoneId: 'roster_explored',
    },
    {
      id: 'sup-roster-matrix',
      chapter: '02 · Roster matrix',
      title: 'Assign future cells and check warnings',
      description:
        'Each row is an active staff member and each column is one day. Click any future cell to assign, edit, or clear a shift.',
      route: '/roster',
      target: 'roster-matrix',
      placement: 'top',
      actionHint: 'Click a "+" cell on a future date to open the shift assignment dialog.',
      rules: [
        'Past dates and today are locked and cannot be edited.',
        'Approved leave cells block assignments automatically; short rest gaps (such as Night into Morning) show a warning flag.',
      ],
      milestoneId: 'roster_explored',
    },
    {
      id: 'sup-roster-legend',
      chapter: '03 · Shift templates',
      title: 'Standard shifts (M, E, N) and custom blocks',
      description:
        'The legend below the grid lists the ward’s shift templates. Load standard Morning, Evening, and Night shifts at once or define custom hours.',
      route: '/roster',
      target: 'roster-legend',
      placement: 'top',
      actionHint: 'Click "Add Template" to create a custom shift length or overnight rotation.',
    },
    {
      id: 'sup-swaps-tabs',
      chapter: '04 · Shift swaps',
      title: 'Review and approve peer trades',
      description:
        'Staff can offer published shifts from the next 28 days directly to one colleague on the same day or as an open notice to the ward. Once claimed, trades arrive in Approvals.',
      route: '/swaps',
      target: 'swaps-tabs',
      placement: 'bottom',
      actionHint: 'Open Approvals to inspect both sides of a pending trade and approve or reject with notes.',
      rules: [
        'Approving a trade updates both staff members’ cells on the roster together.',
      ],
      milestoneId: 'swaps_explored',
    },
    {
      id: 'sup-leaves-tabs',
      chapter: '05 · Leave & availability',
      title: 'Approve leave and view preferred days',
      description:
        'Staff submit leave requests and set preferred working days and weekly hour limits here. Approved absences lock the matching dates on the roster automatically.',
      route: '/leaves',
      target: 'leaves-tabs',
      placement: 'bottom',
      actionHint: 'Check "Supervisor Review Queue" for pending time-off requests.',
      milestoneId: 'leaves_explored',
    },
    {
      id: 'sup-incharge',
      chapter: '06 · In-charge',
      title: 'Daily shift headcount and pending queues',
      description:
        'In-Charge Oversight groups assigned clinicians by Morning, Evening, Night, and custom shifts for any selected date, alongside pending swaps and ward join requests.',
      route: '/incharge',
      target: 'incharge-coverage',
      placement: 'bottom',
      milestoneId: 'incharge_explored',
    },
    {
      id: 'sup-dashboard-banner',
      chapter: '07 · Ward home',
      title: 'Share your invite code and track ward status',
      description:
        'Your home page shows your active ward, its 6-character invite code for onboarding staff, upcoming shifts, and pending review counts.',
      route: '/',
      target: 'dashboard-banner',
      placement: 'bottom',
      actionHint: 'Click the copy icon beside the ward code to copy it to your clipboard.',
      milestoneId: 'tour_completed',
    },
  ],
  STAFF: [
    {
      id: 'staff-roster-matrix',
      chapter: '01 · Roster matrix',
      title: 'Read the Monday–Sunday ward schedule',
      description:
        'See everyone’s assignments for the week in one grid. Past days appear dimmed, approved leave days are marked "On Leave", and your upcoming shifts can be clicked to start a swap.',
      route: '/roster',
      target: 'roster-matrix',
      placement: 'top',
      actionHint: 'Hover a shift chip for full hours, or click your own future shift on a published roster to swap it.',
      rules: [
        'Only future shifts on Published rosters within the next 28 days are eligible for swaps.',
      ],
      milestoneId: 'roster_explored',
    },
    {
      id: 'staff-swaps-tabs',
      chapter: '02 · Shift swaps',
      title: 'Respond to offers or claim open notices',
      description:
        'Use Offers & Notices to accept ("Take it") or decline ("Pass") direct offers from colleagues, or claim an open team notice. Track every request across all three phases in My Swaps.',
      route: '/swaps',
      target: 'swaps-tabs',
      placement: 'bottom',
      actionHint: 'Click "Details" on any card to check shift timings and supervisor notes.',
      rules: [
        'A swap only changes the roster after a ward supervisor approves it.',
      ],
      milestoneId: 'swaps_explored',
    },
    {
      id: 'staff-swaps-propose',
      chapter: '03 · Propose swap',
      title: 'Post to the ward or trade 1-to-1',
      description:
        'Click "Propose Swap" to offer a shift. Use "Post to Team" when any qualified colleague can cover or trade, or "Direct Teammate" for a same-day 1-to-1 swap.',
      route: '/swaps',
      target: 'swaps-propose-btn',
      placement: 'bottom',
      rules: [
        'You can withdraw an open swap request anytime before supervisor sign-off.',
      ],
    },
    {
      id: 'staff-leaves-tabs',
      chapter: '04 · Leave & availability',
      title: 'Request leave and set preferred days',
      description:
        'Submit Annual, Sick, or Casual leave requests here, and mark your preferred working days and weekly max hours under Availability & Working Days.',
      route: '/leaves',
      target: 'leaves-tabs',
      placement: 'bottom',
      actionHint: 'Open "Availability & Working Days" to set your preferred weekdays and target max hours.',
      rules: [
        'Approved leave locks matching dates on the roster so no shift can be placed over them.',
      ],
      milestoneId: 'leaves_explored',
    },
    {
      id: 'staff-team-banner',
      chapter: '05 · Ward staff',
      title: 'Teammates and ward invite code',
      description:
        'Ward Staff lists everyone active on your unit alongside the ward invite code. Roster publications, swap decisions, and leave updates appear in the Notification Bell above.',
      route: '/team',
      target: 'team-invite-banner',
      placement: 'bottom',
    },
    {
      id: 'staff-dashboard-shifts',
      chapter: '06 · Ward home',
      title: 'Your upcoming shifts and quick actions',
      description:
        'Your home page shows your next scheduled shift, weekly shift count, open ward swap notices, and shortcuts to the roster, swap composer, and leave requests.',
      route: '/',
      target: 'dashboard-shifts',
      placement: 'top',
      actionHint: 'Click "Swap" on an upcoming published shift card to pre-fill a swap request.',
      milestoneId: 'tour_completed',
    },
  ],
};

export const GUIDE_MILESTONES: GuideMilestone[] = [
  {
    id: 'ward_connected',
    title: 'Join or create a ward',
    description:
      'Enter a 6-character code from your supervisor or set up a new ward team.',
    route: '/',
    stepByTrack: {
      SETUP: 'setup-ward-banner',
      SUPERVISOR: 'sup-dashboard-banner',
      STAFF: 'staff-dashboard-shifts',
    },
    roles: ['SUPERVISOR', 'STAFF', 'SETUP'],
  },
  {
    id: 'tour_completed',
    title: 'Walk through the ward pages',
    description:
      'Follow the highlighted tour across each page in your role view.',
    roles: ['SUPERVISOR', 'STAFF', 'SETUP'],
  },
  {
    id: 'lab_completed',
    title: 'Try the shift rules sandbox',
    description:
      'Click sample roster cells, leave locks, and the 3-step swap docket.',
    hubTab: 'sandbox',
    roles: ['SUPERVISOR', 'STAFF', 'SETUP'],
  },
  {
    id: 'roster_explored',
    title: 'Inspect the weekly roster matrix',
    description:
      'Check draft vs. published weeks, locked past dates, and turnaround warnings.',
    route: '/roster',
    stepByTrack: {
      SUPERVISOR: 'sup-roster-matrix',
      STAFF: 'staff-roster-matrix',
    },
    roles: ['SUPERVISOR', 'STAFF'],
  },
  {
    id: 'swaps_explored',
    title: 'Review how shift swaps work',
    description:
      'See how direct trades and team notices move from offer to peer reply to supervisor approval.',
    route: '/swaps',
    stepByTrack: {
      SUPERVISOR: 'sup-swaps-tabs',
      STAFF: 'staff-swaps-tabs',
    },
    roles: ['SUPERVISOR', 'STAFF'],
  },
  {
    id: 'leaves_explored',
    title: 'Check leave and availability',
    description:
      'Set preferred working days and see how approved leave blocks roster cells.',
    route: '/leaves',
    stepByTrack: {
      SUPERVISOR: 'sup-leaves-tabs',
      STAFF: 'staff-leaves-tabs',
    },
    roles: ['SUPERVISOR', 'STAFF'],
  },
  {
    id: 'incharge_explored',
    title: 'Check daily in-charge headcounts',
    description:
      'Review Morning, Evening, and Night coverage and pending approvals.',
    route: '/incharge',
    stepByTrack: {
      SUPERVISOR: 'sup-incharge',
    },
    roles: ['SUPERVISOR'],
  },
];

export const SHIFT_LEGEND_ITEMS = [
  {
    code: 'M',
    name: 'Morning',
    window: '07:00 to 15:00',
    badgeStyle: {
      backgroundColor: 'var(--shift-default-bg)',
      color: 'var(--shift-default-fg)',
    },
    detail: 'Daytime shift. Triggers a rest warning if placed right after a Night shift.',
  },
  {
    code: 'E',
    name: 'Evening',
    window: '15:00 to 23:00',
    badgeStyle: {
      backgroundColor: 'var(--shift-alt-bg)',
      color: 'var(--shift-alt-fg)',
    },
    detail: 'Afternoon-to-late-evening handover shift.',
  },
  {
    code: 'N',
    name: 'Night',
    window: '23:00 to 07:00',
    badgeStyle: {
      backgroundColor: 'var(--shift-night-bg)',
      color: 'var(--shift-night-fg)',
    },
    detail: 'Overnight shift crossing midnight into the next calendar date.',
  },
  {
    code: 'RDO',
    name: 'Rostered day off',
    window: 'Unscheduled',
    badgeStyle: {
      backgroundColor: 'var(--paper-2)',
      color: 'var(--ink-muted)',
    },
    detail: 'No shift assigned. Open future cells display "+" to supervisors.',
  },
] as const;
