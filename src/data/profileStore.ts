import {
  createSampleData,
  isValidCreditGuardData,
  isValidSharedAppData,
  loadAppData,
  STORAGE_KEY,
} from './dataStore'
import {
  createPresentationDemoData,
  PRESENTATION_DEMO_NICKNAME,
  presentationDemoPreferences,
} from './presentationDemo'
import type {
  AIModel,
  CreditGuardData,
  FontSizePreference,
  LocalUserPreferences,
  SharedAppData,
  TrialProfile,
  TrialProfileKind,
  UserWorkspaceData,
} from '../types'

export const PROFILES_STORAGE_KEY = 'creditguard:profiles:v1'
export const CURRENT_PROFILE_STORAGE_KEY = 'creditguard:current-profile:v1'
export const SHARED_APP_DATA_STORAGE_KEY = 'creditguard:shared-data:v1'
export const PROFILE_MIGRATION_STORAGE_KEY = 'creditguard:profile-migration:v1'
const PROFILE_STORAGE_PREFIX = 'creditguard:profile:'
const LEGACY_PREFERENCES_STORAGE_KEY = 'creditguard:local-preferences:v1'
const LEGACY_BACKUP_PREFIX = 'creditguard:backup:profile-migration:v1:'

export const defaultLocalUserPreferences: LocalUserPreferences = {
  monthlyBudgetKrw: null,
  preferredPlatform: '',
  fontSize: 'default',
}

export type ProfileSession = {
  profiles: TrialProfile[]
  activeProfile: TrialProfile | null
  data: CreditGuardData | null
  preferences: LocalUserPreferences
  notice: string | null
  isBlocked: boolean
}

type StoredProfileWorkspace = {
  schemaVersion: 1
  data: UserWorkspaceData
  modelOverrides: AIModel[]
  deletedModelIds: string[]
  preferences: LocalUserPreferences
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFontSize(value: unknown): value is FontSizePreference {
  return value === 'default' || value === 'large' || value === 'largest'
}

function isLocalUserPreferences(
  value: unknown,
): value is LocalUserPreferences {
  return (
    isRecord(value) &&
    (value.monthlyBudgetKrw === null ||
      (typeof value.monthlyBudgetKrw === 'number' &&
        Number.isFinite(value.monthlyBudgetKrw) &&
        value.monthlyBudgetKrw >= 0)) &&
    typeof value.preferredPlatform === 'string' &&
    isFontSize(value.fontSize)
  )
}

function isAIModelArray(value: unknown): value is AIModel[] {
  return isValidSharedAppData({ models: value, exchangeRate: null })
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function isTrialProfile(value: unknown): value is TrialProfile {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value.id,
    ) &&
    typeof value.nickname === 'string' &&
    value.nickname.trim().length > 0 &&
    typeof value.createdAt === 'string' &&
    value.createdAt.length > 0 &&
    typeof value.lastLoginAt === 'string' &&
    value.lastLoginAt.length > 0 &&
    (value.kind === 'personal' || value.kind === 'demo')
  )
}

function profileWorkspaceKey(profileId: string): string {
  return `${PROFILE_STORAGE_PREFIX}${profileId}:workspace:v1`
}

function readProfiles(): TrialProfile[] | null {
  const serialized = localStorage.getItem(PROFILES_STORAGE_KEY)
  if (serialized === null) {
    return null
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(serialized)
  } catch {
    throw new Error('체험 프로필 목록을 읽지 못했습니다. 저장 데이터는 변경하지 않았습니다.')
  }

  if (
    !Array.isArray(parsed) ||
    !parsed.every(isTrialProfile) ||
    new Set(parsed.map((profile) => profile.id)).size !== parsed.length
  ) {
    throw new Error('체험 프로필 목록의 형식이 올바르지 않습니다. 저장 데이터는 변경하지 않았습니다.')
  }

  return parsed
}

function writeProfiles(profiles: TrialProfile[]): void {
  localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profiles))
}

function parseSharedAppData(serialized: string): SharedAppData {
  let parsed: unknown
  try {
    parsed = JSON.parse(serialized)
  } catch {
    throw new Error('공유 모델 카탈로그를 읽지 못했습니다. 기존 데이터를 변경하지 않았습니다.')
  }

  if (
    !isRecord(parsed) ||
    parsed.schemaVersion !== 1 ||
    !isValidSharedAppData(parsed.data)
  ) {
    throw new Error('공유 모델 카탈로그의 형식이 올바르지 않습니다. 기존 데이터를 변경하지 않았습니다.')
  }

  return parsed.data
}

function writeSharedAppData(sharedData: SharedAppData): void {
  localStorage.setItem(
    SHARED_APP_DATA_STORAGE_KEY,
    JSON.stringify({ schemaVersion: 1, data: sharedData }),
  )
}

function readSharedAppData(initialData?: SharedAppData): SharedAppData {
  const serialized = localStorage.getItem(SHARED_APP_DATA_STORAGE_KEY)
  if (serialized !== null) {
    return parseSharedAppData(serialized)
  }
  if (!initialData) {
    throw new Error('공유 모델 카탈로그가 없습니다. 기존 데이터를 변경하지 않았습니다.')
  }

  writeSharedAppData(initialData)
  return initialData
}

function makeSharedAppData(data: CreditGuardData): SharedAppData {
  return { models: data.models, exchangeRate: data.exchangeRate }
}

function areModelsEqual(first: AIModel, second: AIModel): boolean {
  return JSON.stringify(first) === JSON.stringify(second)
}

function splitWorkspace(
  data: CreditGuardData,
  preferences: LocalUserPreferences,
  sharedData: SharedAppData,
): StoredProfileWorkspace {
  const { models, exchangeRate: _exchangeRate, ...workspaceData } = data
  const sharedById = new Map(
    sharedData.models.map((model) => [model.id, model]),
  )
  const visibleModelIds = new Set(models.map((model) => model.id))
  const modelOverrides = models.filter((model) => {
    const sharedModel = sharedById.get(model.id)
    return !sharedModel || !areModelsEqual(sharedModel, model)
  })

  return {
    schemaVersion: 1,
    data: workspaceData,
    modelOverrides,
    deletedModelIds: sharedData.models
      .filter((model) => !visibleModelIds.has(model.id))
      .map((model) => model.id),
    preferences,
  }
}

function loadWorkspace(
  profileId: string,
  sharedData: SharedAppData,
): { data: CreditGuardData; preferences: LocalUserPreferences } {
  const serialized = localStorage.getItem(profileWorkspaceKey(profileId))
  if (serialized === null) {
    throw new Error('선택한 체험 프로필의 데이터가 없습니다. 다른 프로필을 선택하거나 데모 계정을 이용하세요.')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(serialized)
  } catch {
    throw new Error('체험 프로필의 데이터를 읽지 못했습니다. 해당 데이터는 변경하지 않았습니다.')
  }

  if (
    !isRecord(parsed) ||
    parsed.schemaVersion !== 1 ||
    !isRecord(parsed.data) ||
    !isAIModelArray(parsed.modelOverrides) ||
    !isStringArray(parsed.deletedModelIds) ||
    parsed.deletedModelIds.some((modelId) => modelId.length === 0) ||
    new Set(parsed.deletedModelIds).size !== parsed.deletedModelIds.length ||
    !isLocalUserPreferences(parsed.preferences)
  ) {
    throw new Error('체험 프로필 데이터의 형식이 올바르지 않습니다. 해당 데이터는 변경하지 않았습니다.')
  }

  const deletedModelIds = new Set(parsed.deletedModelIds)
  const overridesById = new Map(
    parsed.modelOverrides.map((model) => [model.id, model]),
  )
  const models = sharedData.models
    .filter((model) => !deletedModelIds.has(model.id))
    .map((model) => overridesById.get(model.id) ?? model)
  const sharedModelIds = new Set(sharedData.models.map((model) => model.id))
  for (const model of parsed.modelOverrides) {
    if (!sharedModelIds.has(model.id)) {
      models.push(model)
    }
  }

  const data = {
    ...parsed.data,
    models,
    exchangeRate: sharedData.exchangeRate,
  }
  if (!isValidCreditGuardData(data)) {
    throw new Error('체험 프로필의 기록과 모델 설정이 서로 일치하지 않습니다. 해당 데이터는 변경하지 않았습니다.')
  }

  return { data, preferences: parsed.preferences }
}

function createUuid(): string {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, '0'),
  )
  return [
    hex.slice(0, 4).join(''),
    hex.slice(4, 6).join(''),
    hex.slice(6, 8).join(''),
    hex.slice(8, 10).join(''),
    hex.slice(10).join(''),
  ].join('-')
}

function makeProfile(
  profiles: TrialProfile[],
  nickname: string,
  kind: TrialProfileKind,
): TrialProfile {
  let id = createUuid()
  while (profiles.some((profile) => profile.id === id)) {
    id = createUuid()
  }
  const now = new Date().toISOString()
  return { id, nickname, createdAt: now, lastLoginAt: now, kind }
}

function makeEmptyWorkspace(sharedData: SharedAppData): CreditGuardData {
  const sampleData = createSampleData()
  return {
    ...sampleData,
    dataOrigin: 'user',
    projects: [],
    scenes: [],
    models: sharedData.models,
    generationRecords: [],
    failureRecords: [],
    creditPackages: [],
    promptVersions: [],
    continuityStandards: [],
    userSettings: {
      ...sampleData.userSettings,
      plan: 'Free',
      preferredModelIds: sharedData.models[0]
        ? [sharedData.models[0].id]
        : [],
      promptLengthLimitsByModel: {},
    },
    exchangeRate: sharedData.exchangeRate,
  }
}

function createActiveProfileSession(
  profiles: TrialProfile[],
  profile: TrialProfile,
  data: CreditGuardData,
  preferences: LocalUserPreferences,
): ProfileSession {
  const nextProfiles = profiles.some((item) => item.id === profile.id)
    ? profiles.map((item) => (item.id === profile.id ? profile : item))
    : [...profiles, profile]

  writeProfiles(nextProfiles)
  localStorage.setItem(CURRENT_PROFILE_STORAGE_KEY, profile.id)
  return {
    profiles: nextProfiles,
    activeProfile: profile,
    data,
    preferences,
    notice: null,
    isBlocked: false,
  }
}

function activateExistingProfile(
  profiles: TrialProfile[],
  profileId: string,
): ProfileSession {
  const profile = profiles.find((item) => item.id === profileId)
  if (!profile) {
    throw new Error('선택한 체험 프로필을 찾을 수 없습니다.')
  }

  const sharedData = readSharedAppData()
  const workspace = loadWorkspace(profileId, sharedData)
  const updatedProfile = { ...profile, lastLoginAt: new Date().toISOString() }
  return createActiveProfileSession(
    profiles,
    updatedProfile,
    workspace.data,
    workspace.preferences,
  )
}

function parseLegacyPreferences(serialized: string | null): {
  nickname: string
  preferences: LocalUserPreferences
  notice: string | null
} {
  if (serialized === null) {
    return {
      nickname: '기존 사용자',
      preferences: defaultLocalUserPreferences,
      notice: null,
    }
  }

  try {
    const parsed: unknown = JSON.parse(serialized)
    if (!isRecord(parsed)) {
      throw new Error('invalid settings')
    }
    const budget = parsed.monthlyBudgetKrw
    return {
      nickname:
        typeof parsed.nickname === 'string' && parsed.nickname.trim()
          ? parsed.nickname.trim().slice(0, 40)
          : '기존 사용자',
      preferences: {
        monthlyBudgetKrw:
          budget === null ||
          (typeof budget === 'number' &&
            Number.isFinite(budget) &&
            budget >= 0)
            ? budget
            : null,
        preferredPlatform:
          typeof parsed.preferredPlatform === 'string'
            ? parsed.preferredPlatform
            : '',
        fontSize: isFontSize(parsed.fontSize) ? parsed.fontSize : 'default',
      },
      notice: null,
    }
  } catch {
    return {
      nickname: '기존 사용자',
      preferences: defaultLocalUserPreferences,
      notice: '이전 개인 설정 형식을 읽지 못해 기본 환경 설정을 사용합니다. 이전 설정 원본은 보존했습니다.',
    }
  }
}

function backupLegacyData(
  legacyData: string | null,
  legacyPreferences: string | null,
): void {
  const backup = JSON.stringify({
    schemaVersion: 1,
    legacyData,
    legacyPreferences,
  })

  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index)
    if (
      key?.startsWith(LEGACY_BACKUP_PREFIX) &&
      localStorage.getItem(key) === backup
    ) {
      return
    }
  }

  const backupKey = `${LEGACY_BACKUP_PREFIX}${new Date().toISOString()}`
  try {
    localStorage.setItem(backupKey, backup)
  } catch {
    throw new Error('기존 데이터 백업을 만들지 못했습니다. 기존 데이터는 그대로 보존되어 있으며 저장 공간을 확인한 뒤 다시 시도하세요.')
  }
}

function migrateLegacyProfile(): ProfileSession | null {
  const migrationStatus = localStorage.getItem(PROFILE_MIGRATION_STORAGE_KEY)
  if (migrationStatus === 'complete') {
    return null
  }

  const legacyData = localStorage.getItem(STORAGE_KEY)
  const legacyPreferences = localStorage.getItem(
    LEGACY_PREFERENCES_STORAGE_KEY,
  )
  if (legacyData === null && legacyPreferences === null) {
    return null
  }

  backupLegacyData(legacyData, legacyPreferences)

  let data: CreditGuardData
  let dataNotice: string | null = null
  if (legacyData !== null) {
    const loaded = loadAppData()
    if (loaded.notice !== null) {
      throw new Error(`기존 데이터 형식을 확인하지 못해 프로필 이전을 중단했습니다. 원본과 백업은 보존했습니다. ${loaded.notice}`)
    }
    data = loaded.data
  } else {
    data = createSampleData()
    data = {
      ...data,
      dataOrigin: 'user',
      projects: [],
      scenes: [],
      generationRecords: [],
      failureRecords: [],
      creditPackages: [],
      promptVersions: [],
      continuityStandards: [],
    }
  }

  const legacySettings = parseLegacyPreferences(legacyPreferences)
  dataNotice = legacySettings.notice
  const storedShared = localStorage.getItem(SHARED_APP_DATA_STORAGE_KEY)
  const sampleDefaults = createSampleData()
  const sharedData =
    storedShared === null
      ? {
          models: sampleDefaults.models,
          exchangeRate: data.exchangeRate,
        }
      : parseSharedAppData(storedShared)
  if (storedShared === null) {
    writeSharedAppData(sharedData)
  }

  data = { ...data, exchangeRate: sharedData.exchangeRate }
  const profiles: TrialProfile[] = []
  const profile = makeProfile(profiles, legacySettings.nickname, 'personal')
  const workspace = splitWorkspace(
    data,
    legacySettings.preferences,
    sharedData,
  )
  localStorage.setItem(
    profileWorkspaceKey(profile.id),
    JSON.stringify({ ...workspace, schemaVersion: 1 }),
  )
  writeProfiles([profile])
  localStorage.setItem(CURRENT_PROFILE_STORAGE_KEY, profile.id)
  localStorage.setItem(PROFILE_MIGRATION_STORAGE_KEY, 'complete')

  const loadedWorkspace = loadWorkspace(profile.id, sharedData)
  return {
    profiles: [profile],
    activeProfile: profile,
    data: loadedWorkspace.data,
    preferences: loadedWorkspace.preferences,
    notice: dataNotice,
    isBlocked: false,
  }
}

function emptyProfileSession(
  profiles: TrialProfile[] = [],
  notice: string | null = null,
  isBlocked = false,
): ProfileSession {
  return {
    profiles,
    activeProfile: null,
    data: null,
    preferences: defaultLocalUserPreferences,
    notice,
    isBlocked,
  }
}

export function loadProfileSession(): ProfileSession {
  let profiles: TrialProfile[] = []
  try {
    const storedProfiles = readProfiles()
    if (storedProfiles === null) {
      const migrated = migrateLegacyProfile()
      if (migrated) {
        return migrated
      }
      profiles = []
    } else {
      profiles = storedProfiles
    }

    const currentProfileId = localStorage.getItem(
      CURRENT_PROFILE_STORAGE_KEY,
    )
    if (!currentProfileId) {
      return emptyProfileSession(profiles)
    }

    if (!profiles.some((profile) => profile.id === currentProfileId)) {
      return emptyProfileSession(
        profiles,
        '현재 선택된 프로필을 찾을 수 없습니다. 기존 프로필을 다시 선택하세요.',
      )
    }
    try {
      return activateExistingProfile(profiles, currentProfileId)
    } catch (error) {
      return emptyProfileSession(
        profiles,
        error instanceof Error
          ? error.message
          : '체험 프로필 데이터를 불러오지 못했습니다. 저장된 데이터는 변경하지 않았습니다.',
      )
    }
  } catch (error) {
    return emptyProfileSession(
      profiles,
      error instanceof Error
        ? error.message
        : '프로필 데이터를 불러오지 못했습니다. 저장된 데이터는 변경하지 않았습니다.',
      true,
    )
  }
}

function createAndActivateProfile(
  nickname: string,
  kind: TrialProfileKind,
): ProfileSession {
  const cleanNickname = nickname.trim().slice(0, 40)
  if (!cleanNickname) {
    throw new Error('닉네임을 입력하세요.')
  }

  const storedProfiles = readProfiles()
  const profiles = storedProfiles ?? []
  const sampleData = createSampleData()
  const sharedData = readSharedAppData(
    profiles.length === 0 ? makeSharedAppData(sampleData) : undefined,
  )
  const profile = makeProfile(profiles, cleanNickname, kind)
  const data =
    kind === 'demo'
      ? createPresentationDemoData({
          ...sampleData,
          models: sharedData.models,
          exchangeRate: sharedData.exchangeRate,
        })
      : makeEmptyWorkspace(sharedData)
  const preferences =
    kind === 'demo' ? presentationDemoPreferences : defaultLocalUserPreferences
  const workspace = splitWorkspace(data, preferences, sharedData)

  localStorage.setItem(
    profileWorkspaceKey(profile.id),
    JSON.stringify(workspace),
  )
  const nextProfiles = [...profiles, profile]
  writeProfiles(nextProfiles)
  localStorage.setItem(CURRENT_PROFILE_STORAGE_KEY, profile.id)
  localStorage.setItem(PROFILE_MIGRATION_STORAGE_KEY, 'complete')

  return {
    profiles: nextProfiles,
    activeProfile: profile,
    data,
    preferences,
    notice: null,
    isBlocked: false,
  }
}

export function createTrialProfile(nickname: string): ProfileSession {
  return createAndActivateProfile(nickname, 'personal')
}

export function startDemoProfile(): ProfileSession {
  const profiles = readProfiles() ?? []
  const demoProfile = profiles.find((profile) => profile.kind === 'demo')
  if (demoProfile) {
    return activateExistingProfile(profiles, demoProfile.id)
  }
  return createAndActivateProfile(PRESENTATION_DEMO_NICKNAME, 'demo')
}

export function selectTrialProfile(profileId: string): ProfileSession {
  const profiles = readProfiles()
  if (profiles === null) {
    throw new Error('저장된 체험 프로필이 없습니다.')
  }
  return activateExistingProfile(profiles, profileId)
}

export function saveProfileWorkspace(
  profileId: string,
  data: CreditGuardData,
  preferences: LocalUserPreferences,
): void {
  if (!isValidCreditGuardData(data)) {
    throw new Error('저장할 프로필 데이터의 형식이 올바르지 않습니다.')
  }
  if (!isLocalUserPreferences(preferences)) {
    throw new Error('저장할 개인 설정의 형식이 올바르지 않습니다.')
  }

  const sharedData = readSharedAppData()
  const workspace = splitWorkspace(data, preferences, sharedData)
  writeSharedAppData({ ...sharedData, exchangeRate: data.exchangeRate })
  localStorage.setItem(
    profileWorkspaceKey(profileId),
    JSON.stringify(workspace),
  )
}

export function updateTrialProfileNickname(
  profileId: string,
  nickname: string,
): TrialProfile[] {
  const cleanNickname = nickname.trim().slice(0, 40)
  if (!cleanNickname) {
    throw new Error('닉네임은 비워 둘 수 없습니다.')
  }

  const profiles = readProfiles()
  if (profiles === null) {
    throw new Error('저장된 체험 프로필을 찾을 수 없습니다.')
  }
  const updatedProfiles = profiles.map((profile) =>
    profile.id === profileId
      ? { ...profile, nickname: cleanNickname }
      : profile,
  )
  if (!updatedProfiles.some((profile) => profile.id === profileId)) {
    throw new Error('수정할 체험 프로필을 찾을 수 없습니다.')
  }
  writeProfiles(updatedProfiles)
  return updatedProfiles
}

export function logoutCurrentProfile(): void {
  localStorage.removeItem(CURRENT_PROFILE_STORAGE_KEY)
}
