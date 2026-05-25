import { StudentProfile } from "@/lib/types";

export function buildExtractPrompt(cvText: string, profile: StudentProfile): string {
  const targetContext = profile.fieldsOfInterest.join(", ");

  return `Extract structured information from the CV below. Return ONLY valid JSON, no markdown fences, no explanation.

TARGET FIELD CONTEXT: ${targetContext}
(use this to assess isRelevantToTarget for each experience entry)

CV TEXT:
${cvText.slice(0, 10000)}

Return this exact JSON structure:
{
  "personal": { "name": string|null, "nationality": string|null, "currentCity": string|null },
  "education": [
    {
      "institution": string,
      "degree": string|null,
      "major": string|null,
      "gpa": string|null,
      "gpaScale": string|null,
      "startYear": string|null,
      "endYear": string|null,
      "country": string|null,
      "isInternational": boolean,
      "honors": [string],
      "notes": string|null
    }
  ],
  "experience": [
    {
      "company": string,
      "role": string,
      "duration": string|null,
      "durationMonths": number|null,
      "isInternational": boolean,
      "isRelevantToTarget": boolean,
      "highlights": [string]
    }
  ],
  "skills": [string],
  "languages": [{ "language": string, "level": string, "score": string|null }],
  "research": {
    "hasResearch": boolean,
    "publications": [
      { "title": string|null, "type": "journal"|"conference"|"thesis"|"other", "role": "first_author"|"co_author"|"contributor", "year": string|null }
    ],
    "researchExperience": [
      { "topic": string|null, "role": string, "duration": string|null }
    ]
  },
  "internationalExposure": [
    { "type": "study"|"work"|"volunteer"|"conference"|"exchange"|"other", "country": string, "duration": string|null, "year": string|null }
  ],
  "leadership": [
    { "role": string, "organization": string, "scope": "university"|"national"|"international", "year": string|null }
  ],
  "extracurricular": [
    { "activity": string, "role": string|null, "achievement": string|null }
  ]
}

Rules:
- hasResearch = true if ANY publication, thesis work, lab work, RA, or research assistant role is mentioned
- isInternational (experience/education) = true only if the company/institution is in a FOREIGN country (not Vietnam)
- isRelevantToTarget = true if the role/company field overlaps with: ${targetContext}
- durationMonths: estimate from text ("2 years" → 24, "6 months" → 6, "Jan 2022 - Jun 2023" → 17)
- If GPA > 4.0, gpaScale CANNOT be "4.0"
- All arrays must be [] when empty, never null
- Return ONLY the JSON object, nothing else`;
}
