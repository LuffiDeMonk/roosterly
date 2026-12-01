import React, { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Avatar,
  AvatarImage,
  AvatarFallback,
  Badge,
} from "@/components/shared";
import { useAuth } from "@/context/auth-context";
import { useTeam } from "@/context/team-context";
import { JoinTeamDialog } from "./join-team-dialog";
import { CreateTeamDialog } from "./create-team-dialog";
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
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

export const UserNav: React.FC = () => {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const { teams, currentTeam, selectTeamById, currentRole, isSupervisor } =
    useTeam();
  const [showJoin, setShowJoin] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  if (isLoading && !user) {
    return (
      <div className="flex items-center gap-2">
        <div className="h-9 w-9 rounded-full bg-paper-3 motion-safe:animate-pulse motion-reduce:animate-none ring-1 ring-border" />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="flex items-center gap-4">
        <Link
          to="/login"
          className="text-sm font-medium text-ink-2 hover:text-brand transition-colors whitespace-nowrap"
        >
          Sign in
        </Link>
        <Link
          to="/register"
          className="inline-flex items-center justify-center min-h-9 px-3.5 rounded-[var(--radius-stock)] text-sm font-semibold bg-brand text-brand-ink hover:bg-brand-hover whitespace-nowrap no-underline transition-[background-color,transform] hover:-translate-y-px active:translate-y-px shadow-xs"
        >
          Create ward
        </Link>
      </div>
    );
  }

  const initials =
    `${user.firstName?.[0] || ""}${user.lastName?.[0] || "U"}`.toUpperCase();
  const avatarSrc = user.avatar || user.avatarUrl;
  const displayName =
    user.name ||
    `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
    user.email;

  return (
    <>
      <div className="flex items-center gap-2">
        {isSupervisor && (
          <Badge
            variant="brand"
            className="hidden lg:flex items-center gap-1 text-xs px-2.5 py-0.5 font-medium"
          >
            <ShieldCheck className="h-3 w-3" />
            Supervisor
          </Badge>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="relative group rounded-full p-0.5 outline-none transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2"
              aria-label="Open user and ward profile menu"
            >
              <Avatar className="h-8.5 w-8.5 ring-1 ring-brand/25 group-hover:ring-brand/60 transition-colors">
                {avatarSrc && <AvatarImage src={avatarSrc} alt={displayName} />}
                <AvatarFallback className="text-xs font-semibold bg-brand-soft text-brand">
                  {initials}
                </AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            align="end"
            sideOffset={8}
            className="w-76 sm:w-80 p-2 shadow-[var(--shadow-popover)] rounded-[var(--radius-card)] border-0 bg-popover"
          >
            <div className="rounded-[var(--radius-input)] bg-brand-surface p-3 mb-1.5 border border-brand/15">
              <div className="flex items-start gap-3">
                <Avatar className="h-10 w-10 ring-1 ring-brand/25 shrink-0">
                  {avatarSrc && (
                    <AvatarImage src={avatarSrc} alt={displayName} />
                  )}
                  <AvatarFallback className="text-sm font-semibold bg-brand-soft text-brand">
                    {initials}
                  </AvatarFallback>
                </Avatar>

                <div className="flex flex-col min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-sm font-semibold tracking-tight text-foreground truncate">
                      {user.firstName} {user.lastName}
                    </p>
                    {isSupervisor && (
                      <span className="shrink-0 text-xs font-medium text-brand bg-brand-soft border border-brand/20 px-1.5 py-0.5 rounded-[4px] flex items-center gap-1">
                        <Shield className="h-2.5 w-2.5" />
                        Supervisor
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground truncate leading-snug">
                    {user.email}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="text-xs font-medium px-2 py-0.5 rounded-[4px] bg-card border border-border text-ink-2">
                      {currentRole || user.roles?.[0] || "Staff"}
                    </span>

                    {currentTeam && (
                      <span className="text-xs font-medium px-2 py-0.5 rounded-[4px] bg-brand-soft text-brand truncate max-w-[140px] flex items-center gap-1">
                        <Hospital className="h-3 w-3 shrink-0" />
                        <span className="truncate">{currentTeam.name}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <DropdownMenuSeparator />

            <DropdownMenuLabel className="px-2 pt-2 pb-1 flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Active Ward</span>
              <span className="text-xs font-normal text-muted-foreground fig">
                {teams.length} {teams.length === 1 ? "ward" : "wards"}
              </span>
            </DropdownMenuLabel>

            {teams.length === 0 ? (
              <div className="px-3 py-3 text-xs text-center text-muted-foreground rounded-[var(--radius-input)] bg-paper-2 my-1">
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
                        "flex items-center justify-between text-xs cursor-pointer py-2 px-2.5 rounded-[var(--radius-input)] transition-colors duration-150 border",
                        isSelected
                          ? "bg-brand-soft border-brand/25 text-foreground font-semibold"
                          : "border-transparent hover:bg-brand-surface",
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-2">
                        <div
                          className={cn(
                            "p-1.5 rounded-[6px] shrink-0 transition-colors",
                            isSelected
                              ? "bg-brand text-brand-ink"
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          <Hospital className="h-3.5 w-3.5" />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="truncate font-medium">
                            {team.name}
                          </span>
                          {team.department && (
                            <span className="text-xs text-muted-foreground truncate">
                              {team.department}
                            </span>
                          )}
                        </div>
                      </div>

                      {isSelected ? (
                        <Check className="h-3.5 w-3.5 text-paid shrink-0" />
                      ) : (
                        <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
                      )}
                    </DropdownMenuItem>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5 pt-1 pb-1">
              <DropdownMenuItem
                onClick={() => setShowJoin(true)}
                className="flex items-center justify-center gap-1.5 text-xs cursor-pointer py-2 px-2 rounded-[var(--radius-input)] border border-border hover:bg-muted text-muted-foreground hover:text-foreground font-medium"
              >
                <UserPlus className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Join with Code</span>
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={() => setShowCreate(true)}
                className="flex items-center justify-center gap-1.5 text-xs cursor-pointer py-2 px-2 rounded-[var(--radius-input)] border border-border hover:bg-muted text-muted-foreground hover:text-foreground font-medium"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Create Ward</span>
              </DropdownMenuItem>
            </div>

            <DropdownMenuSeparator />

            <DropdownMenuLabel className="px-2 pt-1.5 pb-0.5 text-xs font-semibold text-muted-foreground">
              Workspaces
            </DropdownMenuLabel>

            <div className="space-y-0.5 my-1">
              <DropdownMenuItem asChild>
                <Link
                  to="/team"
                  className="flex items-center gap-2.5 text-xs cursor-pointer py-2 px-2.5 rounded-[var(--radius-input)] hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Users className="h-3.5 w-3.5 shrink-0 opacity-75" />
                  <span className="flex-1 font-medium">
                    Ward Staff Directory
                  </span>
                </Link>
              </DropdownMenuItem>

              <DropdownMenuItem asChild>
                <Link
                  to="/swaps"
                  className="flex items-center gap-2.5 text-xs cursor-pointer py-2 px-2.5 rounded-[var(--radius-input)] hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Repeat className="h-3.5 w-3.5 shrink-0 opacity-75" />
                  <span className="flex-1 font-medium">My Shift Swaps</span>
                </Link>
              </DropdownMenuItem>

              <DropdownMenuItem asChild>
                <Link
                  to="/leaves"
                  className="flex items-center gap-2.5 text-xs cursor-pointer py-2 px-2.5 rounded-[var(--radius-input)] hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                >
                  <CalendarDays className="h-3.5 w-3.5 shrink-0 opacity-75" />
                  <span className="flex-1 font-medium">
                    Leave & Availability
                  </span>
                </Link>
              </DropdownMenuItem>

              {isSupervisor && (
                <DropdownMenuItem asChild>
                  <Link
                    to="/incharge"
                    className="flex items-center gap-2.5 text-xs cursor-pointer py-2 px-2.5 rounded-[var(--radius-input)] hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success" />
                    <span className="flex-1 font-medium">
                      In-Charge Oversight
                    </span>
                  </Link>
                </DropdownMenuItem>
              )}
            </div>

            <DropdownMenuSeparator />

            <DropdownMenuItem
              onClick={logout}
              danger
              className="flex items-center gap-2.5 text-xs cursor-pointer py-2 px-2.5 rounded-[var(--radius-input)] font-medium mt-1"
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
