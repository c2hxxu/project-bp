import { useEffect, useState } from 'react'
import {
  assessBudgetSafety,
  getCreditPackageUnitPrice,
  summarizeProjectBudget,
} from '../data/projectBudget'
import { distributeSceneBudgets } from '../data/sceneBudgetAllocation'
import type {
  CreditGuardData,
  CreditGuardDataUpdater,
  CreditPackage,
  GenerationRecord,
  PlanTier,
  Project,
  Scene,
  SavedContinuityAnalysis,
  SceneContinuityStandard,
} from '../types'
import type { ScreenId } from './screens'
import ProFeatureNotice from './ProFeatureNotice'
import {
  ConfirmDialog,
  GenerationRecordDialog,
  ProjectDialog,
  SceneDialog,
} from './ProjectDialogs'
import SceneContinuityCheck from './SceneContinuityCheck'

type ProjectManagementPageProps = {
  data: CreditGuardData
  currentPlan: PlanTier
  onDataChange: (update: CreditGuardDataUpdater) => void
  onNavigate: (screen: ScreenId) => void
}

type ActiveDialog =
  | { kind: 'project'; project?: Project }
  | { kind: 'scene'; scene?: Scene }
  | { kind: 'record'; record?: GenerationRecord }
  | null

type DeleteTarget =
  | { kind: 'project'; project: Project }
  | { kind: 'scene'; scene: Scene }
  | { kind: 'record'; record: GenerationRecord }

function formatKrw(amount: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '날짜 확인 필요'
  }
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date)
}

function getOriginLabel(origin: string | undefined, defaultOrigin: string): string {
  return (origin ?? defaultOrigin) === 'sample' ? '예시' : '내 기록'
}

function getPackageCostLabel(creditPackage: CreditPackage): string {
  const unitPrice = getCreditPackageUnitPrice(creditPackage)
  return unitPrice === null ? '단가 확인 필요' : `${formatKrw(unitPrice)} / 크레딧`
}

function ProjectManagementPage({
  data,
  currentPlan,
  onDataChange,
  onNavigate,
}: ProjectManagementPageProps) {
  const [selectedProjectId, setSelectedProjectId] = useState(
    data.projects[0]?.id ?? '',
  )
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null)
  const [pendingRecordSave, setPendingRecordSave] =
    useState<GenerationRecord | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const [actionNotice, setActionNotice] = useState('')
  const firstModel = data.models[0]
  const firstPackage = firstModel
    ? data.creditPackages.find(
        (creditPackage) =>
          creditPackage.platformName.toLowerCase() ===
          firstModel.platformName.toLowerCase(),
      )
    : undefined
  const [safetyModelId, setSafetyModelId] = useState(firstModel?.id ?? '')
  const [safetyPackageId, setSafetyPackageId] = useState(firstPackage?.id ?? '')
  const [safetyCredits, setSafetyCredits] = useState('')

  useEffect(() => {
    if (!data.projects.some((project) => project.id === selectedProjectId)) {
      setSelectedProjectId(data.projects[0]?.id ?? '')
    }
  }, [data.projects, selectedProjectId])

  const selectedProject = data.projects.find(
    (project) => project.id === selectedProjectId,
  )
  const selectedContinuityAnalysis = selectedProject
    ? data.continuityAnalyses?.find(
        (analysis) => analysis.projectId === selectedProject.id,
      )
    : undefined
  const selectedContinuityStandard = selectedProject
    ? data.continuityStandards?.find(
        (standard) => standard.projectId === selectedProject.id,
      )
    : undefined
  const projectScenes = selectedProject
    ? data.scenes.filter((scene) => scene.projectId === selectedProject.id)
    : []
  const sceneAllocatedTotal = projectScenes.reduce(
    (total, scene) => total + scene.allocatedBudgetKrw,
    0,
  )
  const sceneBudgetRemainder = selectedProject
    ? selectedProject.totalBudgetKrw - sceneAllocatedTotal
    : 0
  const projectRecords = selectedProject
    ? data.generationRecords
        .filter((record) => record.projectId === selectedProject.id)
        .sort((first, second) =>
          second.createdAt.localeCompare(first.createdAt),
        )
    : []
  const budgetSummary = selectedProject
    ? summarizeProjectBudget(selectedProject, projectScenes, projectRecords)
    : null
  const projectUsagePercent = budgetSummary?.usagePercent ?? null
  const safetyModel = data.models.find((model) => model.id === safetyModelId)
  const availableSafetyPackages = safetyModel
    ? data.creditPackages.filter(
        (creditPackage) =>
          creditPackage.platformName.toLowerCase() ===
          safetyModel.platformName.toLowerCase(),
      )
    : []
  const safetyPackage = availableSafetyPackages.find(
    (creditPackage) => creditPackage.id === safetyPackageId,
  )
  const safetyUnitPrice = safetyPackage
    ? getCreditPackageUnitPrice(safetyPackage)
    : safetyModel?.creditUnitCostKrw ?? null
  const safetyCreditsValue =
    safetyCredits.trim() === '' ? null : Number(safetyCredits)
  const hasValidSafetyCredits =
    safetyCreditsValue !== null &&
    Number.isFinite(safetyCreditsValue) &&
    safetyCreditsValue > 0
  const nextGenerationCost =
    hasValidSafetyCredits &&
    safetyUnitPrice !== null &&
    Number.isSafeInteger(Math.round(safetyCreditsValue * safetyUnitPrice))
      ? Math.round(safetyCreditsValue * safetyUnitPrice)
      : null
  const safetyAssessment =
    selectedProject && budgetSummary
      ? assessBudgetSafety(
          selectedProject.totalBudgetKrw,
          budgetSummary.usedKrw,
          nextGenerationCost,
        )
      : null
  const userProjectCount = data.projects.filter(
    (project) => (project.dataOrigin ?? data.dataOrigin) === 'user',
  ).length
  const projectLimitReached = currentPlan === 'Free' && userProjectCount >= 1

  function openProjectDialog() {
    if (projectLimitReached) {
        onNavigate('plans')
        return
    }
    setActiveDialog({ kind: 'project' })
  }

  function handleSaveProject(project: Project) {
    const projectAlreadyExists = data.projects.some(
        (item) => item.id === project.id,
    )
    if (!projectAlreadyExists && projectLimitReached) {
        onNavigate('plans')
        return
    }

    onDataChange((currentData) => {
      const exists = currentData.projects.some((item) => item.id === project.id)
      const previousProject = currentData.projects.find(
        (item) => item.id === project.id,
      )
      let scenes = currentData.scenes
      if (
        currentPlan === 'Pro' &&
        previousProject &&
        previousProject.totalBudgetKrw !== project.totalBudgetKrw
      ) {
        const projectScenes = scenes.filter(
          (scene) => scene.projectId === project.id,
        )
        const allocations = distributeSceneBudgets(
          project.totalBudgetKrw,
          projectScenes,
        )
        scenes = scenes.map((scene) =>
          scene.projectId === project.id
            ? {
                ...scene,
                allocatedBudgetKrw:
                  allocations.get(scene.id) ?? scene.allocatedBudgetKrw,
              }
            : scene,
        )
      }
      return {
        ...currentData,
        projects: exists
          ? currentData.projects.map((item) =>
              item.id === project.id ? project : item,
            )
          : [...currentData.projects, project],
        scenes,
      }
    })
    setSelectedProjectId(project.id)
    setActiveDialog(null)
    setActionNotice(
      projectAlreadyExists ? '프로젝트 정보를 저장했습니다.' : '프로젝트를 추가했습니다.',
    )
  }

  function handleSaveContinuityStandard(standard: SceneContinuityStandard) {
    onDataChange((currentData) => ({
      ...currentData,
      continuityStandards: [
        ...(currentData.continuityStandards ?? []).filter(
          (item) => item.projectId !== standard.projectId,
        ),
        standard,
      ],
    }))
    setActionNotice('장면 연속성 기준을 저장했습니다.')
  }

  function handleSaveContinuityAnalysis(analysis: SavedContinuityAnalysis) {
    onDataChange((currentData) => ({
      ...currentData,
      continuityAnalyses: [
        ...(currentData.continuityAnalyses ?? []).filter(
          (item) => item.projectId !== analysis.projectId,
        ),
        analysis,
      ],
    }))
    setActionNotice('장면 연속성 분석 결과를 저장했습니다.')
  }

  function handleSaveScene(
    scene: Scene,
    useWeightedAllocation: boolean,
  ) {
    onDataChange((currentData) => {
      const exists = currentData.scenes.some((item) => item.id === scene.id)
      const previousScene = currentData.scenes.find(
        (item) => item.id === scene.id,
      )
      const sceneToSave =
        currentPlan === 'Pro'
          ? scene
          : {
              ...scene,
              allocatedBudgetKrw: previousScene?.allocatedBudgetKrw ?? 0,
            }
      let scenes = exists
        ? currentData.scenes.map((item) =>
            item.id === scene.id ? sceneToSave : item,
          )
        : [...currentData.scenes, sceneToSave]
      if (currentPlan === 'Pro' && useWeightedAllocation) {
        const project = currentData.projects.find(
          (item) => item.id === scene.projectId,
        )
        if (project) {
          const projectScenes = scenes.filter(
            (item) => item.projectId === scene.projectId,
          )
          const allocations = distributeSceneBudgets(
            project.totalBudgetKrw,
            projectScenes,
          )
          scenes = scenes.map((item) =>
            item.projectId === scene.projectId
              ? {
                  ...item,
                  allocatedBudgetKrw:
                    allocations.get(item.id) ?? item.allocatedBudgetKrw,
                }
              : item,
          )
        }
      }
      return {
        ...currentData,
        scenes,
      }
    })
    setActiveDialog(null)
    setActionNotice('장면 정보를 저장했습니다.')
  }

  function handleAutoAllocateScenes() {
    if (!selectedProject || currentPlan !== 'Pro') {
      return
    }

    onDataChange((currentData) => {
      const projectScenes = currentData.scenes.filter(
        (scene) => scene.projectId === selectedProject.id,
      )
      const allocations = distributeSceneBudgets(
        selectedProject.totalBudgetKrw,
        projectScenes,
      )
      return {
        ...currentData,
        scenes: currentData.scenes.map((scene) =>
          scene.projectId === selectedProject.id
            ? {
                ...scene,
                allocatedBudgetKrw:
                  allocations.get(scene.id) ?? scene.allocatedBudgetKrw,
              }
            : scene,
        ),
      }
    })
    setActionNotice('장면별 예산을 다시 배분했습니다.')
  }

  function handleSaveRecord(record: GenerationRecord) {
    // 성공으로 바꾸면 연결된 실패 기록이 삭제되므로, 저장 전에 확인을 받는다.
    const linkedFailureCount =
      record.outcome === 'success'
        ? data.failureRecords.filter(
            (failure) => failure.generationRecordId === record.id,
          ).length
        : 0
    if (linkedFailureCount > 0) {
      setPendingRecordSave(record)
      return
    }
    commitRecordSave(record)
  }

  function commitRecordSave(record: GenerationRecord) {
    setPendingRecordSave(null)
    const recordAlreadyExists = data.generationRecords.some(
      (item) => item.id === record.id,
    )
    onDataChange((currentData) => {
      const exists = currentData.generationRecords.some(
        (item) => item.id === record.id,
      )
      const generationRecords = exists
        ? currentData.generationRecords.map((item) =>
            item.id === record.id ? record : item,
          )
        : [...currentData.generationRecords, record]

      return {
        ...currentData,
        generationRecords,
        failureRecords:
          record.outcome === 'success'
            ? currentData.failureRecords.filter(
                (failure) => failure.generationRecordId !== record.id,
              )
            : currentData.failureRecords,
        // 기록의 프로젝트·장면·모델·결과가 바뀌면 연결된 프롬프트 버전과 맞지 않게 된다.
        // 그대로 두면 다음 실행 때 저장 데이터 검사에 실패하므로 연결만 해제한다.
        promptVersions: (currentData.promptVersions ?? []).map((version) =>
          version.generationRecordId === record.id &&
          (version.projectId !== record.projectId ||
            version.sceneId !== record.sceneId ||
            version.modelId !== record.modelId ||
            version.outcome !== record.outcome)
            ? { ...version, generationRecordId: null }
            : version,
        ),
      }
    })
    setActiveDialog(null)
    setActionNotice(
      recordAlreadyExists
        ? '생성 기록을 수정했습니다. 예산 집계가 갱신되었습니다.'
        : '생성 기록을 저장했습니다. 예산 집계가 갱신되었습니다.',
    )
  }

  function handleDelete() {
    if (!deleteTarget) {
      return
    }

    const deletedItemLabel =
      deleteTarget.kind === 'project'
        ? '프로젝트와 연결된 데이터'
        : deleteTarget.kind === 'scene'
          ? '장면과 연결된 데이터'
          : '생성 기록과 연결된 데이터'

    if (deleteTarget.kind === 'project') {
      const projectId = deleteTarget.project.id
      const sceneIds = new Set(
        data.scenes
          .filter((scene) => scene.projectId === projectId)
          .map((scene) => scene.id),
      )
      const recordIds = new Set(
        data.generationRecords
          .filter(
            (record) =>
              record.projectId === projectId || sceneIds.has(record.sceneId),
          )
          .map((record) => record.id),
      )
      onDataChange((currentData) => ({
        ...currentData,
        projects: currentData.projects.filter(
          (project) => project.id !== projectId,
        ),
        scenes: currentData.scenes.filter(
          (scene) => scene.projectId !== projectId,
        ),
        generationRecords: currentData.generationRecords.filter(
          (record) => !recordIds.has(record.id),
        ),
        failureRecords: currentData.failureRecords.filter(
          (failure) => !recordIds.has(failure.generationRecordId),
        ),
        promptVersions: (currentData.promptVersions ?? []).filter(
          (version) => version.projectId !== projectId,
        ),
        continuityStandards: (currentData.continuityStandards ?? []).filter(
          (standard) => standard.projectId !== projectId,
        ),
        continuityAnalyses: (currentData.continuityAnalyses ?? []).filter(
          (analysis) => analysis.projectId !== projectId,
        ),
      }))
      const nextProject = data.projects.find(
        (project) => project.id !== projectId,
      )
      if (selectedProjectId === projectId) {
        setSelectedProjectId(nextProject?.id ?? '')
      }
    } else if (deleteTarget.kind === 'scene') {
      const sceneId = deleteTarget.scene.id
      const recordIds = new Set(
        data.generationRecords
          .filter((record) => record.sceneId === sceneId)
          .map((record) => record.id),
      )
      onDataChange((currentData) => ({
        ...currentData,
        scenes: currentData.scenes.filter((scene) => scene.id !== sceneId),
        generationRecords: currentData.generationRecords.filter(
          (record) => record.sceneId !== sceneId,
        ),
        failureRecords: currentData.failureRecords.filter(
          (failure) => !recordIds.has(failure.generationRecordId),
        ),
        promptVersions: (currentData.promptVersions ?? []).filter(
          (version) => version.sceneId !== sceneId,
        ),
      }))
    } else {
      const recordId = deleteTarget.record.id
      onDataChange((currentData) => ({
        ...currentData,
        generationRecords: currentData.generationRecords.filter(
          (record) => record.id !== recordId,
        ),
        failureRecords: currentData.failureRecords.filter(
          (failure) => failure.generationRecordId !== recordId,
        ),
        promptVersions: (currentData.promptVersions ?? []).map((version) =>
          version.generationRecordId === recordId
            ? { ...version, generationRecordId: null }
            : version,
        ),
      }))
    }

    setDeleteTarget(null)
    setActionNotice(`${deletedItemLabel}를 삭제했습니다.`)
  }

  function getDeleteDialogDetails(target: DeleteTarget): {
    title: string
    message: string
    detail: string
  } {
    if (target.kind === 'project') {
      const scenes = data.scenes.filter(
        (scene) => scene.projectId === target.project.id,
      )
      const sceneIds = new Set(scenes.map((scene) => scene.id))
      const records = data.generationRecords.filter(
        (record) =>
          record.projectId === target.project.id ||
          sceneIds.has(record.sceneId),
      )
      const recordIds = new Set(records.map((record) => record.id))
      const failures = data.failureRecords.filter((failure) =>
        recordIds.has(failure.generationRecordId),
      )
      const promptVersions = (data.promptVersions ?? []).filter(
        (version) => version.projectId === target.project.id,
      )
      return {
        title: '프로젝트를 삭제할까요?',
        message: `"${target.project.name}" 프로젝트와 연결된 데이터가 삭제됩니다.`,
        detail: `장면 ${scenes.length}개, 생성 기록 ${records.length}개, 실패 기록 ${failures.length}개, 프롬프트 버전 ${promptVersions.length}개도 함께 삭제되며 되돌릴 수 없습니다.`,
      }
    }

    if (target.kind === 'scene') {
      const records = data.generationRecords.filter(
        (record) => record.sceneId === target.scene.id,
      )
      const recordIds = new Set(records.map((record) => record.id))
      const failures = data.failureRecords.filter((failure) =>
        recordIds.has(failure.generationRecordId),
      )
      const promptVersions = (data.promptVersions ?? []).filter(
        (version) => version.sceneId === target.scene.id,
      )
      return {
        title: '장면을 삭제할까요?',
        message: `"${target.scene.name}" 장면과 연결된 기록이 삭제됩니다.`,
        detail: `생성 기록 ${records.length}개, 실패 기록 ${failures.length}개, 프롬프트 버전 ${promptVersions.length}개도 함께 삭제됩니다.`,
      }
    }

    const failures = data.failureRecords.filter(
      (failure) => failure.generationRecordId === target.record.id,
    )
    const promptVersions = (data.promptVersions ?? []).filter(
      (version) => version.generationRecordId === target.record.id,
    )
    return {
      title: '생성 기록을 삭제할까요?',
      message: '삭제한 생성 기록은 비용 집계에서 제외됩니다.',
      detail: `연결된 실패 기록 ${failures.length}개는 함께 삭제되며, 프롬프트 버전 ${promptVersions.length}개의 생성 기록 연결은 해제됩니다.`,
    }
  }

  const deleteDialog = deleteTarget
    ? getDeleteDialogDetails(deleteTarget)
    : null
  const safetyStatusLabel =
    safetyAssessment?.status === 'exceeded'
      ? '예산 소진 / 초과 경고'
      : safetyAssessment?.status === 'caution'
        ? '예산 사용 주의'
        : '예산 범위 내'
  const projectBudgetStatus =
    !selectedProject ||
    selectedProject.totalBudgetKrw <= 0 ||
    (projectUsagePercent !== null && projectUsagePercent >= 100)
      ? 'exceeded'
      : projectUsagePercent !== null && projectUsagePercent >= 80
        ? 'caution'
        : 'normal'

  return (
    <div className="project-management-page">
      <div className="page-heading-block project-page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> FR-02 · FR-03 · FR-08 · FR-09 · PROJECT BUDGET</div>
          <h1>프로젝트 예산 관리</h1>
          <p className="page-lead">프로젝트와 장면별 비용을 기록하고, 다음 생성 전에 예산 위험을 확인하세요.</p>
        </div>
        <div className="page-heading-actions">
          <button
            className={projectLimitReached ? 'button button-secondary' : 'button button-primary'}
            type="button"
            onClick={openProjectDialog}
          >
            {projectLimitReached ? 'Pro 체험으로 프로젝트 추가' : <><span aria-hidden="true">＋</span> 새 프로젝트</>}
          </button>
          <button
            className="button button-secondary"
            type="button"
            onClick={() => onNavigate('models')}
          >
            모델 비교
          </button>
        </div>
      </div>
      {actionNotice && (
        <p className="action-feedback" role="status" aria-live="polite">
          {actionNotice}
        </p>
      )}
      {projectLimitReached && (
        <ProFeatureNotice
          compact
          title="Free 프로젝트 한도에 도달했습니다."
          description="Free 모드에서는 실제 사용자 프로젝트를 1개까지 만들 수 있습니다. 기존 데이터는 유지되며 Pro 체험에서 추가 프로젝트를 생성할 수 있습니다."
          onNavigate={onNavigate}
        />
      )}

      <div className="project-workspace-grid">
        <aside className="panel project-picker">
          <div className="project-picker-heading">
            <div>
              <h2>내 프로젝트</h2>
              <span>{data.projects.length}개 프로젝트</span>
            </div>
            <button
              className="icon-action add-project-action"
              type="button"
              onClick={openProjectDialog}
              aria-label="프로젝트 추가"
              title={projectLimitReached ? 'Pro 체험에서 프로젝트를 추가할 수 있습니다.' : '프로젝트 추가'}
            >
              +
            </button>
          </div>
          {data.projects.length > 0 ? (
            <div className="project-picker-list">
              {data.projects.map((project) => {
                const projectRecords = data.generationRecords.filter(
                  (record) => record.projectId === project.id,
                )
                const used = projectRecords.reduce(
                  (total, record) => total + record.costKrw,
                  0,
                )
                const progress =
                  project.totalBudgetKrw > 0
                    ? Math.min((used / project.totalBudgetKrw) * 100, 100)
                    : 0
                const isSample =
                  (project.dataOrigin ?? data.dataOrigin) === 'sample'
                return (
                  <button
                    className={`project-picker-item${project.id === selectedProjectId ? ' is-selected' : ''}`}
                    type="button"
                    key={project.id}
                    onClick={() => setSelectedProjectId(project.id)}
                    aria-current={project.id === selectedProjectId ? 'true' : undefined}
                  >
                    <span className="project-picker-item-top">
                      <span className="project-picker-name">{project.name}</span>
                      <span className={`origin-badge ${isSample ? 'sample-origin' : 'user-origin'}`}>
                        {isSample ? '예시' : '내 기록'}
                      </span>
                    </span>
                    <span className="project-picker-budget">
                      {formatKrw(used)} <span>/ {formatKrw(project.totalBudgetKrw)}</span>
                    </span>
                    <span className="project-mini-progress"><i style={{ width: `${progress}%` }} /></span>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="project-picker-empty">
              <strong>프로젝트가 없습니다</strong>
              <span>프로젝트를 만들어 예산을 관리하세요.</span>
              <button
                className="text-button"
                type="button"
                onClick={openProjectDialog}
              >
                첫 프로젝트 만들기 <span aria-hidden="true">→</span>
              </button>
            </div>
          )}
          <p className="project-picker-footnote">샘플 데이터는 ‘예시’로 표시됩니다.</p>
        </aside>

        <div className="project-detail-column">
          {selectedProject && budgetSummary ? (
            <>
              <section className="panel project-detail-header">
                <div className="project-title-copy">
                  <div className="project-title-eyebrow">
                    <span className={`origin-badge ${(selectedProject.dataOrigin ?? data.dataOrigin) === 'sample' ? 'sample-origin' : 'user-origin'}`}>
                      {getOriginLabel(selectedProject.dataOrigin, data.dataOrigin)}
                    </span>
                    <span>생성일 {formatDate(selectedProject.createdAt)}</span>
                  </div>
                  <h2>{selectedProject.name}</h2>
                  <p>프로젝트 예산과 연결된 장면·생성 비용을 관리합니다.</p>
                </div>
                <div className="project-header-actions">
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setActiveDialog({ kind: 'project', project: selectedProject })}
                  >
                    프로젝트 수정
                  </button>
                  <button
                    className="button button-danger-outline"
                    type="button"
                    onClick={() => setDeleteTarget({ kind: 'project', project: selectedProject })}
                  >
                    삭제
                  </button>
                </div>
              </section>

              <SceneContinuityCheck
                key={selectedProject.id}
                projectId={selectedProject.id}
                standard={selectedContinuityStandard}
                onSave={handleSaveContinuityStandard}
                savedAnalysis={selectedContinuityAnalysis}
                onSaveAnalysis={handleSaveContinuityAnalysis}
              />

              <section className="project-stat-grid" aria-label="프로젝트 비용 요약">
                <article className="project-stat-card">
                  <span>총 제작 예산</span>
                  <strong>{formatKrw(selectedProject.totalBudgetKrw)}</strong>
                </article>
                <article className="project-stat-card">
                  <span>현재까지 사용</span>
                  <strong>{formatKrw(budgetSummary.usedKrw)}</strong>
                </article>
                <article className={`project-stat-card ${budgetSummary.remainingKrw < 0 ? 'is-danger' : ''}`}>
                  <span>남은 예산</span>
                  <strong>
                    {budgetSummary.remainingKrw >= 0
                      ? formatKrw(budgetSummary.remainingKrw)
                      : `초과 ${formatKrw(Math.abs(budgetSummary.remainingKrw))}`}
                  </strong>
                </article>
                <article className="project-stat-card">
                  <span>예산 사용률</span>
                  <strong>
                    {budgetSummary.usagePercent === null
                      ? '—'
                      : `${budgetSummary.usagePercent.toFixed(1)}%`}
                  </strong>
                </article>
                <article className="project-stat-card is-success">
                  <span>성공 생성 비용</span>
                  <strong>{formatKrw(budgetSummary.successCostKrw)}</strong>
                </article>
                <article className="project-stat-card is-failure">
                  <span>실패 생성 비용</span>
                  <strong>{formatKrw(budgetSummary.failureCostKrw)}</strong>
                </article>
              </section>

              <section className="panel project-budget-progress">
                <div className="project-budget-progress-head">
                  <div>
                    <strong>프로젝트 예산 사용 현황</strong>
                    <span>생성 기록의 원화 비용 기준으로 자동 집계됩니다.</span>
                  </div>
                  <span className={`budget-usage-label ${projectBudgetStatus}`}>
                    {projectUsagePercent === null ? '예산 0원' : `${projectUsagePercent.toFixed(1)}%`}
                  </span>
                </div>
                <div className="project-budget-track" role="progressbar"
                  aria-label="프로젝트 예산 사용률"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.min(Math.max(projectUsagePercent ?? 0, 0), 100)}
                >
                  <span
                    className={projectBudgetStatus}
                    style={{ width: `${Math.min(Math.max(projectUsagePercent ?? 0, 0), 100)}%` }}
                  />
                </div>
                <div className="project-budget-progress-foot">
                  <span>{formatKrw(budgetSummary.usedKrw)} 사용</span>
                  <span>
                    {budgetSummary.remainingKrw >= 0
                      ? `${formatKrw(budgetSummary.remainingKrw)} 남음`
                      : `${formatKrw(Math.abs(budgetSummary.remainingKrw))} 초과`}
                  </span>
                </div>
              </section>

              <section className="panel safety-check-panel">
                <div className="panel-heading">
                  <div>
                    <h2>다음 생성 전 예산 체크</h2>
                    <p>예상 크레딧과 현재 프로젝트 예산을 비교합니다.</p>
                  </div>
                  <span className="safety-shield" aria-hidden="true">✓</span>
                </div>
                <div className="safety-estimator-fields">
                  <div className="calculator-field">
                    <label htmlFor="safety-model">플랫폼 및 모델</label>
                    <select
                      id="safety-model"
                      value={safetyModelId}
                      onChange={(event) => {
                        const nextModelId = event.target.value
                        const nextModel = data.models.find((model) => model.id === nextModelId)
                        const nextPackage = nextModel
                          ? data.creditPackages.find(
                              (item) => item.platformName.toLowerCase() === nextModel.platformName.toLowerCase(),
                            )
                          : undefined
                        setSafetyModelId(nextModelId)
                        setSafetyPackageId(nextPackage?.id ?? '')
                      }}
                    >
                      {data.models.length === 0 && <option value="">모델 정보 없음</option>}
                      {data.models.map((model) => (
                        <option key={model.id} value={model.id}>
                          {model.platformName} · {model.modelName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="calculator-field">
                    <label htmlFor="safety-credit-package">크레딧 구매 단가</label>
                    <select
                      id="safety-credit-package"
                      value={safetyPackageId}
                      onChange={(event) => setSafetyPackageId(event.target.value)}
                    >
                      <option value="">모델 예시 단가 사용</option>
                      {availableSafetyPackages.map((creditPackage) => (
                        <option key={creditPackage.id} value={creditPackage.id}>
                          구매 정보 · {getPackageCostLabel(creditPackage)} ·{' '}
                          {(creditPackage.dataOrigin ?? data.dataOrigin) === 'sample' ? '예시' : '저장됨'}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="calculator-field">
                    <label htmlFor="safety-next-credits">다음 생성 필요 크레딧</label>
                    <div className="input-with-unit">
                      <input
                        id="safety-next-credits"
                        type="number"
                        min="0"
                        step="any"
                        inputMode="decimal"
                        placeholder="예: 20"
                        value={safetyCredits}
                        onChange={(event) => setSafetyCredits(event.target.value)}
                        aria-invalid={Boolean(
                          safetyCredits.trim() &&
                            (!hasValidSafetyCredits || nextGenerationCost === null),
                        )}
                      />
                      <span>크레딧</span>
                    </div>
                  </div>
                  <div className="safety-estimate-value">
                    <span>다음 생성 예상 비용</span>
                    <strong>
                      {nextGenerationCost === null
                        ? '크레딧 입력 후 계산'
                        : formatKrw(nextGenerationCost)}
                    </strong>
                    {safetyUnitPrice !== null && (
                      <small>적용 단가 {formatKrw(safetyUnitPrice)} / 크레딧</small>
                    )}
                  </div>
                </div>
                {safetyCredits.trim() &&
                  (!hasValidSafetyCredits || nextGenerationCost === null) && (
                    <p className="safety-input-error">
                      크레딧은 0보다 큰 유효한 숫자로 입력해 주세요.
                    </p>
                  )}
                {safetyAssessment && (
                  <div className={`safety-assessment ${safetyAssessment.status}`}>
                    <span className="safety-assessment-icon" aria-hidden="true">
                      {safetyAssessment.status === 'normal'
                        ? '✓'
                        : safetyAssessment.status === 'caution'
                          ? '!'
                          : '×'}
                    </span>
                    <div>
                      <strong>{safetyStatusLabel}</strong>
                      <p>{safetyAssessment.message}</p>
                      <small>
                        {safetyAssessment.remainingKrw >= 0
                          ? `현재 잔여 예산 ${formatKrw(safetyAssessment.remainingKrw)}`
                          : `현재 예산 초과 ${formatKrw(Math.abs(safetyAssessment.remainingKrw))}`}
                        {safetyAssessment.projectedUsagePercent !== null &&
                          ` · 생성 후 예상 사용률 ${safetyAssessment.projectedUsagePercent.toFixed(1)}%`}
                      </small>
                    </div>
                  </div>
                )}
                <p className="safety-footnote">
                  CreditGuard 내부 사전 안내입니다. 실제 외부 AI 플랫폼의 영상 생성은 차단하지 않습니다.
                </p>
              </section>

              <section className="panel project-scenes-panel">
                <div className="panel-heading project-section-heading">
                  <div>
                    <h2>장면별 예산 및 사용 비용</h2>
                    <p>생성 기록을 장면에 연결해 자동 집계합니다.</p>
                  </div>
                  <div className="scene-allocation-actions">
                    {currentPlan === 'Pro' ? (
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={handleAutoAllocateScenes}
                        disabled={projectScenes.length === 0}
                      >
                        가중치로 자동 배분
                      </button>
                    ) : (
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => onNavigate('plans')}
                      >
                        장면 예산 배분 · Pro
                      </button>
                    )}
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => setActiveDialog({ kind: 'scene' })}
                    >
                      <span aria-hidden="true">＋</span> 장면 추가
                    </button>
                  </div>
                </div>
                {currentPlan === 'Free' && (
                  <ProFeatureNotice
                    compact
                    title="장면별 예산 배분은 Pro 체험 기능입니다."
                    description="기존 배정값과 생성 비용은 보존·표시됩니다. Free 모드에서는 자동 배분이나 배정 금액 수정이 적용되지 않습니다."
                    onNavigate={onNavigate}
                  />
                )}
                <div className="scene-allocation-summary">
                  <div>
                    <span>전체 배정 예산</span>
                    <strong>
                      {formatKrw(sceneAllocatedTotal)}
                      <small> / {formatKrw(selectedProject.totalBudgetKrw)}</small>
                    </strong>
                  </div>
                  {sceneBudgetRemainder < 0 ? (
                    <p className="scene-allocation-warning" role="alert">
                      수동 배정 합계가 프로젝트 총예산을{' '}
                      {formatKrw(Math.abs(sceneBudgetRemainder))} 초과합니다.
                    </p>
                  ) : (
                    <p>
                      미배정 예산 {formatKrw(sceneBudgetRemainder)}
                    </p>
                  )}
                </div>
                {projectScenes.length > 0 ? (
                  <div className="table-scroll">
                    <table className="project-table scene-table">
                      <thead>
                        <tr><th>장면</th><th>중요도</th><th>배정 예산</th><th>사용 비용</th><th>장면 잔액</th><th>관리</th></tr>
                      </thead>
                      <tbody>
                        {projectScenes.map((scene) => {
                          const spent = budgetSummary.sceneCostById.get(scene.id) ?? 0
                          const isSample =
                            (scene.dataOrigin ?? selectedProject.dataOrigin ?? data.dataOrigin) === 'sample'
                          return (
                            <tr key={scene.id}>
                              <td>
                                <span className="table-title">{scene.name}</span>
                                <small>{isSample ? '예시 장면' : '내 장면'}</small>
                              </td>
                              <td>
                                <span className={`importance-pill ${scene.importance}`}>
                                  {scene.importance === 'very-high'
                                    ? '매우 높음'
                                    : scene.importance === 'high'
                                      ? '높음'
                                      : scene.importance === 'low'
                                        ? '낮음'
                                        : '보통'}
                                </span>
                              </td>
                              <td>{formatKrw(scene.allocatedBudgetKrw)}</td>
                              <td className="amount-cell">{formatKrw(spent)}</td>
                              <td className={spent > scene.allocatedBudgetKrw ? 'over-budget-cell' : ''}>
                                {spent > scene.allocatedBudgetKrw
                                  ? `초과 ${formatKrw(spent - scene.allocatedBudgetKrw)}`
                                  : formatKrw(scene.allocatedBudgetKrw - spent)}
                              </td>
                              <td>
                                <div className="row-actions">
                                  <button className="table-action" type="button" onClick={() => setActiveDialog({ kind: 'scene', scene })}>수정</button>
                                  <button className="table-action danger" type="button" onClick={() => setDeleteTarget({ kind: 'scene', scene })}>삭제</button>
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="project-empty-inline">
                    <strong>아직 장면이 없습니다</strong>
                    <span>장면을 추가하면 장면별 비용을 집계할 수 있습니다.</span>
                  </div>
                )}
              </section>

              <section className="panel project-records-panel">
                <div className="panel-heading project-section-heading">
                  <div>
                    <h2>생성 기록</h2>
                    <p>이 프로젝트에 기록된 생성 비용 {projectRecords.length}건</p>
                  </div>
                  <button
                    className="button button-primary"
                    type="button"
                    disabled={projectScenes.length === 0 || data.models.length === 0}
                    title={
                      projectScenes.length === 0
                        ? '생성 기록을 추가하기 전에 장면을 추가해 주세요.'
                        : undefined
                    }
                    onClick={() => setActiveDialog({ kind: 'record' })}
                  >
                    <span aria-hidden="true">＋</span> 생성 기록 추가
                  </button>
                </div>
                {projectScenes.length === 0 && (
                  <p className="records-prerequisite">
                    먼저 장면을 추가해야 생성 기록을 저장할 수 있습니다.
                  </p>
                )}
                {projectRecords.length > 0 ? (
                  <div className="table-scroll">
                    <table className="project-table generation-table">
                      <thead>
                        <tr><th>장면 / 생성일</th><th>플랫폼 · 모델</th><th>사용 크레딧</th><th>적용 단가</th><th>원화 비용</th><th>결과</th><th>관리</th></tr>
                      </thead>
                      <tbody>
                        {projectRecords.map((record) => {
                          const scene = projectScenes.find((item) => item.id === record.sceneId)
                          const model = data.models.find((item) => item.id === record.modelId)
                          const isSample =
                            (record.dataOrigin ?? data.dataOrigin) === 'sample'
                          return (
                            <tr key={record.id}>
                              <td>
                                <span className="table-title">{scene?.name ?? '장면 정보 없음'}</span>
                                <small>{formatDate(record.createdAt)} · {isSample ? '예시' : '내 기록'}</small>
                              </td>
                              <td>
                                <span className="table-title">{model?.platformName ?? '플랫폼 정보 없음'}</span>
                                <small>{model?.modelName ?? '모델 정보 없음'}</small>
                              </td>
                              <td>{record.creditsUsed.toLocaleString('ko-KR')}</td>
                              <td>{formatKrw(record.appliedUnitPriceKrw)} / 개</td>
                              <td className="amount-cell">{formatKrw(record.costKrw)}</td>
                              <td>
                                <span className={`result-pill ${record.outcome === 'success' ? 'result-success' : 'result-warning'}`}>
                                  <i />{record.outcome === 'success' ? '성공' : '실패'}
                                </span>
                              </td>
                              <td>
                                <div className="row-actions">
                                  <button className="table-action" type="button" onClick={() => setActiveDialog({ kind: 'record', record })}>수정</button>
                                  <button className="table-action danger" type="button" onClick={() => setDeleteTarget({ kind: 'record', record })}>삭제</button>
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="project-empty-inline">
                    <strong>생성 기록이 없습니다</strong>
                    <span>외부 플랫폼에서 생성한 뒤 실제 소비 내역을 여기에 기록하세요.</span>
                  </div>
                )}
                <p className="record-history-note">
                  생성 기록은 저장 당시 적용 단가로 유지됩니다. 실제 발생한 비용은 예산을 초과하더라도 기록할 수 있습니다.
                </p>
              </section>
            </>
          ) : (
            <section className="panel no-project-selected">
              <span className="empty-project-symbol" aria-hidden="true">＋</span>
              <h2>프로젝트를 시작해 보세요</h2>
              <p>프로젝트 예산을 만들고 장면과 생성 기록을 관리할 수 있습니다.</p>
              <button
                className="button button-primary"
                type="button"
                onClick={openProjectDialog}
              >
                프로젝트 생성
              </button>
            </section>
          )}
        </div>
      </div>

      {activeDialog?.kind === 'project' && (
        <ProjectDialog
          project={activeDialog.project}
          onSave={handleSaveProject}
          onClose={() => setActiveDialog(null)}
        />
      )}
      {activeDialog?.kind === 'scene' && selectedProject && (
        <SceneDialog
          projectId={selectedProject.id}
          projectBudget={selectedProject.totalBudgetKrw}
          projectScenes={projectScenes}
          scene={activeDialog.scene}
          canAllocateBudget={currentPlan === 'Pro'}
          onSave={handleSaveScene}
          onClose={() => setActiveDialog(null)}
        />
      )}
      {activeDialog?.kind === 'record' && selectedProject && (
        <GenerationRecordDialog
          projectId={selectedProject.id}
          scenes={projectScenes}
          models={data.models}
          creditPackages={data.creditPackages}
          record={activeDialog.record}
          onSave={handleSaveRecord}
          onClose={() => setActiveDialog(null)}
        />
      )}
      {pendingRecordSave && (
        <ConfirmDialog
          title="실패 기록도 함께 삭제할까요?"
          message="생성 결과를 성공으로 바꾸면 이 기록에 연결된 실패 기록이 삭제됩니다."
          detail={`실패 기록 ${
            data.failureRecords.filter(
              (failure) =>
                failure.generationRecordId === pendingRecordSave.id,
            ).length
          }개의 원인·개선 방안·태그가 함께 삭제되며 되돌릴 수 없습니다.`}
          confirmLabel="성공으로 저장"
          onConfirm={() => commitRecordSave(pendingRecordSave)}
          onCancel={() => setPendingRecordSave(null)}
        />
      )}
      {deleteTarget && deleteDialog && (
        <ConfirmDialog
          title={deleteDialog.title}
          message={deleteDialog.message}
          detail={deleteDialog.detail}
          confirmLabel="삭제"
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  )
}

export default ProjectManagementPage
