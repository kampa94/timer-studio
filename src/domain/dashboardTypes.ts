export interface SubjectBreakdown {
  subject: string
  sessionCount: number
  avgStudyMs: number
  avgPauseMs: number
  avgDeltaMs: number
}

export interface DashboardStats {
  sessionCount: number
  avgStudyMs: number
  avgPauseMs: number
  avgDeltaMs: number
  bySubject: SubjectBreakdown[]
}

export type { PeriodFilter, SavedSession } from './types'
