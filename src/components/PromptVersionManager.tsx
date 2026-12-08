import { useState } from 'react'
import type {
  CreditGuardData,
  CreditGuardDataUpdater,
  GenerationOutcome,
  PromptVersion,
} from '../types'

type PromptVersionManagerProps = {
  data: CreditGuardData
  prompt: string
  modelId: string
  onDataChange: (update: CreditGuardDataUpdater) => void
  onLoadPrompt: (content: string, modelId: string) => void
}

type PromptGroup = {
  promptId: string
  versions: PromptVersion[]
}

type OutcomeSelection = 'not-generated' | GenerationOutcome

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function getOutcomeLabel(outcome: GenerationOutcome | null): string {
  if (outcome === 'success') {
    return '성공'
  }
  if (outcome === 'failure') {
    return '실패'
  }
  return '생성 전'
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '날짜 확인 필요'
    : new Intl.DateTimeFormat('ko-KR', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(date)
}

function PromptVersionManager({
  data,
  prompt,
  modelId,
  onDataChange,
  onLoadPrompt,
}: PromptVersionManagerProps) {
  const versions = data.promptVersions ?? []
  const groupsById = new Map<string, PromptVersion[]>()
  for (const version of versions) {
    const group = groupsById.get(version.promptId) ?? []
    group.push(version)
    groupsById.set(version.promptId, group)
  }
  const groups: PromptGroup[] = [...groupsById.entries()]
    .map(([promptId, groupVersions]) => ({
      promptId,
      versions: groupVersions.sort(
        (first, second) => first.versionNumber - second.versionNumber,
      ),
    }))
    .sort((first, second) =>
      (second.versions[second.versions.length - 1]?.savedAt ?? '').localeCompare(
        first.versions[first.versions.length - 1]?.savedAt ?? '',
      ),
    )

  const [projectId, setProjectId] = useState(data.projects[0]?.id ?? '')
  const [sceneId, setSceneId] = useState(
    data.scenes.find((scene) => scene.projectId === data.projects[0]?.id)?.id ??
      '',
  )
  const [targetPromptId, setTargetPromptId] = useState('')
  const [title, setTitle] = useState('')
  const [changeReason, setChangeReason] = useState('')
  const [outcome, setOutcome] = useState<OutcomeSelection>('not-generated')
  const [generationRecordId, setGenerationRecordId] = useState('')
  const [failureRecordId, setFailureRecordId] = useState('')
  const [activePromptId, setActivePromptId] = useState(
    groups[0]?.promptId ?? '',
  )
  const [filterProjectId, setFilterProjectId] = useState('')
  const [filterSceneId, setFilterSceneId] = useState('')
  const [searchText, setSearchText] = useState('')
  const [compareLeftId, setCompareLeftId] = useState('')
  const [compareRightId, setCompareRightId] = useState('')
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')

  const selectedProject = data.projects.find(
    (project) => project.id === projectId,
  )
  const projectScenes = data.scenes.filter(
    (scene) => scene.projectId === projectId,
  )
  const selectedScene = projectScenes.find((scene) => scene.id === sceneId)
  const selectedModel = data.models.find((model) => model.id === modelId)
  const availableGenerations = data.generationRecords.filter(
    (record) =>
      record.projectId === projectId &&
      record.sceneId === sceneId &&
      record.modelId === modelId &&
      record.outcome === outcome,
  )
  const availableFilterScenes = data.scenes.filter(
    (scene) => !filterProjectId || scene.projectId === filterProjectId,
  )
  const normalizedSearch = searchText.trim().toLocaleLowerCase()
  const visibleGroups = groups.filter((group) => {
    const latest = group.versions[group.versions.length - 1]
    if (!latest) {
      return false
    }
    if (filterProjectId && latest.projectId !== filterProjectId) {
      return false
    }
    if (filterSceneId && latest.sceneId !== filterSceneId) {
      return false
    }
    if (!normalizedSearch) {
      return true
    }
    const projectName =
      data.projects.find((project) => project.id === latest.projectId)?.name ?? ''
    const sceneName =
      data.scenes.find((scene) => scene.id === latest.sceneId)?.name ?? ''
    return [latest.title, projectName, sceneName]
      .join(' ')
      .toLocaleLowerCase()
      .includes(normalizedSearch)
  })
  const activeGroup = visibleGroups.find(
    (group) => group.promptId === activePromptId,
  )
  const compareLeft =
    activeGroup?.versions.find((version) => version.id === compareLeftId) ??
    (activeGroup && activeGroup.versions.length > 1
      ? activeGroup.versions[activeGroup.versions.length - 2]
      : activeGroup?.versions[0])
  const compareRight =
    activeGroup?.versions.find((version) => version.id === compareRightId) ??
    activeGroup?.versions[activeGroup.versions.length - 1]

  function activateGroup(group: PromptGroup | undefined) {
    setActivePromptId(group?.promptId ?? '')
    if (group && group.versions.length > 0) {
      const currentVersion = group.versions[group.versions.length - 1]
      const previousVersion =
        group.versions.length > 1
          ? group.versions[group.versions.length - 2]
          : currentVersion
      setCompareLeftId(previousVersion.id)
      setCompareRightId(currentVersion.id)
    } else {
      setCompareLeftId('')
      setCompareRightId('')
    }
  }

  function handleTargetChange(nextPromptId: string) {
    setTargetPromptId(nextPromptId)
    setFormError('')
    setNotice('')
    if (!nextPromptId) {
      setTitle('')
      setChangeReason('')
      setOutcome('not-generated')
      setGenerationRecordId('')
      return
    }

    const group = groups.find((item) => item.promptId === nextPromptId)
    const latest = group?.versions[group.versions.length - 1]
    if (!group || !latest) {
      return
    }
    setProjectId(latest.projectId)
    setSceneId(latest.sceneId)
    setTitle(latest.title)
    setChangeReason('')
    setOutcome(latest.outcome ?? 'not-generated')
    setGenerationRecordId(latest.generationRecordId ?? '')
    activateGroup(group)
    onLoadPrompt(latest.content, latest.modelId)
  }

  function handleProjectChange(nextProjectId: string) {
    setProjectId(nextProjectId)
    setSceneId(
      data.scenes.find((scene) => scene.projectId === nextProjectId)?.id ?? '',
    )
    setTargetPromptId('')
    setFormError('')
    setNotice('')
  }

  function handleSceneChange(nextSceneId: string) {
    setSceneId(nextSceneId)
    setTargetPromptId('')
    setFormError('')
    setNotice('')
  }

  function handleOutcomeChange(nextOutcome: OutcomeSelection) {
    setOutcome(nextOutcome)
    setGenerationRecordId('')
    setFormError('')
    setNotice('')
  }

  function handleLoadFailurePrompt() {
    const failure = data.failureRecords.find(
      (record) => record.id === failureRecordId,
    )
    if (!failure) {
      setFormError('불러올 실패 기록을 선택해 주세요.')
      return
    }
    const generation = data.generationRecords.find(
      (record) => record.id === failure.generationRecordId,
    )
    if (!generation) {
      setFormError('연결된 생성 기록이 없어 실패 프롬프트를 불러올 수 없습니다.')
      return
    }
    const model = data.models.find((item) => item.id === generation.modelId)
    if (!model) {
      setFormError('연결된 모델 정보를 찾을 수 없어 프롬프트를 불러올 수 없습니다.')
      return
    }

    setProjectId(generation.projectId)
    setSceneId(generation.sceneId)
    setTargetPromptId('')
    setTitle(`실패 복기 · ${failure.failureType}`)
    setChangeReason('실패 프롬프트를 바탕으로 개선')
    setOutcome('failure')
    setGenerationRecordId(generation.id)
    setFormError('')
    setNotice('실패 기록의 프롬프트를 불러왔습니다. 수정 후 새 버전으로 저장할 수 있습니다.')
    onLoadPrompt(failure.prompt, generation.modelId)
  }

  function handleLoadVersion(version: PromptVersion) {
    setProjectId(version.projectId)
    setSceneId(version.sceneId)
    setTargetPromptId(version.promptId)
    setTitle(version.title)
    setChangeReason('')
    setOutcome(version.outcome ?? 'not-generated')
    setGenerationRecordId(version.generationRecordId ?? '')
    setFormError('')
    setNotice(`v${version.versionNumber}을 검사 입력란에 불러왔습니다.`)
    onLoadPrompt(version.content, version.modelId)
  }

  async function handleCopyVersion(version: PromptVersion) {
    if (!navigator.clipboard?.writeText) {
      setNotice('이 브라우저에서는 클립보드 복사를 사용할 수 없습니다.')
      return
    }
    try {
      await navigator.clipboard.writeText(version.content)
      setNotice(`v${version.versionNumber} 프롬프트를 복사했습니다.`)
    } catch (error) {
      setNotice(
        error instanceof Error
          ? `복사하지 못했습니다: ${error.message}`
          : '프롬프트를 복사하지 못했습니다. 브라우저 권한을 확인해 주세요.',
      )
    }
  }

  function handleSaveVersion() {
    setFormError('')
    setNotice('')
    if (!selectedProject || !selectedScene) {
      setFormError('프로젝트와 장면을 선택해 주세요.')
      return
    }
    if (!title.trim()) {
      setFormError('프롬프트 제목을 입력해 주세요.')
      return
    }
    if (!prompt.trim()) {
      setFormError('프롬프트 검사 입력란에 내용을 입력해 주세요.')
      return
    }
    if (!selectedModel) {
      setFormError('저장할 AI 모델을 선택해 주세요.')
      return
    }
    if (!changeReason.trim()) {
      setFormError('수정 이유를 입력해 주세요.')
      return
    }

    const linkedGeneration = data.generationRecords.find(
      (record) => record.id === generationRecordId,
    )
    if (
      generationRecordId &&
      (!linkedGeneration ||
        linkedGeneration.projectId !== projectId ||
        linkedGeneration.sceneId !== sceneId ||
        linkedGeneration.modelId !== modelId ||
        linkedGeneration.outcome !== outcome)
    ) {
      setFormError('연결할 생성 기록이 현재 프로젝트·장면·모델·결과와 일치하지 않습니다.')
      return
    }

    const promptId = targetPromptId || createId('prompt')
    const nextVersion: PromptVersion = {
      id: createId('prompt-version'),
      promptId,
      versionNumber:
        Math.max(
          0,
          ...versions
            .filter((version) => version.promptId === promptId)
            .map((version) => version.versionNumber),
        ) + 1,
      projectId,
      sceneId,
      title: title.trim(),
      content: prompt,
      modelId: selectedModel.id,
      modelPlatformName: selectedModel.platformName,
      modelName: selectedModel.modelName,
      savedAt: new Date().toISOString(),
      changeReason: changeReason.trim(),
      outcome: outcome === 'not-generated' ? null : outcome,
      generationRecordId: generationRecordId || null,
      dataOrigin: 'user',
    }

    onDataChange((currentData) => {
      const currentVersions = currentData.promptVersions ?? []
      const latestVersionNumber = Math.max(
        0,
        ...currentVersions
          .filter((version) => version.promptId === promptId)
          .map((version) => version.versionNumber),
      )
      return {
        ...currentData,
        promptVersions: [
          ...currentVersions,
          {
            ...nextVersion,
            versionNumber: latestVersionNumber + 1,
          },
        ],
      }
    })
    setTargetPromptId(promptId)
    setChangeReason('')
    setFailureRecordId('')
    setNotice(
      `v${nextVersion.versionNumber}을 저장했습니다. 기존 버전은 유지됩니다.`,
    )
    const group = groupsById.get(promptId)
    const previousVersion =
      group && group.length > 0
        ? group.reduce((latest, version) =>
            version.versionNumber > latest.versionNumber ? version : latest,
          )
        : undefined
    activateGroup({
      promptId,
      versions: [
        ...(group ?? []),
        {
          ...nextVersion,
          versionNumber:
            Math.max(
              0,
              ...(group ?? []).map((version) => version.versionNumber),
            ) + 1,
        },
      ],
    })
    setCompareLeftId(previousVersion?.id ?? nextVersion.id)
    setCompareRightId(nextVersion.id)
  }

  return (
    <section className="panel prompt-version-panel">
      <div className="panel-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" /> FR-10 · PROMPT VERSIONS
          </div>
          <h2>프롬프트 버전 관리</h2>
          <p>프롬프트 검사 입력란의 내용을 버전별로 저장하고 비교합니다.</p>
        </div>
        <span className="prompt-version-count">{versions.length}개 버전</span>
      </div>

      <p className="prompt-version-note" role="note">
        저장할 때마다 새 버전 번호가 추가됩니다. 이전 버전은 덮어쓰거나 삭제하지 않습니다.
        프롬프트는 이 브라우저에만 저장됩니다.
      </p>

      <div className="prompt-version-form-grid">
        <div className="calculator-field">
          <label htmlFor="prompt-version-project">프로젝트</label>
          <select
            id="prompt-version-project"
            value={projectId}
            onChange={(event) => handleProjectChange(event.target.value)}
            disabled={Boolean(targetPromptId)}
          >
            <option value="">프로젝트 선택</option>
            {data.projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </div>
        <div className="calculator-field">
          <label htmlFor="prompt-version-scene">장면</label>
          <select
            id="prompt-version-scene"
            value={sceneId}
            onChange={(event) => handleSceneChange(event.target.value)}
            disabled={!projectId || Boolean(targetPromptId)}
          >
            <option value="">장면 선택</option>
            {projectScenes.map((scene) => (
              <option key={scene.id} value={scene.id}>
                {scene.name}
              </option>
            ))}
          </select>
        </div>
        <div className="calculator-field">
          <label htmlFor="prompt-version-target">저장할 프롬프트</label>
          <select
            id="prompt-version-target"
            value={targetPromptId}
            onChange={(event) => handleTargetChange(event.target.value)}
          >
            <option value="">새 프롬프트로 저장</option>
            {groups.map((group) => {
              const latest = group.versions[group.versions.length - 1]
              const groupProject = data.projects.find(
                (project) => project.id === latest?.projectId,
              )
              const groupScene = data.scenes.find(
                (scene) => scene.id === latest?.sceneId,
              )
              return (
                <option key={group.promptId} value={group.promptId}>
                  {latest?.title ?? '제목 없음'} · {groupProject?.name ?? '프로젝트'} /
                  {groupScene?.name ?? '장면'} · v{latest?.versionNumber}
                </option>
              )
            })}
          </select>
        </div>
        <div className="calculator-field">
          <label htmlFor="prompt-version-title">프롬프트 제목</label>
          <input
            id="prompt-version-title"
            type="text"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value)
              setFormError('')
            }}
            placeholder="예: 브랜드 티저 메인 프롬프트"
          />
        </div>
        <div className="calculator-field">
          <label htmlFor="prompt-version-reason">수정 이유</label>
          <input
            id="prompt-version-reason"
            type="text"
            value={changeReason}
            onChange={(event) => {
              setChangeReason(event.target.value)
              setFormError('')
            }}
            placeholder={targetPromptId ? '예: 인물 외형 조건 명확화' : '예: 첫 버전'}
          />
        </div>
        <div className="calculator-field">
          <label htmlFor="prompt-version-outcome">생성 결과</label>
          <select
            id="prompt-version-outcome"
            value={outcome}
            onChange={(event) =>
              handleOutcomeChange(event.target.value as OutcomeSelection)
            }
          >
            <option value="not-generated">아직 생성 전</option>
            <option value="success">성공</option>
            <option value="failure">실패</option>
          </select>
        </div>
        <div className="calculator-field prompt-version-generation-field">
          <label htmlFor="prompt-version-generation">관련 생성 기록 (선택)</label>
          <select
            id="prompt-version-generation"
            value={generationRecordId}
            onChange={(event) => {
              setGenerationRecordId(event.target.value)
              setFormError('')
            }}
            disabled={outcome === 'not-generated'}
          >
            <option value="">생성 기록 연결 안 함</option>
            {availableGenerations.map((record) => (
              <option key={record.id} value={record.id}>
                {formatDate(record.createdAt)} · {record.creditsUsed.toLocaleString('ko-KR')} 크레딧 ·{' '}
                {getOutcomeLabel(record.outcome)}
              </option>
            ))}
          </select>
          {outcome !== 'not-generated' && availableGenerations.length === 0 && (
            <span className="prompt-field-note">
              현재 프로젝트·장면·모델·결과에 해당하는 생성 기록이 없습니다.
            </span>
          )}
        </div>
      </div>

      <div className="prompt-version-actions">
        <button
          className="button button-primary"
          type="button"
          onClick={handleSaveVersion}
          disabled={!data.projects.length || !data.scenes.length || !data.models.length}
        >
          {targetPromptId ? '새 버전으로 저장' : '새 프롬프트 저장'}
        </button>
        {data.failureRecords.length > 0 && (
          <div className="prompt-version-failure-load">
            <label htmlFor="prompt-version-failure">실패 기록에서 프롬프트 불러오기</label>
            <select
              id="prompt-version-failure"
              value={failureRecordId}
              onChange={(event) => setFailureRecordId(event.target.value)}
            >
              <option value="">실패 기록 선택</option>
              {data.failureRecords.map((failure) => {
                const generation = data.generationRecords.find(
                  (record) => record.id === failure.generationRecordId,
                )
                const project = data.projects.find(
                  (item) => item.id === generation?.projectId,
                )
                const scene = data.scenes.find(
                  (item) => item.id === generation?.sceneId,
                )
                return (
                  <option key={failure.id} value={failure.id}>
                    {failure.failureType} · {project?.name ?? '프로젝트'} / {scene?.name ?? '장면'}
                  </option>
                )
              })}
            </select>
            <button
              className="button button-secondary"
              type="button"
              onClick={handleLoadFailurePrompt}
            >
              실패 프롬프트 불러오기
            </button>
          </div>
        )}
      </div>
      {formError && (
        <p className="prompt-version-error" role="alert">
          {formError}
        </p>
      )}
      {notice && (
        <p className="prompt-version-status" role="status">
          {notice}
        </p>
      )}

      <div className="prompt-version-library">
        <div className="prompt-version-library-heading">
          <div>
            <h3>저장된 프롬프트 버전</h3>
            <p>프로젝트·장면으로 범위를 좁히고 제목으로 검색하세요.</p>
          </div>
          <span>{visibleGroups.length}개 프롬프트</span>
        </div>
        <div className="prompt-version-search-grid">
          <div className="calculator-field">
            <label htmlFor="prompt-version-filter-project">프로젝트 필터</label>
            <select
              id="prompt-version-filter-project"
              value={filterProjectId}
              onChange={(event) => {
                setFilterProjectId(event.target.value)
                setFilterSceneId('')
                activateGroup(undefined)
              }}
            >
              <option value="">모든 프로젝트</option>
              {data.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>
          <div className="calculator-field">
            <label htmlFor="prompt-version-filter-scene">장면 필터</label>
            <select
              id="prompt-version-filter-scene"
              value={filterSceneId}
              onChange={(event) => {
                setFilterSceneId(event.target.value)
                activateGroup(undefined)
              }}
            >
              <option value="">모든 장면</option>
              {availableFilterScenes.map((scene) => (
                <option key={scene.id} value={scene.id}>
                  {scene.name}
                </option>
              ))}
            </select>
          </div>
          <div className="calculator-field">
            <label htmlFor="prompt-version-search">프롬프트 제목 검색</label>
            <input
              id="prompt-version-search"
              type="search"
              value={searchText}
              onChange={(event) => {
                setSearchText(event.target.value)
                activateGroup(undefined)
              }}
              placeholder="제목·프로젝트·장면"
            />
          </div>
        </div>

        {visibleGroups.length > 0 ? (
          <>
            <div className="calculator-field prompt-version-library-select">
              <label htmlFor="prompt-version-library-select">비교할 프롬프트</label>
              <select
                id="prompt-version-library-select"
                value={activeGroup?.promptId ?? ''}
                onChange={(event) =>
                  activateGroup(
                    visibleGroups.find(
                      (group) => group.promptId === event.target.value,
                    ),
                  )
                }
              >
                <option value="">프롬프트 선택</option>
                {visibleGroups.map((group) => {
                  const latest = group.versions[group.versions.length - 1]
                  return (
                    <option key={group.promptId} value={group.promptId}>
                      {latest.title} · v{latest.versionNumber} ·{' '}
                      {data.projects.find((project) => project.id === latest.projectId)?.name} /
                      {data.scenes.find((scene) => scene.id === latest.sceneId)?.name}
                    </option>
                  )
                })}
              </select>
            </div>
            {activeGroup ? (
              <>
                <div className="prompt-version-history">
                  {activeGroup.versions.map((version) => {
                    const relatedGeneration = data.generationRecords.find(
                      (record) => record.id === version.generationRecordId,
                    )
                    const relatedFailure = data.failureRecords.find(
                      (failure) =>
                        failure.generationRecordId === version.generationRecordId,
                    )
                    return (
                      <article className="prompt-version-entry" key={version.id}>
                        <div className="prompt-version-entry-info">
                          <strong>v{version.versionNumber} · {version.title}</strong>
                          <span>
                            {formatDate(version.savedAt)} · {version.modelPlatformName} / {version.modelName}
                          </span>
                          <span>
                            {version.changeReason} · 결과: {getOutcomeLabel(version.outcome)}
                            {relatedGeneration
                              ? ` · 생성 ${relatedGeneration.creditsUsed.toLocaleString('ko-KR')} 크레딧`
                              : ''}
                            {relatedFailure ? ` · 실패 유형 ${relatedFailure.failureType}` : ''}
                          </span>
                        </div>
                        <div className="prompt-version-entry-actions">
                          <button
                            className="button button-secondary"
                            type="button"
                            onClick={() => handleLoadVersion(version)}
                          >
                            불러오기
                          </button>
                          <button
                            className="button button-secondary"
                            type="button"
                            onClick={() => void handleCopyVersion(version)}
                          >
                            복사
                          </button>
                        </div>
                      </article>
                    )
                  })}
                </div>

                {activeGroup.versions.length > 1 ? (
                  <section className="prompt-version-comparison">
                    <div className="prompt-version-library-heading">
                      <div>
                        <h3>버전 나란히 비교</h3>
                        <p>두 버전의 프롬프트 내용을 직접 비교합니다.</p>
                      </div>
                    </div>
                    <div className="prompt-version-compare-selects">
                      <div className="calculator-field">
                        <label htmlFor="prompt-version-compare-left">이전 버전</label>
                        <select
                          id="prompt-version-compare-left"
                          value={compareLeft?.id ?? ''}
                          onChange={(event) => setCompareLeftId(event.target.value)}
                        >
                          {activeGroup.versions.map((version) => (
                            <option key={version.id} value={version.id}>
                              v{version.versionNumber} · {formatDate(version.savedAt)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="calculator-field">
                        <label htmlFor="prompt-version-compare-right">비교할 버전</label>
                        <select
                          id="prompt-version-compare-right"
                          value={compareRight?.id ?? ''}
                          onChange={(event) => setCompareRightId(event.target.value)}
                        >
                          {activeGroup.versions.map((version) => (
                            <option key={version.id} value={version.id}>
                              v{version.versionNumber} · {formatDate(version.savedAt)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="prompt-version-compare-grid">
                      {[compareLeft, compareRight].map((version, index) =>
                        version ? (
                          <article className="prompt-version-compare-card" key={`${index}-${version.id}`}>
                            <h4>{index === 0 ? '이전 버전' : '비교할 버전'} · v{version.versionNumber}</h4>
                            <p>{version.changeReason}</p>
                            <pre>{version.content}</pre>
                          </article>
                        ) : null,
                      )}
                    </div>
                  </section>
                ) : (
                  <p className="prompt-version-single-note">
                    비교하려면 이 프롬프트에 두 번째 버전을 저장하세요.
                  </p>
                )}
              </>
            ) : (
              <p className="prompt-version-single-note">
                목록에서 프롬프트를 선택하면 버전별 목록과 비교가 표시됩니다.
              </p>
            )}
          </>
        ) : (
          <div className="prompt-version-empty">
            <strong>검색 조건과 일치하는 프롬프트가 없습니다.</strong>
            <span>
              {versions.length === 0
                ? '현재 검사 입력란에서 새 프롬프트를 저장해 버전 관리를 시작하세요.'
                : '프로젝트·장면 필터 또는 검색어를 변경해 보세요.'}
            </span>
          </div>
        )}
      </div>
    </section>
  )
}

export default PromptVersionManager
