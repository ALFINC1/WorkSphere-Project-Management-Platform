import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ID');
const logoUrl = z.string().trim().max(500).refine((value) => {
  if (!value) return true;
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}, 'Logo must be an HTTP or HTTPS URL');
const workspaceFields = {
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1000),
  logo: logoUrl
};

export const createWorkspaceSchema = z.object({
  body: z.object({
    name: workspaceFields.name,
    description: workspaceFields.description.optional(),
    logo: workspaceFields.logo.optional()
  })
});

export const updateWorkspaceSchema = z.object({
  params: z.object({ workspaceId: objectId }),
  body: z.object({
    name: workspaceFields.name.optional(),
    description: workspaceFields.description.optional(),
    logo: workspaceFields.logo.optional()
  }).refine((value) => Object.keys(value).length > 0, { message: 'At least one field is required' })
});

export const workspaceParamsSchema = z.object({
  params: z.object({ workspaceId: objectId })
});

export const memberParamsSchema = z.object({
  params: z.object({ workspaceId: objectId, memberId: objectId })
});

export const invitationParamsSchema = z.object({
  params: z.object({ workspaceId: objectId, invitationId: objectId })
});

export const inviteMemberSchema = z.object({
  params: z.object({ workspaceId: objectId }),
  body: z.object({
    email: z.string().trim().email().toLowerCase(),
    role: z.enum(['admin', 'member']).optional()
  })
});

export const updateMemberRoleSchema = z.object({
  params: z.object({ workspaceId: objectId, memberId: objectId }),
  body: z.object({ role: z.enum(['admin', 'member']) })
});

export const invitationActionSchema = z.object({
  body: z.object({ token: z.string().regex(/^[a-f\d]{64}$/i, 'Invalid invitation token') })
});
