import { createContext, useContext } from 'react'

export const CompetitionContext = createContext(null)

export function useCompetition() {
  return useContext(CompetitionContext)
}
