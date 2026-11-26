import React, { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Button,
  Avatar,
  AvatarFallback,
  Badge,
} from '@/components/shared';
import { useAuth } from '@/context/auth-context';
import { useTeam } from '@/context/team-context';
import { JoinTeamDialog } from './join-team-dialog';
import { CreateTeamDialog } from './create-team-dialog';
import {
  LogOut,
  Shield,
  ShieldCheck,
  Users,
  CalendarDays,
  Repeat,
  Check,
  Plus,
  UserPlus,
  Hospital,
  ChevronRight,
} from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { cn } from '@/lib/utils';

export const UserNav: React.FC = () => {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const { teams, currentTeam, selectTeamById, currentRole, isSupervisor } = useTeam();
  const [showJoin, setShowJoin] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  // If auth is initializing and no user is loaded yet, render an avatar placeholder
  // to prevent flashing "Sign In" and "Get Started" buttons
  if (isLoading && !user) {
    return (
      <div className="flex items-center gap-2">
        <div className="h-9 w-9 rounded-full bg-muted/60 animate-pulse ring-1 ring-border/40" />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="flex items-center gap-2">
        <Link to="/login">
          <Button variant="ghost" size="sm">
            Sign In
          </Button>
        </Link>
        <Link to="/register">
          <Button size="sm">Get Started</Button>
        </Link>
      </div>
    );
  }

  const initials = `${user.firstName?.[0] || ''}${user.lastName?.[0] || 'U'}`.toUpperCase();

  return (
    <>
      <div className="flex items-center gap-2">
        {/* Supervisor indicator badge next to avatar */}
        {isSupervisor && (
          <Badge
            variant="outline"
            className="hidden lg:flex items-center gap-1 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/30 text-[10px] px-2 py-0.5 font-medium"
          >
            <ShieldCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
            Supervisor
          </Badge>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="relative group rounded-full p-0.5 outline-none transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              aria-label="Open user and ward profile menu"
            >
              <Avatar className="h-8.5 w-8.5 ring-1.5 ring-border/80 group-hover:ring-primary/60 transition-all shadow-xs">
                <AvatarFallback className="text-xs font-semibold bg-gradient-to-br from-primary/15 to-primary/5 text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>

              {/* Online status indicator dot */}
              <span
                className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-background shadow-xs"
                title="Online"
                aria-hidden="true"
              />
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            align="end"
            sideOffset={8}
            className="w-76 sm:w-80 p-2 shadow-2xl rounded-2xl border border-border/80 bg-popover/95 backdrop-blur-2xl"
          >
            {/* User Profile Header Card */}
            <div className="rounded-xl bg-muted/40 dark:bg-muted/20 p-3 mb-1.5 border border-border/40">
              <div className="flex items-start gap-3">
                <Avatar className="h-10 w-10 ring-1 ring-border/60 shrink-0">
                  <AvatarFallback className="text-sm font-bold bg-primary/10 text-primary">
                    {initials}
                  </AvatarFallback>
                </Avatar>

                <div className="flex flex-col min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-sm font-semibold tracking-tight text-foreground truncate">
                      {user.firstName} {user.lastName}
                    </p>
                    {isSupervisor && (
                      <span className="shrink-0 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded-md flex items-center gap-1">
                        <Shield className="h-2.5 w-2.5" />
                        Supv
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground truncate leading-snug">
                    {user.email}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-md bg-secondary text-secondary-foreground font-mono">
                      {currentRole || user.roles?.[0] || 'STAFF'}
                    </span>

                    {currentTeam && (
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-primary/10 text-primary truncate max-w-[140px] flex items-center gap-1">
                        <Hospital className="h-2.5 w-2.5 shrink-0" />
                        <span className="truncate">{currentTeam.name}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <DropdownMenuSeparator />

            {/* Clinical Wards & Units section */}
            <DropdownMenuLabel className="px-2 pt-2 pb-1 flex items-center justify-between text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
              <span>Active Ward / Unit</span>
              <span className="text-[10px] font-medium text-muted-foreground px-1.5 py-0.2 rounded-full bg-muted/80 normal-case">
                {teams.length} {teams.length === 1 ? 'ward' : 'wards'}
              </span>
            </DropdownMenuLabel>

            {teams.length === 0 ? (
              <div className="px-3 py-3 text-xs text-center text-muted-foreground italic rounded-lg bg-muted/20 my-1">
                No hospital wards joined yet
              </div>
            ) : (
              <div className="max-h-44 overflow-y-auto my-1 space-y-1 pr-0.5 scrollbar-on-scroll">
                {teams.map((team) => {
                  const isSelected = currentTeam?._id === team._id;
                  return (
                    <DropdownMenuItem
                      key={team._id}
                      onClick={() => selectTeamById(team._id)}
                      className={cn(
                        'flex items-center justify-between text-xs cursor-pointer py-2 px-2.5 rounded-xl transition-all duration-150 border',
                        isSelected
                          ? 'bg-primary/10 border-primary/30 text-primary font-semibold shadow-2xs focus:bg-primary focus:text-white focus:border-primary'
                          : 'border-transparent hover:bg-muted/70 hover:border-border/50 focus:bg-muted/90'
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-2">
                        <div
                          className={cn(
                            'p-1.5 rounded-lg shrink-0 transition-colors',
                            isSelected
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-muted text-muted-foreground'
                          )}
                        >
                          <Hospital className="h-3.5 w-3.5" />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="truncate font-medium">{team.name}</span>
                          {team.department && (
                            <span className="text-[10px] text-muted-foreground truncate opacity-80">
                              {team.department}
                            </span>
                          )}
                        </div>
                      </div>

                      {isSelected ? (
                        <div className="h-4 w-4 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                          <Check className="h-3 w-3 text-primary stroke-[2.5]" />
                        </div>
                      ) : (
                        <ChevronRight className="h-3 w-3 text-muted-foreground/50 shrink-0" />
                      )}
                    </DropdownMenuItem>
                  );
                })}
              </div>
            )}

            {/* Ward Quick Actions */}
            <div className="grid grid-cols-2 gap-1.5 pt-1 pb-1">
              <DropdownMenuItem
                onClick={() => setShowJoin(true)}
                className="flex items-center justify-center gap-1.5 text-xs cursor-pointer py-2 px-2 rounded-lg border border-border/60 hover:bg-muted/60 text-muted-foreground hover:text-foreground font-medium"
              >
                <UserPlus className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Join with Code</span>
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={() => setShowCreate(true)}
                className="flex items-center justify-center gap-1.5 text-xs cursor-pointer py-2 px-2 rounded-lg border border-border/60 hover:bg-muted/60 text-muted-foreground hover:text-foreground font-medium"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Create Ward</span>
              </DropdownMenuItem>
            </div>

            <DropdownMenuSeparator />

            {/* Navigation / Workspace shortcuts */}
            <DropdownMenuLabel className="px-2 pt-1.5 pb-0.5 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
              Workspaces
            </DropdownMenuLabel>

            <div className="space-y-0.5 my-1">
              <DropdownMenuItem asChild>
                <Link
                  to="/team"
                  className="flex items-center gap-2.5 text-xs cursor-pointer py-2 px-2.5 rounded-xl hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Users className="h-3.5 w-3.5 shrink-0 opacity-70" />
                  <span className="flex-1 font-medium">Ward Staff Directory</span>
                </Link>
              </DropdownMenuItem>

              <DropdownMenuItem asChild>
                <Link
                  to="/swaps"
                  className="flex items-center gap-2.5 text-xs cursor-pointer py-2 px-2.5 rounded-xl hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Repeat className="h-3.5 w-3.5 shrink-0 opacity-70" />
                  <span className="flex-1 font-medium">My Shift Swaps</span>
                </Link>
              </DropdownMenuItem>

              <DropdownMenuItem asChild>
                <Link
                  to="/leaves"
                  className="flex items-center gap-2.5 text-xs cursor-pointer py-2 px-2.5 rounded-xl hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <CalendarDays className="h-3.5 w-3.5 shrink-0 opacity-70" />
                  <span className="flex-1 font-medium">Leave & Availability</span>
                </Link>
              </DropdownMenuItem>

              {isSupervisor && (
                <DropdownMenuItem asChild>
                  <Link
                    to="/incharge"
                    className="flex items-center gap-2.5 text-xs cursor-pointer py-2 px-2.5 rounded-xl hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span className="flex-1 font-medium">In-Charge Oversight</span>
                  </Link>
                </DropdownMenuItem>
              )}
            </div>

            <DropdownMenuSeparator />

            {/* Sign Out Action */}
            <DropdownMenuItem
              onClick={logout}
              danger
              className="flex items-center gap-2.5 text-xs cursor-pointer py-2 px-2.5 rounded-xl font-medium mt-1"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span>Sign Out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <JoinTeamDialog open={showJoin} onOpenChange={setShowJoin} />
      <CreateTeamDialog open={showCreate} onOpenChange={setShowCreate} />
    </>
  );
};
