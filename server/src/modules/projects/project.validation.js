import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ID');
const dateOnly = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Invalid calendar date')
  .transform((value) => new Date(`${value}T00:00:00.000Z`));
const projectDate = z.union([dateOnly, z.null()]);
const projectFields = {
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000),
  status: z.enum(['planning', 'active', 'on_hold', 'completed', 'archived']),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  startDate: projectDate,
  dueDate: projectDate,
  ownerId: objectId
};
const checkDateRange = (value) => !value.startDate || !value.dueDate || value.dueDate >= value.startDate;

export const createProjectSchema = z.object({
  params: z.object({ workspaceId: objectId }),
  body: z.object({
    name: projectFields.name,
    description: projectFields.description.optional(),
    status: projectFields.status.optional(),
    priority: projectFields.priority.optional(),
    startDate: projectFields.startDate.optional(),
    dueDate: projectFields.dueDate.optional(),
    ownerId: projectFields.ownerId.optional()
  }).refine(checkDateRange, { path: ['dueDate'], message: 'Due date must be on or after the start date' })
});

export const updateProjectSchema = z.object({
  params: z.object({ workspaceId: objectId, projectId: objectId }),
  body: z.object({
    name: projectFields.name.optional(),
    description: projectFields.description.optional(),
    status: projectFields.status.optional(),
    priority: projectFields.priority.optional(),
    startDate: projectFields.startDate.optional(),
    dueDate: projectFields.dueDate.optional(),
    ownerId: projectFields.ownerId.optional()
  }).refine((value) => Object.keys(value).length > 0, { message: 'At least one field is required' })
});

export const projectParamsSchema = z.object({
  params: z.object({ workspaceId: objectId, projectId: objectId })
});

export const listProjectsSchema = z.object({
  params: z.object({ workspaceId: objectId }),
  query: z.object({
    search: z.string().trim().max(100).optional(),
    status: projectFields.status.optional(),
    priority: projectFields.priority.optional(),
    ownerId: objectId.optional(),
    sortBy: z.enum(['name', 'status', 'priority', 'startDate', 'dueDate', 'createdAt', 'updatedAt']).optional(),
    order: z.enum(['asc', 'desc']).optional()
  })
});

export const projectMemberSchema = z.object({
  params: z.object({ workspaceId: objectId, projectId: objectId }),
  body: z.object({ memberId: objectId })
});

export const projectMemberParamsSchema = z.object({
  params: z.object({ workspaceId: objectId, projectId: objectId, memberId: objectId })
});
