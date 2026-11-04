import { z } from 'zod';

export const ApiErrorSchema = z.object({ statusCode: z.number(), code: z.string(), message: z.string(), requestId: z.string().optional() });
export const MoneySchema = z.object({ amountMinor: z.union([z.number().int().nonnegative(), z.string().regex(/^\d+$/)]), currency: z.literal('KES') });
export const DashboardSummarySchema = z.object({ available: MoneySchema, pending: MoneySchema, lifetimeApproved: MoneySchema, lifetimeWithdrawn: MoneySchema, verifiedReferrals: z.number().int().nonnegative(), activeTasks: z.number().int().nonnegative(), paymentRequests: z.number().int().nonnegative(), accountStatus: z.enum(['PENDING_VERIFICATION','ACTIVE','RESTRICTED','SUSPENDED','CLOSED']) });
export type ApiError = z.infer<typeof ApiErrorSchema>;
export type Money = z.infer<typeof MoneySchema>;
export type DashboardSummary = z.infer<typeof DashboardSummarySchema>;
