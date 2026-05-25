import { StudentProfile } from "@/lib/types";
import { ExtractedProfile, DimensionScore, DimensionLevel, ReadinessItem, InsightRule, ProfileAssessment } from "@/lib/agents/types";
import { detectSkillGroups, scoreProgramFit, TARGET_REQUIREMENTS } from "./skill-groups";

// ── Experience domain detector ───────────────────────────────────────────────
function detectExpDomain(role: string, company: string): string {
  const t = `${role} ${company}`.toLowerCase();
  if (/product manager|product owner|\bpm\b|product lead/.test(t))          return "Product";
  if (/data|analytics|bi |business intelligence|tableau|power bi|sql/.test(t)) return "Data/Analytics";
  if (/software|developer|engineer|backend|frontend|fullstack|devops/.test(t)) return "Software/Tech";
  if (/marketing|brand|content|growth|seo|social media|digital/.test(t))    return "Marketing";
  if (/logistics|supply chain|procurement|warehouse|shipping|freight/.test(t)) return "Logistics/SCM";
  if (/finance|accounting|audit|tax|treasury|investment|banking|fund/.test(t)) return "Finance";
  if (/sales|business development|\bbd\b|b2b|account/.test(t))              return "Sales/BD";
  if (/research|analyst|consulting|strategy|advisory/.test(t))              return "Research/Consulting";
  if (/hr|human resource|recruitment|talent|people/.test(t))                return "HR";
  if (/operations|process|project manager|pmo/.test(t))                     return "Operations";
  if (/economics|econom/.test(t))                                            return "Economics";
  return "Business (general)";
}

// ── Display helpers ──────────────────────────────────────────────────────────
const LEVEL_DISPLAY: Record<DimensionLevel, string> = {
  strong:  "Xuất sắc",
  good:    "Tốt",
  moderate:"Đạt yêu cầu",
  weak:    "Cần cải thiện",
  unknown: "Chưa đánh giá",
};
const LEVEL_SCORE: Record<DimensionLevel, number> = {
  strong: 90, good: 72, moderate: 50, weak: 25, unknown: 0,
};

function makeDim(
  dimension: string,
  label: string,
  level: DimensionLevel,
  keyFactors: string[],
): DimensionScore {
  return { dimension, label, level, displayLabel: LEVEL_DISPLAY[level], score: LEVEL_SCORE[level], keyFactors, explanation: "" };
}

// ── 1. Academic — Bavarian formula ───────────────────────────────────────────
function scoreAcademic(profile: StudentProfile, extracted: ExtractedProfile, missingInfo: string[]): DimensionScore {
  // Merge: prefer form data, fallback to CV-extracted GPA
  let rawGpa   = profile.gpa   || extracted.education[0]?.gpa?.toString()   || "";
  let rawScale = profile.gpaScale || extracted.education[0]?.gpaScale?.toString() || "";

  // Handle "other" scale: form puts combined "4.9/5.0" into the gpa field
  if (rawScale === "other" || isNaN(parseFloat(rawScale))) {
    const slash = rawGpa.indexOf("/");
    if (slash !== -1) {
      rawScale = rawGpa.slice(slash + 1).trim();
      rawGpa   = rawGpa.slice(0, slash).trim();
    }
  }

  const gpa      = parseFloat(rawGpa);
  const gpaScale = parseFloat(rawScale);
  const keyFactors: string[] = [];

  if (isNaN(gpa) || isNaN(gpaScale) || gpaScale <= 0) {
    missingInfo.push("GPA và thang điểm");
    return makeDim("academic", "Học vấn", "unknown", ["Chưa cung cấp GPA"]);
  }

  // GPA_min: minimum passing grade for the scale
  let gpaMin: number;
  if (gpaScale <= 4.0)      gpaMin = 2.0;
  else if (gpaScale <= 5.0) gpaMin = 2.0;
  else if (gpaScale <= 10)  gpaMin = 5.0;
  else                      gpaMin = 50;

  const range = gpaScale - gpaMin;
  if (range <= 0) {
    missingInfo.push("Thang điểm GPA hợp lệ");
    return makeDim("academic", "Học vấn", "unknown", ["Thang điểm không hợp lệ"]);
  }

  // Bavarian formula: lower is better (like German grades 1.0 = best, 4.0 = fail)
  let germanGrade = 1 + 3 * (gpaScale - gpa) / range;
  germanGrade = Math.max(1.0, Math.min(4.0, germanGrade));

  keyFactors.push(`GPA ${gpa}/${gpaScale} → German Grade ${germanGrade.toFixed(2)}`);
  if (!profile.gpa && extracted.education[0]?.gpa) keyFactors.push("(GPA lấy từ CV)");

  // Bonuses
  const hasHonors = extracted.education.some(e => e.honors?.length > 0);
  const multiDegree = extracted.education.filter(e => e.degree).length >= 2;
  if (hasHonors)   { germanGrade -= 0.1; keyFactors.push("Honors / giải thưởng học thuật"); }
  if (multiDegree) { germanGrade -= 0.05; keyFactors.push("Nhiều bằng cấp"); }

  let level: DimensionLevel;
  if      (germanGrade <= 1.5) { level = "strong";   keyFactors.push("Top trường (TUM, LMU) đều có thể apply"); }
  else if (germanGrade <= 2.5) { level = "good";     keyFactors.push("Đủ điều kiện hầu hết các trường"); }
  else if (germanGrade <= 3.0) { level = "moderate"; keyFactors.push("Giới hạn lựa chọn — cần SOP mạnh"); }
  else                         { level = "weak";     keyFactors.push("Rủi ro bị loại ở trường yêu cầu cao"); }

  return makeDim("academic", "Học vấn", level, keyFactors);
}

// ── 2. Language ──────────────────────────────────────────────────────────────
function scoreLanguage(profile: StudentProfile, missingInfo: string[]): DimensionScore {
  const { englishProficiency, englishScore, englishTestDate } = profile;
  const keyFactors: string[] = [];

  if (!englishProficiency || englishProficiency === "none" || englishProficiency === "") {
    missingInfo.push("Chứng chỉ tiếng Anh (IELTS/TOEFL)");
    return makeDim("language", "Tiếng Anh", "unknown", ["Chưa có chứng chỉ tiếng Anh"]);
  }

  // Convert to IELTS equivalent
  let ielts: number | null = null;
  const scoreNum = parseFloat(englishScore ?? "");

  if (englishProficiency === "ielts" && !isNaN(scoreNum)) {
    ielts = scoreNum;
    keyFactors.push(`IELTS ${scoreNum}`);
  } else if (englishProficiency === "toefl" && !isNaN(scoreNum)) {
    ielts = scoreNum >= 100 ? 7.0 : scoreNum >= 95 ? 7.0 : scoreNum >= 88 ? 6.5
           : scoreNum >= 80 ? 6.0 : scoreNum >= 72 ? 5.5 : 5.0;
    keyFactors.push(`TOEFL ${scoreNum} (≈ IELTS ${ielts})`);
  } else if (englishScore) {
    keyFactors.push(`${englishProficiency.toUpperCase()} ${englishScore}`);
  }

  // Check expiry (>22 months old)
  let expired = false;
  if (englishTestDate) {
    const parts = englishTestDate.split("/");
    const m = parseInt(parts[0]), y = parseInt(parts[1]);
    if (m && y) {
      const now = new Date();
      const months = (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m);
      if (months > 22) { expired = true; keyFactors.push("⚠️ Chứng chỉ có thể đã hết hạn (>22 tháng)"); }
    }
  }

  // Benchmark: Đức 6.5 (most strict)
  const benchmark = 6.5;

  if (ielts === null) {
    return makeDim("language", "Tiếng Anh", "moderate", [...keyFactors, "Không đủ thông tin để đánh giá chính xác"]);
  }

  const levels: DimensionLevel[] = ["strong", "good", "moderate", "weak"];
  let level: DimensionLevel;
  if      (ielts >= benchmark + 0.5) { level = "strong";   keyFactors.push("Vượt yêu cầu tối thiểu"); }
  else if (ielts >= benchmark)       { level = "good";     keyFactors.push("Đạt yêu cầu"); }
  else if (ielts >= benchmark - 0.5) { level = "moderate"; keyFactors.push("Gần đạt — cần nâng nhẹ"); }
  else                               { level = "weak";     keyFactors.push("Dưới yêu cầu tối thiểu 6.5"); }

  // Downgrade one level if expired
  if (expired) {
    const idx = levels.indexOf(level);
    if (idx < levels.length - 1) level = levels[idx + 1];
  }

  return makeDim("language", "Tiếng Anh", level, keyFactors);
}

// ── 3. Experience ─────────────────────────────────────────────────────────────
function scoreExperience(profile: StudentProfile, extracted: ExtractedProfile): DimensionScore {
  const keyFactors: string[] = [];
  const exps = extracted.experience;

  if (profile.targetDegree === "bachelor") {
    keyFactors.push("Bachelor: kinh nghiệm làm việc ít ảnh hưởng đến admission");
    return makeDim("experience", "Kinh nghiệm", "moderate", keyFactors);
  }

  if (exps.length === 0) {
    keyFactors.push("Chưa có kinh nghiệm làm việc");
    return makeDim("experience", "Kinh nghiệm", "moderate", keyFactors);
  }

  let totalMonths = exps.reduce((s, e) => s + (e.durationMonths ?? 0), 0);
  if (totalMonths === 0) totalMonths = exps.length * 6; // rough estimate

  // ── List từng vị trí thật ────────────────────────────────────────────────
  exps.slice(0, 5).forEach(e => {
    const months = e.durationMonths ? `${e.durationMonths}th` : "?th";
    const intl   = e.isInternational ? " [intl]" : "";
    const rel    = e.isRelevantToTarget ? " [relevant]" : "";
    keyFactors.push(`${e.role ?? "?"} — ${e.company ?? "?"}${intl}${rel}, ${months}`);
  });

  // ── Lớp 1: Quantity ──────────────────────────────────────────────────────
  const quantityNote =
    totalMonths < 6   ? "Chưa đến 6 tháng — chưa có kinh nghiệm đáng kể" :
    totalMonths < 12  ? `~${totalMonths}th — cơ bản (1 internship)` :
    totalMonths < 24  ? `~${totalMonths}th — khá tốt (fresh grad level)` :
                        `~${totalMonths}th — solid, lợi thế hơn fresh grad`;
  keyFactors.push(quantityNote);

  // ── Lớp 2: Quality ───────────────────────────────────────────────────────
  const hasFullTime   = exps.some(e =>
    /executive|manager|lead|specialist|engineer|analyst|officer|associate/i.test(e.role ?? "")
  );
  const hasManagement = exps.some(e =>
    /manager|director|lead|head|chief|vp|president/i.test(e.role ?? "")
  );
  const uniqueCompanies = new Set(exps.map(e => e.company)).size;

  if (hasManagement)       keyFactors.push("Có management/leadership role");
  else if (hasFullTime)    keyFactors.push("Có full-time experience (không chỉ intern)");
  else                     keyFactors.push("Chủ yếu intern — nên nêu rõ trách nhiệm thực tế trong SOP");

  if (uniqueCompanies === 1) keyFactors.push(`Depth: toàn bộ tại ${exps[0].company ?? "1 công ty"}`);
  else if (uniqueCompanies >= 3) keyFactors.push(`Breadth: ${uniqueCompanies} công ty — thể hiện adaptability`);

  // ── Lớp 3: Relevance — per field ─────────────────────────────────────────
  const targets = profile.fieldsOfInterest.slice(0, 3); // up to 3 fields
  const hasIntl = exps.some(e => e.isInternational);
  const intlExp = extracted.internationalExposure;

  // Detect domain of each experience from role+company text
  const expDomains = exps.map(e => detectExpDomain(e.role ?? "", e.company ?? ""));
  const uniqueDomains = [...new Set(expDomains)];

  if (uniqueDomains.length > 0) {
    keyFactors.push(`Domains kinh nghiệm: ${uniqueDomains.join(", ")}`);
  }

  // Cross-check mỗi target field
  for (const target of targets) {
    const req = TARGET_REQUIREMENTS[target];
    if (!req) {
      keyFactors.push(`"${target}": chưa có dữ liệu benchmark`);
      continue;
    }
    const targetDomains = req.required.map(g => g.toLowerCase());
    const matchDomains  = uniqueDomains.filter(d =>
      targetDomains.some(t => d.toLowerCase().includes(t) || t.includes(d.toLowerCase()))
    );
    const detectedGroups = detectSkillGroups(
      extracted.education as { major?: string }[],
      [...extracted.skills, ...exps.map(e => `${e.role ?? ""} ${e.company ?? ""}`)],
      exps as { role?: string; company?: string }[],
    );
    const missed = req.required.filter(g => !detectedGroups.has(g));
    if (missed.length === 0) {
      keyFactors.push(`"${target}": background match (${req.required.join("+")}) ✓`);
    } else if (missed.length < req.required.length) {
      keyFactors.push(`"${target}": match một phần — còn thiếu ${missed.join(", ")}`);
    } else {
      keyFactors.push(`"${target}": gap lớn — kinh nghiệm hiện tại (${uniqueDomains.join("/")}) không phủ ${req.required.join("+")} — cần narrative chuyển ngành`);
    }
  }

  if (hasIntl && intlExp.length > 0) {
    const countries = [...new Set(intlExp.map(i => i.country))].slice(0, 2).join(", ");
    keyFactors.push(`Kinh nghiệm quốc tế: ${countries}`);
  } else if (hasIntl) {
    keyFactors.push("Kinh nghiệm quốc tế");
  }

  // ── Score level ──────────────────────────────────────────────────────────
  let level: DimensionLevel;
  if      (totalMonths >= 24) level = "strong";
  else if (totalMonths >= 12) level = "good";
  else                        level = "moderate";

  if (hasIntl) {
    const levels: DimensionLevel[] = ["strong", "good", "moderate", "weak"];
    const idx = levels.indexOf(level);
    if (idx > 0) level = levels[idx - 1];
  }

  return makeDim("experience", "Kinh nghiệm", level, keyFactors);
}

// ── 4. Research ──────────────────────────────────────────────────────────────
function scoreResearch(profile: StudentProfile, extracted: ExtractedProfile): DimensionScore {
  const keyFactors: string[] = [];
  const needsScholarship = profile.priorities.includes("scholarship") ||
    (parseInt(profile.annualBudget ?? "0") / 26000 < 8000);
  const research = extracted.research;

  if (!research?.hasResearch) {
    const level: DimensionLevel = needsScholarship ? "weak" : "moderate";
    keyFactors.push("Chưa có kinh nghiệm nghiên cứu");
    if (needsScholarship) keyFactors.push("DAAD đánh giá research potential cao");
    return makeDim("research", "Nghiên cứu", level, keyFactors);
  }

  const hasPubJournal = research.publications.some(p => p.type === "journal" && p.role === "first_author");
  const hasPubOther   = research.publications.some(p => p.type === "conference" || p.role === "co_author");
  const hasRAWork     = research.researchExperience.length > 0;
  const hasThesisOnly = research.publications.some(p => p.type === "thesis") && !hasPubJournal && !hasPubOther;

  let level: DimensionLevel;
  if (hasPubJournal) {
    level = "strong";
    keyFactors.push("Publication journal (first author) — rất nổi bật");
  } else if (hasPubOther) {
    level = "good";
    keyFactors.push("Publication conference / co-author");
  } else if (hasRAWork) {
    level = "good";
    keyFactors.push("Research assistant / lab work");
    if (research.researchExperience[0]?.topic) keyFactors.push(`Topic: ${research.researchExperience[0].topic}`);
  } else if (hasThesisOnly) {
    level = "moderate";
    keyFactors.push("Thesis undergraduate / graduate");
  } else {
    level = "moderate";
    keyFactors.push("Có kinh nghiệm nghiên cứu (chưa rõ chi tiết)");
  }

  return makeDim("research", "Nghiên cứu", level, keyFactors);
}

// ── 5. Extracurricular & Leadership ──────────────────────────────────────────
function scoreExtracurricular(profile: StudentProfile, extracted: ExtractedProfile): DimensionScore {
  const keyFactors: string[] = [];
  const needsScholarship = profile.priorities.includes("scholarship");
  const leadership  = extracted.leadership;
  const activities  = extracted.extracurricular;

  const hasIntlNat  = leadership.some(l => l.scope === "international" || l.scope === "national");
  const hasUni      = leadership.some(l => l.scope === "university");
  const hasAny      = activities.length > 0 || leadership.length > 0;

  let level: DimensionLevel;
  if (hasIntlNat) {
    level = "strong";
    leadership
      .filter(l => l.scope === "international" || l.scope === "national")
      .slice(0, 3)
      .forEach(l => keyFactors.push(`${l.role} — ${l.organization} (${l.scope})`));
  } else if (hasUni) {
    level = "good";
    leadership
      .filter(l => l.scope === "university")
      .slice(0, 3)
      .forEach(l => keyFactors.push(`${l.role} tại ${l.organization} (university)`));
  } else if (hasAny) {
    level = "moderate";
    activities.slice(0, 4).forEach(a =>
      keyFactors.push(
        `${a.activity}${a.role ? " — " + a.role : ""}${a.achievement ? " → " + a.achievement : ""}`
      ));
  } else {
    level = needsScholarship ? "weak" : "moderate";
    keyFactors.push("Chưa có hoạt động ngoại khóa / leadership ghi nhận");
  }

  // Always append remaining named activities if any
  if ((hasIntlNat || hasUni) && activities.length > 0) {
    activities.slice(0, 3).forEach(a => {
      const line = `${a.activity}${a.role ? " — " + a.role : ""}`;
      if (!keyFactors.includes(line)) keyFactors.push(line);
    });
  }

  if (needsScholarship) keyFactors.push("⚠️ DAAD đánh giá hoạt động cộng đồng và lãnh đạo cao");

  return makeDim("extracurricular", "Ngoại khóa & Leadership", level, keyFactors);
}

// ── 6. Program Fit ────────────────────────────────────────────────────────────
function scoreProgramFitDim(profile: StudentProfile, extracted: ExtractedProfile): DimensionScore {
  const keyFactors: string[] = [];
  const targetField = profile.fieldsOfInterest[0] ?? "";

  if (!targetField) {
    return makeDim("programFit", "Phù hợp ngành", "moderate", ["Chưa chọn ngành target"]);
  }

  const groups = detectSkillGroups(
    extracted.education as { major?: string }[],
    extracted.skills,
    extracted.experience as { role?: string; company?: string }[],
  );

  const fit = scoreProgramFit(groups, targetField);
  keyFactors.push(`Target: ${targetField}`, ...fit.keyFactors);
  if (fit.suggestion) keyFactors.push(`💡 ${fit.suggestion}`);

  return makeDim("programFit", "Phù hợp ngành", fit.level, keyFactors);
}

// ── 7. Financial ──────────────────────────────────────────────────────────────
function scoreFinancial(profile: StudentProfile, sideEffectInsights: InsightRule[]): DimensionScore {
  const keyFactors: string[] = [];
  const budgetVND = parseInt(profile.annualBudget ?? "0");

  if (!budgetVND) {
    return makeDim("financial", "Tài chính", "weak", ["Chưa cung cấp ngân sách dự kiến"]);
  }

  // annualBudget is stored in VND — convert to EUR (rate: 1 EUR ≈ 26,000 VND)
  const budgetEUR = Math.round(budgetVND / 26000);
  keyFactors.push(`Ngân sách ~€${budgetEUR.toLocaleString()}/năm`);

  let level: DimensionLevel;
  if      (budgetEUR >= 20000) { level = "strong";   keyFactors.push("Thoải mái, nhiều lựa chọn trường"); }
  else if (budgetEUR >= 11000) { level = "good";     keyFactors.push("Đủ Đức công lập (blocked account ~€11,904/năm)"); }
  else if (budgetEUR >= 8000)  { level = "moderate"; keyFactors.push("Nên focus Đức công lập hoặc tìm học bổng bán phần"); }
  else                         { level = "weak";     keyFactors.push("Cần học bổng toàn phần (DAAD)"); }

  // Side-effect: inject conflict insights
  if (profile.priorities.includes("big-city") && budgetEUR < 12000) {
    sideEffectInsights.push({
      id: "city_budget_conflict",
      type: "warning", icon: "⚠️",
      title: "Mâu thuẫn: big-city nhưng budget hạn chế — Munich/Berlin đắt hơn ~30%",
      explanation: "", relatedDimensions: ["financial"],
    });
  }
  if (profile.priorities.includes("reputation") && budgetEUR < 15000) {
    sideEffectInsights.push({
      id: "reputation_budget_tight",
      type: "warning", icon: "⚠️",
      title: "Muốn trường danh tiếng nhưng ngân sách có thể không đủ cho trường tư top",
      explanation: "", relatedDimensions: ["financial"],
    });
  }

  return makeDim("financial", "Tài chính", level, keyFactors);
}

// ── 8. Certifications ─────────────────────────────────────────────────────────
function scoreCertifications(profile: StudentProfile): DimensionScore {
  const certs = profile.certifications?.trim();
  if (!certs || certs === "" || certs.toLowerCase() === "none") {
    return makeDim("certifications", "Chứng chỉ", "moderate", ["Không có chứng chỉ bổ sung — bình thường"]);
  }

  const lower = certs.toLowerCase();
  const hasGMATHigh  = /gmat\s*[789]\d{2}/.test(lower);
  const hasGMAT600   = /gmat\s*[6-9]\d{2}/.test(lower);
  const hasGREHigh   = /gre\s*3[2-9]\d/.test(lower);
  const hasGRE300    = /gre\s*3\d{2}/.test(lower);
  const hasProfCert  = ["cfa", "pmp", "google", "aws", "acca", "cpa", "frm"].some(c => lower.includes(c));
  const keyFactors   = [certs];

  let level: DimensionLevel;
  if      (hasGMATHigh || hasGREHigh)        { level = "strong";   keyFactors.push("GMAT 700+ / GRE 320+ — lợi thế lớn"); }
  else if (hasGMAT600 || hasGRE300 || hasProfCert) { level = "good"; keyFactors.push("Chứng chỉ professional tăng hồ sơ"); }
  else                                       { level = "moderate"; keyFactors.push("Có chứng chỉ bổ sung"); }

  return makeDim("certifications", "Chứng chỉ", level, keyFactors);
}

// ── Readiness Assessment ──────────────────────────────────────────────────────
function assessReadiness(profile: StudentProfile, dims: DimensionScore[]): ReadinessItem[] {
  const get = (name: string) => dims.find(d => d.dimension === name);
  const readiness: ReadinessItem[] = [];
  const ac = get("academic"), la = get("language"), ex = get("experience"), fi = get("financial");

  // Academic
  if (ac) readiness.push({
    area: "academic",
    status: ac.level === "strong" || ac.level === "good" ? "ready" : ac.level === "moderate" ? "needs_work" : "at_risk",
    label:  ac.level === "strong" || ac.level === "good" ? "Sẵn sàng" : ac.level === "moderate" ? "Cần bổ sung" : "Rủi ro",
    detail: `GPA ${profile.gpa}/${profile.gpaScale}`,
    actionRequired: ac.level === "moderate" ? "Tăng điểm SOP và ngoại khóa để bù GPA" : null,
    timeEstimate: null,
  });

  // Language
  if (la) {
    const unknown = la.level === "unknown";
    const ready   = la.level === "strong" || la.level === "good";
    readiness.push({
      area: "language",
      status: ready ? "ready" : unknown ? "at_risk" : "needs_work",
      label:  ready ? "Sẵn sàng" : unknown ? "Rủi ro" : "Cần bổ sung",
      detail: profile.englishScore ? `${(profile.englishProficiency ?? "").toUpperCase()} ${profile.englishScore}` : "Chưa có chứng chỉ",
      actionRequired: unknown ? "Đăng ký thi IELTS ngay" : la.level === "moderate" ? "Ôn luyện nâng band lên 6.5+" : null,
      timeEstimate: unknown ? "3–4 tháng luyện thi + thi" : null,
    });
  }

  // Experience
  if (ex) readiness.push({
    area: "experience",
    status: ex.level === "weak" ? "at_risk" : "ready",
    label:  ex.level === "weak" ? "Rủi ro" : "Sẵn sàng",
    detail: ex.level === "moderate" && profile.targetDegree === "master"
      ? "Fresh grad — bình thường với consecutive master"
      : (ex.keyFactors[0] ?? ""),
    actionRequired: ex.level === "weak" ? "Cần thêm work experience (quan trọng nếu chuyển ngành)" : null,
    timeEstimate: null,
  });

  // Financial
  if (fi) readiness.push({
    area: "financial",
    status: fi.level === "strong" || fi.level === "good" ? "ready" : fi.level === "moderate" ? "needs_work" : "at_risk",
    label:  fi.level === "strong" || fi.level === "good" ? "Sẵn sàng" : fi.level === "moderate" ? "Cần bổ sung" : "Rủi ro",
    detail: profile.annualBudget ? `~€${Math.round(parseInt(profile.annualBudget) / 26000).toLocaleString()}/năm` : "Chưa cung cấp",
    actionRequired: fi.level === "weak" ? "Cần học bổng toàn phần (DAAD)" : fi.level === "moderate" ? "Tìm học bổng bán phần / ưu tiên Đức công lập" : null,
    timeEstimate: null,
  });

  // Timeline
  const enrollYear = parseInt(profile.enrollmentYear ?? "2026");
  const now = new Date();
  const targetDate = new Date(enrollYear, 8, 1); // September 1st
  const monthsLeft = Math.round((targetDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 30.5));

  let tlStatus: ReadinessItem["status"];
  let tlDetail: string, tlAction: string | null = null, tlEstimate: string | null = null;

  if (monthsLeft < 0)      { tlStatus = "at_risk";    tlDetail = "Năm nhập học đã qua — cân nhắc năm tiếp theo"; tlAction = "Lùi kế hoạch 1 năm để chuẩn bị tốt hơn"; }
  else if (monthsLeft < 3) { tlStatus = "at_risk";    tlDetail = `Còn ~${monthsLeft} tháng — rất gấp`; tlAction = "Cân nhắc lùi 1 năm"; tlEstimate = "Nhiều deadline có thể đã qua"; }
  else if (monthsLeft < 8) { tlStatus = "at_risk";    tlDetail = `Còn ~${monthsLeft} tháng — gấp`; tlAction = "Ưu tiên hoàn thiện hồ sơ ngay, check deadline từng trường"; }
  else if (monthsLeft < 18){ tlStatus = "needs_work"; tlDetail = `Còn ~${monthsLeft} tháng`; tlAction = "Bắt đầu chuẩn bị hồ sơ ngay (SOP, CV, LOR)"; tlEstimate = "Nên submit trong 3–4 tháng tới"; }
  else                     { tlStatus = "ready";      tlDetail = `Còn ~${monthsLeft} tháng — đủ thời gian`; }

  readiness.push({
    area: "timeline", status: tlStatus,
    label: tlStatus === "ready" ? "Sẵn sàng" : tlStatus === "needs_work" ? "Cần bổ sung" : "Rủi ro",
    detail: tlDetail, actionRequired: tlAction, timeEstimate: tlEstimate,
  });

  // Documents — always needs_work
  readiness.push({
    area: "documents", status: "needs_work", label: "Cần bổ sung",
    detail: "SOP, CV, LOR — chưa thể đánh giá mức độ hoàn thiện",
    actionRequired: "Bắt đầu viết SOP, liên hệ người viết LOR sớm",
    timeEstimate: "SOP: 4–6 tuần. LOR: liên hệ trước 2–3 tháng",
  });

  return readiness;
}

// ── Insight Rules ─────────────────────────────────────────────────────────────
function detectInsights(
  profile: StudentProfile,
  extracted: ExtractedProfile,
  dims: DimensionScore[],
): InsightRule[] {
  const insights: InsightRule[] = [];
  const get = (n: string) => dims.find(d => d.dimension === n);
  const { priorities, annualBudget, targetDegree, enrollmentYear } = profile;

  const budgetEUR = parseInt(annualBudget ?? "0") / 26000; // VND → EUR
  const needsScholarship = priorities.includes("scholarship") || budgetEUR < 8000;
  const acadDim = get("academic"), expDim = get("experience"), langDim = get("language"), researchDim = get("research");

  const push = (ins: InsightRule) => {
    if (!insights.find(i => i.id === ins.id)) insights.push(ins);
  };

  // Priority-based
  if (priorities.includes("low-cost") || budgetEUR < 8000)
    push({ id: "low_cost_strategy", type: "opportunity", icon: "💰", title: "Chiến lược chi phí thấp: Đức công lập miễn học phí — tối ưu ngân sách", explanation: "", relatedDimensions: ["financial"] });

  if (needsScholarship && acadDim?.level === "strong" && expDim?.level !== "weak")
    push({ id: "scholarship_strong", type: "advantage", icon: "🎯", title: "Profile mạnh cho học bổng — nên apply DAAD", explanation: "", relatedDimensions: ["academic", "experience"] });
  else if (needsScholarship && acadDim?.level !== "strong")
    push({ id: "scholarship_weak_profile", type: "warning", icon: "⚠️", title: "Muốn học bổng nhưng hồ sơ cần tăng cường thêm", explanation: "", relatedDimensions: ["academic"] });

  if (priorities.includes("reputation"))
    push({ id: "reputation_target", type: "opportunity", icon: "🏆", title: "Nhắm trường danh tiếng: TUM, LMU, RWTH, Heidelberg — yêu cầu cao hơn", explanation: "", relatedDimensions: ["academic"] });

  if (priorities.includes("employment"))
    push({ id: "employment_focus", type: "opportunity", icon: "💼", title: "Ưu tiên việc làm: chọn trường ở trung tâm kinh tế (Munich, Berlin, Frankfurt)", explanation: "", relatedDimensions: ["experience"] });

  if (priorities.includes("big-city"))
    push({ id: "big_city_pref", type: "opportunity", icon: "🌆", title: "Ưu tiên thành phố lớn — chi phí sinh hoạt sẽ cao hơn đáng kể", explanation: "", relatedDimensions: ["financial"] });

  // Profile-based
  const intl = extracted.internationalExposure;
  if (intl.length > 0) {
    const countries = [...new Set(intl.map(e => e.country))];
    const inDE = intl.some(e => /germany|deutsch|đức/i.test(e.country));
    if (inDE)  push({ id: "germany_exp", type: "advantage", icon: "🔥", title: "Kinh nghiệm tại Đức — lợi thế cho DAAD và trường Đức", explanation: "", relatedDimensions: ["experience"] });
    else       push({ id: "intl_exp",    type: "advantage", icon: "💎", title: `Kinh nghiệm quốc tế tại ${countries.slice(0,3).join(", ")}`, explanation: "", relatedDimensions: ["experience"] });
  }

  if (extracted.research?.publications?.length > 0)
    push({ id: "has_publication", type: "advantage", icon: "💎", title: "Có publication — nổi bật so với applicant pool", explanation: "", relatedDimensions: ["research"] });

  if (!profile.englishProficiency || profile.englishProficiency === "none" || langDim?.level === "unknown")
    push({ id: "no_english_test", type: "risk", icon: "🚨", title: "Chưa có IELTS/TOEFL — rủi ro bị loại dù hồ sơ mạnh (hard cutoff)", explanation: "", relatedDimensions: ["language"] });

  if (profile.englishTestDate) {
    const [m, y] = profile.englishTestDate.split("/").map(Number);
    if (m && y) {
      const now = new Date();
      const months = (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m);
      if (months > 22) push({ id: "english_expiring", type: "warning", icon: "⚠️", title: "Chứng chỉ tiếng Anh có thể đã/sắp hết hạn (>22 tháng)", explanation: "", relatedDimensions: ["language"] });
    }
  }

  if (get("programFit")?.level === "weak")
    push({ id: "career_change", type: "warning", icon: "⚠️", title: "Chuyển ngành lớn — cần bổ sung bridge courses trước khi apply", explanation: "", relatedDimensions: ["programFit"] });

  if (acadDim?.level === "strong" && (expDim?.level === "strong" || expDim?.level === "good"))
    push({ id: "strong_candidate", type: "advantage", icon: "🎯", title: "GPA cao + kinh nghiệm tốt = ứng viên tiềm năng học bổng", explanation: "", relatedDimensions: ["academic", "experience"] });

  if (needsScholarship && !extracted.research?.hasResearch)
    push({ id: "scholarship_no_research", type: "risk", icon: "🚨", title: "Cần học bổng nhưng chưa có research — DAAD khó cạnh tranh", explanation: "", relatedDimensions: ["research"] });

  // Timeline
  const enrollYear = parseInt(enrollmentYear ?? "2026");
  const now = new Date();
  const monthsLeft = Math.round(((new Date(enrollYear, 8, 1)).getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 30.5));
  if (monthsLeft < 6 && monthsLeft >= 0)
    push({ id: "timeline_urgent", type: "risk", icon: "🚨", title: `Còn ~${monthsLeft} tháng — nhiều deadline có thể đã qua`, explanation: "", relatedDimensions: [] });
  else if (monthsLeft < 10 && langDim?.level === "unknown")
    push({ id: "timeline_no_english", type: "risk", icon: "🚨", title: "Timeline căng + chưa có IELTS — ưu tiên đăng ký thi ngay", explanation: "", relatedDimensions: ["language"] });

  if (targetDegree === "bachelor")
    push({ id: "bachelor_german", type: "warning", icon: "📝", title: "Apply Bachelor Đức: nhiều chương trình dạy bằng tiếng Đức", explanation: "", relatedDimensions: ["language"] });

  if (extracted.leadership.some(l => l.scope === "international" || l.scope === "national"))
    push({ id: "intl_leadership", type: "advantage", icon: "💎", title: "Leadership quốc tế/quốc gia — admission đánh giá cao", explanation: "", relatedDimensions: ["extracurricular"] });

  // Sort: risk → warning → opportunity → advantage
  const order: Record<string, number> = { risk: 0, warning: 1, opportunity: 2, advantage: 3 };
  insights.sort((a, b) => (order[a.type] ?? 3) - (order[b.type] ?? 3));

  return insights;
}

// ── Main export ───────────────────────────────────────────────────────────────
export function scoreProfile(extracted: ExtractedProfile, profile: StudentProfile): ProfileAssessment {
  const missingInfo: string[] = [];
  const financialInsights: InsightRule[] = [];

  const dimensions: DimensionScore[] = [
    scoreAcademic(profile, extracted, missingInfo),
    scoreLanguage(profile, missingInfo),
    scoreExperience(profile, extracted),
    scoreResearch(profile, extracted),
    scoreExtracurricular(profile, extracted),
    scoreProgramFitDim(profile, extracted),
    scoreFinancial(profile, financialInsights),
    scoreCertifications(profile),
  ];

  const detectedInsights = detectInsights(profile, extracted, dimensions);

  // Merge side-effect insights from financial scoring (no dups)
  const seenIds = new Set(detectedInsights.map(i => i.id));
  const allInsights = [...detectedInsights, ...financialInsights.filter(i => !seenIds.has(i.id))];

  if (!profile.cvText || profile.cvText.trim().length < 50)
    missingInfo.push("CV chi tiết (hiện tại chỉ có form data — upload CV để phân tích sâu hơn)");

  return {
    dimensions,
    readiness: assessReadiness(profile, dimensions),
    insights: allInsights,
    missingInfo,
  };
}
