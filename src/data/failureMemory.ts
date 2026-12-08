import type {
  CreditGuardData,
  FailureConditions,
  FailureRecord,
  GenerationRecord,
  Project,
  Scene,
  AIModel,
} from '../types'

export interface FailureMemoryQuery {
  modelId: string
  productionPurpose: string
  prompt: string
  keywords: string
  selectedTags: string[]
  conditions: FailureConditions
}

export interface RelatedFailure {
  record: FailureRecord
  generation: GenerationRecord
  project?: Project
  scene?: Scene
  model?: AIModel
  matchReasons: string[]
  score: number
}

const KEYWORD_GROUPS: Record<string, string[]> = {
  인물·외형: [
    '인물', '사람', '기자', '얼굴', '외형', 'person', 'people', 'reporter',
    'face', 'appearance', 'identity', 'human',
  ],
  의상: ['의상', '옷', '복장', 'clothing', 'outfit', 'wardrobe', 'costume'],
  카메라: [
    '카메라', '팬', '틸트', '줌', 'camera', 'pan', 'tilt', 'zoom',
    'tracking', 'dolly',
  ],
  촬영대상: [
    '촬영 대상', '주요 대상', '주인공', '대상', 'subject', 'main subject',
    'foreground', 'product', '제품',
  ],
  배경·색감: [
    '배경', '색감', '색상', '조명', 'background', 'color', 'colour',
    'lighting', 'tone',
  ],
  대사·립싱크: [
    '대사', '대화', '음성', '립싱크', 'dialogue', 'voice', 'lip sync',
    'lip-sync', 'speech',
  ],
  움직임: [
    '움직임', '동작', '걷는', '달리는', 'motion', 'movement', 'walking',
    'running',
  ],
  객체: ['객체', '물체', '소품', 'object', 'item', 'prop'],
}

function normalizeText(value: string): string {
  return value.trim().toLocaleLowerCase()
}

function hasTerm(text: string, term: string): boolean {
  const normalizedTerm = normalizeText(term)
  if (!normalizedTerm) {
    return false
  }
  if (/^[a-z0-9 -]+$/i.test(normalizedTerm)) {
    return new RegExp(
      `(^|[^a-z0-9])${normalizedTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`,
      'i',
    ).test(text)
  }
  return text.includes(normalizedTerm)
}

function getKeywordGroupMatches(currentPrompt: string, previousText: string): string[] {
  const current = normalizeText(currentPrompt)
  const previous = normalizeText(previousText)
  return Object.entries(KEYWORD_GROUPS)
    .filter(([, terms]) =>
      terms.some((term) => hasTerm(current, term)) &&
      terms.some((term) => hasTerm(previous, term)),
    )
    .map(([group]) => group)
}

function getExplicitKeywordMatches(
  keywords: string,
  previousText: string,
): string[] {
  const previous = normalizeText(previousText)
  return [...new Set(
    keywords
      .split(/[,\n，]/)
      .map((keyword) => keyword.trim())
      .filter((keyword) => keyword.length >= 2 && hasTerm(previous, keyword)),
  )]
}

function getTagMatches(selectedTags: string[], recordTags: string[]): string[] {
  const selected = new Set(selectedTags.map(normalizeText))
  return [...new Set(recordTags.filter((tag) => selected.has(normalizeText(tag))))]
}

function hasSimilarConditions(
  current: FailureConditions,
  previous: FailureConditions | undefined,
): boolean {
  if (
    !previous ||
    current.videoLengthSeconds === undefined ||
    previous.videoLengthSeconds === undefined
  ) {
    return false
  }

  const conditionKeys: Array<keyof FailureConditions> = [
    'personAppears',
    'usesReferenceImage',
    'includesDialogue',
    'cameraMovementNeeded',
  ]
  const compared = conditionKeys.filter(
    (key) => current[key] !== undefined && previous[key] !== undefined,
  )
  const matching = compared.filter((key) => current[key] === previous[key])
  const lengthTolerance = Math.max(2, current.videoLengthSeconds * 0.2)

  return (
    compared.length >= 3 &&
    matching.length >= 3 &&
    Math.abs(current.videoLengthSeconds - previous.videoLengthSeconds) <=
      lengthTolerance
  )
}

export function getRelatedFailures(
  data: CreditGuardData,
  query: FailureMemoryQuery,
): RelatedFailure[] {
  const generationById = new Map(
    data.generationRecords.map((record) => [record.id, record]),
  )
  const projectById = new Map(data.projects.map((project) => [project.id, project]))
  const sceneById = new Map(data.scenes.map((scene) => [scene.id, scene]))
  const modelById = new Map(data.models.map((model) => [model.id, model]))

  return data.failureRecords
    .flatMap((record) => {
      const generation = generationById.get(record.generationRecordId)
      if (!generation || generation.outcome !== 'failure') {
        return []
      }

      const previousText = [
        record.failureType,
        record.cause,
        record.improvement,
        record.prompt,
        ...(record.tags ?? []),
      ].join(' ')
      const sameModel = generation.modelId === query.modelId
      const samePurpose =
        Boolean(query.productionPurpose) &&
        Boolean(record.productionPurpose) &&
        normalizeText(record.productionPurpose ?? '') ===
          normalizeText(query.productionPurpose)
      const similarConditions = hasSimilarConditions(
        query.conditions,
        record.conditions,
      )
      const keywordGroups = getKeywordGroupMatches(query.prompt, previousText)
      const explicitKeywords = getExplicitKeywordMatches(
        query.keywords,
        previousText,
      )
      const matchedTags = getTagMatches(query.selectedTags, record.tags ?? [])
      const directKeywordMatch =
        keywordGroups.length > 0 || explicitKeywords.length > 0
      const conditionMatches = [
        sameModel,
        samePurpose,
        similarConditions,
      ].filter(Boolean).length

      if (!directKeywordMatch && matchedTags.length === 0 && conditionMatches < 2) {
        return []
      }

      const matchReasons: string[] = []
      if (sameModel) {
        const model = modelById.get(generation.modelId)
        matchReasons.push(
          `동일 모델${model ? `: ${model.platformName} · ${model.modelName}` : ''}`,
        )
      }
      if (samePurpose) {
        matchReasons.push(`동일 제작 목적: ${record.productionPurpose}`)
      }
      if (similarConditions) {
        matchReasons.push('영상 길이 ±20% 이내 · 제작 조건 3개 이상 일치')
      }
      if (keywordGroups.length > 0) {
        matchReasons.push(`프롬프트 관련 키워드: ${keywordGroups.join(', ')}`)
      }
      if (explicitKeywords.length > 0) {
        matchReasons.push(`검색 키워드: ${explicitKeywords.join(', ')}`)
      }
      if (matchedTags.length > 0) {
        matchReasons.push(`사용자 태그: ${matchedTags.join(', ')}`)
      }

      return [{
        record,
        generation,
        project: projectById.get(generation.projectId),
        scene: sceneById.get(generation.sceneId),
        model: modelById.get(generation.modelId),
        matchReasons,
        score: conditionMatches + keywordGroups.length * 2 +
          explicitKeywords.length * 3 + matchedTags.length * 3,
      }]
    })
    .sort((first, second) =>
      second.score - first.score ||
      (second.record.createdAt ?? second.generation.createdAt).localeCompare(
        first.record.createdAt ?? first.generation.createdAt,
      ),
    )
}
