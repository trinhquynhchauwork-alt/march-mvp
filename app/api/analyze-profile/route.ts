import { NextRequest, NextResponse } from "next/server";
import { ProfileAnalystAgent } from "@/lib/agents/profile-analyst";
import { StudentProfile } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const profile = body.profile as StudentProfile;

    if (!profile) {
      return NextResponse.json({ error: "Missing profile" }, { status: 400 });
    }

    // cvText can come as a top-level field or from profile.cvText
    const cvText: string = (body.cvText as string) ?? profile.cvText ?? "";

    console.log("[analyze-profile] gpa=%s gpaScale=%s budget=%s", profile.gpa, profile.gpaScale, profile.annualBudget);

    const agent = new ProfileAnalystAgent();
    const analysis = await agent.analyze(cvText, profile);

    return NextResponse.json(analysis, { status: 200 });
  } catch (err) {
    console.error("[analyze-profile] error:", err);
    return NextResponse.json(
      { error: (err as Error).message ?? "Internal server error" },
      { status: 500 }
    );
  }
}
