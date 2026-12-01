import { z } from "zod";

const uuid = z.string().uuid();

export const subscriptionPlanSchema = z.object({
  id: uuid,
  name: z.string(),
  description: z.string().nullable(),
  pricePesewas: z.union([z.number(), z.string()]),
  loadsIncluded: z.number(),
  validityDays: z.number(),
  applicableBranches: z.array(uuid),
  applicableServiceTypes: z.array(z.string()),
  template: z.string().nullable(),
  headline: z.string().nullable(),
  sortOrder: z.number(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const adminSubscriptionPlanSchema = subscriptionPlanSchema.extend({ soldCount: z.number() });

export const customerSubscriptionSchema = z.object({
  id: uuid,
  code: z.string(),
  customerName: z.string(),
  phoneNumber: z.string(),
  planId: uuid,
  planName: z.string(),
  planPricePesewas: z.union([z.number(), z.string()]),
  loadsTotal: z.number(),
  loadsUsed: z.number(),
  loadsRemaining: z.number(),
  status: z.enum(["pending_payment", "active", "expired", "exhausted", "cancelled"]),
  purchaseBranchId: uuid.nullable(),
  applicableServiceTypes: z.array(z.string()),
  applicableBranches: z.array(uuid),
  source: z.enum(["online", "admin_grant"]),
  paidAt: z.string().nullable(),
  activatedAt: z.string().nullable(),
  expiresAt: z.string().nullable(),
  createdAt: z.string(),
  validAtThisBranch: z.boolean().optional(),
});

export const paginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const adminSubscriptionStatsQuerySchema = z.object({
  branchId: uuid.optional(),
  startDate: z.coerce.number().int().optional(),
  endDate: z.coerce.number().int().optional(),
});

export const adminSubscriptionSearchQuerySchema = paginationQuerySchema.extend({
  branchId: uuid.optional(),
  planId: uuid.optional(),
  status: z.enum(["active", "expired", "exhausted", "cancelled", "pending_payment"]).optional(),
  search: z.string().trim().optional(),
  startDate: z.coerce.number().int().optional(),
  endDate: z.coerce.number().int().optional(),
});

export const adminSubscriptionRowSchema = customerSubscriptionSchema.extend({
  branchName: z.string().nullable(),
  planPriceGhs: z.number(),
});

export const adminSubscriptionDetailSchema = z.object({
  subscription: adminSubscriptionRowSchema.extend({
    note: z.string().nullable(),
    email: z.string().nullable(),
  }),
  paymentReference: z.string().nullable(),
  usages: z.array(z.object({
    id: uuid,
    _id: z.string(),
    usedAt: z.string(),
    orderNumber: z.string(),
    loadsUsed: z.number(),
    loadsRemainingAfter: z.number(),
    attendantName: z.string().nullable(),
  })),
});

export const adminSubscriptionGrantSchema = z.object({
  planId: uuid,
  customerName: z.string().trim().min(2).max(255),
  phoneNumber: z.string().trim().min(7).max(20),
  purchaseBranchId: uuid.optional(),
  note: z.string().trim().max(1000).optional(),
});

export const adminSubscriptionAdjustLoadsSchema = z.object({
  delta: z.number().int().min(-10000).max(10000).refine((value) => value !== 0),
  reason: z.string().trim().min(3).max(500),
});

export const adminSubscriptionCancelSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

export const subscriptionPlansQuerySchema = z.object({ branchId: uuid.optional() });

export const createSubscriptionPlanSchema = z.object({
  name: z.string().trim().min(1).max(255),
  description: z.string().trim().max(2000).optional(),
  pricePesewas: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  loadsIncluded: z.number().int().min(1).max(10000),
  validityDays: z.number().int().min(1).max(3650),
  applicableBranches: z.array(uuid).max(100).optional(),
  applicableServiceTypes: z.array(z.string().trim().min(1).max(64)).max(50).optional(),
  sortOrder: z.number().int().min(-100000).max(100000).optional(),
  isActive: z.boolean().optional(),
  template: z.string().trim().max(64).optional(),
  headline: z.string().trim().max(255).optional(),
});

export const updateSubscriptionPlanSchema = createSubscriptionPlanSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  "At least one field must be provided"
);

export const buySubscriptionSchema = z.object({
  planId: uuid,
  purchaseBranchId: uuid.optional(),
});

export const guestBuySubscriptionSchema = z.object({
  planId: uuid,
  customerName: z.string().trim().min(2).max(255),
  phoneNumber: z.string().trim().min(7).max(20),
  email: z.string().trim().email().max(255).optional(),
  purchaseBranchId: uuid.optional(),
});

export const verifySubscriptionPurchaseSchema = z.object({
  reference: z.string().trim().min(8).max(128).startsWith("SUB-"),
});

export const subscriptionPurchaseStatusSchema = z.object({
  reference: z.string(),
  paymentStatus: z.enum(["pending", "success", "failed", "abandoned", "ongoing", "unknown"]),
  subscriptionStatus: z.enum(["pending_payment", "active", "cancelled"]).nullable(),
  subscriptionId: uuid.nullable(),
});

export const promoImageSchema = z.object({
  id: uuid,
  title: z.string(),
  imageUrl: z.string(),
  isActive: z.boolean(),
  sortOrder: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const promoImageCreateSchema = z.object({
  title: z.string().trim().min(1).max(255),
  imageUrl: z.string().trim().min(1).max(8_000_000),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(-100000).max(100000).optional(),
});

export const promoImageUpdateSchema = promoImageCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  "At least one field must be provided"
);

export const promoImageReorderSchema = z.object({
  ids: z.array(uuid).min(1).max(500),
});

export const buySubscriptionResponseSchema = z.object({
  subscriptionId: uuid,
  reference: z.string().startsWith("SUB-"),
  amountPesewas: z.union([z.number().int().nonnegative(), z.string().regex(/^\d+$/)]),
  email: z.string().nullable(),
  planName: z.string(),
});

export const loyaltyRedemptionSchema = z.object({
  orderId: uuid,
  pointsToRedeem: z.number().int().min(10).max(1000000).multipleOf(10),
});

export const loyaltyRedemptionResponseSchema = z.object({
  orderId: uuid,
  pointsRedeemed: z.number(),
  pointsRemaining: z.number(),
  discountPesewas: z.union([z.number(), z.string()]),
  amountDuePesewas: z.union([z.number(), z.string()]),
});

export const stationSubscriptionLookupSchema = z.object({ query: z.string().trim().min(1).max(100) });

export const sendSubscriptionOtpSchema = z.object({
  subscriptionId: uuid,
  attendantId: uuid,
  pin: z.string().min(4).max(32),
});

export const sendSubscriptionOtpResponseSchema = z.object({
  success: z.boolean(),
  otpId: uuid,
  expiresAt: z.string(),
  maskedPhone: z.string(),
});

export const redeemSubscriptionSchema = z.object({
  subscriptionId: uuid,
  orderId: uuid,
  otp: z.string().regex(/^\d{4}$/, "OTP must be 4 digits"),
  attendantId: uuid,
  pin: z.string().min(4).max(32),
});

export const redeemSubscriptionResponseSchema = z.object({
  orderNumber: z.string(),
  tokensUsed: z.number(),
  loadsRemaining: z.number(),
  customerName: z.string(),
  phoneNumber: z.string(),
  planName: z.string(),
});

export const subscriptionSuccessSchema = z.object({ success: z.boolean() });

export type CreateSubscriptionPlanInput = z.infer<typeof createSubscriptionPlanSchema>;
export type UpdateSubscriptionPlanInput = z.infer<typeof updateSubscriptionPlanSchema>;
export type ListSubscriptionsQuery = z.infer<typeof paginationQuerySchema>;
