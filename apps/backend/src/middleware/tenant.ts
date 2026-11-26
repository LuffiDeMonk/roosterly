import type { Request, Response, NextFunction } from 'express';
import { Membership } from '../models/Membership.js';
import { Team } from '../models/Team.js';
import { Roster } from '../models/Roster.js';
import { SwapRequest } from '../models/SwapRequest.js';
import { Assignment } from '../models/Assignment.js';
import { LeaveRequest } from '../models/LeaveRequest.js';

export const resolveTeamContext = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    let teamId =
      req.params.teamId ||
      (req.query.teamId as string) ||
      (req.headers['x-team-id'] as string) ||
      req.body?.teamId;

    if (!teamId && req.params.id) {
      const [roster, swap] = await Promise.all([
        Roster.findById(req.params.id),
        SwapRequest.findById(req.params.id),
      ]);
      if (roster) teamId = roster.teamId.toString();
      else if (swap) teamId = swap.teamId.toString();
    }

    if (!teamId) {
      next();
      return;
    }

    const team = await Team.findById(teamId);
    if (!team) {
      res.status(404).json({ error: 'Team not found' });
      return;
    }

    req.teamId = team._id.toString();
    req.organizationId = team.organizationId.toString();

    next();
  } catch (error) {
    next(error);
  }
};

export const requireTeamRole = (allowedRoles: ('ADMIN' | 'SUPERVISOR' | 'MEMBER')[]) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      let teamId =
        req.teamId ||
        req.params.teamId ||
        (req.query.teamId as string) ||
        req.body?.teamId ||
        (req.headers['x-team-id'] as string);

      if (!teamId && req.params.id) {
        const [roster, swap, leave] = await Promise.all([
          Roster.findById(req.params.id),
          SwapRequest.findById(req.params.id),
          LeaveRequest.findById(req.params.id),
        ]);
        if (roster) teamId = roster.teamId.toString();
        else if (swap) teamId = swap.teamId.toString();
        else if (leave) {
          const orgMembership = await Membership.findOne({
            userId: req.user._id,
            organizationId: leave.organizationId,
            role: { $in: allowedRoles },
            status: 'ACTIVE',
          });
          if (orgMembership) {
            next();
            return;
          }
        }
      }

      if (!teamId && req.params.assignmentId) {
        const assignment = await Assignment.findById(req.params.assignmentId);
        if (assignment) teamId = assignment.teamId.toString();
      }

      if (!teamId) {
        res.status(400).json({ error: 'Team context required for this operation' });
        return;
      }

      // Check if user has global platform admin role
      if (req.user.roles.includes('PLATFORM_ADMIN') || req.user.roles.includes('SUPER_ADMIN')) {
        next();
        return;
      }

      const membership = await Membership.findOne({
        userId: req.user._id,
        teamId: teamId,
        status: 'ACTIVE',
      });

      if (!membership) {
        // Also check if user is ORG_ADMIN of the team's organization
        const team = await Team.findById(teamId);
        if (team) {
          const orgMembership = await Membership.findOne({
            userId: req.user._id,
            organizationId: team.organizationId,
            role: 'ADMIN',
            status: 'ACTIVE',
          });
          if (orgMembership && (allowedRoles.includes('ADMIN') || allowedRoles.includes('SUPERVISOR'))) {
            next();
            return;
          }
        }

        res.status(403).json({ error: 'You are not an active member of this team' });
        return;
      }

      if (!allowedRoles.includes(membership.role)) {
        res.status(403).json({
          error: `Insufficient permissions. Requires one of: ${allowedRoles.join(', ')}`,
        });
        return;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};
