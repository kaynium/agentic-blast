import { z } from "zod";

export const LeadSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  name: z.string().min(1),
  company: z.string().optional(),
  url: z.string().url().optional(),
  notes: z.string().optional(),
});
export type Lead = z.infer<typeof LeadSchema>;

export const LeadsFileSchema = z.object({
  leads: z.array(LeadSchema).min(1),
});
export type LeadsFile = z.infer<typeof LeadsFileSchema>;

export const ToneSchema = z.enum(["builder", "founder", "engineer"]);
export type Tone = z.infer<typeof ToneSchema>;

export const CampaignSchema = z.object({
  name: z.string().min(1),
  subjectTemplate: z.string().min(1),
  bodyTemplate: z.string().min(1),
  tone: ToneSchema.default("builder"),
  unsubscribeUrl: z.string().url().optional(),
});
export type Campaign = z.infer<typeof CampaignSchema>;

export const BlastConfigSchema = z.object({
  campaign: CampaignSchema,
  rateLimitPerMinute: z.number().int().positive().default(30),
  artifactDir: z.string().default(".blast"),
  research: z
    .object({
      timeoutMs: z.number().int().positive().default(30_000),
      maxChars: z.number().int().positive().default(8_000),
    })
    .default({}),
});
export type BlastConfig = z.infer<typeof BlastConfigSchema>;

export const ResearchResultSchema = z.object({
  leadId: z.string(),
  url: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  headings: z.array(z.string()).default([]),
  excerpt: z.string().optional(),
  company: z.string().optional(),
  product: z.string().optional(),
  painPoints: z.array(z.string()).default([]),
  hooks: z.array(z.string()).default([]),
  researchedAt: z.string(),
  source: z.enum(["browser", "fallback"]).default("browser"),
});
export type ResearchResult = z.infer<typeof ResearchResultSchema>;

export const DraftSchema = z.object({
  leadId: z.string(),
  to: z.string().email(),
  name: z.string(),
  subject: z.string(),
  html: z.string(),
  text: z.string(),
  tone: ToneSchema,
  createdAt: z.string(),
});
export type Draft = z.infer<typeof DraftSchema>;

export const SendRecordSchema = z.object({
  leadId: z.string(),
  to: z.string().email(),
  subject: z.string(),
  status: z.enum(["sent", "dry-run", "skipped", "failed"]),
  providerId: z.string().optional(),
  error: z.string().optional(),
  at: z.string(),
});
export type SendRecord = z.infer<typeof SendRecordSchema>;

export type PipelineStep = "research" | "draft" | "send";
