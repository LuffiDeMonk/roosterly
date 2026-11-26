import React from 'react';
import { Link } from '@tanstack/react-router';
import { Sparkles, ShieldCheck, HeartHandshake } from 'lucide-react';

export const AppFooter: React.FC = () => {
  return (
    <footer className="mt-auto border-t border-border/60 bg-muted/20 text-muted-foreground transition-colors print:hidden">
      <div className="container mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 text-xs">
          {/* Brand & Purpose */}
          <div className="md:col-span-2 space-y-2.5">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-2xs">
                <Sparkles className="h-3.5 w-3.5" />
              </div>
              <span className="font-bold text-sm text-foreground">Roosterly</span>
              <span className="rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 text-[10px] font-medium border border-emerald-500/20">
                Clinical Shift OS
              </span>
            </div>
            <p className="text-xs leading-relaxed max-w-sm">
              Healthcare workforce scheduling built for ward supervisors and bedside nurses. Enforcing patient-safe nurse-to-patient ratios, rest intervals, and 3-phase atomic shift exchanges.
            </p>
          </div>

          {/* Quick Navigation */}
          <div className="space-y-2">
            <h4 className="font-semibold text-foreground text-xs uppercase tracking-wider">
              Workforce Navigation
            </h4>
            <ul className="space-y-1.5 text-xs">
              <li>
                <Link to="/roster" className="hover:text-foreground transition-colors">
                  Weekly Shift Matrix
                </Link>
              </li>
              <li>
                <Link to="/swaps" className="hover:text-foreground transition-colors">
                  Peer Shift Swaps & Trades
                </Link>
              </li>
              <li>
                <Link to="/leaves" className="hover:text-foreground transition-colors">
                  Leave & Availability
                </Link>
              </li>
              <li>
                <Link to="/team" className="hover:text-foreground transition-colors">
                  Ward Staff Directory
                </Link>
              </li>
            </ul>
          </div>

          {/* Clinical Safeguards */}
          <div className="space-y-2">
            <h4 className="font-semibold text-foreground text-xs uppercase tracking-wider">
              Safety Safeguards
            </h4>
            <div className="space-y-1.5 text-[11px]">
              <div className="flex items-center gap-1.5 text-foreground/80">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Rest-hour turnaround checks</span>
              </div>
              <div className="flex items-center gap-1.5 text-foreground/80">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Mandatory conflict detection</span>
              </div>
              <div className="flex items-center gap-1.5 text-foreground/80">
                <HeartHandshake className="h-3.5 w-3.5 text-primary shrink-0" />
                <span>Transactional Mongoose swaps</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-4 border-t border-border/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px]">
          <p>© {new Date().getFullYear()} Roosterly. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Multi-Tenant Ward Protocol</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
