import { Organization } from '../../models/Organization.js';
import { Team } from '../../models/Team.js';
import { Membership } from '../../models/Membership.js';
import { Notification } from '../../models/Notification.js';
import type { UserDocument, UserRole } from '../../models/User.js';

export interface PostRegistrationOnboardingInput {
  user: UserDocument;
  teamCode?: string;
  organizationName?: string;
  userRole?: UserRole;
}

/**
 * Assigns an initial ward membership during account creation, either joining via
 * a 6-character ward code or provisioning a new organization and default ward.
 */
export async function applyPostRegistrationOnboarding({
  user,
  teamCode,
  organizationName,
  userRole = 'STAFF',
}: PostRegistrationOnboardingInput) {
  let assignedMembership = null;

  if (teamCode) {
    const cleanCode = teamCode.trim().toUpperCase();
    const team = await Team.findOne({ code: cleanCode });
    if (team) {
      const existingMembership = await Membership.findOne({
        userId: user._id,
        teamId: team._id,
      });
      if (existingMembership) {
        return existingMembership;
      }

      const existingMembersCount = await Membership.countDocuments({ teamId: team._id });
      const isFirst = existingMembersCount === 0;
      const requiresApproval = team.settings?.requireSupervisorApproval !== false;

      assignedMembership = await Membership.create({
        userId: user._id,
        organizationId: team.organizationId,
        teamId: team._id,
        role: isFirst ? 'ADMIN' : (userRole === 'SUPERVISOR' ? 'SUPERVISOR' : 'MEMBER'),
        roles: isFirst
          ? ['TEAM_ADMIN', 'SUPERVISOR']
          : (userRole === 'SUPERVISOR' ? ['SUPERVISOR'] : ['STAFF']),
        status: isFirst ? 'ACTIVE' : (requiresApproval ? 'PENDING' : 'ACTIVE'),
      });

      if (!isFirst && requiresApproval) {
        try {
          const supervisors = await Membership.find({
            teamId: team._id,
            status: 'ACTIVE',
            $or: [
              { role: { $in: ['ADMIN', 'SUPERVISOR'] } },
              { roles: { $in: ['SUPERVISOR', 'TEAM_ADMIN', 'ORG_ADMIN'] } },
            ],
          });

          for (const sup of supervisors) {
            await Notification.create({
              userId: sup.userId,
              organizationId: team.organizationId,
              type: 'INVITATION',
              title: 'New Ward Join Request',
              message: `${user.name} requested to join ${team.name} using code ${cleanCode}.`,
              data: {
                teamId: team._id,
                membershipId: assignedMembership._id,
                applicantId: user._id,
                applicantName: user.name,
              },
            });
          }
        } catch (notifErr) {
          console.error(
            'Failed to notify supervisors of join request during registration:',
            notifErr
          );
        }
      }
    }
  } else if (organizationName) {
    const cleanOrgName = organizationName.trim();
    if (cleanOrgName.length >= 2) {
      const orgCode =
        cleanOrgName.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'ROOST';
      const org = await Organization.create({
        name: cleanOrgName,
        code: `${orgCode}-${Math.floor(1000 + Math.random() * 9000)}`,
        timezone: 'UTC',
        status: 'ACTIVE',
        tier: 'FREE',
      });

      const team = await Team.create({
        organizationId: org._id,
        name: 'General Clinical Ward',
        code: `WARD${Math.floor(10 + Math.random() * 89)}`,
        tier: 'FREE',
        status: 'ACTIVE',
      });

      assignedMembership = await Membership.create({
        userId: user._id,
        organizationId: org._id,
        teamId: team._id,
        role: 'ADMIN',
        roles: ['ORG_ADMIN', 'TEAM_ADMIN', 'SUPERVISOR'],
        status: 'ACTIVE',
      });

      user.roles = ['SUPERVISOR', 'ORG_ADMIN'];
      await user.save();
    }
  }

  return assignedMembership;
}
