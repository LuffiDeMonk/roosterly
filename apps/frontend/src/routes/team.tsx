import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { useAuth } from '@/context/auth-context';
import { useTeam } from '@/context/team-context';
import {
  useTeamMembersQuery,
  useUpdateMemberStatusMutation,
} from '@/hooks/queries/use-team-members';
import {
  Card,
  CardContent,
  Badge,
  Button,
  Avatar,
  AvatarFallback,
  Input,
  Select,
  toast,
  Tooltip,
  Spinner,
} from '@/components/shared';
import {
  Users,
  Copy,
  Check,
  UserCheck,
  UserX,
  Shield,
  Hospital,
  RefreshCw,
  Search,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Membership } from '@/types';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { requireAuth } from '@/lib/auth-guard';

type RoleFilter = 'ALL' | 'SUPERVISOR' | 'MEMBER';

const ROLE_FILTER_OPTIONS: Array<{ label: string; value: RoleFilter }> = [
  { label: 'All roles', value: 'ALL' },
  { label: 'Supervisors', value: 'SUPERVISOR' },
  { label: 'Staff', value: 'MEMBER' },
];

export const Route = createFileRoute('/team')({
  beforeLoad: ({ location }) => {
    requireAuth(location.href);
  },
  component: ProtectedTeamRoute,
});

function ProtectedTeamRoute() {
  return (
    <ProtectedRoute loadingMessage="Loading ward members…">
      <TeamPage />
    </ProtectedRoute>
  );
}

export function TeamPage() {
  const { isLoading: authLoading } = useAuth();
  const { currentTeam, isSupervisor, isLoading: teamLoading } = useTeam();

  const [copied, setCopied] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');

  // TanStack Query & Mutation
  const {
    data: members = [],
    isLoading: loading,
    isFetching,
    refetch,
  } = useTeamMembersQuery(currentTeam?._id);

  const statusMutation = useUpdateMemberStatusMutation(currentTeam?._id);

  const handleCopyCode = () => {
    if (currentTeam?.code) {
      navigator.clipboard.writeText(currentTeam.code);
      setCopied(true);
      toast.success(`Copied invite code "${currentTeam.code}" to clipboard!`);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleStatusUpdate = (memberId: string, status: 'ACTIVE' | 'REJECTED') => {
    statusMutation.mutate({ memberId, status });
  };

  if (authLoading || (teamLoading && !currentTeam)) {
    return (
      <div className="hm-container py-24 text-center flex flex-col items-center justify-center space-y-3">
        <Spinner size="lg" className="text-primary" />
        <p className="text-xs text-ink-muted">Loading ward members…</p>
      </div>
    );
  }

  if (!currentTeam) {
    return (
      <div className="hm-container py-12 text-center">
        <div className="p-8 border border-dashed rounded-2xl bg-card">
          <Users className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <h2 className="text-base font-semibold">No Ward Selected</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Please select a clinical ward from the top menu to view staff members.
          </p>
        </div>
      </div>
    );
  }

  const activeMembers = members.filter((m: Membership) => m.status === 'ACTIVE');
  const pendingMembers = members.filter((m: Membership) => m.status === 'PENDING');

  const filteredMembers = activeMembers.filter((m: Membership) => {
    const u = m.user || (m as any).userId;
    const name = (u?.name || `${u?.firstName || ''} ${u?.lastName || ''}`).toLowerCase().trim();
    const email = u?.email ? u.email.toLowerCase() : '';
    const query = searchQuery.toLowerCase().trim();

    const matchesQuery = !query || name.includes(query) || email.includes(query);
    const matchesRole =
      roleFilter === 'ALL'
        ? true
        : roleFilter === 'SUPERVISOR'
        ? m.role === 'SUPERVISOR' || m.role === 'ADMIN'
        : m.role === 'MEMBER';

    return matchesQuery && matchesRole;
  });

  return (
    <div className="hm-container py-6 space-y-6">
      {/* Top Banner with Ward Code (30% Deep Aegean Clinical Anchor) */}
      <Card variant="banner" className="p-0 gap-0" data-tour="team-invite-banner">
        <CardContent className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="p-1.5 rounded-[var(--radius-input)] bg-white/15 border border-white/20 text-brand-banner-ink">
                <Hospital className="h-4.5 w-4.5" />
              </span>
              <h1 className="text-lg font-semibold text-brand-banner-ink">{currentTeam.name}</h1>
              <Badge variant="outline" className="text-[11px] capitalize bg-white/15 text-brand-banner-ink border-white/25">
                {currentTeam.tier.toLowerCase()} tier
              </Badge>
            </div>
            <p className="text-xs text-brand-banner-muted">
              {currentTeam.department ? `${currentTeam.department} · ` : ''}
              {activeMembers.length} active members of {currentTeam.maxMembers} maximum
            </p>
          </div>

          <div className="flex items-center gap-4 self-stretch sm:self-auto sm:border-l sm:border-white/20 sm:pl-6">
            <div className="flex items-center justify-between gap-3 w-full sm:w-auto px-3 py-1.5 rounded-[var(--radius-input)] bg-white/10 border border-white/20">
              <div className="flex flex-col">
                <span className="text-[11px] text-brand-banner-muted font-medium">
                  Ward Invite Code
                </span>
                <span className="font-mono text-sm font-semibold text-brand-banner-ink tabular-nums">
                  {currentTeam.code}
                </span>
              </div>
              <Tooltip title={copied ? 'Copied!' : 'Copy Ward Code'}>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={handleCopyCode}
                  className="text-brand-banner-ink hover:bg-white/15 hover:text-brand-banner-ink"
                >
                  {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
                </Button>
              </Tooltip>
            </div>
            <Tooltip title="Refresh Members">
              <Button
                variant="outline"
                size="sm"
                onClick={() => refetch()}
                disabled={loading || isFetching}
                className="h-10 px-3 self-stretch sm:self-auto bg-white/12 border-white/25 text-brand-banner-ink hover:bg-white/20 hover:text-brand-banner-ink"
                aria-label="Refresh members"
              >
                <RefreshCw className={cn("h-4 w-4", (loading || isFetching) && "animate-spin")} />
              </Button>
            </Tooltip>
          </div>
        </CardContent>
      </Card>

      {/* Pending Join Requests (Supervisors only) */}
      {isSupervisor && pendingMembers.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Users className="h-4 w-4 text-warning" />
            Pending Join Requests ({pendingMembers.length})
          </h2>
          <div className="space-y-2">
            {pendingMembers.map((member: Membership) => {
              const u = member.user || (member as any).userId;
              const name = u ? (u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Prospective Staff') : 'Prospective Staff';
              const email = u?.email || 'No email';
              const isUpdating =
                statusMutation.isPending && statusMutation.variables?.memberId === member._id;

              return (
                <Card key={member._id} className="border border-warning/35 bg-warning-bg/50">
                  <CardContent className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9">
                        <AvatarFallback className="text-xs font-semibold bg-warning-bg text-warning border border-warning/25">
                          {name[0] || 'U'}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <h3 className="text-xs font-semibold text-foreground">{name}</h3>
                        <p className="text-[11px] text-muted-foreground">{email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleStatusUpdate(member._id, 'REJECTED')}
                        loading={isUpdating && statusMutation.variables?.status === 'REJECTED'}
                        className="h-8 text-xs text-destructive hover:bg-destructive/10"
                      >
                        <UserX className="h-3.5 w-3.5 mr-1" />
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => handleStatusUpdate(member._id, 'ACTIVE')}
                        loading={isUpdating && statusMutation.variables?.status === 'ACTIVE'}
                        className="h-8 text-xs"
                      >
                        <UserCheck className="h-3.5 w-3.5 mr-1" />
                        Approve
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Staff Directory */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Shield className="h-4 w-4 text-primary" />
            Active Ward Staff ({activeMembers.length})
          </h2>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {/* Search Input */}
            <Input
              size="sm"
              type="text"
              placeholder="Search staff by name or email…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              startIcon={<Search className="h-3.5 w-3.5" />}
              containerClassName="w-full sm:w-56"
            />

            {/* Role Filter Select */}
            <div className="w-full sm:w-40 shrink-0">
              <Select
                size="sm"
                placeholder="Filter by role"
                options={ROLE_FILTER_OPTIONS}
                value={roleFilter}
                onValueChange={(value) =>
                  setRoleFilter((value as RoleFilter | null) ?? 'ALL')
                }
              />
            </div>
          </div>
        </div>

        {filteredMembers.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground border border-dashed rounded-xl bg-card">
            No active staff found matching your criteria.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredMembers.map((member: Membership) => {
              const u = member.user || (member as any).userId;
              const name = u ? (u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Staff Member') : 'Staff Member';
              const email = u?.email || 'No email';
              const initials = name
                .split(' ')
                .map((n: string) => n[0])
                .join('')
                .toUpperCase()
                .slice(0, 2) || 'ST';

              return (
                <Card key={member._id} className="border border-border hover:border-brand/40 transition-colors">
                  <CardContent className="p-4 flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="text-xs font-semibold bg-brand-soft text-brand">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 truncate">
                      <div className="flex items-center justify-between gap-1">
                        <h3 className="text-xs font-semibold text-foreground truncate">{name}</h3>
                        <Badge
                          variant={member.role === 'SUPERVISOR' || member.role === 'ADMIN' ? 'default' : 'secondary'}
                          className="text-[11px] px-2 py-0.5 font-medium"
                        >
                          {member.role}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground truncate">{email}</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
