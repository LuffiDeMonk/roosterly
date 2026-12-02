import React, { useRef, useState } from "react";
import {
  SLIDING_INDICATOR_BASE_CLASS,
  useSlidingIndicator,
} from "@/hooks/use-sliding-indicator";
import { cn } from "@/lib/utils";

type WorkbenchView = "roster" | "swap" | "incharge";

interface SampleClinicianRow {
  clinician: string;
  role: string;
  days: Array<{
    code: string;
    time?: string;
    tone: "day" | "eve" | "night" | "off";
  }>;
}

const SAMPLE_DAYS = [
  "M 14",
  "T 15",
  "W 16",
  "T 17",
  "F 18",
  "S 19",
  "S 20",
];

const SAMPLE_ROSTER: SampleClinicianRow[] = [
  {
    clinician: "Charge RN",
    role: "Ward lead",
    days: [
      { code: "N", time: "23:00", tone: "night" },
      { code: "N", time: "23:00", tone: "night" },
      { code: "RDO", tone: "off" },
      { code: "E", time: "15:00", tone: "eve" },
      { code: "E", time: "15:00", tone: "eve" },
      { code: "M", time: "07:00", tone: "day" },
      { code: "RDO", tone: "off" },
    ],
  },
  {
    clinician: "ICU RN 1",
    role: "Bedside",
    days: [
      { code: "M", time: "07:00", tone: "day" },
      { code: "M", time: "07:00", tone: "day" },
      { code: "E", time: "15:00", tone: "eve" },
      { code: "RDO", tone: "off" },
      { code: "RDO", tone: "off" },
      { code: "N", time: "23:00", tone: "night" },
      { code: "N", time: "23:00", tone: "night" },
    ],
  },
  {
    clinician: "ICU RN 2",
    role: "Bedside",
    days: [
      { code: "RDO", tone: "off" },
      { code: "E", time: "15:00", tone: "eve" },
      { code: "E", time: "15:00", tone: "eve" },
      { code: "M", time: "07:00", tone: "day" },
      { code: "M", time: "07:00", tone: "day" },
      { code: "RDO", tone: "off" },
      { code: "RDO", tone: "off" },
    ],
  },
];

const SHIFT_CHIP_CLASS: Record<"day" | "eve" | "night" | "off", string> = {
  day: "bg-[var(--shift-default-bg)] text-[var(--shift-default-fg)] border border-info/20",
  eve: "bg-[var(--shift-alt-bg)] text-[var(--shift-alt-fg)] border border-warning/20",
  night: "bg-[var(--shift-night-bg)] text-[var(--shift-night-fg)] border border-brand/20",
  off: "text-ink-muted",
};

export const CoralPressedFilter: React.FC = () => (
  <svg
    width="0"
    height="0"
    className="absolute pointer-events-none"
    aria-hidden="true"
  >
    <defs>
      <filter id="coral-pressed-ink" x="-8%" y="-12%" width="116%" height="124%">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.65"
          numOctaves="2"
          seed="7"
          result="inkNoise"
        />
        <feColorMatrix
          in="inkNoise"
          type="matrix"
          values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.28 0.72"
          result="inkMask"
        />
        <feComposite in="SourceGraphic" in2="inkMask" operator="in" result="rough" />
        <feOffset dx="0.6" dy="0.8" in="rough" result="shade" />
        <feMerge>
          <feMergeNode in="shade" />
          <feMergeNode in="rough" />
        </feMerge>
      </filter>
    </defs>
  </svg>
);

export const WardWorkbenchHero: React.FC = () => {
  const [view, setView] = useState<WorkbenchView>("roster");
  const tabListRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useSlidingIndicator({
    containerRef: tabListRef,
    activeSelector: '[role="tab"][aria-selected="true"]',
    activeKey: view,
  });

  return (
    <div
      data-slot="hero"
      data-kind="product"
      data-alt="Seven-day ward roster cotton ledger sheet and pressed coral swap approval slip"
      className="relative w-full min-h-[430px] lg:min-h-[480px] flex flex-col justify-center gap-5"
    >
      <CoralPressedFilter />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-soft text-brand border border-brand/20 text-xs font-semibold fig">
          <span className="h-1.5 w-1.5 rounded-full bg-signal" />
          Example Ward 4B · Oct 14 to 20
        </span>

        <div
          ref={tabListRef}
          role="tablist"
          aria-label="Sample product views"
          data-indicator-ready="false"
          className="group/tabs coral-groove relative inline-flex items-center p-1 rounded-[var(--radius-card)] gap-1"
        >
          <span
            ref={indicatorRef}
            aria-hidden="true"
            style={{ opacity: 0 }}
            className={cn(
              SLIDING_INDICATOR_BASE_CLASS,
              "rounded-[var(--radius-input)] border-brand/20"
            )}
          />
          {(
            [
              ["roster", "Roster matrix"],
              ["swap", "Swap docket"],
              ["incharge", "In-charge"],
            ] as const
          ).map(([id, label]) => {
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setView(id)}
                className={cn(
                  "relative z-[1] px-3 py-1.5 min-h-9 rounded-[var(--radius-input)] text-sm font-medium transition-colors whitespace-nowrap cursor-pointer border border-transparent",
                  active
                    ? "text-brand font-semibold group-data-[indicator-ready=false]/tabs:bg-card group-data-[indicator-ready=false]/tabs:shadow-[var(--shadow-card)] group-data-[indicator-ready=false]/tabs:border-brand/20 forced-colors:border-[Highlight]"
                    : "text-ink-muted hover:text-brand",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative">
        {view === "roster" && (
          <>
            <div className="coral-stock rounded-[var(--radius-card)] overflow-hidden sm:rotate-[0.35deg]">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-brand-surface/85 border-b border-rule px-4 sm:px-5 py-3.5">
                <div>
                  <p className="text-base font-semibold text-print">
                    Monday-anchored weekly matrix
                  </p>
                  <p className="text-sm text-ink-muted">
                    Published roster with turnaround checks active
                  </p>
                </div>
                <span className="coral-stamp text-xl sm:text-2xl">
                  Published
                </span>
              </div>

              <div className="w-full overflow-x-auto p-4 sm:p-5">
                <table className="w-full text-left border-collapse table-auto">
                  <thead>
                    <tr className="border-b border-rule text-xs text-brand">
                      <th className="py-2 pr-2 font-semibold">Staff</th>
                      {SAMPLE_DAYS.map((day, idx) => (
                        <th
                          key={day}
                          className={cn(
                            "py-2 px-0.5 text-center font-semibold fig whitespace-nowrap",
                            idx === 2 && "text-signal-deep",
                          )}
                        >
                          {day}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule/70">
                    {SAMPLE_ROSTER.map((row) => (
                      <tr key={row.clinician}>
                        <td className="py-2.5 pr-2 whitespace-nowrap">
                          <span className="block text-sm font-medium text-print">
                            {row.clinician}
                          </span>
                          <span className="block text-xs text-ink-muted">
                            {row.role}
                          </span>
                        </td>
                        {row.days.map((slot, idx) => (
                          <td key={idx} className="py-2.5 px-0.5 text-center">
                            {slot.tone === "off" ? (
                              <span className="text-xs text-ink-muted fig">
                                RDO
                              </span>
                            ) : (
                              <span
                                className={cn(
                                  "inline-flex flex-col items-center justify-center rounded-[var(--radius-input)] px-1.5 py-1 text-xs leading-tight fig",
                                  SHIFT_CHIP_CLASS[slot.tone],
                                )}
                              >
                                <span className="font-semibold">{slot.code}</span>
                                <span className="hidden xl:inline opacity-85">
                                  {slot.time}
                                </span>
                              </span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-3 sm:mt-0 sm:ml-auto sm:-mt-5 sm:mr-3 sm:max-w-[310px] coral-stock rounded-[var(--radius-card)] px-4 py-3 flex items-center justify-between gap-4 sm:-rotate-1 relative z-10 border-l-4 border-l-brand">
              <div>
                <p className="text-xs font-medium text-brand fig">
                  Swap docket #042
                </p>
                <p className="text-sm font-medium text-print">
                  Wed E traded for Thu M
                </p>
              </div>
              <span className="coral-stamp text-xl shrink-0">Approved</span>
            </div>
          </>
        )}

        {view === "swap" && (
          <div className="coral-stock rounded-[var(--radius-card)] overflow-hidden sm:-rotate-[0.35deg]">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-brand-surface/85 border-b border-rule px-5 sm:px-6 py-4">
              <div>
                <p className="text-base font-semibold text-print">
                  Three-phase shift exchange slip
                </p>
                <p className="text-sm text-ink-muted">
                  Direct peer trade verified before roster update
                </p>
              </div>
              <span className="coral-stamp text-2xl">Approved</span>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-b border-rule pb-4">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-brand">
                    Requester shift
                  </p>
                  <p className="text-sm font-semibold text-print">ICU RN 1</p>
                  <p className="text-sm text-ink-2 fig">
                    Wed 16 Oct, Evening (15:00 to 23:00)
                  </p>
                </div>
                <div className="space-y-1 sm:border-l sm:border-rule sm:pl-6">
                  <p className="text-xs font-medium text-brand">
                    Counterpart shift
                  </p>
                  <p className="text-sm font-semibold text-print">ICU RN 2</p>
                  <p className="text-sm text-ink-2 fig">
                    Thu 17 Oct, Morning (07:00 to 15:00)
                  </p>
                </div>
              </div>

              <ol className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <li className="space-y-0.5">
                  <span className="text-xs text-brand fig font-semibold">01</span>
                  <p className="font-medium text-print">Offer submitted</p>
                  <p className="text-xs text-ink-muted">Rest interval checked</p>
                </li>
                <li className="space-y-0.5">
                  <span className="text-xs text-brand fig font-semibold">02</span>
                  <p className="font-medium text-print">Colleague accepted</p>
                  <p className="text-xs text-ink-muted">No leave overlap</p>
                </li>
                <li className="space-y-0.5">
                  <span className="text-xs text-paid fig font-semibold">03</span>
                  <p className="font-medium text-print">Supervisor signed</p>
                  <p className="text-xs text-ink-muted">Both shifts updated</p>
                </li>
              </ol>
            </div>
          </div>
        )}

        {view === "incharge" && (
          <div className="coral-stock rounded-[var(--radius-card)] overflow-hidden sm:rotate-[0.25deg]">
            <div className="flex flex-wrap items-baseline justify-between gap-2 bg-brand-surface/85 border-b border-rule px-5 sm:px-6 py-4">
              <div>
                <p className="text-base font-semibold text-print">
                  Daily shift coverage ledger
                </p>
                <p className="text-sm text-ink-muted">
                  Morning, Evening, Night, and custom ward shifts
                </p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-brand-soft text-brand border border-brand/20 fig">
                Example Ward 4B
              </span>
            </div>

            <div className="divide-y divide-rule px-5 sm:px-6 py-2">
              {[
                {
                  name: "Morning (M)",
                  hours: "07:00 to 15:00",
                  staff: "ICU RN 2, Bedside RN 4",
                  status: "Covered",
                },
                {
                  name: "Evening (E)",
                  hours: "15:00 to 23:00",
                  staff: "ICU RN 1, Charge RN",
                  status: "Covered",
                },
                {
                  name: "Night (N)",
                  hours: "23:00 to 07:00",
                  staff: "Charge RN",
                  status: "1 swap open",
                },
              ].map((band) => (
                <div
                  key={band.name}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-semibold text-print">
                      {band.name}
                    </p>
                    <p className="text-xs text-ink-muted">{band.staff}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-ink-2 fig">{band.hours}</span>
                    <span
                      className={cn(
                        "text-xs font-semibold px-2.5 py-0.5 rounded-full",
                        band.status === "Covered"
                          ? "bg-success-bg text-success border border-success/20"
                          : "bg-signal-soft text-signal-deep border border-signal/25",
                      )}
                    >
                      {band.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
