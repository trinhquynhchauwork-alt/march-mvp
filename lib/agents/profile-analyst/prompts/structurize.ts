import { StudentProfile } from "@/lib/types";

export function buildStructurizePrompt(profile: StudentProfile): string {
  return `You are a structured data extractor. Given a student profile form + optional CV text, extract all information into a clean JSON object.

## Student Form Data
- Level: ${profile.currentLevel}
- Target Degree: ${profile.targetDegree}
- GPA: ${profile.gpa} / ${profile.gpaScale}
- English: ${profile.englishProficiency} ${profile.englishScore ? `(${profile.englishScore})` : ""}${profile.englishTestDate ? `, taken ${profile.englishTestDate}` : ""}
- Certifications: ${profile.certifications || "None"}
- Annual Budget: $${profile.annualBudget} USD
- Fields of Interest: ${profile.fieldsOfInterest.join(", ")}
- Extracurriculars: ${profile.extracurriculars || "None provided"}
- Priorities: ${profile.priorities.join(", ")}
- Target Enrollment: ${profile.enrollmentYear}

## CV / Additional Info
${profile.cvText?.trim() ? profile.cvText.trim() : "(No CV provided — use form data only)"}

## Instructions
Extract and return a single JSON object matching this schema EXACTLY. No markdown fences, no explanation — raw JSON only.

{
  "personal": {
    "name": string | null,
    "nationality": string | null,
    "currentCity": string | null
  },
  "education": [
    {
      "institution": string,
      "degree": string | null,
      "major": string | null,
      "gpa": string | null,
      "gpaScale": string | null,
      "startYear": string | null,
      "endYear": string | null,
      "notes": string | null
    }
  ],
  "experience": [
    {
      "company": string,
      "role": string,
      "duration": string | null,
      "highlights": [string]
    }
  ],
  "skills": [string],
  "languages": [
    {
      "language": string,
      "level": string,
      "score": string | null
    }
  ],
  "awards": [
    {
      "title": string,
      "year": string | null,
      "issuer": string | null
    }
  ],
  "extracurriculars": [string],
  "researchPublications": [string],
  "summary": "2-3 sentence English summary of who this candidate is"
}

Rules:
- If CV is empty, still populate education from the form GPA/level data
- Always include English as a language entry using the form data
- summary must be in English, concise, factual
- Return ONLY the JSON object, nothing else`;
}
