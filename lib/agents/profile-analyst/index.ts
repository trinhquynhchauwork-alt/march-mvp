import Groq from "groq-sdk";
import { StudentProfile } from "@/lib/types";
import {
  ExtractedProfileSchema,
  ExtractedProfile,
  FinalAnalysis,
  ProfileAssessment,
  InsightRule,
  DimensionScore,
} from "@/lib/agents/types";
import { buildExtractPrompt } from "./prompts/extract";
import { buildExplainPrompt, buildSlimExplainPrompt } from "./prompts/explain";
import { scoreProfile } from "./scoring";

const MODELS = [
  "llama-3.3-70b-versatile",
  "llama-3.1-70b-versatile",
  "llama-3.1-8b-instant",
] as const;

interface ExplainOutput {
  dimensionExplanations: Record<string, string>;
  insightExplanations: Record<string, string>;
}

const FALLBACK_COUNTRY_FIT: FinalAnalysis["countryFit"] = [
  { country: "Đức", fitLevel: "good_fit", keyAdvantages: [], keyGaps: [] },
];

export class ProfileAnalystAgent {
  private groq: Groq;

  constructor() {
    this.groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }

  // ── Public: full pipeline ─────────────────────────────────────────────────
  async analyze(cvText: string, profile: StudentProfile): Promise<FinalAnalysis> {
    // Step 1: LLM — extract CV → structured JSON
    const extracted = await this.extractProfile(cvText, profile);

    // Step 2: CODE — deterministic scoring (no LLM)
    const assessment = scoreProfile(extracted, profile);

    // Brief pause so rate-limit window resets before the explain call
    await new Promise(r => setTimeout(r, 2500));

    // Step 3: LLM — write explanations for scores (pass extracted for richer context)
    const explanations = await this.generateExplanations(assessment, profile, extracted);

    // Step 4: Merge
    return this.mergeResults(assessment, explanations);
  }

  // ── Step 1: Extract ───────────────────────────────────────────────────────
  private async extractProfile(
    cvText: string,
    profile: StudentProfile,
    retries = 1,
  ): Promise<ExtractedProfile> {
    const prompt = buildExtractPrompt(cvText || "(No CV provided — use form data only)", profile);

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const raw = await this.callLLM(prompt, 2000);
        const json = this.extractJSON(raw);
        const parsed = JSON.parse(json);
        const result = ExtractedProfileSchema.safeParse(this.nullToUndefined(parsed));

        if (result.success) return result.data;

        // Zod failed but JSON was valid — try one more time then use partial data
        console.warn("[ProfileAnalyst] extract Zod warn:", result.error.issues[0]?.message, "at", result.error.issues[0]?.path?.join("."));

        if (attempt === retries) {
          // Last resort: force-parse with Zod stripping unknown keys
          try { return ExtractedProfileSchema.parse(this.nullToUndefined(parsed)); }
          catch { return this.buildFallbackExtract(profile); }
        }
      } catch (err) {
        console.error("[ProfileAnalyst] extract attempt", attempt, "error:", (err as Error).message);
        if (attempt === retries) return this.buildFallbackExtract(profile);
      }
    }
    return this.buildFallbackExtract(profile);
  }

  // ── Step 3: Explain ───────────────────────────────────────────────────────
  private async generateExplanations(
    assessment: ProfileAssessment,
    profile: StudentProfile,
    extracted: ExtractedProfile,
  ): Promise<ExplainOutput> {
    const fallback: ExplainOutput = { dimensionExplanations: {}, insightExplanations: {} };

    const tryParse = (raw: string): ExplainOutput | null => {
      try {
        const json = this.extractJSON(raw);
        const parsed = JSON.parse(json) as ExplainOutput;
        const dimKeys = Object.keys(parsed.dimensionExplanations ?? {}).length;
        return dimKeys >= 1 ? parsed : null;
      } catch { return null; }
    };

    // ── Attempt A: full prompt with 70B models ───────────────────────────────
    const fullPrompt = buildExplainPrompt(assessment, profile, extracted);
    for (const model of ["llama-3.3-70b-versatile", "llama-3.1-70b-versatile"] as const) {
      try {
        const messages: { role: "system" | "user"; content: string }[] = [
          { role: "system", content: fullPrompt.split("PROFILE:")[0].trim() },
          { role: "user",   content: "PROFILE:" + fullPrompt.split("PROFILE:").slice(1).join("PROFILE:") },
        ];
        const res = await this.groq.chat.completions.create({
          model, messages, max_tokens: 4000, temperature: 0.1,
        });
        const text = res.choices[0]?.message?.content ?? "";
        const parsed = text.trim() ? tryParse(text) : null;
        if (parsed) return parsed;
        console.warn(`[ProfileAnalyst] explain ${model}: output invalid`);
      } catch (err: unknown) {
        const msg = (err as Error).message ?? "";
        console.warn(`[ProfileAnalyst] explain ${model} failed:`, msg.slice(0, 120));
        const isRateLimit = msg.includes("rate_limit") || msg.includes("429");
        if (isRateLimit) await new Promise(r => setTimeout(r, 3000));
      }
    }

    // ── Attempt B: slim prompt with 8B model (fits token limit) ─────────────
    console.warn("[ProfileAnalyst] falling back to slim explain prompt with 8B model");
    const slimPrompt = buildSlimExplainPrompt(assessment, profile, extracted);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await this.groq.chat.completions.create({
          model: "llama-3.1-8b-instant",
          messages: [
            { role: "system", content: "You are a study-abroad advisor. Return only valid JSON, no markdown." },
            { role: "user",   content: slimPrompt },
          ],
          max_tokens: 2500,
          temperature: 0.1,
        });
        const text = res.choices[0]?.message?.content ?? "";
        const parsed = text.trim() ? tryParse(text) : null;
        if (parsed) return parsed;
        console.warn("[ProfileAnalyst] slim explain attempt", attempt, "output invalid");
      } catch (err: unknown) {
        const msg = (err as Error).message ?? "";
        console.warn("[ProfileAnalyst] slim explain attempt", attempt, "error:", msg.slice(0, 120));
        const isRateLimit = msg.includes("rate_limit") || msg.includes("429");
        if (isRateLimit) await new Promise(r => setTimeout(r, 2000));
      }
    }

    return fallback; // graceful fallback — scores still shown, just without explanations
  }

  // ── Step 4: Merge ─────────────────────────────────────────────────────────
  private mergeResults(assessment: ProfileAssessment, explanations: ExplainOutput): FinalAnalysis {
    const dimensions: DimensionScore[] = assessment.dimensions.map(d => ({
      ...d,
      explanation: explanations.dimensionExplanations[d.dimension] ?? "",
    }));

    const insights: InsightRule[] = assessment.insights.map(i => ({
      ...i,
      explanation: explanations.insightExplanations[i.id] ?? i.title,
    }));

    return {
      dimensions,
      readiness: assessment.readiness,
      insights,
      missingInfo: assessment.missingInfo,
      countryFit: FALLBACK_COUNTRY_FIT,
    };
  }

  // ── LLM caller with model failover ────────────────────────────────────────
  async callLLM(prompt: string, maxTokens: number): Promise<string> {
    for (const model of MODELS) {
      try {
        // For explain prompts (large): put rules in system, data in user
        const isExplainPrompt = prompt.includes("dimensionExplanations");
        const messages: { role: "system" | "user"; content: string }[] = isExplainPrompt
          ? [
              { role: "system", content: prompt.split("PROFILE:")[0].trim() },
              { role: "user",   content: "PROFILE:" + prompt.split("PROFILE:").slice(1).join("PROFILE:") },
            ]
          : [
              { role: "system", content: "You are a precise data extraction assistant. Return only valid JSON — no markdown, no extra text." },
              { role: "user",   content: prompt },
            ];

        const res = await this.groq.chat.completions.create({
          model,
          messages,
          max_tokens: maxTokens,
          temperature: 0.1,
        });
        const text = res.choices[0]?.message?.content ?? "";
        if (text.trim()) return text;
      } catch (err: unknown) {
        const msg = (err as Error).message ?? "";
        console.warn(`[ProfileAnalyst] ${model} failed:`, msg.slice(0, 120));
        const isRateLimit = msg.includes("rate_limit") || msg.includes("429");
        const isTooLarge  = msg.includes("413") || msg.includes("too large");
        const isDead      = msg.includes("decommissioned") || msg.includes("deprecated");
        // Skip to next model immediately for permanent errors; brief wait for rate limit
        if (isRateLimit) await new Promise(r => setTimeout(r, 1500));
        if (isDead || isTooLarge) continue; // skip this model, try next
        if (model === MODELS[MODELS.length - 1]) throw err;
      }
    }
    throw new Error("All models failed");
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  private extractJSON(text: string): string {
    const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenceMatch) return fenceMatch[1].trim();
    const start = text.indexOf("{");
    const end   = text.lastIndexOf("}");
    if (start !== -1 && end !== -1) return text.slice(start, end + 1);
    return text.trim();
  }

  private nullToUndefined(obj: unknown): unknown {
    if (obj === null) return undefined;
    if (Array.isArray(obj)) return obj.map(v => this.nullToUndefined(v));
    if (typeof obj === "object" && obj !== null)
      return Object.fromEntries(Object.entries(obj as Record<string, unknown>).map(([k, v]) => [k, this.nullToUndefined(v)]));
    return obj;
  }

  private buildFallbackExtract(profile: StudentProfile): ExtractedProfile {
    return {
      personal: {},
      education: [{ institution: "Chưa rõ", gpa: profile.gpa, gpaScale: profile.gpaScale, isInternational: false, honors: [] }],
      experience: [],
      skills: [],
      languages: [{ language: "English", level: profile.englishProficiency ?? "unknown", score: profile.englishScore ?? undefined }],
      research: { hasResearch: false, publications: [], researchExperience: [] },
      internationalExposure: [],
      leadership: [],
      extracurricular: [],
    };
  }
}
