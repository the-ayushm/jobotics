// app/dashboard/hr/applicants/[applicantId]/page.tsx
"use client";

import { useSession } from "next-auth/react";
import { useRouter, useParams } from "next/navigation";
import React, { useEffect, useState, useCallback } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { 
  ArrowLeft, 
  Download, 
  Mail, 
  Phone, 
  ExternalLink, 
  Check, 
  X, 
  Loader2, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle, 
  BrainCircuit,
  Info
} from "lucide-react";

import { format as formatDate } from 'date-fns';
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

import { ScheduleInterviewDialog } from "@/components/hr/ScheduleInterviewDialog";

interface ApplicantData {
  id: string;
  fullName: string;
  contactEmail: string;
  phoneNumber: string | null;
  coverLetter?: string | null;
  resumeUrl: string | null;
  status: "applied" | "reviewed" | "interviewed" | "offer" | "hired" | "rejected";
  appliedAt: string;
  user: {
    id: string;
    name: string | null;
    email: string;
    skills?: string[];
  };
  job: {
    id: string;
    jobTitle: string;
    jobMode: string;
    jobDescription?: string;
    minSalary: number;
    maxSalary: number;
    deadline: string;
    postedBy: {
      name: string | null;
      company: string | null;
      email: string;
    };
  };
}

interface AIMatchResult {
  matchScore: number;
  matchingSkills: string[];
  missingSkills: string[];
  strengths: string[];
  concerns: string[];
  summary: string;
  recommendation: "Strong Match" | "Moderate Match" | "Low Match";
  source: "gemini" | "heuristic";
}

export default function HrApplicantDetailsPage() {
  const { data: session, status: sessionStatus } = useSession();
  const router = useRouter();
  const params = useParams();
  const applicantId = params.applicantId as string;

  const [applicant, setApplicant] = useState<ApplicantData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // AI Screening State
  const [aiMatch, setAiMatch] = useState<AIMatchResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  useEffect(() => {
    if (sessionStatus === "loading") return;
    if (sessionStatus === "unauthenticated" || session?.user?.role !== "hr") {
      router.push("/auth/hr/signin");
    }
  }, [session, sessionStatus, router]);

  const fetchApplicantDetails = useCallback(async () => {
    if (!applicantId) {
      setError("Applicant ID is missing.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/hr/applicants/${applicantId}`);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || `Failed to fetch applicant: ${response.statusText}`);
      }
      const data: ApplicantData = await response.json();
      setApplicant(data);
    } catch (err: any) {
      console.error(`Error fetching applicant details for ID ${applicantId}:`, err);
      setError(err.message || "Failed to load applicant details. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [applicantId]);

  useEffect(() => {
    if (sessionStatus === "authenticated" && session?.user?.role === "hr") {
      fetchApplicantDetails();
    }
  }, [fetchApplicantDetails, sessionStatus, session]);

  const handleStatusUpdate = async (newStatus: ApplicantData['status']) => {
    setIsUpdatingStatus(true);
    try {
      const response = await fetch(`/api/hr/applicants/${applicantId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || `Failed to update status to ${newStatus}`);
      }
      setApplicant(prev => prev ? { ...prev, status: newStatus } : null);
      toast.success(`Status updated!`, { description: `Applicant status changed to ${newStatus.charAt(0).toUpperCase() + newStatus.slice(1)}.` });
    } catch (err: any) {
      console.error("Error updating applicant status:", err);
      toast.error("Status Update Failed", { description: err.message || "An unexpected error occurred during status update." });
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleRunAiScreening = async () => {
    setIsAnalyzing(true);
    try {
      const res = await fetch(`/api/hr/applicants/${applicantId}/match`, {
        method: "POST",
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || "Failed to analyze candidate fit.");
      }

      const matchData: AIMatchResult = await res.json();
      setAiMatch(matchData);
      toast.success("AI Screening Complete", {
        description: `Candidate scored ${matchData.matchScore}% compatibility for ${applicant?.job?.jobTitle}.`
      });
    } catch (err: any) {
      console.error("AI screening error:", err);
      toast.error("AI Screening Error", {
        description: err.message || "Could not complete candidate screening."
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  if (sessionStatus === "loading") {
    return (
      <div className="flex items-center justify-center min-h-screen text-lg bg-background text-foreground">
        Loading...
      </div>
    );
  }

  if (sessionStatus === "authenticated" && session.user?.role === "hr") {
    return (
      <div className="min-h-screen flex flex-col bg-background text-foreground">
        <main className="flex-grow p-4 md:p-8 container mx-auto">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
            <Button variant="ghost" onClick={() => router.back()}>
              <ArrowLeft className="mr-2 h-4 w-4" /> Back to Applicants
            </Button>

            {/* Action buttons for status update & AI screening */}
            {applicant && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRunAiScreening}
                  disabled={isAnalyzing}
                  className="bg-primary/5 hover:bg-primary/10 text-primary border-primary/30"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Analyzing Fit...
                    </>
                  ) : (
                    <>
                      <Sparkles className="mr-2 h-4 w-4 text-primary" /> Run AI Screening
                    </>
                  )}
                </Button>

                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => handleStatusUpdate('reviewed')} 
                  disabled={isUpdatingStatus || applicant.status === 'reviewed'}
                >
                  {isUpdatingStatus && applicant.status !== 'reviewed' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />} Mark Reviewed
                </Button>
                
                <ScheduleInterviewDialog
                  applicantId={applicant.id}
                  applicantName={applicant.fullName}
                  jobId={applicant.job.id}
                  jobTitle={applicant.job.jobTitle}
                  onInterviewScheduled={fetchApplicantDetails}
                />

                <Button 
                  variant="destructive" 
                  size="sm" 
                  onClick={() => handleStatusUpdate('rejected')} 
                  disabled={isUpdatingStatus || applicant.status === 'rejected'}
                >
                  {isUpdatingStatus && applicant.status !== 'rejected' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <X className="mr-2 h-4 w-4" />} Reject
                </Button>
              </div>
            )}
          </div>

          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {loading ? (
            <Card className="bg-card shadow-md border border-border p-6">
              <Skeleton className="h-8 w-3/4 mb-4" />
              <Skeleton className="h-4 w-1/2 mb-8" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-full" />
              </div>
              <Skeleton className="h-32 w-full mt-8" />
            </Card>
          ) : !applicant ? (
            <p className="text-center text-muted-foreground py-8">Applicant not found or could not be loaded.</p>
          ) : (
            <div className="space-y-6">
              {/* Primary Candidate Card */}
              <Card className="bg-card shadow-md border border-border">
                <CardHeader>
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-3xl font-bold text-foreground flex items-center flex-wrap gap-3">
                        {applicant.fullName}
                        <Badge className={cn("text-xs font-semibold",
                          applicant.status === "applied" && "bg-blue-100 text-blue-700",
                          applicant.status === "reviewed" && "bg-purple-100 text-purple-700",
                          applicant.status === "interviewed" && "bg-indigo-100 text-indigo-700",
                          applicant.status === "offer" && "bg-green-100 text-green-700",
                          applicant.status === "hired" && "bg-green-600 text-white",
                          applicant.status === "rejected" && "bg-red-100 text-red-700"
                        )}>
                          {applicant.status === "interviewed" ? "Interview Scheduled" : applicant.status.charAt(0).toUpperCase() + applicant.status.slice(1)}
                        </Badge>
                      </CardTitle>
                      <CardDescription className="text-muted-foreground mt-1">
                        Applied for: <span className="font-medium text-foreground">{applicant.job.jobTitle}</span> ({applicant.job.jobMode}) • Applied on {formatDate(new Date(applicant.appliedAt), 'PPP')}
                      </CardDescription>
                    </div>

                    {applicant.resumeUrl && (
                      <a href={applicant.resumeUrl} target="_blank" rel="noopener noreferrer">
                        <Button variant="outline" size="sm" className="flex items-center gap-2">
                          <Download className="h-4 w-4" /> Download Resume <ExternalLink className="h-3 w-3" />
                        </Button>
                      </a>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-foreground p-4 bg-muted/20 rounded-xl border border-border">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">Contact Email</p>
                      <p className="text-sm font-semibold flex items-center gap-1.5 mt-0.5">
                        <Mail className="h-3.5 w-3.5 text-muted-foreground" /> {applicant.contactEmail}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">Phone Number</p>
                      <p className="text-sm font-semibold flex items-center gap-1.5 mt-0.5">
                        <Phone className="h-3.5 w-3.5 text-muted-foreground" /> {applicant.phoneNumber || 'N/A'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">Job Salary Range</p>
                      <p className="text-sm font-semibold mt-0.5">
                        ₹{applicant.job.minSalary.toLocaleString()} - ₹{applicant.job.maxSalary.toLocaleString()}
                      </p>
                    </div>
                  </div>

                  {/* Skills Section */}
                  {applicant.user.skills && applicant.user.skills.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-1.5">
                        <BrainCircuit className="h-4 w-4 text-primary" /> Candidate Profile Skills
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {applicant.user.skills.map((skill, i) => (
                          <Badge key={i} variant="secondary" className="px-2.5 py-1 text-xs font-medium">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {applicant.coverLetter && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground mb-2">Cover Letter / Note</h4>
                      <p className="text-sm text-muted-foreground bg-muted/30 p-4 rounded-lg whitespace-pre-wrap border border-border">
                        {applicant.coverLetter}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* AI Candidate Screening & Matching Card */}
              <Card className="bg-card shadow-md border border-border transition-all">
                <CardHeader>
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-lg bg-primary/10 text-primary">
                        <Sparkles className="h-5 w-5" />
                      </div>
                      <div>
                        <CardTitle className="text-xl font-bold text-foreground">
                          AI Candidate Screening & Match Analysis
                        </CardTitle>
                        <CardDescription className="text-xs text-muted-foreground">
                          Intelligent qualification matching, skill gap discovery, and candidate evaluation.
                        </CardDescription>
                      </div>
                    </div>

                    {!aiMatch && (
                      <Button
                        onClick={handleRunAiScreening}
                        disabled={isAnalyzing}
                        size="sm"
                        className="bg-primary text-primary-foreground hover:bg-primary/90 font-medium"
                      >
                        {isAnalyzing ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Analyzing...
                          </>
                        ) : (
                          <>
                            <Sparkles className="mr-2 h-4 w-4" /> Start AI Analysis
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </CardHeader>

                <CardContent>
                  {!aiMatch && !isAnalyzing && (
                    <div className="text-center py-8 px-4 border border-dashed border-border rounded-xl">
                      <BrainCircuit className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-60" />
                      <p className="text-sm font-medium text-foreground">No AI screening has been run yet for this applicant.</p>
                      <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
                        Click &quot;Start AI Analysis&quot; to evaluate this candidate against the requirements for {applicant.job.jobTitle}.
                      </p>
                    </div>
                  )}

                  {isAnalyzing && (
                    <div className="text-center py-10 space-y-3">
                      <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
                      <p className="text-sm font-medium text-foreground">Analyzing resume &amp; extracting job alignment...</p>
                      <p className="text-xs text-muted-foreground">Evaluating technical competencies, missing skills, and overall compatibility.</p>
                    </div>
                  )}

                  {aiMatch && (
                    <div className="space-y-6">
                      {/* Score & Recommendation Banner */}
                      <div className="p-5 rounded-xl bg-muted/30 border border-border flex flex-col sm:flex-row items-center justify-between gap-4">
                        <div className="space-y-1 text-center sm:text-left">
                          <div className="flex items-center gap-2 justify-center sm:justify-start">
                            <span className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Match Compatibility</span>
                            <Badge variant="outline" className={cn(
                              "text-xs font-bold",
                              aiMatch.recommendation === "Strong Match" && "border-green-500 text-green-600 bg-green-500/10",
                              aiMatch.recommendation === "Moderate Match" && "border-amber-500 text-amber-600 bg-amber-500/10",
                              aiMatch.recommendation === "Low Match" && "border-red-500 text-red-600 bg-red-500/10"
                            )}>
                              {aiMatch.recommendation}
                            </Badge>
                          </div>
                          <div className="flex items-baseline gap-2">
                            <span className="text-4xl font-extrabold text-foreground">{aiMatch.matchScore}%</span>
                            <span className="text-xs text-muted-foreground">overall qualification fit</span>
                          </div>
                          <Progress value={aiMatch.matchScore} className="h-2 w-48 mt-2" />
                        </div>

                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-xs font-normal">
                            Engine: {aiMatch.source === "gemini" ? "Google Gemini AI" : "Pattern Matcher"}
                          </Badge>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleRunAiScreening}
                            disabled={isAnalyzing}
                            className="text-xs text-muted-foreground hover:text-foreground"
                          >
                            Re-analyze
                          </Button>
                        </div>
                      </div>

                      {/* Executive Summary */}
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Executive Summary</h4>
                        <p className="text-sm text-foreground bg-card p-3.5 rounded-lg border border-border leading-relaxed">
                          {aiMatch.summary}
                        </p>
                      </div>

                      {/* Matching vs Missing Skills */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Matching Skills */}
                        <div className="p-4 rounded-xl bg-card border border-border">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-green-600 dark:text-green-400 mb-3 flex items-center gap-1.5">
                            <CheckCircle2 className="h-4 w-4" /> Matching Job Skills ({aiMatch.matchingSkills.length})
                          </h4>
                          {aiMatch.matchingSkills.length === 0 ? (
                            <p className="text-xs text-muted-foreground italic">No direct matching skills detected.</p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {aiMatch.matchingSkills.map((s, idx) => (
                                <Badge key={idx} variant="outline" className="border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-300 text-xs">
                                  ✓ {s}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Missing Skills */}
                        <div className="p-4 rounded-xl bg-card border border-border">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-3 flex items-center gap-1.5">
                            <AlertCircle className="h-4 w-4" /> Missing / Gap Requirements ({aiMatch.missingSkills.length})
                          </h4>
                          {aiMatch.missingSkills.length === 0 ? (
                            <p className="text-xs text-muted-foreground italic">No obvious gaps identified based on job description.</p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {aiMatch.missingSkills.map((s, idx) => (
                                <Badge key={idx} variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs">
                                  ! {s}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Strengths & Interview Considerations */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl bg-card border border-border">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground mb-2">Key Candidate Strengths</h4>
                          <ul className="text-xs space-y-1.5 text-muted-foreground">
                            {aiMatch.strengths.map((str, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <span className="text-primary font-bold">•</span> {str}
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="p-4 rounded-xl bg-card border border-border">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground mb-2">Interview Considerations</h4>
                          <ul className="text-xs space-y-1.5 text-muted-foreground">
                            {aiMatch.concerns.map((con, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <span className="text-amber-500 font-bold">•</span> {con}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* Human-in-the-loop compliance note */}
                      <div className="flex items-start gap-2 p-3 bg-muted/20 border border-border rounded-lg text-xs text-muted-foreground">
                        <Info className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                        <span>
                          <strong>Human-in-the-loop notice:</strong> AI screening scores and insights are algorithmic evaluation aids to assist recruiters. Final hiring and interview decisions remain with authorized human recruitment personnel.
                        </span>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </main>
      </div>
    );
  }

  return null;
}
