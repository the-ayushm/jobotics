// components/user/UserJobFeed.tsx
"use client";

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { JobCardUser } from '@/components/user/JobCardUser';
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Terminal, Search, Filter, Briefcase, SlidersHorizontal, RotateCcw } from 'lucide-react';

interface Job {
  id: string;
  jobTitle: string;
  jobDescription: string;
  numOpenings: number;
  minSalary: number;
  maxSalary: number;
  jobMode: string;
  deadline: string | null;
  createdAt: string | null;
  hasApplied?: boolean;
  userApplicationStatus?: string | null;
}

export function UserJobFeed() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [modeFilter, setModeFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'recent' | 'salary-high' | 'salary-low'>('recent');

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/user/jobs');
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to fetch jobs.');
      }
      const data: Job[] = await response.json();
      setJobs(data);
    } catch (err: any) {
      setError(err.message || 'An unknown error occurred.');
      console.error("Error fetching jobs:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const filteredJobs = useMemo(() => {
    return jobs
      .filter((job) => {
        const matchesSearch =
          !searchTerm ||
          job.jobTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
          job.jobDescription.toLowerCase().includes(searchTerm.toLowerCase()) ||
          job.jobMode.toLowerCase().includes(searchTerm.toLowerCase());

        const matchesMode =
          modeFilter === 'all' ||
          job.jobMode.toLowerCase().includes(modeFilter.toLowerCase());

        return matchesSearch && matchesMode;
      })
      .sort((a, b) => {
        if (sortBy === 'salary-high') {
          return b.maxSalary - a.maxSalary;
        }
        if (sortBy === 'salary-low') {
          return a.minSalary - b.minSalary;
        }
        // recent
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      });
  }, [jobs, searchTerm, modeFilter, sortBy]);

  const resetFilters = () => {
    setSearchTerm('');
    setModeFilter('all');
    setSortBy('recent');
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-14 bg-muted/40 rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <Card key={i} className="flex flex-col h-full bg-card text-card-foreground shadow-sm">
              <CardHeader>
                <Skeleton className="h-6 w-3/4 mb-2" />
                <Skeleton className="h-4 w-1/2" />
                <div className="flex gap-2 mt-2">
                  <Skeleton className="h-6 w-1/4" />
                  <Skeleton className="h-6 w-1/4" />
                </div>
              </CardHeader>
              <CardContent className="flex-grow">
                <Skeleton className="h-20 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <Terminal className="h-4 w-4" />
        <AlertTitle>Error!</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      {/* Search, Filter & Sort Bar */}
      <Card className="bg-card shadow-sm border border-border p-4">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search jobs by title, skills, description..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 bg-background"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Job Mode Filter */}
            <Select value={modeFilter} onValueChange={setModeFilter}>
              <SelectTrigger className="w-[150px] bg-background">
                <Filter className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                <SelectValue placeholder="Job Mode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Modes</SelectItem>
                <SelectItem value="remote">Remote</SelectItem>
                <SelectItem value="on-site">On-site</SelectItem>
                <SelectItem value="hybrid">Hybrid</SelectItem>
                <SelectItem value="full-time">Full-time</SelectItem>
                <SelectItem value="internship">Internship</SelectItem>
              </SelectContent>
            </Select>

            {/* Sort Dropdown */}
            <Select value={sortBy} onValueChange={(val: any) => setSortBy(val)}>
              <SelectTrigger className="w-[160px] bg-background">
                <SlidersHorizontal className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="recent">Most Recent</SelectItem>
                <SelectItem value="salary-high">Salary: High to Low</SelectItem>
                <SelectItem value="salary-low">Salary: Low to High</SelectItem>
              </SelectContent>
            </Select>

            {(searchTerm || modeFilter !== 'all' || sortBy !== 'recent') && (
              <Button variant="ghost" size="sm" onClick={resetFilters} className="text-xs">
                <RotateCcw className="h-3.5 w-3.5 mr-1" /> Reset
              </Button>
            )}
          </div>
        </div>

        {/* Results summary pill */}
        <div className="mt-3 pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Showing <strong>{filteredJobs.length}</strong> of <strong>{jobs.length}</strong> available openings
          </span>
          {searchTerm && (
            <Badge variant="outline" className="text-xs">
              Matching: &quot;{searchTerm}&quot;
            </Badge>
          )}
        </div>
      </Card>

      {/* Jobs Grid or Empty State */}
      {filteredJobs.length === 0 ? (
        <Card className="p-12 text-center bg-card border-border">
          <Briefcase className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-40" />
          <h3 className="text-lg font-semibold text-foreground">No matching positions found</h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
            Try adjusting your search keywords, clearing filters, or checking back soon for new opportunities.
          </p>
          {(searchTerm || modeFilter !== 'all') && (
            <Button variant="outline" size="sm" onClick={resetFilters} className="mt-4">
              Clear All Filters
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredJobs.map((job) => (
            <JobCardUser
              key={job.id}
              job={job}
              onApplySuccess={fetchJobs}
              hasApplied={job.hasApplied}
              userApplicationStatus={job.userApplicationStatus}
            />
          ))}
        </div>
      )}
    </div>
  );
}
