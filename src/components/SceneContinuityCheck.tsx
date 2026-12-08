import { useState } from 'react'
import type { SceneContinuityStandard } from '../types'

type SceneContinuityCheckProps = {
  projectId: string
  standard?: SceneContinuityStandard
  onSave: (standard: SceneContinuityStandard) => void
}

type ContinuityValues = Omit<SceneContinuityStandard, 'projectId'>
type ContinuityFieldKey = keyof ContinuityValues

type ContinuityFieldDefinition = {
  key: ContinuityFieldKey
  label: string
  multiline?: boolean
}

type ContinuityComparisonItem = {
  key: ContinuityFieldKey
  label: string
  standardValue: string
  sceneValue: string
}

const continuityFields: ContinuityFieldDefinition[] = [
  { key: 'characterName', label: '캐릭터명' },
  { key: 'faceAppearance', label: '얼굴 및 외형 설명', multiline: true },
  { key: 'hairstyle', label: '헤어스타일' },
  { key: 'outfit', label: '의상', multiline: true },
  { key: 'background', label: '배경', multiline: true },
  { key: 'lighting', label: '조명' },
  { key: 'colorTone', label: '색감' },
  { key: 'aspectRatio', label: '화면 비율' },
  { key: 'referenceName', label: '레퍼런스 식별명' },
]

const emptyValues: ContinuityValues = {
  characterName: '',
  faceAppearance: '',
  hairstyle: '',
  outfit: '',
  background: '',
  lighting: '',
  colorTone: '',
  aspectRatio: '',
  referenceName: '',
}

function getValues(
  standard: SceneContinuityStandard | undefined,
): ContinuityValues {
  if (!standard) {
    return { ...emptyValues }
  }
  return {
    characterName: standard.characterName,
    faceAppearance: standard.faceAppearance,
    hairstyle: standard.hairstyle,
    outfit: standard.outfit,
    background: standard.background,
    lighting: standard.lighting,
    colorTone: standard.colorTone,
    aspectRatio: standard.aspectRatio,
    referenceName: standard.referenceName,
  }
}

function compareValue(value: string): string {
  return value.trim().toLocaleLowerCase()
}

function compareContinuity(
  standard: ContinuityValues,
  scene: ContinuityValues,
): {
  identical: ContinuityComparisonItem[]
  changed: ContinuityComparisonItem[]
  missing: ContinuityComparisonItem[]
  withoutStandard: ContinuityComparisonItem[]
} {
  const result = {
    identical: [] as ContinuityComparisonItem[],
    changed: [] as ContinuityComparisonItem[],
    missing: [] as ContinuityComparisonItem[],
    withoutStandard: [] as ContinuityComparisonItem[],
  }

  for (const field of continuityFields) {
    const standardValue = standard[field.key].trim()
    const sceneValue = scene[field.key].trim()
    const item = {
      key: field.key,
      label: field.label,
      standardValue,
      sceneValue,
    }

    if (!sceneValue) {
      result.missing.push(item)
    } else if (!standardValue) {
      result.withoutStandard.push(item)
    } else if (
      compareValue(standardValue) === compareValue(sceneValue)
    ) {
      result.identical.push(item)
    } else {
      result.changed.push(item)
    }
  }

  return result
}

function renderField(
  prefix: string,
  field: ContinuityFieldDefinition,
  values: ContinuityValues,
  onChange: (key: ContinuityFieldKey, value: string) => void,
) {
  const id = `${prefix}-${field.key}`
  return (
    <label className="continuity-field" htmlFor={id} key={field.key}>
      <span>{field.label}</span>
      {field.multiline ? (
        <textarea
          id={id}
          value={values[field.key]}
          onChange={(event) => onChange(field.key, event.target.value)}
          rows={2}
        />
      ) : (
        <input
          id={id}
          type="text"
          value={values[field.key]}
          onChange={(event) => onChange(field.key, event.target.value)}
        />
      )}
    </label>
  )
}

function SceneContinuityCheck({
  projectId,
  standard,
  onSave,
}: SceneContinuityCheckProps) {
  const [standardValues, setStandardValues] = useState(() =>
    getValues(standard),
  )
  const [sceneValues, setSceneValues] = useState<ContinuityValues>({
    ...emptyValues,
  })
  const [hasChecked, setHasChecked] = useState(false)
  const [confirmedChanges, setConfirmedChanges] = useState<
    ContinuityFieldKey[]
  >([])
  const [standardError, setStandardError] = useState<string | null>(null)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const hasSavedStandard = standard !== undefined
  const isStandardDirty =
    hasSavedStandard &&
    continuityFields.some(
      (field) =>
        standardValues[field.key].trim() !== standard[field.key].trim(),
    )
  const comparison = compareContinuity(standardValues, sceneValues)
  const needsConfirmation = [
    ...comparison.changed.filter(
      (item) => !confirmedChanges.includes(item.key),
    ),
    ...comparison.withoutStandard,
  ]

  function updateStandard(key: ContinuityFieldKey, value: string) {
    setStandardValues((current) => ({ ...current, [key]: value }))
    setStandardError(null)
    setSaveMessage(null)
    setHasChecked(false)
  }

  function updateScene(key: ContinuityFieldKey, value: string) {
    setSceneValues((current) => ({ ...current, [key]: value }))
    setConfirmedChanges((current) =>
      current.filter((confirmedKey) => confirmedKey !== key),
    )
  }

  function saveStandard() {
    if (!continuityFields.some((field) => standardValues[field.key].trim())) {
      setStandardError('프로젝트 기준을 저장하려면 한 항목 이상 입력해 주세요.')
      setSaveMessage(null)
      return
    }

    const normalizedValues: ContinuityValues = {
      characterName: standardValues.characterName.trim(),
      faceAppearance: standardValues.faceAppearance.trim(),
      hairstyle: standardValues.hairstyle.trim(),
      outfit: standardValues.outfit.trim(),
      background: standardValues.background.trim(),
      lighting: standardValues.lighting.trim(),
      colorTone: standardValues.colorTone.trim(),
      aspectRatio: standardValues.aspectRatio.trim(),
      referenceName: standardValues.referenceName.trim(),
    }
    onSave({ projectId, ...normalizedValues })
    setStandardValues(normalizedValues)
    setStandardError(null)
    setSaveMessage('프로젝트 기준을 저장했습니다.')
    setHasChecked(false)
    setConfirmedChanges([])
  }

  function toggleChangeConfirmation(key: ContinuityFieldKey) {
    setConfirmedChanges((current) =>
      current.includes(key)
        ? current.filter((confirmedKey) => confirmedKey !== key)
        : [...current, key],
    )
  }

  return (
    <section className="panel continuity-check-panel">
      <div className="panel-heading continuity-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" /> FR-09 · SCENE CONTINUITY
          </div>
          <h2>장면 연속성 검사</h2>
          <p>프로젝트 기준과 다음 장면의 입력 내용을 문자열로 비교합니다.</p>
        </div>
      </div>

      <div className="continuity-disclaimer" role="note">
        실제 이미지나 영상 파일을 분석하지 않습니다. 외형·색감·배경 등의 입력 내용을 확인하는 보조 기능입니다.
      </div>

      <div className="continuity-columns">
        <section className="continuity-column" aria-labelledby="continuity-standard-title">
          <div className="continuity-column-heading">
            <div>
              <h3 id="continuity-standard-title">프로젝트 기준 정보</h3>
              <p>다음 장면 비교에 사용할 기준을 저장합니다.</p>
            </div>
            {hasSavedStandard && (
              <span className="continuity-saved-badge">저장됨</span>
            )}
          </div>
          <div className="continuity-fields">
            {continuityFields.map((field) =>
              renderField('continuity-standard', field, standardValues, updateStandard),
            )}
          </div>
          {standardError && (
            <p className="continuity-form-error" role="alert">
              {standardError}
            </p>
          )}
          <div className="continuity-column-actions">
            <button
              className="button button-primary"
              type="button"
              onClick={saveStandard}
            >
              기준 정보 저장
            </button>
            {saveMessage && (
              <span className="continuity-save-message" role="status">
                {saveMessage}
              </span>
            )}
          </div>
        </section>

        <section className="continuity-column" aria-labelledby="continuity-scene-title">
          <div className="continuity-column-heading">
            <div>
              <h3 id="continuity-scene-title">다음 장면 설정</h3>
              <p>기준과 다르게 연출할 항목은 검사 후 의도적 변경으로 확인하세요.</p>
            </div>
          </div>
          <div className="continuity-fields">
            {continuityFields.map((field) =>
              renderField('continuity-scene', field, sceneValues, updateScene),
            )}
          </div>
          {isStandardDirty && (
            <p className="continuity-unsaved-note" role="status">
              변경한 기준 정보를 저장한 뒤 검사를 실행할 수 있습니다.
            </p>
          )}
          <button
            className="button button-secondary continuity-check-button"
            type="button"
            onClick={() => setHasChecked(true)}
            disabled={!hasSavedStandard || isStandardDirty}
          >
            장면 연속성 검사 실행 <span aria-hidden="true">→</span>
          </button>
        </section>
      </div>

      {hasChecked && (
        <section className="continuity-results" aria-live="polite">
          <div className="continuity-results-heading">
            <div>
              <h3>검사 결과</h3>
              <p>
                동일 {comparison.identical.length}개 · 변경 {comparison.changed.length}개 ·
                미입력 {comparison.missing.length}개 · 확인 필요 {needsConfirmation.length}개
              </p>
            </div>
          </div>
          <div className="continuity-result-grid">
            <section className="continuity-result-group is-identical">
              <h4>동일한 항목 <span>{comparison.identical.length}</span></h4>
              {comparison.identical.length > 0 ? (
                <ul>
                  {comparison.identical.map((item) => (
                    <li key={item.key}>
                      <strong>{item.label}</strong>
                      <span>{item.sceneValue}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="continuity-empty-result">일치하는 입력 항목이 없습니다.</p>
              )}
            </section>

            <section className="continuity-result-group is-changed">
              <h4>변경된 항목 <span>{comparison.changed.length}</span></h4>
              {comparison.changed.length > 0 ? (
                <ul>
                  {comparison.changed.map((item) => {
                    const isConfirmed = confirmedChanges.includes(item.key)
                    return (
                      <li key={item.key}>
                        <strong>{item.label}</strong>
                        <span>
                          기준: {item.standardValue} <b aria-hidden="true">→</b>{' '}
                          다음 장면: {item.sceneValue}
                        </span>
                        <label className="continuity-confirm-control">
                          <input
                            type="checkbox"
                            checked={isConfirmed}
                            onChange={() => toggleChangeConfirmation(item.key)}
                          />
                          <span>
                            {isConfirmed
                              ? '의도적인 변경으로 확인됨'
                              : '의도적인 변경으로 확인'}
                          </span>
                        </label>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="continuity-empty-result">변경된 입력 항목이 없습니다.</p>
              )}
            </section>

            <section className="continuity-result-group is-missing">
              <h4>입력되지 않은 항목 <span>{comparison.missing.length}</span></h4>
              {comparison.missing.length > 0 ? (
                <ul>
                  {comparison.missing.map((item) => (
                    <li key={item.key}>
                      <strong>{item.label}</strong>
                      <span>다음 장면 설정에 입력되지 않았습니다.</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="continuity-empty-result">모든 비교 항목이 입력되었습니다.</p>
              )}
            </section>

            <section className="continuity-result-group is-review">
              <h4>확인이 필요한 항목 <span>{needsConfirmation.length}</span></h4>
              {needsConfirmation.length > 0 ? (
                <ul>
                  {needsConfirmation.map((item) => (
                    <li key={item.key}>
                      <strong>{item.label}</strong>
                      <span>
                        {item.standardValue
                          ? `기준과 다른 값입니다: ${item.sceneValue}`
                          : `저장된 기준이 없습니다: ${item.sceneValue}`}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="continuity-empty-result">
                  의도적인 변경 확인이 완료되었으며 추가 확인 항목이 없습니다.
                </p>
              )}
            </section>
          </div>
        </section>
      )}
    </section>
  )
}

export default SceneContinuityCheck
