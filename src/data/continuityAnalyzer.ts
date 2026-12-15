// FR-09 장면 연속성 검사 — 전체 프롬프트 일괄 분석 (규칙 기반)
// 문자열 처리·키워드 사전·정규표현식만 사용한다. 생성형 AI 분석이 아니다.

export type ContinuityFieldKey =
  | 'character'
  | 'age'
  | 'face'
  | 'hair'
  | 'outfit'
  | 'location'
  | 'timeOfDay'
  | 'lighting'
  | 'colorTone'
  | 'camera'
  | 'cameraMovement'
  | 'aspectRatio'
  | 'fps'
  | 'resolution'
  | 'dialogue'
  | 'language'
  | 'negative'

export type ContinuityStatus =
  | '일치'
  | '불일치'
  | '정보 누락'
  | '의도된 연출 변화'
  | '사용자 확인 필요'

export const CONTINUITY_STATUSES: ContinuityStatus[] = [
  '일치',
  '불일치',
  '정보 누락',
  '의도된 연출 변화',
  '사용자 확인 필요',
]

export type FieldSource = 'rule' | 'common' | 'user' | 'external'

export interface FieldValue {
  value: string
  evidence: string[]
  source: FieldSource
}

export interface AnalyzedScene {
  id: string
  label: string
  text: string
  isFlashback: boolean
  fields: Partial<Record<ContinuityFieldKey, FieldValue>>
}

type FieldGroup =
  | 'identity'
  | 'character'
  | 'environment'
  | 'camera'
  | 'technical'
  | 'dialogue'
  | 'negative'

export interface ContinuityFieldDefinition {
  key: ContinuityFieldKey
  label: string
  group: FieldGroup
  // 모든 장면에 정보가 없어도 '정보 누락'으로 보여 줄 핵심 항목
  core: boolean
}

export const CONTINUITY_FIELDS: ContinuityFieldDefinition[] = [
  { key: 'character', label: '캐릭터 이름·ID', group: 'identity', core: true },
  { key: 'age', label: '나이', group: 'character', core: false },
  { key: 'face', label: '얼굴', group: 'character', core: false },
  { key: 'hair', label: '헤어스타일', group: 'character', core: true },
  { key: 'outfit', label: '의상·색상', group: 'character', core: true },
  { key: 'location', label: '장소·배경', group: 'environment', core: true },
  { key: 'timeOfDay', label: '시간대', group: 'environment', core: true },
  { key: 'lighting', label: '조명', group: 'environment', core: true },
  { key: 'colorTone', label: '색감', group: 'environment', core: false },
  { key: 'camera', label: '카메라 렌즈·구도', group: 'camera', core: false },
  { key: 'cameraMovement', label: '카메라 무빙', group: 'camera', core: false },
  { key: 'aspectRatio', label: '화면 비율', group: 'technical', core: true },
  { key: 'fps', label: 'FPS', group: 'technical', core: true },
  { key: 'resolution', label: '해상도', group: 'technical', core: true },
  { key: 'dialogue', label: '대사', group: 'dialogue', core: false },
  { key: 'language', label: '대사 언어', group: 'dialogue', core: false },
  { key: 'negative', label: '금지 요소', group: 'negative', core: false },
]

export const CONTINUITY_FIELD_KEYS = CONTINUITY_FIELDS.map((field) => field.key)

export function getFieldLabel(key: ContinuityFieldKey): string {
  return CONTINUITY_FIELDS.find((field) => field.key === key)?.label ?? key
}

/* ------------------------------------------------------------------ */
/* 1. 장면 분리                                                         */
/* ------------------------------------------------------------------ */

export interface SceneSplitResult {
  preamble: string
  scenes: Array<{ label: string; number: number | null; text: string }>
  markerFound: boolean
  warnings: string[]
}

// CUT 01, Scene 1, S#1, 장면 1, 컷 1 — 줄 맨 앞에서만 인식한다.
const SCENE_MARKER =
  /^[\s>*#_\-[(【「]*(?:(cut|컷)\s*#?\s*(\d{1,3})|(scene)\s*#?\s*(\d{1,3})|(s)\s*#\s*(\d{1,3})|(장면)\s*#?\s*(\d{1,3}))(?=[\s:：.)\]】」\-–—|,]|$)/iu

function formatMarkerLabel(match: RegExpMatchArray): { label: string; number: number } {
  if (match[1]) {
    const number = Number(match[2])
    return match[1] === '컷'
      ? { label: `컷 ${number}`, number }
      : { label: `CUT ${String(number).padStart(2, '0')}`, number }
  }
  if (match[3]) {
    const number = Number(match[4])
    return { label: `Scene ${number}`, number }
  }
  if (match[5]) {
    const number = Number(match[6])
    return { label: `S#${number}`, number }
  }
  const number = Number(match[8])
  return { label: `장면 ${number}`, number }
}

function stripMarker(line: string, match: RegExpMatchArray): string {
  return line
    .slice(match[0].length)
    .replace(/^[\s:：.)\]】」\-–—|,]+/, '')
    .trim()
}

export function splitScenes(input: string): SceneSplitResult {
  const lines = input.replace(/\r\n?/g, '\n').split('\n')
  const preambleLines: string[] = []
  const scenes: SceneSplitResult['scenes'] = []
  let current: { label: string; number: number | null; lines: string[] } | null = null

  for (const line of lines) {
    const match = line.match(SCENE_MARKER)
    if (match) {
      if (current) {
        scenes.push({
          label: current.label,
          number: current.number,
          text: current.lines.join('\n').trim(),
        })
      }
      const { label, number } = formatMarkerLabel(match)
      const rest = stripMarker(line, match)
      current = { label, number, lines: rest ? [rest] : [] }
    } else if (current) {
      current.lines.push(line)
    } else {
      preambleLines.push(line)
    }
  }
  if (current) {
    scenes.push({
      label: current.label,
      number: current.number,
      text: current.lines.join('\n').trim(),
    })
  }

  const warnings: string[] = []
  const preamble = preambleLines.join('\n').trim()
  if (scenes.length === 0) {
    warnings.push(
      '장면 구분 표시(CUT 01, Scene 1, S#1, 장면 1, 컷 1)를 찾지 못했습니다. 각 장면 첫 줄에 구분 표시를 넣거나, 빈 줄 기준으로 나눈 뒤 장면 이름을 직접 수정해 주세요.',
    )
    return {
      preamble: '',
      scenes: input.trim() ? [{ label: '장면 1', number: 1, text: input.trim() }] : [],
      markerFound: false,
      warnings,
    }
  }

  const numbers = scenes.map((scene) => scene.number)
  const labels = scenes.map((scene) => scene.label)
  if (new Set(labels).size !== labels.length) {
    warnings.push('같은 장면 번호가 두 번 이상 있습니다. 장면 이름을 확인해 주세요.')
  }
  if (
    numbers.some(
      (number, index) =>
        index > 0 && number !== null && numbers[index - 1] !== null && number < (numbers[index - 1] ?? 0),
    )
  ) {
    warnings.push('장면 번호 순서가 뒤바뀐 곳이 있습니다. 입력 순서대로 비교합니다.')
  }
  if (scenes.some((scene) => !scene.text)) {
    warnings.push('내용이 비어 있는 장면이 있습니다. 장면 구분 표시 다음 줄에 프롬프트를 입력해 주세요.')
  }
  if (scenes.length === 1) {
    warnings.push('장면이 1개만 인식되어 장면 간 비교를 할 수 없습니다. 장면 구분 표시를 확인해 주세요.')
  }

  return { preamble, scenes, markerFound: true, warnings }
}

// 장면 구분 표시가 없을 때 빈 줄(단락) 기준으로 나눈다.
export function splitByBlankLines(input: string): SceneSplitResult {
  const blocks = input
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
  return {
    preamble: '',
    scenes: blocks.map((text, index) => ({
      label: `장면 ${index + 1}`,
      number: index + 1,
      text,
    })),
    markerFound: false,
    warnings:
      blocks.length < 2
        ? ['빈 줄로 구분된 단락이 2개 이상 있어야 장면을 나눌 수 있습니다.']
        : ['빈 줄 기준으로 나눈 결과입니다. 장면 이름과 내용을 확인해 주세요.'],
  }
}

/* ------------------------------------------------------------------ */
/* 2. 키워드 사전 (한국어·영어 동의어 → 대표 값)                         */
/* ------------------------------------------------------------------ */

type Lexicon = Array<[canonical: string, pattern: RegExp]>

// 한글 단어 경계: 앞뒤가 한글이 아닌 위치
const KB = '(?<![가-힣])'

const TIME_LEXICON: Lexicon = [
  ['새벽', /새벽|\bdawn\b|daybreak/giu],
  ['아침', /아침|오전|\bmorning\b/giu],
  ['낮', new RegExp(`대낮|한낮|${KB}낮(?=[\\s,.)에의]|$)|\\bdaytime\\b|\\bmidday\\b|\\bnoon\\b|정오|\\bbroad daylight\\b`, 'giu')],
  ['노을', /노을|석양|해\s?질\s?녘|\bsunset\b|golden hour|골든\s?아워|\bdusk\b|황혼/giu],
  ['저녁', /저녁|\bevening\b/giu],
  ['밤', new RegExp(`야간|한밤|${KB}밤(?=[\\s,.)에의하중늦]|$)|\\bnight(?:time)?\\b|\\bmidnight\\b|자정`, 'giu')],
]

const LOCATION_LEXICON: Lexicon = [
  ['사무실', /사무실|오피스|\boffice\b/giu],
  ['거리', /길거리|거리|골목|\bstreets?\b|\balley(?:way)?\b|\bsidewalk\b/giu],
  ['카페', /카페|커피숍|\bcaf[eé]\b|coffee shop/giu],
  ['옥상', /옥상|\brooftop\b/giu],
  ['공원', /공원|\bpark\b/giu],
  ['스튜디오', /스튜디오|\bstudio\b/giu],
  ['해변', /해변|바닷가|해안|\bbeach\b|\bseashore\b|\bcoast\b/giu],
  ['교실', /교실|\bclassroom\b/giu],
  ['학교', /학교|캠퍼스|\bschool\b|\bcampus\b/giu],
  ['운동장', /운동장|\bplayground\b|\bschoolyard\b|\bsports field\b/giu],
  ['거실', /거실|\bliving room\b/giu],
  ['침실', /침실|\bbedroom\b/giu],
  ['주방', /주방|부엌|\bkitchen\b/giu],
  ['숲', new RegExp(`${KB}숲|\\bforest\\b|\\bwoods\\b`, 'giu')],
  ['도시', /도심|도시|\bcity(?:scape)?\b|\bdowntown\b/giu],
  ['지하철', /지하철|\bsubway\b|\bmetro\b/giu],
  ['역', /기차역|\bstation\b|\bplatform\b/giu],
  ['병원', /병원|\bhospital\b/giu],
  ['무대', /무대|공연장|\bstage\b|\bconcert hall\b/giu],
  ['편의점', /편의점|convenience store/giu],
  ['식당', /식당|레스토랑|\brestaurant\b|\bdiner\b/giu],
  ['도서관', /도서관|\blibrary\b/giu],
  ['차 안', /차\s?안|차량\s?내부|\bin(?:side)? (?:a|the) car\b/giu],
  ['회의실', /회의실|meeting room|conference room/giu],
]

const LIGHTING_LEXICON: Lexicon = [
  ['자연광', /자연광|\bnatural light(?:ing)?\b|\bdaylight\b/giu],
  ['햇빛', /햇빛|햇살|\bsunlight\b|\bsunlit\b/giu],
  ['네온', /네온|\bneon\b/giu],
  ['부드러운 조명', /부드러운\s?(?:조명|빛)|소프트\s?(?:라이트|조명)|\bsoft (?:light|lighting)\b|\bdiffused light\b/giu],
  ['강한 조명', /강한\s?(?:조명|빛)|하드\s?라이트|\bhard (?:light|lighting)\b|\bharsh light\b/giu],
  ['역광', /역광|\bbacklit\b|\bbacklight(?:ing)?\b/giu],
  ['림 라이트', /림\s?라이트|\brim light(?:ing)?\b/giu],
  ['로우키', /로우\s?키|\blow[- ]key\b/giu],
  ['하이키', /하이\s?키|\bhigh[- ]key\b/giu],
  ['따뜻한 조명', /따뜻한\s?(?:조명|빛)|웜\s?라이트|\bwarm (?:light|lighting)\b/giu],
  ['차가운 조명', /차가운\s?(?:조명|빛)|쿨\s?라이트|\bcool (?:light|lighting)\b|\bcold light\b/giu],
  ['촛불', /촛불|\bcandle ?light\b/giu],
  ['가로등', /가로등|\bstreet ?lights?\b|\bstreetlamps?\b/giu],
  ['달빛', /달빛|\bmoonlight\b|\bmoonlit\b/giu],
  ['스튜디오 조명', /스튜디오\s?조명|\bstudio light(?:ing)?\b/giu],
  ['형광등', /형광등|\bfluorescent\b/giu],
]

const COLOR_TONE_LEXICON: Lexicon = [
  ['따뜻한 색감', /따뜻한\s?(?:색감|톤)|웜\s?톤|\bwarm (?:tone|tones|color|colors|palette|grade|grading)\b/giu],
  ['차가운 색감', /차가운\s?(?:색감|톤)|쿨\s?톤|\bcool (?:tone|tones|color|colors|palette|grade|grading)\b|\bcold tones?\b/giu],
  ['틸 앤 오렌지', /틸\s?(?:앤|&)?\s?오렌지|\bteal (?:and|&) orange\b/giu],
  ['흑백', /흑백|모노크롬|\bmonochrome\b|\bblack and white\b|\bb&w\b/giu],
  ['파스텔', /파스텔|\bpastel\b/giu],
  ['저채도', /저채도|채도가?\s?낮은|\bdesaturated\b|\bmuted (?:colors|tones|palette)\b/giu],
  ['고채도', /고채도|선명한\s?색감|\bvivid\b|\bhighly saturated\b|\bvibrant colors\b/giu],
  ['세피아', /세피아|\bsepia\b/giu],
  ['필름 톤', /필름\s?(?:톤|룩|느낌)|\bfilm (?:look|grain|tone)\b|\bkodak\b/giu],
]

const CAMERA_LEXICON: Lexicon = [
  ['익스트림 클로즈업', /익스트림\s?클로즈업|\bextreme close[- ]?up\b/giu],
  ['익스트림 클로즈업', /\bECU\b/gu],
  ['클로즈업', /(?<!익스트림\s?)클로즈업|(?<!extreme\s|medium\s)\bclose[- ]?up\b/giu],
  ['클로즈업', /\bCU\b/gu],
  ['미디엄 샷', /미디엄\s?샷|바스트\s?샷|\bmedium (?:close[- ]?up|shot)\b|\bmid[- ]shot\b/giu],
  ['풀 샷', /풀\s?샷|전신\s?샷|\bfull[- ]body shot\b|\bfull shot\b/giu],
  ['와이드 샷', /와이드\s?샷|롱\s?샷|익스트림\s?롱\s?샷|\bwide shot\b|\blong shot\b|\bestablishing shot\b|\bwide angle\b/giu],
  ['오버 더 숄더', /오버\s?더\s?숄더|\bover[- ]the[- ]shoulder\b/giu],
  ['오버 더 숄더', /\bOTS\b/gu],
  ['로우 앵글', /로우\s?앵글|\blow[- ]angle\b/giu],
  ['하이 앵글', /하이\s?앵글|\bhigh[- ]angle\b/giu],
  ['부감', /부감|버드\s?아이|\bbird'?s[- ]eye\b|\btop[- ]down\b|\boverhead shot\b/giu],
  ['아이 레벨', /아이\s?레벨|\beye[- ]level\b/giu],
  ['POV', /\bPOV\b|\bpoint[- ]of[- ]view\b|시점\s?샷|1인칭\s?시점/giu],
]

const MOVEMENT_LEXICON: Lexicon = [
  ['돌리 인', /돌리\s?인|\bdolly[- ]in\b|\bpush[- ]in\b|푸시\s?인/giu],
  ['돌리 아웃', /돌리\s?아웃|\bdolly[- ]out\b|\bpull[- ]out\b|\bpull back\b/giu],
  ['팬', /패닝|(?<![가-힣])팬(?![가-힣])|\bpan(?:s|ning)?\b/giu],
  ['틸트', /틸트|\btilt(?:s|ing)?\b/giu],
  ['트래킹', /트래킹|팔로우\s?샷|따라가는|\btracking\b|\bfollow(?:ing)? shot\b/giu],
  ['핸드헬드', /핸드\s?헬드|\bhand[- ]?held\b/giu],
  ['고정', /고정\s?(?:샷|카메라)|\bstatic (?:shot|camera)\b|\blocked[- ]off\b|\btripod\b/giu],
  ['줌 인', /줌\s?인|\bzoom(?:s|ing)? in\b/giu],
  ['줌 아웃', /줌\s?아웃|\bzoom(?:s|ing)? out\b/giu],
  ['크레인', /크레인|\bcrane\b|\bjib\b/giu],
  ['오빗', /오빗|회전하며|\borbit(?:s|ing)?\b|\b360[- ]degree\b/giu],
  ['스테디캠', /스테디캠|\bsteadicam\b|\bgimbal\b|짐벌/giu],
  ['드론', /드론|\bdrone\b|\baerial\b/giu],
]

const FACE_LEXICON: Lexicon = [
  ['안경', /안경|\bglasses\b|\bspectacles\b/giu],
  ['주근깨', /주근깨|\bfreckles?\b/giu],
  ['턱수염', /턱수염|수염|\bbeard(?:ed)?\b|\bstubble\b/giu],
  ['콧수염', /콧수염|\bmustache\b|\bmoustache\b/giu],
  ['흉터', /흉터|\bscar\b/giu],
  ['보조개', /보조개|\bdimples?\b/giu],
  ['짙은 화장', /짙은\s?화장|진한\s?메이크업|\bheavy makeup\b/giu],
  ['내추럴 메이크업', /내추럴\s?메이크업|옅은\s?화장|\bnatural makeup\b|\bno[- ]makeup\b/giu],
  ['날렵한 턱선', /날렵한\s?턱선|\bsharp jawline\b/giu],
  ['둥근 얼굴', /둥근\s?얼굴|\bround face\b/giu],
  ['타투', /타투|문신|\btattoo(?:s|ed)?\b/giu],
  ['귀걸이', /귀걸이|\bearrings?\b/giu],
]

const HAIR_LEXICON: Lexicon = [
  ['단발', /단발|\bbob(?: cut)?\b|\bshoulder[- ]length hair\b/giu],
  ['짧은 머리', /짧은\s?(?:[가-힣]{1,3}\s)?머리|숏컷|숏\s?헤어|\bshort(?:\s[a-z]+)?\shair\b|\bshort[- ]haired\b|\bcropped hair\b/giu],
  ['긴 머리', /(?<![가-힣])긴\s?(?:[가-힣]{1,3}\s)?머리|장발|롱\s?헤어|\blong(?:\s[a-z]+)?\shair\b|\blong[- ]haired\b/giu],
  ['포니테일', /포니테일|묶은\s?머리|하나로\s?묶은|\bponytail\b/giu],
  ['올림머리', /올림머리|번\s?헤어|똥머리|\bhair bun\b|\bbun\b|\bupdo\b/giu],
  ['웨이브', /곱슬|웨이브|파마|\bcurly\b|\bwavy\b|\bcurls\b/giu],
  ['생머리', /생머리|스트레이트\s?헤어|\bstraight hair\b/giu],
  ['앞머리', /앞머리|\bbangs\b|\bfringe\b/giu],
  ['삭발', /삭발|버즈컷|\bbuzz ?cut\b|\bshaved head\b/giu],
  ['땋은 머리', /땋은\s?머리|\bbraids?\b|\bbraided\b/giu],
  ['검은 머리', /흑발|검은\s?머리|검정\s?머리|\bblack hair(?:ed)?\b|\bdark hair(?:ed)?\b/giu],
  ['갈색 머리', /갈색\s?머리|브라운\s?헤어|\bbrown hair(?:ed)?\b|\bbrunette\b/giu],
  ['금발', /금발|\bblonde?\b/giu],
  ['은발', /은발|백발|회색\s?머리|\bsilver hair\b|\bgr[ae]y hair\b|\bwhite hair\b/giu],
  ['붉은 머리', /빨간\s?머리|붉은\s?머리|\bred hair\b|\bredhead\b|\bginger\b/giu],
]

const GARMENT_LEXICON: Lexicon = [
  ['트렌치코트', /트렌치\s?코트|\btrench ?coat\b/giu],
  ['정장', /정장|수트|슈트|\bsuit\b/giu],
  ['블레이저', /블레이저|\bblazer\b/giu],
  ['블라우스', /블라우스|\bblouse\b/giu],
  ['티셔츠', /티셔츠|반팔\s?티|\bt-?shirt\b|\btee\b/giu],
  ['셔츠', /(?<!티)셔츠|와이셔츠|\bshirt\b|\bbutton[- ]up\b/giu],
  ['후드티', /후드티|후디|후드\s?집업|\bhoodie\b/giu],
  ['재킷', /재킷|자켓|\bjacket\b/giu],
  ['코트', /(?<!트렌치\s?)코트|(?<!trench\s?|lab\s)\bcoat\b/giu],
  ['원피스', /원피스|드레스|\bdress\b|\bgown\b/giu],
  ['치마', /치마|스커트|\bskirt\b/giu],
  ['청바지', /청바지|데님\s?(?:팬츠|바지)|\bjeans\b|\bdenim\b/giu],
  ['바지', /슬랙스|(?<![가-힣])바지|\bpants\b|\btrousers\b|\bslacks\b/giu],
  ['니트', /니트|스웨터|\bsweater\b|\bknit(?:wear)?\b|\bjumper\b/giu],
  ['가디건', /가디건|카디건|\bcardigan\b/giu],
  ['교복', /교복|\bschool uniform\b/giu],
  ['유니폼', /유니폼|제복|\buniform\b/giu],
  ['넥타이', /넥타이|\bnecktie\b|\btie\b/giu],
  ['한복', /한복|\bhanbok\b/giu],
  ['운동화', /운동화|스니커즈|\bsneakers?\b|\btrainers\b/giu],
  ['부츠', /부츠|\bboots?\b/giu],
  ['모자', /모자|비니|\bcap\b|\bhat\b|\bbeanie\b/giu],
  ['앞치마', /앞치마|\bapron\b/giu],
  ['가운', /가운|\blab coat\b|\brobe\b/giu],
  ['조끼', /조끼|베스트|\bvest\b/giu],
]

const COLOR_LEXICON: Lexicon = [
  ['네이비', /네이비|남색|\bnavy(?: blue)?\b/giu],
  ['검정', /검은|검정색?|까만|블랙|\bblack\b/giu],
  ['흰색', /흰|하얀|화이트|\bwhite\b/giu],
  ['회색', /회색|그레이|\bgr[ae]y\b|\bcharcoal\b/giu],
  ['빨강', /빨간|붉은|레드|\bred\b|\bcrimson\b/giu],
  ['파랑', /파란|푸른|블루|\bblue\b/giu],
  ['초록', /초록|녹색|그린|\bgreen\b|\bolive\b/giu],
  ['노랑', /노란|옐로우?|\byellow\b|\bmustard\b/giu],
  ['베이지', /베이지|\bbeige\b|\btan\b|\bcamel\b/giu],
  ['갈색', /갈색|브라운|\bbrown\b/giu],
  ['분홍', /분홍|핑크|\bpink\b/giu],
  ['보라', /보라|퍼플|\bpurple\b|\bviolet\b/giu],
  ['카키', /카키|\bkhaki\b/giu],
  ['아이보리', /아이보리|크림색|\bivory\b|\bcream\b|\boff-white\b/giu],
]

const COLOR_MODIFIER = /(?:짙은|진한|연한|밝은|어두운|딥|다크|라이트|\bdark\b|\blight\b|\bdeep\b|\bpale\b|\bbright\b)\s*$/iu

const FLASHBACK_PATTERN =
  /회상|플래시백|과거\s?장면|어린\s?시절|몇\s?년\s?전|\bflash ?back\b|\byears (?:earlier|ago)\b|\bchildhood\b/iu

/* ------------------------------------------------------------------ */
/* 3. 라벨(항목명: 값) 인식                                              */
/* ------------------------------------------------------------------ */

const LABEL_ALIASES: Array<[ContinuityFieldKey, string[]]> = [
  ['cameraMovement', ['카메라 무빙', '카메라 움직임', '카메라무빙', '무빙', 'camera movement', 'camera motion', 'movement']],
  ['camera', ['카메라', '렌즈', '구도', '샷', 'camera', 'lens', 'shot', 'framing', 'composition']],
  ['character', ['캐릭터 id', '캐릭터', '등장인물', '인물', '주인공', 'character id', 'character', 'subject', 'char id', 'id']],
  ['age', ['나이', '연령', 'age']],
  ['face', ['얼굴', '외모', '외형', 'facial features', 'face', 'appearance']],
  ['hair', ['헤어스타일', '헤어', '머리', 'hairstyle', 'hair']],
  ['outfit', ['의상', '복장', '착장', '옷', 'outfit', 'costume', 'wardrobe', 'clothing']],
  ['location', ['장소', '배경', '로케이션', 'location', 'setting', 'background', 'place']],
  ['timeOfDay', ['시간대', 'time of day', 'time']],
  ['lighting', ['조명', 'lighting', 'light']],
  ['colorTone', ['색감', '컬러 톤', '톤', 'color grading', 'color tone', 'colour', 'color', 'grading', 'palette']],
  ['aspectRatio', ['화면 비율', '화면비', '비율', 'aspect ratio', 'ratio']],
  ['fps', ['프레임레이트', '프레임', 'frame rate', 'framerate', 'fps']],
  ['resolution', ['해상도', 'resolution']],
  ['dialogue', ['대사', '내레이션', 'dialogue', 'narration', 'voiceover', 'line', 'vo']],
  ['language', ['언어', 'language']],
  ['negative', ['금지 요소', '네거티브 프롬프트', '네거티브', '금지', '제외', 'negative prompt', 'negative', 'avoid']],
]

const LABEL_LOOKUP = new Map<string, ContinuityFieldKey>()
for (const [key, aliases] of LABEL_ALIASES) {
  for (const alias of aliases) {
    LABEL_LOOKUP.set(alias.toLowerCase(), key)
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const ALL_ALIASES = [...LABEL_LOOKUP.keys()].sort((a, b) => b.length - a.length)
const LABEL_PATTERN = new RegExp(
  `(?:^|[\\s,;|/(\\[·•\\-])(${ALL_ALIASES.map(escapeRegExp).join('|')})\\s*[:：]`,
  'giu',
)

type LabeledValue = { key: ContinuityFieldKey; value: string; evidence: string }

function extractLabeledValues(text: string): LabeledValue[] {
  const results: LabeledValue[] = []
  for (const line of text.split('\n')) {
    const matches = [...line.matchAll(LABEL_PATTERN)]
    matches.forEach((match, index) => {
      const key = LABEL_LOOKUP.get(match[1].toLowerCase())
      if (!key || match.index === undefined) {
        return
      }
      const start = match.index + match[0].length
      const nextMatch = matches[index + 1]
      const end = nextMatch?.index ?? line.length
      const value = line
        .slice(start, end)
        .replace(/^[\s"'“”]+|[\s,;|/·"'“”]+$/g, '')
        .replace(/(?<!\d)[.。]+$/u, '')
        .trim()
      if (value) {
        results.push({ key, value, evidence: line.trim() })
      }
    })
  }
  return results
}

/* ------------------------------------------------------------------ */
/* 4. 키워드 추출                                                       */
/* ------------------------------------------------------------------ */

function splitClauses(text: string): string[] {
  return text
    .split(/\n|(?<=[.!?。])\s+|;\s*/)
    .map((clause) => clause.trim())
    .filter(Boolean)
}

type LexiconHit = { canonical: string; raw: string; clause: string }

function scanLexicon(text: string, lexicon: Lexicon): LexiconHit[] {
  const hits: LexiconHit[] = []
  for (const clause of splitClauses(text)) {
    for (const [canonical, pattern] of lexicon) {
      pattern.lastIndex = 0
      for (const match of clause.matchAll(pattern)) {
        hits.push({ canonical, raw: match[0].trim(), clause })
      }
    }
  }
  return hits
}

function canonicalSet(text: string, lexicon: Lexicon): string[] {
  const set = new Set(scanLexicon(text, lexicon).map((hit) => hit.canonical))
  return [...set].sort()
}

type OutfitHit = { canonical: string; raw: string; clause: string }

function scanOutfit(text: string): OutfitHit[] {
  const hits: OutfitHit[] = []
  for (const clause of splitClauses(text)) {
    for (const [garment, pattern] of GARMENT_LEXICON) {
      pattern.lastIndex = 0
      for (const match of clause.matchAll(pattern)) {
        if (match.index === undefined) {
          continue
        }
        // 의상 바로 앞(같은 절 24자 이내)에서 가장 가까운 색상을 찾는다.
        const windowStart = Math.max(0, match.index - 24)
        const before = clause.slice(windowStart, match.index)
        let best: { canonical: string; index: number } | null = null
        for (const [color, colorPattern] of COLOR_LEXICON) {
          colorPattern.lastIndex = 0
          for (const colorMatch of before.matchAll(colorPattern)) {
            if (colorMatch.index !== undefined && (!best || colorMatch.index > best.index)) {
              best = { canonical: color, index: colorMatch.index }
            }
          }
        }
        let rawStart = match.index
        if (best) {
          rawStart = windowStart + best.index
          const prefix = clause.slice(0, rawStart)
          const modifier = prefix.match(COLOR_MODIFIER)
          if (modifier?.index !== undefined) {
            rawStart = modifier.index
          }
        }
        hits.push({
          canonical: best ? `${best.canonical} ${garment}` : garment,
          raw: clause.slice(rawStart, match.index + match[0].length).trim(),
          clause,
        })
      }
    }
  }
  return hits
}

const ASPECT_RATIOS = ['2.39:1', '2.35:1', '1.85:1', '21:9', '16:9', '9:16', '4:3', '3:4', '1:1', '4:5', '5:4', '3:2', '2:3']
const ASPECT_PATTERN = /(?<![\d.])(\d{1,2}(?:\.\d{1,2})?)\s*[:：]\s*(\d{1,2})(?![\d:])/gu

function scanAspectRatio(text: string): LexiconHit[] {
  const hits: LexiconHit[] = []
  for (const clause of splitClauses(text)) {
    for (const match of clause.matchAll(ASPECT_PATTERN)) {
      const canonical = `${Number(match[1])}:${Number(match[2])}`
      if (ASPECT_RATIOS.includes(canonical)) {
        hits.push({ canonical, raw: match[0], clause })
      }
    }
    if (/세로형|세로\s?화면|\bvertical video\b|\bportrait (?:mode|format)\b/iu.test(clause)) {
      // 명시적 비율이 없으면 표현만 보존하고 대표 값은 만들지 않는다.
      const raw = clause.match(/세로형|세로\s?화면|vertical video|portrait (?:mode|format)/iu)?.[0] ?? ''
      hits.push({ canonical: `표현:${raw.toLowerCase()}`, raw, clause })
    }
  }
  return hits
}

const FPS_PATTERN = /(\d{2,3}(?:\.\d{1,3})?)\s*(?:fps|프레임|frames? per second|f\/s)/giu

function scanFps(text: string): LexiconHit[] {
  const hits: LexiconHit[] = []
  for (const clause of splitClauses(text)) {
    for (const match of clause.matchAll(FPS_PATTERN)) {
      hits.push({ canonical: `${Number(match[1])}fps`, raw: match[0], clause })
    }
  }
  return hits
}

const RESOLUTION_LEXICON: Lexicon = [
  ['8K', /\b8k\b|4320p/giu],
  ['4K', /\b4k\b|\bUHD\b|2160p|3840\s*[x×]\s*2160/giu],
  ['1440p', /1440p|\b2k\b|2560\s*[x×]\s*1440/giu],
  ['1080p', /1080p|\bFHD\b|full\s?hd|1920\s*[x×]\s*1080|1080\s*[x×]\s*1920/giu],
  ['720p', /720p|1280\s*[x×]\s*720/giu],
]

function scanResolution(text: string): LexiconHit[] {
  return scanLexicon(text, RESOLUTION_LEXICON)
}

const AGE_PATTERNS: Array<[RegExp, (match: RegExpMatchArray) => string]> = [
  [/(\d{1,3})\s*(?:살|세)(?![가-힣])/gu, (m) => `${Number(m[1])}세`],
  [/(?:\b[A-Z][a-z]{1,15}|(?<![가-힣])[가-힣]{2,4})\s*\(\s*(\d{1,2})\s*[,)]/gu, (m) => `${Number(m[1])}세`],
  [/(\d{1,3})[-\s]?(?:years?|yrs?)[-\s]?old/giu, (m) => `${Number(m[1])}세`],
  [/(\d)0대\s*(초반|중반|후반)?/gu, (m) => `${m[1]}0대${m[2] ? ` ${m[2]}` : ''}`],
  [/\bin (?:his|her|their) (early |mid |late )?(\d)0s\b/giu, (m) => {
    const part = m[1]?.trim()
    const korean = part === 'early' ? ' 초반' : part === 'mid' ? ' 중반' : part === 'late' ? ' 후반' : ''
    return `${m[2]}0대${korean}`
  }],
]

function scanAge(text: string): LexiconHit[] {
  const hits: LexiconHit[] = []
  for (const clause of splitClauses(text)) {
    for (const [pattern, toCanonical] of AGE_PATTERNS) {
      pattern.lastIndex = 0
      for (const match of clause.matchAll(pattern)) {
        hits.push({ canonical: toCanonical(match), raw: match[0].trim(), clause })
      }
    }
  }
  return hits
}

const QUOTE_PATTERN = /["“”「『]([^"“”」』\n]{1,200})["“”」』]/gu

function scanDialogue(text: string): LexiconHit[] {
  const hits: LexiconHit[] = []
  for (const clause of splitClauses(text)) {
    for (const match of clause.matchAll(QUOTE_PATTERN)) {
      hits.push({ canonical: match[1].trim(), raw: match[1].trim(), clause })
    }
  }
  return hits
}

const LANGUAGE_LEXICON: Lexicon = [
  ['한국어', /한국어|\bkorean\b/giu],
  ['영어', /영어|\benglish\b/giu],
  ['일본어', /일본어|\bjapanese\b/giu],
  ['중국어', /중국어|\bchinese\b|\bmandarin\b/giu],
]

function detectLanguage(dialogue: string): string | null {
  const hasHangul = /[가-힣]/u.test(dialogue)
  const hasLatin = /[A-Za-z]{2,}/u.test(dialogue)
  if (hasHangul && hasLatin) {
    return '한국어·영어 혼용'
  }
  if (hasHangul) {
    return '한국어'
  }
  if (hasLatin) {
    return '영어'
  }
  return null
}

const NEGATIVE_PATTERNS: RegExp[] = [
  /\b(?:no|without|avoid)\s+([a-z][a-z\s-]{1,30}?)(?=\s*(?:[,.;]|$|\band\b))/giu,
  /([가-힣A-Za-z]{1,12}(?:\s[가-힣A-Za-z]{1,12})?)\s*(?:없이|금지|제외|나오지\s?않게|넣지\s?말\s?것|하지\s?말\s?것)/gu,
]

function scanNegative(text: string): LexiconHit[] {
  const hits: LexiconHit[] = []
  for (const clause of splitClauses(text)) {
    for (const pattern of NEGATIVE_PATTERNS) {
      pattern.lastIndex = 0
      for (const match of clause.matchAll(pattern)) {
        const item = match[1].trim()
        if (item && !/^(?:one|longer|more|matter|need)$/iu.test(item)) {
          hits.push({ canonical: item.toLowerCase(), raw: match[0].trim(), clause })
        }
      }
    }
  }
  return hits
}

// 캐릭터 이름 후보: 라벨 값, [ID: ...], @이름, 이름(28세), Name (28), named X
const CHARACTER_PATTERNS: RegExp[] = [
  /\[(?:id|char(?:acter)?|캐릭터)\s*[:：]?\s*([^\]\n]{1,20})\]/giu,
  /@([A-Za-z0-9_가-힣]{2,20})/gu,
  /(?<![가-힣])([가-힣]{2,4})\s*\(\s*\d{1,3}\s*(?:세|살)?\s*[,)]/gu,
  /\b([A-Z][a-z]{1,15})\s*\(\s*\d{1,3}\s*[,)]/gu,
  /\b(?:named|called)\s+([A-Z][a-z]{1,15})\b/gu,
  /\b(CHAR[_-]?[A-Z0-9]{1,6})\b/gu,
]

function cleanCharacterName(value: string): string {
  return value
    .split(/[,(/·|]/u)[0]
    .replace(/\s*(?:\d{1,3}\s*(?:세|살)).*$/u, '')
    .trim()
}

export function normalizeCharacter(value: string): string {
  return value.toLowerCase().replace(/\s+/g, '')
}

function findCharacterCandidates(text: string): string[] {
  const names: string[] = []
  for (const labeled of extractLabeledValues(text)) {
    if (labeled.key === 'character') {
      const name = cleanCharacterName(labeled.value)
      if (name) {
        names.push(name)
      }
    }
  }
  for (const pattern of CHARACTER_PATTERNS) {
    pattern.lastIndex = 0
    for (const match of text.matchAll(pattern)) {
      const name = cleanCharacterName(match[1])
      if (name) {
        names.push(name)
      }
    }
  }
  return names
}

/* ------------------------------------------------------------------ */
/* 5. 장면 분석                                                         */
/* ------------------------------------------------------------------ */

function unique(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))]
}

// '짧은 검은 머리'와 '검은 머리'처럼 다른 표현 안에 포함된 표현은 한 번만 보여 준다.
function dropContained(values: string[]): string[] {
  const list = unique(values)
  return list.filter(
    (value) =>
      !list.some(
        (other) => other !== value && other.toLowerCase().includes(value.toLowerCase()),
      ),
  )
}

function hitsToField(hits: Array<{ raw: string; clause: string }>, source: FieldSource): FieldValue | undefined {
  if (hits.length === 0) {
    return undefined
  }
  return {
    value: dropContained(hits.map((hit) => hit.raw)).join(', '),
    evidence: unique(hits.map((hit) => hit.clause)).slice(0, 3),
    source,
  }
}

function scanField(key: ContinuityFieldKey, text: string): Array<{ raw: string; clause: string }> {
  switch (key) {
    case 'age':
      return scanAge(text)
    case 'face':
      return scanLexicon(text, FACE_LEXICON)
    case 'hair':
      return scanLexicon(text, HAIR_LEXICON)
    case 'outfit':
      return scanOutfit(text)
    case 'location':
      return scanLexicon(text, LOCATION_LEXICON)
    case 'timeOfDay':
      return scanLexicon(text, TIME_LEXICON)
    case 'lighting':
      return scanLexicon(text, LIGHTING_LEXICON)
    case 'colorTone':
      return scanLexicon(text, COLOR_TONE_LEXICON)
    case 'camera': {
      const lens = [...text.matchAll(/(\d{2,3})\s?mm\b/giu)].map((match) => ({
        raw: match[0],
        clause: splitClauses(text).find((clause) => clause.includes(match[0])) ?? match[0],
      }))
      return [...lens, ...scanLexicon(text, CAMERA_LEXICON)]
    }
    case 'cameraMovement':
      return scanLexicon(text, MOVEMENT_LEXICON)
    case 'aspectRatio':
      return scanAspectRatio(text)
    case 'fps':
      return scanFps(text)
    case 'resolution':
      return scanResolution(text)
    case 'dialogue':
      return scanDialogue(text)
    case 'negative':
      return scanNegative(text)
    default:
      return []
  }
}

const INHERITED_FROM_COMMON: ContinuityFieldKey[] = ['aspectRatio', 'fps', 'resolution', 'negative']

function analyzeSceneText(
  text: string,
  knownNames: string[],
  common: Partial<Record<ContinuityFieldKey, FieldValue>>,
): Pick<AnalyzedScene, 'fields' | 'isFlashback'> {
  const fields: Partial<Record<ContinuityFieldKey, FieldValue>> = {}
  const labeled = extractLabeledValues(text)

  for (const definition of CONTINUITY_FIELDS) {
    const key = definition.key
    if (key === 'character' || key === 'language') {
      continue
    }
    const labeledForKey = labeled.filter((item) => item.key === key)
    if (labeledForKey.length > 0) {
      const labeledText = labeledForKey.map((item) => item.value).join(', ')
      // 라벨 값에 다른 항목이 섞여 있으면(예: "Location: rooftop at night, neon lighting") 해당 항목 표현만 남긴다.
      const narrowed = lexiconFor(key) ? scanField(key, labeledText) : []
      fields[key] = {
        value:
          narrowed.length > 0
            ? dropContained(narrowed.map((hit) => hit.raw)).join(', ')
            : unique(labeledForKey.map((item) => item.value)).join(', '),
        evidence: unique(labeledForKey.map((item) => item.evidence)),
        source: 'rule',
      }
      continue
    }
    // 라벨이 다른 항목의 값 안에 있는 키워드는 그 항목으로만 쓰이도록, 라벨 줄을 제외하지 않고 본문 전체를 스캔한다.
    const field = hitsToField(scanField(key, text), 'rule')
    if (field) {
      fields[key] = field
    }
  }

  // 캐릭터: 라벨 값 → 장면 안 패턴 → 다른 장면에서 알려진 이름이 본문에 등장하는지
  const ownCandidates = findCharacterCandidates(text)
  const lowerText = text.toLowerCase()
  const knownInText = knownNames.filter((name) => lowerText.includes(name.toLowerCase()))
  const characters = unique([...ownCandidates, ...knownInText])
  if (characters.length > 0) {
    const evidence = splitClauses(text).filter((clause) =>
      characters.some((name) => clause.toLowerCase().includes(name.toLowerCase())),
    )
    fields.character = {
      value: characters.join(', '),
      evidence: evidence.slice(0, 2),
      source: 'rule',
    }
  }

  // 대사 언어: 언어 라벨 → 언어 키워드 → 대사 문자 판별
  const languageLabel = labeled.find((item) => item.key === 'language')
  if (languageLabel) {
    fields.language = { value: languageLabel.value, evidence: [languageLabel.evidence], source: 'rule' }
  } else {
    const languageHits = scanLexicon(text, LANGUAGE_LEXICON)
    if (languageHits.length > 0) {
      fields.language = hitsToField(languageHits, 'rule')
    } else if (fields.dialogue) {
      const detected = detectLanguage(fields.dialogue.value)
      if (detected) {
        fields.language = {
          value: detected,
          evidence: [`대사 문자로 판별: ${fields.dialogue.value.slice(0, 40)}`],
          source: 'rule',
        }
      }
    }
  }

  for (const key of INHERITED_FROM_COMMON) {
    if (!fields[key] && common[key]) {
      fields[key] = { ...common[key], source: 'common' }
    }
  }

  return { fields, isFlashback: FLASHBACK_PATTERN.test(text) }
}

export interface PromptAnalysis {
  scenes: AnalyzedScene[]
  preamble: string
  warnings: string[]
  markerFound: boolean
}

export function analyzeSplitResult(split: SceneSplitResult): PromptAnalysis {
  const allText = [split.preamble, ...split.scenes.map((scene) => scene.text)].join('\n')
  const knownNames = unique(findCharacterCandidates(allText)).filter(
    (name) => name.length >= 2,
  )

  const common: Partial<Record<ContinuityFieldKey, FieldValue>> = {}
  if (split.preamble) {
    const commonAnalysis = analyzeSceneText(split.preamble, [], {})
    for (const key of INHERITED_FROM_COMMON) {
      const field = commonAnalysis.fields[key]
      if (field) {
        common[key] = field
      }
    }
  }

  return {
    scenes: split.scenes.map((scene, index) => ({
      id: `scene-${index + 1}`,
      label: scene.label,
      text: scene.text,
      ...analyzeSceneText(scene.text, knownNames, common),
    })),
    preamble: split.preamble,
    warnings: split.warnings,
    markerFound: split.markerFound,
  }
}

export function analyzePrompt(input: string): PromptAnalysis {
  return analyzeSplitResult(splitScenes(input))
}

/* ------------------------------------------------------------------ */
/* 6. 정규화와 비교                                                     */
/* ------------------------------------------------------------------ */

function lexiconFor(key: ContinuityFieldKey): Lexicon | null {
  switch (key) {
    case 'face':
      return FACE_LEXICON
    case 'hair':
      return HAIR_LEXICON
    case 'location':
      return LOCATION_LEXICON
    case 'timeOfDay':
      return TIME_LEXICON
    case 'lighting':
      return LIGHTING_LEXICON
    case 'colorTone':
      return COLOR_TONE_LEXICON
    case 'cameraMovement':
      return MOVEMENT_LEXICON
    case 'resolution':
      return RESOLUTION_LEXICON
    case 'language':
      return LANGUAGE_LEXICON
    default:
      return null
  }
}

function plainNormalize(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').replace(/[.,;]+$/g, '').trim()
}

// 비교용 대표 값. 원본 표현은 FieldValue.value 에 그대로 남긴다.
export function normalizeFieldValue(key: ContinuityFieldKey, value: string): string {
  const text = value.trim()
  if (!text) {
    return ''
  }
  if (key === 'character') {
    return unique(text.split(/[,/·]/u).map((name) => normalizeCharacter(cleanCharacterName(name))))
      .sort()
      .join(', ')
  }
  if (key === 'outfit') {
    const items = unique(scanOutfit(text).map((hit) => hit.canonical)).sort()
    return items.length > 0 ? items.join(' + ') : plainNormalize(text)
  }
  if (key === 'aspectRatio') {
    const items = unique(scanAspectRatio(text).map((hit) => hit.canonical)).sort()
    return items.length > 0 ? items.join(', ') : plainNormalize(text)
  }
  if (key === 'fps') {
    const items = unique(scanFps(text).map((hit) => hit.canonical))
    if (items.length > 0) {
      return items.sort().join(', ')
    }
    const bare = text.match(/^(\d{2,3}(?:\.\d{1,3})?)$/u)
    return bare ? `${Number(bare[1])}fps` : plainNormalize(text)
  }
  if (key === 'age') {
    const items = unique(scanAge(text).map((hit) => hit.canonical))
    return items.length > 0 ? items.join(', ') : plainNormalize(text)
  }
  if (key === 'language' && /[가-힣A-Za-z]/u.test(text)) {
    const items = canonicalSet(text, LANGUAGE_LEXICON)
    if (items.length > 0) {
      return items.join(', ')
    }
  }
  if (key === 'camera') {
    const lens = unique([...text.matchAll(/(\d{2,3})\s?mm\b/giu)].map((m) => `${m[1]}mm`))
    const shots = canonicalSet(text, CAMERA_LEXICON)
    const items = [...lens.sort(), ...shots]
    return items.length > 0 ? items.join(', ') : plainNormalize(text)
  }
  if (key === 'negative') {
    return unique(
      text
        .split(/[,/;·]|\band\b/u)
        .map((item) => item.replace(/^(?:no|without|avoid)\s+/iu, '').replace(/\s*(?:없이|금지|제외)$/u, ''))
        .map(plainNormalize),
    )
      .sort()
      .join(', ')
  }
  const lexicon = lexiconFor(key)
  if (lexicon) {
    const items = canonicalSet(text, lexicon)
    if (items.length > 0) {
      return items.join(', ')
    }
  }
  return plainNormalize(text)
}

// '28세'는 '20대' 안에 들어가므로 충돌로 보지 않는다.
function areCompatible(key: ContinuityFieldKey, first: string, second: string): boolean {
  if (first === second) {
    return true
  }
  if (key === 'age') {
    const decade = (value: string) => value.match(/^(\d)0대/u)?.[1]
    const exact = (value: string) => value.match(/^(\d{1,3})세$/u)?.[1]
    const pairs: Array<[string, string]> = [[first, second], [second, first]]
    return pairs.some(([a, b]) => {
      const d = decade(a)
      const e = exact(b)
      return d !== undefined && e !== undefined && Math.floor(Number(e) / 10) === Number(d)
    })
  }
  return false
}

export interface ComparisonCell {
  sceneId: string
  sceneLabel: string
  value: string
  normalized: string
  evidence: string[]
  source: FieldSource | null
  flagged: boolean
}

export interface ComparisonRow {
  id: string
  field: ContinuityFieldKey
  label: string
  characterName: string | null
  cells: ComparisonCell[]
  status: ContinuityStatus
  recommendation: string
  conflictEvidence: Array<{ sceneLabel: string; value: string; evidence: string }>
  canMarkIntended: boolean
}

const STATUS_RANK: Record<ContinuityStatus, number> = {
  일치: 0,
  '의도된 연출 변화': 1,
  '정보 누락': 2,
  '사용자 확인 필요': 3,
  불일치: 4,
}

function worst(statuses: ContinuityStatus[]): ContinuityStatus {
  return statuses.reduce<ContinuityStatus>(
    (current, status) => (STATUS_RANK[status] > STATUS_RANK[current] ? status : current),
    '일치',
  )
}

function mostCommon(values: string[]): string {
  const counts = new Map<string, number>()
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
}

function primaryCharacter(scene: AnalyzedScene): { key: string; name: string; multiple: boolean } | null {
  const value = scene.fields.character?.value.trim()
  if (!value) {
    return null
  }
  const names = unique(value.split(/[,/·]/u).map((name) => cleanCharacterName(name)))
  if (names.length === 0) {
    return null
  }
  return { key: normalizeCharacter(names[0]), name: names[0], multiple: names.length > 1 }
}

function makeCell(scene: AnalyzedScene, key: ContinuityFieldKey): ComparisonCell {
  const field = scene.fields[key]
  const value = field?.value.trim() ?? ''
  return {
    sceneId: scene.id,
    sceneLabel: scene.label,
    value,
    normalized: normalizeFieldValue(key, value),
    evidence: field?.evidence ?? [],
    source: field?.source ?? null,
    flagged: false,
  }
}

function evidenceText(cell: ComparisonCell): string {
  return cell.evidence[0] ?? cell.value
}

function sceneTime(scene: AnalyzedScene): string {
  return normalizeFieldValue('timeOfDay', scene.fields.timeOfDay?.value ?? '')
}

function sceneLocation(scene: AnalyzedScene): string {
  return normalizeFieldValue('location', scene.fields.location?.value ?? '')
}

function buildRow(
  definition: ContinuityFieldDefinition,
  scenes: AnalyzedScene[],
  characterName: string | null,
  rowId: string,
  intendedRowIds: ReadonlySet<string>,
  multipleCharacterScenes: ReadonlySet<string>,
): ComparisonRow | null {
  const key = definition.key
  const cells = scenes.map((scene) => makeCell(scene, key))
  const present = cells.filter((cell) => cell.normalized)
  const missing = cells.filter((cell) => !cell.normalized)
  const label = characterName ? `${definition.label} · ${characterName}` : definition.label

  // 대사 언어는 대사가 있는 장면이 2개 이상일 때만 비교한다.
  if (key === 'language' && present.length < 2) {
    return null
  }
  if (present.length === 0) {
    if (!definition.core) {
      return null
    }
    return {
      id: rowId,
      field: key,
      label,
      characterName,
      cells,
      status: '정보 누락',
      recommendation: `모든 장면에 ${definition.label} 정보가 없습니다. 생성 모델이 임의로 정하지 않도록 프롬프트에 명시하세요.`,
      conflictEvidence: [],
      canMarkIntended: false,
    }
  }

  const statuses: ContinuityStatus[] = []
  const conflictEvidence: ComparisonRow['conflictEvidence'] = []
  const recommendations: string[] = []
  let hasIntendedVariation = false
  let hasFlashbackVariation = false

  // 연속한 장면끼리 비교한다.
  const ordered = scenes
    .map((scene, index) => ({ scene, cell: cells[index] }))
    .filter((item) => item.cell.normalized)

  for (let index = 1; index < ordered.length; index += 1) {
    const previous = ordered[index - 1]
    const current = ordered[index]
    if (areCompatible(key, previous.cell.normalized, current.cell.normalized)) {
      continue
    }

    let pairStatus: ContinuityStatus
    const involvesFlashback = previous.scene.isFlashback || current.scene.isFlashback
    if (definition.group === 'technical') {
      pairStatus = '불일치'
    } else if (definition.group === 'camera' || definition.group === 'identity') {
      pairStatus = '의도된 연출 변화'
      hasIntendedVariation = true
    } else if (involvesFlashback) {
      // 회상 장면과의 외형·배경·조명 차이는 의도된 연출로 본다.
      pairStatus = '의도된 연출 변화'
      hasFlashbackVariation = true
    } else if (definition.group === 'character') {
      const sameTime =
        sceneTime(previous.scene) !== '' && sceneTime(previous.scene) === sceneTime(current.scene)
      const multiple =
        multipleCharacterScenes.has(previous.scene.id) || multipleCharacterScenes.has(current.scene.id)
      pairStatus =
        characterName !== null && sameTime && !multiple ? '불일치' : '사용자 확인 필요'
    } else if (key === 'lighting' || key === 'colorTone') {
      const sameContext =
        sceneTime(previous.scene) !== '' &&
        sceneTime(previous.scene) === sceneTime(current.scene) &&
        sceneLocation(previous.scene) === sceneLocation(current.scene)
      pairStatus = sameContext ? '불일치' : '사용자 확인 필요'
    } else {
      // 장소 이동·시간대 변화·대사 언어·금지 요소 차이는 의도일 수 있다.
      pairStatus = '사용자 확인 필요'
    }

    statuses.push(pairStatus)
    if (pairStatus === '불일치' || pairStatus === '사용자 확인 필요') {
      previous.cell.flagged = true
      current.cell.flagged = true
      for (const item of [previous, current]) {
        if (!conflictEvidence.some((evidence) => evidence.sceneLabel === item.scene.label)) {
          conflictEvidence.push({
            sceneLabel: item.scene.label,
            value: item.cell.value,
            evidence: evidenceText(item.cell),
          })
        }
      }
    }
  }

  // 정보 누락: 일부 장면에만 값이 있을 때.
  // 대사가 없는 장면, 컷마다 다른 카메라 설정은 정상이므로 누락으로 보지 않는다.
  const reportsMissing = key !== 'language' && definition.group !== 'camera'
  if (missing.length > 0 && reportsMissing) {
    statuses.push('정보 누락')
  }

  let status = worst(statuses)
  const isIntended = intendedRowIds.has(rowId)
  if (isIntended && (status === '불일치' || status === '사용자 확인 필요')) {
    status = '의도된 연출 변화'
  }

  const missingLabels = missing.map((cell) => cell.sceneLabel).join(', ')
  if (status === '불일치') {
    if (definition.group === 'technical') {
      const target = mostCommon(present.map((cell) => cell.normalized))
      recommendations.push(`모든 장면의 ${definition.label}을(를) ${target}(으)로 통일하세요.`)
    } else if (definition.group === 'character') {
      recommendations.push(
        `${characterName}의 ${definition.label}이(가) 같은 시간대 장면 사이에서 달라졌습니다. 의도한 변화가 아니라면 앞 장면과 같은 표현으로 맞추세요.`,
      )
    } else {
      recommendations.push(
        `같은 시간대·장소의 장면인데 ${definition.label}이(가) 다릅니다. 의도한 변화가 아니라면 표현을 통일하세요.`,
      )
    }
  } else if (status === '사용자 확인 필요') {
    recommendations.push(
      definition.group === 'character' && characterName === null
        ? '인물을 확인할 수 없는 장면이 있어 외형을 자동 판정하지 않았습니다. 캐릭터 이름을 입력하거나 비교 결과를 직접 확인하세요.'
        : `${definition.label} 변화가 의도된 연출(장소 이동·시간대 변화·회상 등)인지 확인하고, 의도했다면 '의도된 변화로 지정'을 누르세요.`,
    )
  } else if (status === '의도된 연출 변화') {
    recommendations.push(
      isIntended
        ? '사용자가 의도된 변화로 지정했습니다.'
        : hasFlashbackVariation && !hasIntendedVariation
          ? '회상 장면과의 차이는 의도된 연출로 판단했습니다. 회상이 아니라면 장면별 정보 수정에서 회상 표시를 해제하세요.'
          : definition.group === 'camera'
          ? '컷마다 렌즈·구도·무빙이 달라지는 것은 일반적인 연출입니다. 의도와 다를 때만 수정하세요.'
          : '장면마다 등장인물이 다릅니다. 외형 항목은 인물별로 나누어 비교합니다.',
    )
  }
  if (missing.length > 0 && reportsMissing) {
    recommendations.push(`${missingLabels}에 ${definition.label} 정보가 없습니다. 같은 표현을 명시하면 연속성이 안정됩니다.`)
  }

  return {
    id: rowId,
    field: key,
    label,
    characterName,
    cells,
    status,
    recommendation: recommendations.join(' ') || '-',
    conflictEvidence: status === '불일치' || status === '사용자 확인 필요' ? conflictEvidence : [],
    canMarkIntended: isIntended || status === '불일치' || status === '사용자 확인 필요',
  }
}

export function compareScenes(
  scenes: AnalyzedScene[],
  intendedRowIds: string[] = [],
): ComparisonRow[] {
  if (scenes.length === 0) {
    return []
  }
  const intended = new Set(intendedRowIds)
  const rows: ComparisonRow[] = []
  const multipleCharacterScenes = new Set(
    scenes.filter((scene) => primaryCharacter(scene)?.multiple).map((scene) => scene.id),
  )

  // 인물별 그룹 (서로 다른 인물은 비교하지 않는다)
  const groups = new Map<string, { name: string | null; scenes: AnalyzedScene[] }>()
  for (const scene of scenes) {
    const character = primaryCharacter(scene)
    const groupKey = character?.key ?? '__unknown__'
    const group = groups.get(groupKey) ?? { name: character?.name ?? null, scenes: [] }
    group.scenes.push(scene)
    groups.set(groupKey, group)
  }

  for (const definition of CONTINUITY_FIELDS) {
    if (definition.key === 'dialogue') {
      continue
    }
    if (definition.group === 'character') {
      for (const [groupKey, group] of groups) {
        const row = buildRow(
          definition,
          group.scenes,
          group.name,
          `${definition.key}::${groupKey}`,
          intended,
          multipleCharacterScenes,
        )
        if (row) {
          rows.push(row)
        }
      }
      continue
    }
    const row = buildRow(definition, scenes, null, definition.key, intended, multipleCharacterScenes)
    if (row) {
      rows.push(row)
    }
  }

  return rows
}

export function summarizeRows(rows: ComparisonRow[]): Record<ContinuityStatus, number> {
  const summary: Record<ContinuityStatus, number> = {
    일치: 0,
    불일치: 0,
    '정보 누락': 0,
    '의도된 연출 변화': 0,
    '사용자 확인 필요': 0,
  }
  for (const row of rows) {
    summary[row.status] += 1
  }
  return summary
}

/* ------------------------------------------------------------------ */
/* 7. 외부 AI 분석 보조 (API 연동 없음)                                   */
/* ------------------------------------------------------------------ */

export function buildExternalAIPrompt(sourcePrompt: string): string {
  const fieldList = CONTINUITY_FIELDS.map((field) => `- ${field.key}: ${field.label}`).join('\n')
  const emptyScene = Object.fromEntries(CONTINUITY_FIELDS.map((field) => [field.key, '']))
  const example = {
    scenes: [{ label: 'CUT 01', isFlashback: false, ...emptyScene, evidence: { outfit: '원문에서 의상을 설명한 문구' } }],
    issues: [
      {
        field: 'outfit',
        character: '캐릭터 이름',
        scenes: ['CUT 01', 'CUT 02'],
        status: '불일치',
        evidence: '불일치 근거가 되는 원문 문구',
        recommendation: '수정 권장 사항',
      },
    ],
  }

  return `당신은 AI 영상 제작 프롬프트의 장면 연속성을 점검하는 검토자입니다.
아래 [전체 프롬프트]를 장면별로 나누고, 각 장면의 정보를 추출한 뒤 장면 사이의 연속성 문제를 찾아 주세요.

## 작업 지침
1. 장면 구분: CUT 01, Scene 1, S#1, 장면 1, 컷 1 같은 표시를 기준으로 장면을 나누고, 표시를 label에 그대로 적습니다.
2. 장면별 정보 추출: 아래 항목을 원문 표현 그대로 추출합니다. 원문에 없는 정보는 추측하지 말고 빈 문자열("")로 둡니다.
${fieldList}
3. 캐릭터 구분: 서로 다른 인물의 외형·의상은 비교하지 말고, 같은 인물끼리만 비교합니다.
4. 의도된 연출 변화 구분: 회상 장면(isFlashback: true), 시간대 변화, 장소 이동, 의상 갈아입기 등 원문에서 의도가 드러나는 변화는 status를 "의도된 연출 변화"로 표시합니다. 카메라 렌즈·구도 변화는 오류로 보지 않습니다.
5. 불일치 근거: 문제마다 원문에서 근거가 되는 문구를 evidence에 그대로 인용합니다.
6. 수정 권장 사항: 문제마다 구체적인 수정 방법을 recommendation에 적습니다.
7. status는 "일치", "불일치", "정보 누락", "의도된 연출 변화", "사용자 확인 필요" 중 하나만 사용합니다.
8. 정확도·성공률·절감 금액 같은 수치는 만들지 않습니다.

## 출력 형식
설명 없이 아래 구조의 JSON만 출력하세요. field 값은 위 항목 키 중 하나여야 합니다.
${JSON.stringify(example, null, 2)}

## 전체 프롬프트
${sourcePrompt.trim()}`
}

export interface ExternalIssue {
  field: ContinuityFieldKey
  character: string
  scenes: string[]
  status: ContinuityStatus
  evidence: string
  recommendation: string
}

export type ExternalParseResult =
  | { ok: true; scenes: AnalyzedScene[]; issues: ExternalIssue[]; warnings: string[] }
  | { ok: false; errors: string[] }

const EMPTY_MARKERS = /^(?:미기재|없음|정보 없음|해당 없음|n\/a|na|none|null|unknown|-|—)$/iu

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseExternalAIResult(
  input: string,
  sourceScenes: AnalyzedScene[],
): ExternalParseResult {
  const trimmed = input
    .trim()
    .replace(/^```(?:json)?\s*/iu, '')
    .replace(/\s*```$/u, '')
    .trim()
  if (!trimmed) {
    return { ok: false, errors: ['붙여 넣은 내용이 없습니다.'] }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch (error) {
    return {
      ok: false,
      errors: [
        `JSON 형식이 올바르지 않습니다. (${error instanceof Error ? error.message : '구문 오류'}) 외부 AI에게 "JSON만 출력"하도록 다시 요청해 보세요.`,
      ],
    }
  }

  const errors: string[] = []
  const warnings: string[] = []
  if (!isPlainObject(parsed)) {
    return { ok: false, errors: ['최상위 값은 { "scenes": [...], "issues": [...] } 형태의 객체여야 합니다.'] }
  }
  if (!Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
    return { ok: false, errors: ['"scenes" 배열이 없거나 비어 있습니다. 장면이 1개 이상 필요합니다.'] }
  }
  if (parsed.scenes.length > 100) {
    return { ok: false, errors: ['장면은 100개까지 불러올 수 있습니다.'] }
  }

  const fieldKeys = new Set<string>(CONTINUITY_FIELD_KEYS)
  const scenes: AnalyzedScene[] = []
  const labels = new Set<string>()

  parsed.scenes.forEach((rawScene: unknown, index: number) => {
    const path = `scenes[${index}]`
    if (!isPlainObject(rawScene)) {
      errors.push(`${path}: 객체여야 합니다.`)
      return
    }
    const label = typeof rawScene.label === 'string' ? rawScene.label.trim() : ''
    if (!label) {
      errors.push(`${path}.label: 장면 이름(문자열)이 필요합니다.`)
      return
    }
    if (labels.has(label)) {
      errors.push(`${path}.label: "${label}" 장면이 중복되었습니다.`)
      return
    }
    labels.add(label)
    if (rawScene.isFlashback !== undefined && typeof rawScene.isFlashback !== 'boolean') {
      errors.push(`${path}.isFlashback: true 또는 false여야 합니다.`)
    }
    const evidenceObject = isPlainObject(rawScene.evidence) ? rawScene.evidence : {}
    const fields: AnalyzedScene['fields'] = {}
    for (const key of CONTINUITY_FIELD_KEYS) {
      const rawValue = rawScene[key]
      if (rawValue === undefined || rawValue === null) {
        continue
      }
      if (typeof rawValue !== 'string') {
        errors.push(`${path}.${key}: 문자열이어야 합니다.`)
        continue
      }
      const value = rawValue.trim()
      if (!value || EMPTY_MARKERS.test(value)) {
        continue
      }
      const rawEvidence = evidenceObject[key]
      fields[key] = {
        value,
        evidence: typeof rawEvidence === 'string' && rawEvidence.trim() ? [rawEvidence.trim()] : [],
        source: 'external',
      }
    }
    const unknownKeys = Object.keys(rawScene).filter(
      (key) => !fieldKeys.has(key) && !['label', 'isFlashback', 'evidence'].includes(key),
    )
    if (unknownKeys.length > 0) {
      warnings.push(`${label}: 알 수 없는 항목(${unknownKeys.join(', ')})은 무시했습니다.`)
    }
    const matchingSource = sourceScenes.find((scene) => scene.label === label)
    scenes.push({
      id: `scene-${index + 1}`,
      label,
      text: matchingSource?.text ?? '',
      isFlashback: rawScene.isFlashback === true,
      fields,
    })
  })

  const issues: ExternalIssue[] = []
  if (parsed.issues !== undefined) {
    if (!Array.isArray(parsed.issues)) {
      errors.push('"issues"는 배열이어야 합니다.')
    } else {
      parsed.issues.forEach((rawIssue: unknown, index: number) => {
        const path = `issues[${index}]`
        if (!isPlainObject(rawIssue)) {
          errors.push(`${path}: 객체여야 합니다.`)
          return
        }
        const field = rawIssue.field
        if (typeof field !== 'string' || !fieldKeys.has(field)) {
          errors.push(`${path}.field: 항목 키(${CONTINUITY_FIELD_KEYS.join(', ')}) 중 하나여야 합니다.`)
          return
        }
        const status = rawIssue.status
        if (typeof status !== 'string' || !CONTINUITY_STATUSES.includes(status as ContinuityStatus)) {
          errors.push(`${path}.status: ${CONTINUITY_STATUSES.map((item) => `"${item}"`).join(', ')} 중 하나여야 합니다.`)
          return
        }
        const issueScenes = rawIssue.scenes
        if (!Array.isArray(issueScenes) || !issueScenes.every((item) => typeof item === 'string')) {
          errors.push(`${path}.scenes: 장면 이름 문자열 배열이어야 합니다.`)
          return
        }
        if (typeof rawIssue.evidence !== 'string' || typeof rawIssue.recommendation !== 'string') {
          errors.push(`${path}: evidence와 recommendation은 문자열이어야 합니다.`)
          return
        }
        const unknownScenes = issueScenes.filter((item) => !labels.has(item))
        if (unknownScenes.length > 0) {
          warnings.push(`${path}: scenes에 없는 장면(${unknownScenes.join(', ')})이 포함되어 있습니다.`)
        }
        issues.push({
          field: field as ContinuityFieldKey,
          character: typeof rawIssue.character === 'string' ? rawIssue.character.trim() : '',
          scenes: issueScenes,
          status: status as ContinuityStatus,
          evidence: rawIssue.evidence.trim(),
          recommendation: rawIssue.recommendation.trim(),
        })
      })
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors }
  }
  return { ok: true, scenes, issues, warnings }
}

/* ------------------------------------------------------------------ */
/* 8. 샘플 프롬프트                                                      */
/* ------------------------------------------------------------------ */

export const SAMPLE_PROMPT_KO = `공통 설정: 화면 비율 16:9, 24fps, 4K. 금지: 자막, 워터마크

CUT 01
캐릭터: 민준(28세), 짧은 검은 머리, 안경
의상: 네이비 정장, 흰 셔츠
장소: 사무실, 시간대: 낮
조명: 자연광, 색감: 차가운 톤
카메라: 35mm 미디엄 샷, 천천히 돌리 인
대사: "오늘 발표는 제가 맡겠습니다."

CUT 02
민준이 회의실로 들어와 자리에 앉는다. 검은 정장에 흰 셔츠 차림, 짧은 검은 머리.
장소: 회의실, 시간대: 낮
조명: 자연광, 색감: 따뜻한 톤
카메라: 50mm 클로즈업, 고정 샷
화면 비율 9:16, 30fps

CUT 03 (회상)
어린 시절의 민준(10세), 교복을 입고 운동장을 달린다.
시간대: 노을, 조명: 역광, 색감: 따뜻한 톤
카메라: 와이드 샷, 트래킹
`

export const SAMPLE_PROMPT_EN = `Global: aspect ratio 16:9, 24fps, 4K. Negative: text, watermark

Scene 1
Character: Mina (30), long brown hair in a ponytail
Outfit: dark navy suit with a white blouse
Location: rooftop at night, neon lighting, teal and orange color grading
Camera: 85mm close-up, handheld
Dialogue: "We only get one take."

Scene 2
Mina walks down a street at night under neon lights. She wears a beige trench coat over a white blouse, long brown hair in a ponytail.
Camera: wide shot, tracking
Aspect ratio 2.39:1, 24fps

Scene 3
Mina sits in a cafe. Outfit: navy suit, white blouse.
Time: night. Lighting: warm light.
`
