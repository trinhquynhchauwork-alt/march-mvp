export interface StudentProfile {
  currentLevel: "grade10" | "grade11" | "grade12" | "undergrad" | "graduated";
  targetDegree: "bachelor" | "master";
  gpa: string;
  gpaScale: string;
  englishProficiency: string;
  englishScore: string;
  englishTestDate: string;      // "MM/YYYY" — to check expiry
  certifications: string;        // "GMAT 720, GRE 320, SAT 1450, CFA L1..."
  annualBudget: string; // USD per year, e.g. "25000"
  fieldsOfInterest: string[];
  extracurriculars: string;
  priorities: string[];
  enrollmentYear: string;
  cvText?: string;
}

export interface ReflectionData {
  content: string;
  chosenRegion?: string;
}

export interface ActionPlanItem {
  id: string;
  month: string;
  category: "test" | "document" | "application" | "scholarship";
  task: string;
  completed: boolean;
}

export const LEVEL_LABELS: Record<StudentProfile["currentLevel"], string> = {
  grade10: "Lớp 10",
  grade11: "Lớp 11",
  grade12: "Lớp 12",
  undergrad: "Chưa tốt nghiệp ĐH",
  graduated: "Đã tốt nghiệp ĐH",
};

export const DEGREE_LABELS: Record<StudentProfile["targetDegree"], string> = {
  bachelor: "Cử nhân (Bachelor)",
  master: "Thạc sĩ (Master)",
};

export const PRIORITY_OPTIONS = [
  { value: "low-cost",    label: "Chi phí thấp nhất có thể" },
  { value: "scholarship", label: "Học bổng cao" },
  { value: "reputation",  label: "Danh tiếng / ranking trường" },
  { value: "employment",  label: "Cơ hội việc làm sau tốt nghiệp" },
  { value: "big-city",    label: "Thành phố lớn / sầm uất" },
];

export const COMMON_FIELDS = [
  "AI / Data Science",
  "Business Administration / Management",
  "Computer Science / Information Technology",
  "Engineering",
  "Electrical / Electronics Engineering",
  "Finance / Banking",
  "Medicine / Pharmacy",
  "Biology / Health Sciences",
  "Architecture / Design",
  "Media / Marketing",
  "Logistics / Supply Chain Management",
  "Social Sciences",
  "Law",
  "Natural Sciences",
  "Education",
  "Agriculture / Environmental Science",
];
