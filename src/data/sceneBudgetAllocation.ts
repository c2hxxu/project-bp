import type { Importance, Scene } from '../types'

const IMPORTANCE_WEIGHTS: Record<Importance, number> = {
  low: 1,
  medium: 2,
  high: 3,
  'very-high': 4,
}

type SceneAllocationInput = Pick<Scene, 'id' | 'importance'>

export function getImportanceWeight(importance: Importance): number {
  return IMPORTANCE_WEIGHTS[importance]
}

export function distributeSceneBudgets(
  totalBudgetKrw: number,
  scenes: SceneAllocationInput[],
): Map<string, number> {
  const allocations = new Map<string, number>()
  if (scenes.length === 0) {
    return allocations
  }

  const totalWeight = scenes.reduce(
    (total, scene) => total + getImportanceWeight(scene.importance),
    0,
  )
  const quotient = Math.floor(totalBudgetKrw / totalWeight)
  const remainder = totalBudgetKrw % totalWeight
  const shares = scenes.map((scene, index) => {
    const weight = getImportanceWeight(scene.importance)
    const weightedRemainder = remainder * weight
    const fractionalRemainder = weightedRemainder % totalWeight
    const budget =
      quotient * weight + Math.floor(weightedRemainder / totalWeight)

    return { id: scene.id, index, budget, fractionalRemainder }
  })
  const remainingWon =
    totalBudgetKrw - shares.reduce((total, share) => total + share.budget, 0)

  shares
    .slice()
    .sort(
      (first, second) =>
        second.fractionalRemainder - first.fractionalRemainder ||
        first.index - second.index,
    )
    .slice(0, remainingWon)
    .forEach((share) => {
      share.budget += 1
    })

  for (const share of shares) {
    allocations.set(share.id, share.budget)
  }
  return allocations
}
