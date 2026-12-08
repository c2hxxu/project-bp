export type Editability = 'editable' | 'not-editable' | ''

export interface CostOptimizationInputs {
  modelId: string
  regenerationCredits: string
  creditUnitCostKrw: string
  expectedRegenerationCount: string
  editingMinutes: string
  hourlyEditingCostKrw: string
  additionalEditingCostKrw: string
  editability: Editability
}

export type CostOptimizationField = keyof CostOptimizationInputs

export interface CostOptimizationResult {
  regenerationCostKrw: number
  editingCostKrw: number
  costDifferenceKrw: number
  savingsPotentialKrw: number
  recommendedOption: 'regeneration' | 'editing' | 'tie'
  recommendationReason: string
}

export interface CostOptimizationCalculation {
  result: CostOptimizationResult | null
  errors: Partial<Record<CostOptimizationField | 'calculation', string>>
}

function parseNumber(
  raw: string,
  label: string,
  errors: CostOptimizationCalculation['errors'],
  field: CostOptimizationField,
  allowZero: boolean,
): number | null {
  if (!raw.trim()) {
    errors[field] = `${label}을(를) 입력해 주세요.`
    return null
  }

  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) {
    errors[field] = `${label}은(는) 유효한 숫자여야 합니다.`
    return null
  }
  if (allowZero ? parsed < 0 : parsed <= 0) {
    errors[field] = allowZero
      ? `${label}은(는) 0 이상이어야 합니다.`
      : `${label}은(는) 0보다 커야 합니다.`
    return null
  }
  return parsed
}

function toSafeWon(value: number): number | null {
  if (!Number.isFinite(value)) {
    return null
  }
  const rounded = Math.round(value)
  return Number.isSafeInteger(rounded) ? rounded : null
}

export function calculateCostOptimization(
  inputs: CostOptimizationInputs,
): CostOptimizationCalculation {
  const errors: CostOptimizationCalculation['errors'] = {}

  if (!inputs.modelId) {
    errors.modelId = '비교할 모델을 선택해 주세요.'
  }
  if (inputs.editability !== 'editable' && inputs.editability !== 'not-editable') {
    errors.editability = '기존 영상의 편집 가능 여부를 선택해 주세요.'
  }

  const regenerationCredits = parseNumber(
    inputs.regenerationCredits,
    '재생성 필요 크레딧',
    errors,
    'regenerationCredits',
    false,
  )
  const creditUnitCostKrw = parseNumber(
    inputs.creditUnitCostKrw,
    '크레딧당 원화 비용',
    errors,
    'creditUnitCostKrw',
    true,
  )
  const expectedRegenerationCount = parseNumber(
    inputs.expectedRegenerationCount,
    '예상 재생성 횟수',
    errors,
    'expectedRegenerationCount',
    false,
  )
  if (
    expectedRegenerationCount !== null &&
    !Number.isSafeInteger(expectedRegenerationCount)
  ) {
    errors.expectedRegenerationCount = '예상 재생성 횟수는 1 이상의 정수여야 합니다.'
  }
  const editingMinutes = parseNumber(
    inputs.editingMinutes,
    '예상 편집 시간',
    errors,
    'editingMinutes',
    true,
  )
  const hourlyEditingCostKrw = parseNumber(
    inputs.hourlyEditingCostKrw,
    '시간당 편집 작업 비용',
    errors,
    'hourlyEditingCostKrw',
    true,
  )
  const additionalEditingCostKrw = parseNumber(
    inputs.additionalEditingCostKrw,
    '추가 편집 비용',
    errors,
    'additionalEditingCostKrw',
    true,
  )

  if (
    Object.keys(errors).length > 0 ||
    regenerationCredits === null ||
    creditUnitCostKrw === null ||
    expectedRegenerationCount === null ||
    editingMinutes === null ||
    hourlyEditingCostKrw === null ||
    additionalEditingCostKrw === null
  ) {
    return { result: null, errors }
  }

  const regenerationCostKrw = toSafeWon(
    regenerationCredits *
      creditUnitCostKrw *
      expectedRegenerationCount,
  )
  const editingCostKrw = toSafeWon(
    (editingMinutes / 60) * hourlyEditingCostKrw +
      additionalEditingCostKrw,
  )

  if (regenerationCostKrw === null || editingCostKrw === null) {
    return {
      result: null,
      errors: {
        calculation: '계산 결과가 안전한 숫자 범위를 벗어났습니다. 입력값을 줄여 주세요.',
      },
    }
  }

  const costDifferenceKrw = Math.abs(
    regenerationCostKrw - editingCostKrw,
  )
  let recommendedOption: CostOptimizationResult['recommendedOption']
  let recommendationReason: string
  let savingsPotentialKrw = 0

  if (inputs.editability === 'not-editable') {
    recommendedOption = 'regeneration'
    recommendationReason =
      '기존 영상이 편집 불가로 설정되어 재생성이 실행 가능한 방법입니다. 편집 비용은 참고용 계산값이며 추천에 반영하지 않았습니다.'
  } else if (regenerationCostKrw < editingCostKrw) {
    recommendedOption = 'regeneration'
    savingsPotentialKrw = costDifferenceKrw
    recommendationReason =
      `입력한 조건에서 전체 재생성 비용이 편집 비용보다 ${costDifferenceKrw.toLocaleString('ko-KR')}원 낮습니다.`
  } else if (editingCostKrw < regenerationCostKrw) {
    recommendedOption = 'editing'
    savingsPotentialKrw = costDifferenceKrw
    recommendationReason =
      `기존 영상 편집이 가능하고 편집 비용이 재생성 비용보다 ${costDifferenceKrw.toLocaleString('ko-KR')}원 낮습니다.`
  } else {
    recommendedOption = 'tie'
    recommendationReason =
      '입력한 조건에서 두 방법의 예상 비용이 같습니다. 비용 외에 결과 품질과 작업 시간을 고려해 선택하세요.'
  }

  return {
    result: {
      regenerationCostKrw,
      editingCostKrw,
      costDifferenceKrw,
      savingsPotentialKrw,
      recommendedOption,
      recommendationReason,
    },
    errors: {},
  }
}
