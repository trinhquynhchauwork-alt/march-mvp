export const SKILL_GROUPS = {
  QUANTITATIVE: {
    keywords: ["math", "mathematics", "statistics", "calculus", "linear algebra", "probability",
               "toán", "thống kê", "xác suất", "giải tích", "đại số", "econometrics",
               "kinh tế lượng", "data analysis", "phân tích dữ liệu"],
  },
  PROGRAMMING: {
    keywords: ["programming", "python", "java", "sql", "c++", "javascript", "typescript",
               "software", "computer science", "coding", "developer", "machine learning",
               "lập trình", "tin học", "khoa học máy tính", "phần mềm", "data engineering"],
  },
  BUSINESS: {
    keywords: ["management", "marketing", "finance", "accounting", "business", "entrepreneurship",
               "strategy", "operations", "sales", "hr", "human resources",
               "kinh doanh", "quản trị", "thương mại", "kế toán", "quản lý", "tài chính doanh nghiệp"],
  },
  ECONOMICS: {
    keywords: ["economics", "microeconomics", "macroeconomics", "econometrics", "economic policy",
               "kinh tế học", "kinh tế vi mô", "kinh tế vĩ mô", "chính sách kinh tế"],
  },
  ENGINEERING: {
    keywords: ["engineering", "mechanical", "electrical", "civil", "industrial", "chemical",
               "aerospace", "manufacturing", "kỹ thuật", "công nghệ", "cơ khí", "điện", "xây dựng"],
  },
  SOCIAL_HUMANITIES: {
    keywords: ["law", "political", "sociology", "psychology", "literature", "linguistics",
               "history", "philosophy", "international relations", "communication",
               "luật", "xã hội học", "tâm lý", "ngôn ngữ học", "văn học", "quan hệ quốc tế"],
  },
  HEALTH: {
    keywords: ["medicine", "nursing", "pharmacy", "public health", "clinical", "biomedical",
               "healthcare", "y khoa", "dược", "sức khỏe", "điều dưỡng", "y tế công cộng"],
  },
  CREATIVE: {
    keywords: ["design", "art", "architecture", "media", "film", "photography", "animation",
               "ux", "ui", "graphic", "thiết kế", "nghệ thuật", "kiến trúc", "truyền thông"],
  },
} as const;

export type SkillGroup = keyof typeof SKILL_GROUPS;

export interface TargetRequirement {
  required: SkillGroup[];
  helpful: SkillGroup[];
  notes: string;
}

// Maps app field names (from COMMON_FIELDS in types.ts) to requirements
export const TARGET_REQUIREMENTS: Record<string, TargetRequirement> = {
  "AI / Data Science": {
    required: ["QUANTITATIVE", "PROGRAMMING"],
    helpful: ["BUSINESS", "ECONOMICS"],
    notes: "Thiếu quant/programming → cần bổ sung Statistics, Python, SQL (3–6 tháng)",
  },
  "Business Administration / Management": {
    required: ["BUSINESS"],
    helpful: ["QUANTITATIVE", "ECONOMICS", "ENGINEERING"],
    notes: "MBA/MiM welcome đa dạng background. Work experience quan trọng hơn major match.",
  },
  "Computer Science / Information Technology": {
    required: ["PROGRAMMING", "QUANTITATIVE"],
    helpful: [],
    notes: "Consecutive program — cần CS/IT bachelor hoặc rất gần.",
  },
  "Engineering": {
    required: ["ENGINEERING", "QUANTITATIVE"],
    helpful: ["PROGRAMMING"],
    notes: "Consecutive — cần engineering bachelor cùng hoặc liên quan.",
  },
  "Electrical / Electronics Engineering": {
    required: ["ENGINEERING", "QUANTITATIVE"],
    helpful: ["PROGRAMMING"],
    notes: "Cần EE/ECE background. Consecutive program.",
  },
  "Finance / Banking": {
    required: ["QUANTITATIVE", "BUSINESS"],
    helpful: ["PROGRAMMING", "ECONOMICS"],
    notes: "MSc Finance cần nền quant mạnh. CFA/GMAT là bonus lớn.",
  },
  "Medicine / Pharmacy": {
    required: ["HEALTH"],
    helpful: ["QUANTITATIVE"],
    notes: "Yêu cầu background y/dược. Không có thì gần như không apply được.",
  },
  "Biology / Health Sciences": {
    required: ["HEALTH"],
    helpful: ["QUANTITATIVE", "SOCIAL_HUMANITIES"],
    notes: "Non-health background có thể apply MPH nếu có relevant experience.",
  },
  "Architecture / Design": {
    required: ["CREATIVE"],
    helpful: ["ENGINEERING"],
    notes: "Portfolio là yếu tố quan trọng nhất bên cạnh background ngành.",
  },
  "Media / Marketing": {
    required: ["BUSINESS"],
    helpful: ["QUANTITATIVE", "CREATIVE"],
    notes: "Analytics-heavy programs cần quant. Brand/strategy programs linh hoạt hơn.",
  },
  "Logistics / Supply Chain Management": {
    required: ["BUSINESS"],
    helpful: ["ENGINEERING", "QUANTITATIVE"],
    notes: "Interdisciplinary — business + engineering background lý tưởng.",
  },
  "Social Sciences": {
    required: ["SOCIAL_HUMANITIES"],
    helpful: ["ECONOMICS"],
    notes: "Linh hoạt background. Kinh nghiệm NGO/government là bonus.",
  },
  "Law": {
    required: ["SOCIAL_HUMANITIES"],
    helpful: [],
    notes: "LL.M. yêu cầu law degree. Không có thì không apply được.",
  },
  "Natural Sciences": {
    required: ["QUANTITATIVE"],
    helpful: ["ENGINEERING", "PROGRAMMING"],
    notes: "Phụ thuộc ngành cụ thể (physics, chemistry, biology).",
  },
  "Education": {
    required: ["SOCIAL_HUMANITIES"],
    helpful: [],
    notes: "Rất linh hoạt background. Teaching experience là bonus lớn.",
  },
  "Agriculture / Environmental Science": {
    required: ["HEALTH"],
    helpful: ["QUANTITATIVE", "ENGINEERING"],
    notes: "Cần natural science background.",
  },
};

/** Detect which skill groups the applicant has, given extracted CV data */
export function detectSkillGroups(
  education: Array<{ major?: string }>,
  skills: string[],
  experience: Array<{ role?: string; company?: string }>,
): Map<SkillGroup, "full" | "partial"> {
  const text = [
    ...education.map(e => e.major ?? ""),
    ...skills,
    ...experience.map(e => `${e.role ?? ""} ${e.company ?? ""}`),
  ].join(" ").toLowerCase();

  const result = new Map<SkillGroup, "full" | "partial">();

  for (const [group, { keywords }] of Object.entries(SKILL_GROUPS) as [SkillGroup, { keywords: readonly string[] }][]) {
    const matches = keywords.filter(k => text.includes(k.toLowerCase()));
    if (matches.length >= 2) result.set(group, "full");
    else if (matches.length === 1) result.set(group, "partial");
  }

  return result;
}

export interface ProgramFitResult {
  level: "strong" | "good" | "moderate" | "weak";
  keyFactors: string[];
  suggestion?: string;
}

/** Score Program Fit dimension */
export function scoreProgramFit(
  detectedGroups: Map<SkillGroup, "full" | "partial">,
  targetField: string,
): ProgramFitResult {
  const req = TARGET_REQUIREMENTS[targetField];
  if (!req) {
    return {
      level: "moderate",
      keyFactors: [`Ngành "${targetField}" — cần đánh giá thêm`],
    };
  }

  const requiredFull   = req.required.filter(g => detectedGroups.get(g) === "full");
  const requiredMissed = req.required.filter(g => !detectedGroups.has(g));
  const helpfulMet     = req.helpful.filter(g => detectedGroups.has(g));

  const keyFactors: string[] = [];
  if (requiredFull.length > 0)   keyFactors.push(`Background phù hợp: ${requiredFull.join(", ")}`);
  if (requiredMissed.length > 0) keyFactors.push(`Còn thiếu: ${requiredMissed.join(", ")}`);
  if (helpfulMet.length > 0)     keyFactors.push(`Bonus: có ${helpfulMet.join(", ")}`);

  if (requiredMissed.length === 0) {
    return { level: "strong", keyFactors };
  } else if (requiredFull.length >= 1 && helpfulMet.length >= 1) {
    return { level: "good", keyFactors };
  } else if (requiredMissed.length === 1) {
    return { level: "moderate", keyFactors, suggestion: req.notes };
  } else {
    return { level: "weak", keyFactors, suggestion: req.notes };
  }
}
