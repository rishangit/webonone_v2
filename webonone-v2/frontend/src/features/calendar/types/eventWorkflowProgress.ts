export type SessionWorkflowProgress = {
  steps: { id: string; label: string; kind: 'check_in' | 'space' | 'done' }[]
  currentIndex: number
  done: boolean
}