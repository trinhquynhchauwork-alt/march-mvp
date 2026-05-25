import { z } from "zod";

// ── Step 1 output: CV → Extracted Profile ──────────────────────────────────
export const ExtractedProfileSchema = z.object({
  personal: z.object({
    name: z.string().optional(),
    nationality: z.string().optional(),
    currentCity: z.string().optional(),
  }).default({}),
  education: z.array(z.object({
    institution: z.string().catch("?"),
    degree: z.string().optional(),
    major: z.string().optional(),
    gpa: z.string().optional(),
    gpaScale: z.string().optional(),
    startYear: z.string().optional(),
    endYear: z.string().optional(),
    country: z.string().optional(),
    isInternational: z.boolean().default(false),
    honors: z.array(z.string()).default([]),
    notes: z.string().optional(),
  })).default([]),
  experience: z.array(z.object({
    company: z.string().catch("?"),
    role: z.string().catch("?"),
    duration: z.string().optional(),
    durationMonths: z.number().optional(),
    isInternational: z.boolean().default(false),
    isRelevantToTarget: z.boolean().default(false),
    highlights: z.array(z.string()).default([]),
  })).default([]),
  skills: z.array(z.string()).default([]),
  languages: z.array(z.object({
    language: z.string().catch("?"),
    level: z.string().catch("unknown"),
    score: z.string().optional(),
  })).default([]),
  research: z.object({
    hasResearch: z.boolean().default(false),
    publications: z.array(z.object({
      title: z.string().optional(),
      type: z.enum(["journal", "conference", "thesis", "other"]).catch("other"),
      role: z.enum(["first_author", "co_author", "contributor"]).catch("contributor"),
      year: z.string().optional(),
    })).default([]),
    researchExperience: z.array(z.object({
      topic: z.string().optional(),
      role: z.string().catch("contributor"),
      duration: z.string().optional(),
    })).default([]),
  }).default({ hasResearch: false, publications: [], researchExperience: [] }),
  internationalExposure: z.array(z.object({
    type: z.enum(["study", "work", "volunteer", "conference", "exchange", "other"]).catch("other"),
    country: z.string().catch("?"),
    duration: z.string().optional(),
    year: z.string().optional(),
  })).default([]),
  leadership: z.array(z.object({
    role: z.string().catch("?"),
    organization: z.string().catch("?"),
    scope: z.enum(["university", "national", "international"]).catch("university"),
    year: z.string().optional(),
  })).default([]),
  extracurricular: z.array(z.object({
    activity: z.string().catch("?"),
    role: z.string().optional(),
    achievement: z.string().optional(),
  })).default([]),
});

export type ExtractedProfile = z.infer<typeof ExtractedProfileSchema>;

// ── Dimension score ─────────────────────────────────────────────────────────
export const DimensionLevelSchema = z.enum(["strong", "good", "moderate", "weak", "unknown"]);
export type DimensionLevel = z.infer<typeof DimensionLevelSchema>;

export const DimensionScoreSchema = z.object({
  dimension: z.string(),
  label: z.string(),
  level: DimensionLevelSchema,
  displayLabel: z.string(),
  score: z.number().min(0).max(100),  // used for bar width only — not shown as number
  keyFactors: z.array(z.string()),
  explanation: z.string().default(""),
});
export type DimensionScore = z.infer<typeof DimensionScoreSchema>;

// ── Readiness item ──────────────────────────────────────────────────────────
export const ReadinessStatusSchema = z.enum(["ready", "needs_work", "at_risk"]);
export type ReadinessStatus = z.infer<typeof ReadinessStatusSchema>;

export const ReadinessItemSchema = z.object({
  area: z.string(),
  status: ReadinessStatusSchema,
  label: z.string(),
  detail: z.string(),
  actionRequired: z.string().nullable(),
  timeEstimate: z.string().nullable(),
});
export type ReadinessItem = z.infer<typeof ReadinessItemSchema>;

// ── Insight rule ────────────────────────────────────────────────────────────
export const InsightRuleSchema = z.object({
  id: z.string(),
  type: z.enum(["advantage", "risk", "opportunity", "warning"]),
  icon: z.string(),
  title: z.string(),
  explanation: z.string().default(""),
  relatedDimensions: z.array(z.string()),
});
export type InsightRule = z.infer<typeof InsightRuleSchema>;

// ── Country fit ─────────────────────────────────────────────────────────────
export const CountryFitLevelSchema = z.enum(["strong_fit", "good_fit", "moderate_fit", "weak_fit"]);
export type CountryFitLevel = z.infer<typeof CountryFitLevelSchema>;

// ── Final analysis — returned to client ─────────────────────────────────────
export const FinalAnalysisSchema = z.object({
  dimensions: z.array(DimensionScoreSchema),
  readiness: z.array(ReadinessItemSchema),
  insights: z.array(InsightRuleSchema),
  missingInfo: z.array(z.string()),
  countryFit: z.array(z.object({
    country: z.string(),
    fitLevel: CountryFitLevelSchema,
    keyAdvantages: z.array(z.string()),
    keyGaps: z.array(z.string()),
  })),
});
export type FinalAnalysis = z.infer<typeof FinalAnalysisSchema>;

// ── Internal: intermediate result from scoring step ─────────────────────────
export interface ProfileAssessment {
  dimensions: DimensionScore[];
  readiness: ReadinessItem[];
  insights: InsightRule[];
  missingInfo: string[];
}
