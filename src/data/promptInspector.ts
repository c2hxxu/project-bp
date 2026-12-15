export type PromptCheckStatus = 'pass' | 'review' | 'risk' | 'skipped'

export interface PromptCheckItem {
  id: string
  title: string
  status: PromptCheckStatus
  reason: string
  suggestion: string
  expressions: string[]
}

export interface PromptInspectionInput {
  prompt: string
  productionPurpose: string
  desiredVideoLengthSeconds: number
  modelVideoLengthSeconds: number | null
  personAppears: boolean
  usesReferenceImage: boolean
  includesDialogue: boolean
  cameraMovementNeeded: boolean
  promptLengthLimit: number | null
}

export interface PromptInspectionResult {
  items: PromptCheckItem[]
  confirmedItems: PromptCheckItem[]
  reviewItems: PromptCheckItem[]
  riskItems: PromptCheckItem[]
  applicableCount: number
  completionRate: number
  riskExpressions: string[]
  suggestions: string[]
  improvedPrompt: string
  promptCharacterCount: number
}

const CONSISTENCY_TERMS = [
  '동일 인물',
  '같은 인물',
  '얼굴 유지',
  '외형 유지',
  '인물 일관성',
  '얼굴 일관성',
  '인물 외형 일관성',
  '얼굴 동일하게',
  'same person',
  'same character',
  'same face',
  'consistent face',
  'character consistency',
  'character remains the same',
  'identity consistent',
]

const REFERENCE_IMAGE_TERMS = [
  '레퍼런스 이미지',
  '참고 이미지',
  '참조 이미지',
  '참조 사진',
  '참고 이미지 기반',
  '업로드한 이미지',
  '첨부 이미지',
  '이미지를 기준',
  'reference image',
  'image reference',
  'uploaded image',
  'uploaded reference',
  'use the reference',
]

const SUBJECT_TERMS = [
  '인물',
  '사람',
  '기자',
  '남성',
  '여성',
  '아이',
  '제품',
  '상품',
  '브랜드',
  '자동차',
  '차량',
  '건물',
  '동물',
  '고양이',
  '강아지',
  '캐릭터',
  '음식',
  'person',
  'man',
  'woman',
  'reporter',
  'child',
  'product',
  'brand',
  'car',
  'building',
  'animal',
  'cat',
  'dog',
  'character',
  'food',
]

const MOTION_TERMS = [
  '카메라 이동',
  '카메라가 이동',
  '카메라를 따라',
  '팬',
  '틸트',
  '줌인',
  '줌아웃',
  '트래킹',
  '돌리',
  '회전',
  '따라간다',
  '좌우 이동',
  '상하 이동',
  'camera moves',
  'camera movement',
  'moves',
  'pan',
  'pans',
  'tilt',
  'tilts',
  'zoom',
  'zooms',
  'tracking shot',
  'tracks',
  'dolly',
  'push in',
  'pull back',
  'camera follows',
  'follows',
  'rotate',
  'rotates',
]

const DIRECTION_TERMS = [
  '왼쪽에서 오른쪽',
  '오른쪽에서 왼쪽',
  '위에서 아래',
  '아래에서 위',
  '정면',
  '측면',
  '위쪽',
  '아래쪽',
  '왼쪽으로',
  '오른쪽으로',
  '위로',
  '아래로',
  '왼쪽',
  '오른쪽',
  '전진',
  '후진',
  '로우 앵글',
  '하이 앵글',
  '탑뷰',
  'left to right',
  'right to left',
  'top-down',
  'bottom-up',
  'front view',
  'side view',
  'low angle',
  'high angle',
  'overhead',
  'forward',
  'backward',
  'close-up',
  'wide shot',
]

const BACKGROUND_TERMS = [
  '배경',
  '장소',
  '거리',
  '사무실',
  '해변',
  '도시',
  '실내',
  '실외',
  '카페',
  '공원',
  '무대',
  '숲',
  '공장',
  '밤거리',
  '스튜디오',
  '교실',
  '주방',
  '침실',
  '산',
  '사막',
  'background',
  'location',
  'street',
  'office',
  'beach',
  'city',
  'indoors',
  'outdoors',
  'cafe',
  'park',
  'stage',
  'forest',
  'factory',
  'studio',
  'classroom',
  'kitchen',
  'bedroom',
  'mountain',
  'desert',
]

const NO_BACKGROUND_TERMS = [
  '배경 없음',
  '배경 없이',
  '배경을 없애',
  'no background',
  'without a background',
  'backgroundless',
]

const DIALOGUE_TERMS = [
  '대사',
  '대화',
  '말한다',
  '말하며',
  '말하기',
  'dialogue',
  'speaks',
  'says',
  'say ',
]

const LANGUAGE_TERMS = [
  '한국어',
  '한국말',
  '영어',
  '일본어',
  '중국어',
  '스페인어',
  'korean',
  'english',
  'japanese',
  'chinese',
  'spanish',
]

const AUDIO_MODE_TERMS = [
  '립싱크',
  '입 모양',
  '음성',
  '목소리',
  '내레이션',
  '나레이션',
  'voice',
  'lip sync',
  'lip-sync',
  'voiceover',
  'narration',
  'spoken audio',
]

const CLOTHING_TERMS = [
  '의상 유지',
  '의상을 유지',
  '같은 의상',
  '복장 유지',
  '복장을 유지',
  '같은 복장',
  '같은 옷',
  '같은 외형',
  '헤어스타일 유지',
  '헤어스타일을 유지',
  '같은 헤어스타일',
  '옷을 유지',
  '옷 유지',
  '의상 일관성',
  '외형 유지',
  'same outfit',
  'same clothing',
  'same clothes',
  'same character and outfit',
  "same character's face and outfit",
  'same character’s face and outfit',
  "same character's face, hair, and clothes",
  'same character’s face, hair, and clothes',
  'same face and outfit',
  'same appearance',
  'consistent appearance',
  'same hairstyle',
  'wardrobe consistency',
  'consistent outfit',
  'clothing remains',
  'appearance stays',
]

const AVOID_TEXT_TERMS = [
  '텍스트 없이',
  '글자 없이',
  '문자 없음',
  '텍스트 없음',
  '자막 없음',
  '워터마크 없이',
  '워터마크 없음',
  '로고 없음',
  '글자 생성하지 않',
  '문자 생성하지 말',
  'no text',
  'without text',
  'no lettering',
  'no subtitles',
  'without subtitles',
  'no watermark',
  'without watermark',
  'no logo',
]

const ADD_TEXT_TERMS = [
  '자막',
  '텍스트 삽입',
  '글자를 넣',
  '제목 문구',
  '화면에 문구',
  '로고 삽입',
  '워터마크 삽입',
  'subtitle',
  'captions',
  'text overlay',
  'add text',
  'title card',
]

const AMBIGUOUS_TERMS = [
  '적당히',
  '적절히',
  '알아서',
  '멋지게',
  '예쁘게',
  '자연스럽게',
  '분위기 있게',
  '감각적으로',
  '조금',
  '아름답게',
  'somehow',
  'as needed',
  'nice',
  'beautiful',
  'cool',
  'make it good',
  'something like',
  'maybe',
  'a bit',
]

const NO_DIALOGUE_TERMS = [
  '대사 없음',
  '대사 없이',
  '말하지 않는다',
  '음성 없음',
  'no dialogue',
  'without dialogue',
  'no speech',
  'silent scene',
  'mute audio',
]

const POSITIVE_DIALOGUE_TERMS = [
  '대사',
  '대화',
  '말한다',
  '말하며',
  'speaks',
  'says',
  'dialogue',
  'say ',
]

const PERSON_TERMS = [
  '인물',
  '사람',
  '기자',
  '남성',
  '여성',
  '아이',
  'person',
  'people',
  'man',
  'woman',
  'reporter',
  'child',
  'character',
]

const NO_PERSON_TERMS = [
  '인물 없이',
  '사람 없이',
  '사람이 없는',
  '인물이 없는',
  'no people',
  'no person',
  'without people',
  'without a person',
]

const CHANGE_REFERENCE_TERMS = [
  '얼굴을 바꿔',
  '외형을 변경',
  'change the face',
  'different face',
  'alter the appearance',
]

function includesAny(text: string, terms: string[]): boolean {
  return terms.some((term) => includesTerm(text, term))
}

function getMatches(text: string, terms: string[]): string[] {
  return terms.filter((term) => includesTerm(text, term))
}

function includesTerm(text: string, term: string): boolean {
  const normalizedTerm = term.toLocaleLowerCase().trim()
  if (/^[a-z0-9][a-z0-9\s-]*$/.test(normalizedTerm)) {
    const escapedTerm = normalizedTerm
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\s+/g, '\\s+')
    return new RegExp(
      `(^|[^a-z0-9])${escapedTerm}(?=$|[^a-z0-9])`,
      'i',
    ).test(text)
  }
  return text.toLocaleLowerCase().includes(normalizedTerm)
}

function createItem(
  id: string,
  title: string,
  status: PromptCheckStatus,
  reason: string,
  suggestion = '',
  expressions: string[] = [],
): PromptCheckItem {
  return { id, title, status, reason, suggestion, expressions }
}

function getDurationExpressions(prompt: string): Array<{
  text: string
  seconds: number
}> {
  const matches =
    prompt.match(/\d+(?:\.\d+)?\s*(?:초|seconds?|secs?|s)(?![a-z])/gi) ?? []
  return matches
    .map((text) => ({ text, seconds: Number.parseFloat(text) }))
    .filter((match) => Number.isFinite(match.seconds))
}

function getContradictions(input: PromptInspectionInput): string[] {
  const normalizedPrompt = input.prompt.toLocaleLowerCase()
  const contradictions: string[] = []
  const hasFixedCamera = includesAny(normalizedPrompt, [
    '고정 카메라',
    '카메라 고정',
    '움직이지 않는 카메라',
    'static camera',
    'locked camera',
    'locked-off camera',
  ])
  const hasMovingCamera = includesAny(normalizedPrompt, [
    '카메라 이동',
    '카메라가 이동',
    '팬',
    '트래킹',
    '줌인',
    '줌아웃',
    'camera moves',
    'pan',
    'tracking shot',
    'dolly',
    'zoom',
  ])
  if (
    (hasFixedCamera && hasMovingCamera) ||
    (input.cameraMovementNeeded && hasFixedCamera && !hasMovingCamera)
  ) {
    contradictions.push('카메라 고정과 카메라 이동 지시가 함께 감지됨')
  }

  const hasNoDialogue = includesAny(normalizedPrompt, NO_DIALOGUE_TERMS)
  const hasDialogue = includesAny(normalizedPrompt, POSITIVE_DIALOGUE_TERMS)
  if (
    (hasDialogue && hasNoDialogue) ||
    (input.includesDialogue && hasNoDialogue) ||
    (!input.includesDialogue && hasDialogue)
  ) {
    contradictions.push('대사 포함 설정과 프롬프트의 대사 지시가 일치하지 않음')
  }

  const hasAvoidText = includesAny(normalizedPrompt, AVOID_TEXT_TERMS)
  const hasAddText = includesAny(normalizedPrompt, ADD_TEXT_TERMS)
  if (hasAvoidText && hasAddText) {
    contradictions.push('텍스트·자막을 금지하면서 삽입하도록 지시함')
  }

  if (
    (!input.personAppears &&
      includesAny(normalizedPrompt, PERSON_TERMS) &&
      !includesAny(normalizedPrompt, NO_PERSON_TERMS)) ||
    (input.personAppears &&
      includesAny(normalizedPrompt, NO_PERSON_TERMS))
  ) {
    contradictions.push('인물 등장 설정과 프롬프트의 인물 조건이 일치하지 않음')
  }

  if (
    input.usesReferenceImage &&
    includesAny(normalizedPrompt, CHANGE_REFERENCE_TERMS)
  ) {
    contradictions.push('레퍼런스 이미지의 인물 외형을 변경하라는 표현이 있음')
  }

  return contradictions
}

function getItemTitle(
  personAppears: boolean,
  usesReferenceImage: boolean,
): string {
  if (personAppears && usesReferenceImage) {
    return '인물·레퍼런스 일관성 유지'
  }
  if (usesReferenceImage) {
    return '레퍼런스 이미지 일관성'
  }
  return '인물 일관성 유지 조건'
}

function getItemExpressions(items: PromptCheckItem[]): string[] {
  return [...new Set(items.flatMap((item) => item.expressions))]
}

export function inspectPrompt(
  input: PromptInspectionInput,
): PromptInspectionResult {
  const prompt = input.prompt.trim()
  const normalizedPrompt = prompt.toLocaleLowerCase()
  const consistencyTerms = getMatches(prompt, CONSISTENCY_TERMS)
  const referenceImageTerms = getMatches(prompt, REFERENCE_IMAGE_TERMS)
  const motionTerms = getMatches(prompt, MOTION_TERMS)
  const directionTerms = getMatches(prompt, DIRECTION_TERMS)
  const dialogueTerms = getMatches(prompt, DIALOGUE_TERMS)
  const languageTerms = getMatches(prompt, LANGUAGE_TERMS)
  const audioModeTerms = getMatches(prompt, AUDIO_MODE_TERMS)
  const durationExpressions = getDurationExpressions(prompt)
  const targetDurationMatches = durationExpressions.filter(
    (expression) =>
      Math.abs(expression.seconds - input.desiredVideoLengthSeconds) < 0.01,
  )
  const ambiguousExpressions = getMatches(prompt, AMBIGUOUS_TERMS)
  const contradictions = getContradictions({ ...input, prompt })
  const characters = [...prompt].length
  const items: PromptCheckItem[] = []

  if (!input.personAppears && !input.usesReferenceImage) {
    items.push(
      createItem(
        'consistency',
        getItemTitle(input.personAppears, input.usesReferenceImage),
        'skipped',
        '인물 또는 레퍼런스 이미지가 선택되지 않아 검사하지 않았습니다.',
      ),
    )
  } else {
    const personConditionMet =
      !input.personAppears || consistencyTerms.length > 0
    const referenceConditionMet =
      !input.usesReferenceImage || referenceImageTerms.length > 0
    const isConsistent = personConditionMet && referenceConditionMet
    const missingConditions = [
      ...(input.personAppears && !personConditionMet
        ? ['동일 인물·얼굴·외형 유지']
        : []),
      ...(input.usesReferenceImage && !referenceConditionMet
        ? ['레퍼런스 이미지를 기준으로 주요 요소를 유지']
        : []),
    ]
    items.push(
      createItem(
        'consistency',
        getItemTitle(input.personAppears, input.usesReferenceImage),
        isConsistent ? 'pass' : 'review',
        isConsistent
          ? '일관성 유지와 관련된 키워드가 확인되었습니다.'
          : `다음 조건을 확인할 수 없습니다: ${missingConditions.join(', ')}.`,
        [
          input.personAppears
            ? '같은 인물의 얼굴·외형을 유지하도록 구체적으로 적어 주세요.'
            : '',
          input.usesReferenceImage
            ? '레퍼런스 이미지의 핵심 요소를 보존하도록 적어 주세요.'
            : '',
        ]
          .filter(Boolean)
          .join(' '),
      ),
    )
  }

  if (!input.cameraMovementNeeded) {
    items.push(
      createItem(
        'camera',
        '카메라 움직임 및 촬영 방향',
        'skipped',
        '카메라 움직임이 필요하지 않다고 선택하여 검사에서 제외했습니다.',
      ),
    )
  } else {
    const cameraIsFixed = includesAny(prompt, [
      '고정 카메라',
      '카메라 고정',
      '움직이지 않는 카메라',
      'static camera',
      'locked camera',
      'locked-off camera',
    ])
    const hasMotion = motionTerms.length > 0
    const hasDirection = directionTerms.length > 0
    const cameraContradiction = cameraIsFixed
    const cameraConditionMet = hasMotion && hasDirection
    const cameraStatus = cameraContradiction
      ? 'risk'
      : cameraConditionMet
        ? 'pass'
        : 'review'
    items.push(
      createItem(
        'camera',
        '카메라 움직임 및 촬영 방향',
        cameraStatus,
        cameraContradiction
          ? '카메라 움직임이 필요하다고 선택했지만 프롬프트에 고정 카메라 조건이 있습니다.'
          : cameraConditionMet
            ? '카메라 움직임과 방향을 나타내는 키워드가 확인되었습니다.'
            : '카메라 움직임과 구체적인 방향·앵글이 모두 확인되지 않았습니다.',
        '팬·줌·트래킹 등 움직임과 좌우·상하·정면·로우 앵글 등 촬영 방향을 함께 지정해 주세요.',
        cameraContradiction
          ? ['고정 카메라', ...motionTerms]
          : [],
      ),
    )
  }

  const foundSubjectTerms = getMatches(prompt, SUBJECT_TERMS)
  const subjectTerms =
    !input.personAppears && includesAny(prompt, NO_PERSON_TERMS)
      ? foundSubjectTerms.filter(
          (term) =>
            !PERSON_TERMS.some(
              (personTerm) =>
                personTerm.toLocaleLowerCase() === term.toLocaleLowerCase(),
            ),
        )
      : foundSubjectTerms
  items.push(
    createItem(
      'subject',
      '촬영 대상 명시',
      subjectTerms.length > 0 ? 'pass' : 'review',
      subjectTerms.length > 0
        ? `대상 후보 키워드 ${subjectTerms.slice(0, 3).join(', ')}를 확인했습니다.`
        : `구체적인 촬영 대상을 나타내는 사전 정의 키워드를 찾지 못했습니다.${input.productionPurpose ? ` ‘${input.productionPurpose}’ 목적에 맞는 대상을 확인하세요.` : ''}`,
      `누가 또는 무엇이 중심인지, 어떤 행동을 하는지 명시해 주세요.${input.productionPurpose ? ` 제작 목적 ‘${input.productionPurpose}’에 맞는 구체 대상을 추가하세요.` : ''}`,
      subjectTerms,
    ),
  )

  const distinctDurations = [
    ...new Set(durationExpressions.map((expression) => expression.seconds)),
  ]
  const durationMismatch = durationExpressions.some(
    (expression) =>
      Math.abs(expression.seconds - input.desiredVideoLengthSeconds) >= 0.01,
  )
  const selectedModelTooShort =
    input.modelVideoLengthSeconds !== null &&
    input.desiredVideoLengthSeconds > input.modelVideoLengthSeconds
  // 프롬프트 속 시간 표현은 전체 영상 길이·장면 길이·대사 발화 길이 등 의미가 다를 수 있어
  // 숫자가 다르다는 이유만으로 위험으로 확정하지 않고 사용자 확인 필요로 둔다.
  const durationStatus =
    durationMismatch || distinctDurations.length > 1
      ? 'review'
      : targetDurationMatches.length > 0 && !selectedModelTooShort
        ? 'pass'
        : 'review'
  const durationReason =
    durationMismatch || distinctDurations.length > 1
      ? `선택 길이 ${input.desiredVideoLengthSeconds}초와 다른 시간 표현이 함께 있습니다: ${durationExpressions.map((expression) => expression.text).join(', ')}. 장면 길이나 대사 길이일 수 있어 규칙만으로는 의미를 확정할 수 없습니다.`
      : selectedModelTooShort
        ? `희망 길이 ${input.desiredVideoLengthSeconds}초가 선택 모델 정보의 ${input.modelVideoLengthSeconds}초보다 깁니다. 모델의 실제 지원 길이를 확인하세요.`
        : targetDurationMatches.length > 0
          ? `희망 길이 ${input.desiredVideoLengthSeconds}초를 프롬프트에서 확인했습니다.`
          : `희망 길이 ${input.desiredVideoLengthSeconds}초를 명시한 표현을 찾지 못했습니다.`
  items.push(
    createItem(
      'duration',
      '영상 길이 명시',
      durationStatus,
      durationReason,
      durationMismatch || distinctDurations.length > 1
        ? `각 시간 표현이 전체 영상 길이인지, 장면·대사 길이인지 확인하고 전체 길이는 ${input.desiredVideoLengthSeconds}초로 명확히 적어 주세요.`
        : `${input.desiredVideoLengthSeconds}초 길이를 프롬프트에 명시하고, 선택한 모델이 해당 길이를 지원하는지 확인해 주세요.`,
      durationMismatch || distinctDurations.length > 1
        ? durationExpressions.map((expression) => expression.text)
        : [],
    ),
  )

  const backgroundTerms = getMatches(prompt, BACKGROUND_TERMS)
  const noBackgroundTerms = getMatches(prompt, NO_BACKGROUND_TERMS)
  const backgroundStatus =
    noBackgroundTerms.length > 0
      ? 'review'
      : backgroundTerms.length > 0
        ? 'pass'
        : 'review'
  items.push(
    createItem(
      'background',
      '배경 및 장소 설명',
      backgroundStatus,
      noBackgroundTerms.length > 0
        ? '배경을 두지 않는다는 표현이 있어 장소 설명이 있는지 직접 확인해야 합니다.'
        : backgroundTerms.length > 0
          ? `배경·장소 후보 키워드 ${backgroundTerms.slice(0, 3).join(', ')}를 확인했습니다.`
          : '배경이나 장소를 나타내는 사전 정의 키워드를 찾지 못했습니다.',
      '실내·실외, 장소, 시간대, 조명 등 장면의 배경 정보를 구체적으로 추가해 주세요.',
      [...backgroundTerms, ...noBackgroundTerms],
    ),
  )

  if (!input.includesDialogue) {
    items.push(
      createItem(
        'dialogue',
        '대사와 음성 조건',
        'skipped',
        '대사가 포함되지 않는다고 선택하여 검사에서 제외했습니다.',
      ),
    )
  } else {
    const hasDialogue = dialogueTerms.length > 0
    const hasLanguage = languageTerms.length > 0
    const hasAudioMode = audioModeTerms.length > 0
    const dialogueStatus =
      includesAny(normalizedPrompt, NO_DIALOGUE_TERMS)
        ? 'risk'
        : hasDialogue && hasLanguage && hasAudioMode
          ? 'pass'
          : 'review'
    const dialogueReason =
      dialogueStatus === 'risk'
        ? '대사 포함 설정과 반대로 대사·음성이 없다는 표현이 감지되었습니다.'
        : dialogueStatus === 'pass'
          ? '대사, 언어, 음성 또는 립싱크 조건을 나타내는 키워드가 확인되었습니다.'
          : `대사 ${hasDialogue ? '확인' : '미확인'} · 언어 ${hasLanguage ? '확인' : '미확인'} · 음성/립싱크 ${hasAudioMode ? '확인' : '미확인'}.`
    items.push(
      createItem(
        'dialogue',
        '대사와 음성 조건',
        dialogueStatus,
        dialogueReason,
        '대사 내용을 작성하고 사용할 언어, 음성 또는 내레이션 방식, 인물의 립싱크 여부를 명시해 주세요.',
        dialogueStatus === 'risk'
          ? getMatches(prompt, NO_DIALOGUE_TERMS)
          : [],
      ),
    )
  }

  if (!input.personAppears) {
    items.push(
      createItem(
        'appearance',
        '의상 및 외형 유지 조건',
        'skipped',
        '인물이 등장하지 않는다고 선택하여 검사에서 제외했습니다.',
      ),
    )
  } else {
    const clothingTerms = getMatches(prompt, CLOTHING_TERMS)
    items.push(
      createItem(
        'appearance',
        '의상 및 외형 유지 조건',
        clothingTerms.length > 0 ? 'pass' : 'review',
        clothingTerms.length > 0
          ? '의상·외형의 일관성을 나타내는 키워드가 확인되었습니다.'
          : '의상이나 외형을 장면 내내 유지하라는 조건을 확인하지 못했습니다.',
        '장면이 바뀌어도 같은 의상·색상·헤어스타일을 유지하도록 명시해 주세요.',
        clothingTerms,
      ),
    )
  }

  const avoidTextTerms = getMatches(prompt, AVOID_TEXT_TERMS)
  const addTextTerms = getMatches(prompt, ADD_TEXT_TERMS)
  const textConflict = avoidTextTerms.length > 0 && addTextTerms.length > 0
  items.push(
    createItem(
      'text',
      '불필요한 텍스트 및 워터마크 방지',
      textConflict ? 'risk' : avoidTextTerms.length > 0 ? 'pass' : 'review',
      textConflict
        ? '텍스트를 금지하는 표현과 텍스트·자막을 추가하는 표현이 함께 있습니다.'
        : avoidTextTerms.length > 0
          ? '텍스트·자막·워터마크 방지 표현을 확인했습니다.'
          : '불필요한 글자·자막·로고·워터마크를 방지하는 표현을 확인하지 못했습니다.',
      '화면에 원치 않는 문자·자막·로고·워터마크가 생성되지 않도록 명시해 주세요.',
      textConflict ? [...avoidTextTerms, ...addTextTerms] : [],
    ),
  )

  if (input.promptLengthLimit === null) {
    items.push(
      createItem(
        'length-limit',
        '모델별 프롬프트 길이 제한',
        'review',
        '모델별 문자 수 제한이 설정되지 않았습니다.',
        '선택 모델의 공식 안내를 확인한 뒤 문자 수 제한을 설정해 주세요. 문자 기준은 실제 토큰 제한과 다를 수 있습니다.',
      ),
    )
  } else if (characters > input.promptLengthLimit) {
    items.push(
      createItem(
        'length-limit',
        '모델별 프롬프트 길이 제한',
        'risk',
        `현재 ${characters}자이며 설정한 제한 ${input.promptLengthLimit}자를 초과했습니다.`,
        '프롬프트에서 반복·불필요한 설명을 줄이거나 확인한 모델 제한을 다시 설정해 주세요.',
        [`${characters}자 / 제한 ${input.promptLengthLimit}자`],
      ),
    )
  } else {
    items.push(
      createItem(
        'length-limit',
        '모델별 프롬프트 길이 제한',
        'pass',
        `현재 ${characters}자로 설정한 제한 ${input.promptLengthLimit}자 이내입니다.`,
        '',
      ),
    )
  }

  const ambiguityReason =
    ambiguousExpressions.length > 0
      ? `모호할 수 있는 표현: ${ambiguousExpressions.map((expression) => `“${expression}”`).join(', ')}.`
      : ''
  const contradictionReason =
    contradictions.length > 0
      ? `상충 가능성: ${contradictions.join('; ')}.`
      : ''
  const ambiguityAndContradictionReason = [
    ambiguityReason,
    contradictionReason,
  ]
    .filter(Boolean)
    .join(' ')
  const hasPromptRisks =
    ambiguousExpressions.length > 0 || contradictions.length > 0
  items.push(
    createItem(
      'ambiguity',
      '상충·모호 표현',
      hasPromptRisks ? 'risk' : 'pass',
      hasPromptRisks
        ? ambiguityAndContradictionReason
        : '사전 정의된 상충·모호 키워드를 찾지 못했습니다. 키워드 기반 검사만 수행했습니다.',
      '상충하는 지시 중 한 방향을 선택하고, “적당히” 같은 표현은 대상·행동·수치로 구체화해 주세요.',
      [...ambiguousExpressions, ...contradictions],
    ),
  )

  const applicableItems = items.filter((item) => item.status !== 'skipped')
  const confirmedItems = applicableItems.filter((item) => item.status === 'pass')
  const reviewItems = applicableItems.filter((item) => item.status === 'review')
  const riskItems = applicableItems.filter((item) => item.status === 'risk')
  const suggestions = [
    ...new Set(
      applicableItems
        .filter((item) => item.status !== 'pass' && item.suggestion !== '')
        .map((item) => `- ${item.title}: ${item.suggestion}`),
    ),
  ]
  const improvedPrompt = suggestions.length
    ? `${prompt}\n\n[보완 제안]\n${suggestions.join('\n')}`
    : prompt

  return {
    items,
    confirmedItems,
    reviewItems,
    riskItems,
    applicableCount: applicableItems.length,
    completionRate:
      applicableItems.length > 0
        ? Math.round((confirmedItems.length / applicableItems.length) * 100)
        : 0,
    riskExpressions: getItemExpressions(riskItems),
    suggestions,
    improvedPrompt,
    promptCharacterCount: characters,
  }
}
