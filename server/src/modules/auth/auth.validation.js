import { z } from 'zod';

const passwordSchema = z.string()
  .min(10, 'Password must be at least 10 characters')
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[0-9]/, 'Password must include a number');

export const registerSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(2).max(80),
    email: z.string().trim().email().toLowerCase(),
    password: passwordSchema,
    passwordConfirmation: z.string()
  }).refine((value) => value.password === value.passwordConfirmation, {
    path: ['passwordConfirmation'],
    message: 'Passwords do not match'
  })
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(1)
  })
});

export const profileSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(2).max(80).optional(),
    avatar: z.string().trim().max(500).optional(),
    jobTitle: z.string().trim().max(100).optional()
  }).refine((value) => Object.keys(value).length > 0, { message: 'At least one field is required' })
});

export const passwordSchemaValidation = z.object({
  body: z.object({
    currentPassword: z.string().min(1),
    newPassword: passwordSchema,
    newPasswordConfirmation: z.string()
  }).refine((value) => value.newPassword === value.newPasswordConfirmation, {
    path: ['newPasswordConfirmation'],
    message: 'Passwords do not match'
  })
});
