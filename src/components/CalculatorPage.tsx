import { useEffect, useRef, useState } from 'react'
import type {
  CreditGuardData,
  CreditPackage,
  ExchangeRate,
  PaymentCurrency,
} from '../types'

type CalculatorPageProps = {
  data: CreditGuardData
  onExchangeRateLoaded: (exchangeRate: ExchangeRate) => void
  onSaveCreditPackage: (creditPackage: CreditPackage) => boolean
}

type RateStatus = 'loading' | 'success' | 'failure'
type RateSource = 'api' | 'manual'

type CalculationResult = {
  totalPurchaseCostKrw: number
  costPerCreditKrw: number
  costPerGenerationKrw: number
  totalExpectedCostKrw: number
  possibleGenerationCount: number
  appliedRate: number | null
  appliedRateDate: string | null
  rateSource: RateSource | null
}

const RATE_URL = 'https://api.frankfurter.dev/v2/rate/usd/krw'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseExchangeRate(value: unknown): ExchangeRate | null {
  if (
    !isRecord(value) ||
    typeof value.date !== 'string' ||
    typeof value.base !== 'string' ||
    typeof value.quote !== 'string' ||
    typeof value.rate !== 'number' ||
    !Number.isFinite(value.rate) ||
    value.rate <= 0 ||
    value.base.toUpperCase() !== 'USD' ||
    value.quote.toUpperCase() !== 'KRW' ||
    Number.isNaN(Date.parse(`${value.date}T00:00:00Z`))
  ) {
    return null
  }

  return {
    baseCurrency: value.base.toUpperCase(),
    quoteCurrency: value.quote.toUpperCase(),
    rate: value.rate,
    referenceDate: value.date,
  }
}

function parsePositiveNumber(rawValue: string): number | null {
  if (!rawValue.trim()) {
    return null
  }
  const value = Number(rawValue)
  return Number.isFinite(value) && value > 0 ? value : null
}

function parsePositiveInteger(rawValue: string): number | null {
  const value = parsePositiveNumber(rawValue)
  return value !== null && Number.isSafeInteger(value) ? value : null
}

function getPositiveNumberError(rawValue: string, label: string): string | null {
  if (!rawValue.trim()) {
    return `${label}을(를) 입력해 주세요.`
  }
  if (parsePositiveNumber(rawValue) === null) {
    return `${label}은(는) 0보다 큰 유효한 숫자여야 합니다.`
  }
  return null
}

function formatKrw(amount: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 2,
  }).format(amount)
}

function formatMoney(amount: number, currency: PaymentCurrency): string {
  if (currency === 'KRW') {
    return formatKrw(amount)
  }
  return `US$${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`
}

function getLocalDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getPackageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `credit-package-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function CalculatorPage({
  data,
  onExchangeRateLoaded,
  onSaveCreditPackage,
}: CalculatorPageProps) {
  const [platformName, setPlatformName] = useState('')
  const [currency, setCurrency] = useState<PaymentCurrency>('USD')
  const [purchaseAmount, setPurchaseAmount] = useState('')
  const [purchasedCredits, setPurchasedCredits] = useState('')
  const [generationCredits, setGenerationCredits] = useState('')
  const [expectedGenerationCount, setExpectedGenerationCount] = useState('1')
  const [rateInput, setRateInput] = useState('')
  const [rateSource, setRateSource] = useState<RateSource>('api')
  // 환율 조회 effect 안에서 최신 입력 방식을 읽기 위한 ref (effect 의존성에 넣지 않기 위해)
  const rateSourceRef = useRef<RateSource>('api')
  const [rateStatus, setRateStatus] = useState<RateStatus>('loading')
  const [rateError, setRateError] = useState<string | null>(null)
  const [apiRate, setApiRate] = useState<ExchangeRate | null>(null)
  const [rateRequestId, setRateRequestId] = useState(0)
  const [calculationRequested, setCalculationRequested] = useState(false)
  const [saveRequested, setSaveRequested] = useState(false)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [saveMessageIsError, setSaveMessageIsError] = useState(false)

  function changeRateSource(source: RateSource) {
    rateSourceRef.current = source
    setRateSource(source)
  }

  useEffect(() => {
    const controller = new AbortController()

    async function fetchRate() {
      setRateStatus('loading')
      setRateError(null)

      try {
        const response = await fetch(RATE_URL, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }

        const payload: unknown = await response.json()
        const exchangeRate = parseExchangeRate(payload)
        if (!exchangeRate) {
          throw new Error('환율 API 응답 형식이 올바르지 않습니다.')
        }

        setApiRate(exchangeRate)
        // 사용자가 직접 입력한 환율은 조회 결과로 덮어쓰지 않는다.
        if (rateSourceRef.current !== 'manual') {
          setRateInput(String(exchangeRate.rate))
        }
        setRateStatus('success')
        onExchangeRateLoaded(exchangeRate)
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }
        setRateStatus('failure')
        setRateError(
          error instanceof Error
            ? error.message
            : '알 수 없는 오류가 발생했습니다.',
        )
      }
    }

    void fetchRate()
    return () => controller.abort()
  }, [rateRequestId, onExchangeRateLoaded])

  const purchaseAmountValue = parsePositiveNumber(purchaseAmount)
  const purchasedCreditsValue = parsePositiveNumber(purchasedCredits)
  const generationCreditsValue = parsePositiveNumber(generationCredits)
  const expectedCountValue = parsePositiveInteger(expectedGenerationCount)
  const exchangeRateValue =
    currency === 'USD' ? parsePositiveNumber(rateInput) : 1

  const purchaseError =
    calculationRequested || saveRequested
      ? getPositiveNumberError(purchaseAmount, '구매 금액')
      : null
  const creditsError =
    calculationRequested || saveRequested
      ? getPositiveNumberError(purchasedCredits, '구매 크레딧')
      : null
  const generationCreditsError = calculationRequested
    ? getPositiveNumberError(generationCredits, '1회 생성 필요 크레딧')
    : null
  const expectedCountError =
    calculationRequested && expectedCountValue === null
      ? expectedGenerationCount.trim()
        ? '예상 생성 횟수는 0보다 큰 정수로 입력해 주세요.'
        : '예상 생성 횟수를 입력해 주세요.'
      : null
  const rateErrorForForm =
    currency === 'USD' && (calculationRequested || saveRequested)
      ? getPositiveNumberError(rateInput, '적용 환율')
      : null
  const platformError =
    (calculationRequested || saveRequested) && !platformName.trim()
      ? '플랫폼명을 입력해 주세요.'
      : null

  const inputIsValid =
    platformName.trim().length > 0 &&
    purchaseAmountValue !== null &&
    purchasedCreditsValue !== null &&
    generationCreditsValue !== null &&
    expectedCountValue !== null &&
    exchangeRateValue !== null

  let calculation: CalculationResult | null = null
  let calculationError: string | null = null

  if (inputIsValid) {
    const conversionRate = currency === 'USD' ? exchangeRateValue : 1
    const totalPurchaseCostKrw =
      currency === 'USD'
        ? purchaseAmountValue * conversionRate
        : purchaseAmountValue
    const costPerCreditKrw = totalPurchaseCostKrw / purchasedCreditsValue
    const costPerGenerationKrw =
      costPerCreditKrw * generationCreditsValue
    const totalExpectedCostKrw =
      costPerGenerationKrw * expectedCountValue
    const possibleGenerationCount = Math.floor(
      purchasedCreditsValue / generationCreditsValue,
    )
    const calculationInputsAreSafe = [
      purchaseAmountValue,
      purchasedCreditsValue,
      generationCreditsValue,
      exchangeRateValue,
    ].every((value) => value <= Number.MAX_SAFE_INTEGER)
    const valuesAreSafe = [
      totalPurchaseCostKrw,
      costPerCreditKrw,
      costPerGenerationKrw,
      totalExpectedCostKrw,
    ].every(
      (value) =>
        Number.isFinite(value) &&
        Math.abs(value) <= Number.MAX_SAFE_INTEGER,
    )

    if (
      calculationInputsAreSafe &&
      valuesAreSafe &&
      Number.isSafeInteger(possibleGenerationCount)
    ) {
      calculation = {
        totalPurchaseCostKrw,
        costPerCreditKrw,
        costPerGenerationKrw,
        totalExpectedCostKrw,
        possibleGenerationCount,
        appliedRate: currency === 'USD' ? exchangeRateValue : null,
        appliedRateDate:
          currency === 'USD'
            ? rateSource === 'api' && apiRate
              ? apiRate.referenceDate
              : getLocalDate()
            : null,
        rateSource: currency === 'USD' ? rateSource : null,
      }
    } else {
      calculationError = '입력값이 너무 커서 안전하게 계산할 수 없습니다.'
    }
  }

  const resultIsVisible = calculationRequested && calculation !== null
  const resultHasInputError =
    calculationRequested &&
    (Boolean(platformError) ||
      Boolean(purchaseError) ||
      Boolean(creditsError) ||
      Boolean(generationCreditsError) ||
      Boolean(expectedCountError) ||
      Boolean(rateErrorForForm))

  function handleSavePackage() {
    setSaveRequested(true)
    setSaveMessage(null)
    setSaveMessageIsError(false)

    const parsedAmount = parsePositiveNumber(purchaseAmount)
    const parsedCredits = parsePositiveNumber(purchasedCredits)
    const parsedRate =
      currency === 'USD' ? parsePositiveNumber(rateInput) : 1
    const purchaseCostKrw =
      parsedAmount !== null && parsedRate !== null
        ? parsedAmount * parsedRate
        : null

    if (
      !platformName.trim() ||
      parsedAmount === null ||
      parsedCredits === null ||
      parsedRate === null ||
      parsedAmount > Number.MAX_SAFE_INTEGER ||
      parsedCredits > Number.MAX_SAFE_INTEGER ||
      parsedRate > Number.MAX_SAFE_INTEGER ||
      purchaseCostKrw === null ||
      !Number.isFinite(purchaseCostKrw) ||
      purchaseCostKrw > Number.MAX_SAFE_INTEGER
    ) {
      setSaveMessage(
        '플랫폼명, 구매 금액, 구매 크레딧과 적용 환율을 확인해 주세요. 값이 지나치게 큰 경우 안전하게 저장할 수 없습니다.',
      )
      setSaveMessageIsError(true)
      return
    }

    const creditPackage: CreditPackage = {
      id: getPackageId(),
      platformName: platformName.trim(),
      purchaseAmount: parsedAmount,
      paymentCurrency: currency,
      purchasedCredits: parsedCredits,
      appliedExchangeRate: parsedRate,
      purchasedAt: getLocalDate(),
      dataOrigin: 'user',
    }
    const saved = onSaveCreditPackage(creditPackage)
    setSaveMessage(
      saved
        ? '크레딧 구매 정보가 이 브라우저에 저장되었습니다.'
        : '이번 세션에는 추가했지만 브라우저 저장에는 실패했습니다. 상단 안내를 확인해 주세요.',
    )
    setSaveMessageIsError(!saved)
  }

  function handleFieldChange(setter: (value: string) => void, value: string) {
    setter(value)
    setSaveMessage(null)
  }

  return (
    <div className="calculator-page">
      <div className="page-heading-block">
        <div className="eyebrow"><span className="eyebrow-line" /> FR-01 · CREDIT COST</div>
        <h1>크레딧 원화 환산</h1>
        <p className="page-lead">구매한 크레딧의 원화 단가와 영상 생성 예상 비용을 계산합니다.</p>
      </div>

      <div className="calculator-layout">
        <section className="panel calculator-form-panel">
          <div className="calculator-section-heading">
            <div>
              <h2>구매 및 생성 정보</h2>
              <p>구매 영수증과 생성 설정을 기준으로 입력해 주세요.</p>
            </div>
            <span className="calculator-section-icon" aria-hidden="true">₩</span>
          </div>

          <div className="calculator-fields">
            <div className="calculator-field field-full">
              <label htmlFor="credit-platform">AI 영상 생성 플랫폼명</label>
              <input
                id="credit-platform"
                type="text"
                autoComplete="off"
                placeholder="예: Kling, Higgsfield"
                value={platformName}
                onChange={(event) => handleFieldChange(setPlatformName, event.target.value)}
                aria-invalid={Boolean(platformError)}
              />
              {platformError && <span className="field-error">{platformError}</span>}
            </div>

            <div className="calculator-field">
              <label htmlFor="credit-currency">결제 통화</label>
              <select
                id="credit-currency"
                value={currency}
                onChange={(event) => {
                  setCurrency(event.target.value as PaymentCurrency)
                  setSaveMessage(null)
                }}
              >
                <option value="USD">USD · 미국 달러</option>
                <option value="KRW">KRW · 대한민국 원</option>
              </select>
            </div>

            <div className="calculator-field">
              <label htmlFor="credit-purchase-amount">크레딧 구매 금액</label>
              <div className="input-with-unit">
                <input
                  id="credit-purchase-amount"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  placeholder="예: 10"
                  value={purchaseAmount}
                  onChange={(event) => handleFieldChange(setPurchaseAmount, event.target.value)}
                  aria-invalid={Boolean(purchaseError)}
                />
                <span>{currency}</span>
              </div>
              {purchaseError && <span className="field-error">{purchaseError}</span>}
            </div>

            <div className="calculator-field">
              <label htmlFor="credit-purchased-credits">구매한 총 크레딧</label>
              <div className="input-with-unit">
                <input
                  id="credit-purchased-credits"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  placeholder="예: 100"
                  value={purchasedCredits}
                  onChange={(event) => handleFieldChange(setPurchasedCredits, event.target.value)}
                  aria-invalid={Boolean(creditsError)}
                />
                <span>크레딧</span>
              </div>
              {creditsError && <span className="field-error">{creditsError}</span>}
            </div>

            <div className="calculator-field">
              <label htmlFor="generation-credits">영상 1회 생성 필요 크레딧</label>
              <div className="input-with-unit">
                <input
                  id="generation-credits"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  placeholder="예: 20"
                  value={generationCredits}
                  onChange={(event) => handleFieldChange(setGenerationCredits, event.target.value)}
                  aria-invalid={Boolean(generationCreditsError)}
                />
                <span>크레딧</span>
              </div>
              {generationCreditsError && (
                <span className="field-error">{generationCreditsError}</span>
              )}
            </div>

            <div className="calculator-field">
              <label htmlFor="expected-generation-count">예상 생성 횟수</label>
              <div className="input-with-unit">
                <input
                  id="expected-generation-count"
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  placeholder="예: 3"
                  value={expectedGenerationCount}
                  onChange={(event) => handleFieldChange(setExpectedGenerationCount, event.target.value)}
                  aria-invalid={Boolean(expectedCountError)}
                />
                <span>회</span>
              </div>
              {expectedCountError && (
                <span className="field-error">{expectedCountError}</span>
              )}
            </div>

            <div className="calculator-field field-full rate-input-field">
              <div className="rate-input-label">
                <label htmlFor="applied-exchange-rate">적용 환율</label>
                {currency === 'USD' && (
                  <span className={`rate-source-tag ${rateSource}`}>
                    {rateSource === 'api' ? 'Frankfurter' : '직접 입력'}
                  </span>
                )}
              </div>
              {currency === 'USD' ? (
                <>
                  <div className="input-with-unit rate-input-control">
                    <input
                      id="applied-exchange-rate"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      placeholder={rateStatus === 'loading' ? '환율 조회 중...' : '환율을 입력해 주세요'}
                      value={rateInput}
                      onChange={(event) => {
                        setRateInput(event.target.value)
                        changeRateSource('manual')
                        setSaveMessage(null)
                      }}
                      aria-invalid={Boolean(rateErrorForForm)}
                    />
                    <span>KRW / USD</span>
                  </div>
                  <div className="rate-help">
                    {rateSource === 'api' && apiRate
                      ? `Frankfurter 기준일 ${apiRate.referenceDate} · 직접 수정하면 수동 환율로 적용됩니다.`
                      : rateSource === 'manual' && apiRate
                        ? '직접 입력한 환율을 적용 중입니다. 환율을 다시 조회해도 입력값은 유지됩니다.'
                        : '환율 조회에 실패한 경우 영수증 또는 카드사 적용 환율을 입력해 주세요.'}
                    {rateSource === 'manual' && apiRate && (
                      <button
                        className="rate-retry-button"
                        type="button"
                        onClick={() => {
                          setRateInput(String(apiRate.rate))
                          changeRateSource('api')
                          setSaveMessage(null)
                        }}
                      >
                        Frankfurter 환율 적용
                      </button>
                    )}
                  </div>
                  {rateErrorForForm && <span className="field-error">{rateErrorForForm}</span>}
                </>
              ) : (
                <div className="krw-rate-note">
                  KRW 결제는 환율을 적용하지 않습니다. 구매 금액을 원화로 계산합니다.
                </div>
              )}
            </div>
          </div>

          <div className="calculator-disclaimer">
            <span aria-hidden="true">i</span>
            Frankfurter 환율은 참고 환율이며 실제 카드 결제 환율 및 수수료와 다를 수 있습니다.
          </div>

          <div className="calculator-actions">
            <button
              className="button button-primary"
              type="button"
              onClick={() => setCalculationRequested(true)}
            >
              비용 계산하기 <span aria-hidden="true">→</span>
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={handleSavePackage}
            >
              구매 정보 저장
            </button>
          </div>
          {saveMessage && (
            <p className={`save-feedback ${saveMessageIsError ? 'is-error' : 'is-success'}`} role="status">
              {saveMessage}
            </p>
          )}
        </section>

        <aside className="panel calculator-result-panel" aria-live="polite">
          <div className="calculator-section-heading result-heading">
            <div>
              <h2>예상 비용 결과</h2>
              <p>입력한 구매 단가와 생성 조건으로 계산합니다.</p>
            </div>
            <span className="result-spark" aria-hidden="true">↗</span>
          </div>

          <div className={`api-rate-status ${rateStatus}`} role={rateStatus === 'failure' ? 'alert' : 'status'}>
            <span className="api-status-dot" />
            <div className="api-status-copy">
              <strong>
                {rateStatus === 'loading'
                  ? 'USD/KRW 환율 조회 중'
                  : rateStatus === 'success'
                    ? 'Frankfurter 환율 조회 완료'
                    : 'Frankfurter 환율 조회 실패'}
              </strong>
              {rateStatus === 'success' && apiRate && (
                <span>
                  1 USD = {new Intl.NumberFormat('ko-KR', {
                    maximumFractionDigits: 4,
                  }).format(apiRate.rate)} KRW · 기준일 {apiRate.referenceDate}
                </span>
              )}
              {rateStatus === 'failure' && (
                <span>
                  {rateError}. USD 결제는 환율을 직접 입력해야 계산할 수 있습니다.
                </span>
              )}
              {rateStatus === 'loading' && <span>API 응답을 기다리는 중입니다.</span>}
            </div>
            <button
              className="rate-retry-button"
              type="button"
              onClick={() => setRateRequestId((current) => current + 1)}
              disabled={rateStatus === 'loading'}
            >
              {rateStatus === 'loading' ? '조회 중' : '다시 조회'}
            </button>
          </div>

          {currency === 'USD' && calculation && (
            <div className="applied-rate-summary">
              <span>계산에 적용한 환율</span>
              <strong>
                1 USD = {new Intl.NumberFormat('ko-KR', {
                  maximumFractionDigits: 4,
                }).format(calculation.appliedRate ?? 0)} KRW
              </strong>
              <small>
                {calculation.rateSource === 'api' ? 'Frankfurter' : '직접 입력'} ·{' '}
                {calculation.appliedRateDate}
              </small>
            </div>
          )}

          {resultHasInputError ? (
            <div className="result-placeholder validation-placeholder">
              <span className="placeholder-icon" aria-hidden="true">!</span>
              <strong>입력값을 확인해 주세요</strong>
              <p>구매 금액·크레딧·생성 조건에는 0보다 큰 유효한 숫자가 필요합니다.</p>
            </div>
          ) : calculationRequested && calculationError ? (
            <div className="result-placeholder validation-placeholder">
              <span className="placeholder-icon" aria-hidden="true">!</span>
              <strong>계산할 수 없습니다</strong>
              <p>{calculationError}</p>
            </div>
          ) : resultIsVisible && calculation ? (
            <div className="calculation-results">
              <div className="calculation-total">
                <span>전체 예상 생성 비용</span>
                <strong>{formatKrw(calculation.totalExpectedCostKrw)}</strong>
                <small>
                  {expectedCountValue}회 생성 · 구매 비용 {formatMoney(
                    purchaseAmountValue ?? 0,
                    currency,
                  )}
                  {' = '}{formatKrw(calculation.totalPurchaseCostKrw)}
                </small>
              </div>
              <div className="calculation-detail-list">
                <div className="calculation-detail">
                  <span>크레딧 1개당 비용</span>
                  <strong>{formatKrw(calculation.costPerCreditKrw)}</strong>
                </div>
                <div className="calculation-detail">
                  <span>영상 1회 생성 예상 비용</span>
                  <strong>{formatKrw(calculation.costPerGenerationKrw)}</strong>
                </div>
                <div className="calculation-detail">
                  <span>구매 크레딧으로 생성 가능</span>
                  <strong>{calculation.possibleGenerationCount.toLocaleString('ko-KR')}회</strong>
                </div>
                <div className="calculation-detail">
                  <span>1회 생성 필요 크레딧</span>
                  <strong>
                    {generationCreditsValue?.toLocaleString('ko-KR')} 크레딧
                  </strong>
                </div>
              </div>
              <div className="calculation-formula">
                총 구매 원화 비용 ÷ 구매 크레딧 × 1회 필요 크레딧 × 생성 횟수
              </div>
            </div>
          ) : (
            <div className="result-placeholder">
              <span className="placeholder-icon" aria-hidden="true">₩</span>
              <strong>입력 후 비용을 계산해 보세요</strong>
              <p>필수 항목을 입력하면 크레딧 단가와 예상 생성 비용을 확인할 수 있습니다.</p>
            </div>
          )}
        </aside>
      </div>

      <section className="panel saved-packages-panel">
        <div className="panel-heading activity-heading">
          <div>
            <h2>저장된 크레딧 구매 정보</h2>
            <p>모델 비교와 프로젝트 비용 계산에서 활용할 구매 단가 기록입니다.</p>
          </div>
          <span className="panel-badge">{data.creditPackages.length}건</span>
        </div>
        {data.creditPackages.length > 0 ? (
          <div className="table-scroll">
            <table className="saved-package-table">
              <thead>
                <tr>
                  <th>플랫폼</th><th>구매 금액</th><th>구매 크레딧</th>
                  <th>적용 환율</th><th>구분</th><th>구매일</th>
                </tr>
              </thead>
              <tbody>
                {[...data.creditPackages].reverse().map((creditPackage) => {
                  const isSample =
                    creditPackage.dataOrigin === 'sample' ||
                    (creditPackage.dataOrigin === undefined &&
                      data.dataOrigin === 'sample')
                  return (
                    <tr key={creditPackage.id}>
                      <td><span className="table-title">{creditPackage.platformName}</span></td>
                      <td>{formatMoney(creditPackage.purchaseAmount, creditPackage.paymentCurrency)}</td>
                      <td>{creditPackage.purchasedCredits.toLocaleString('ko-KR')} 크레딧</td>
                      <td>
                        {creditPackage.paymentCurrency === 'USD'
                          ? `${new Intl.NumberFormat('ko-KR', {
                              maximumFractionDigits: 4,
                            }).format(creditPackage.appliedExchangeRate)} KRW/USD`
                          : '환율 미적용'}
                      </td>
                      <td>
                        <span className={`package-origin ${isSample ? 'sample-origin' : 'user-origin'}`}>
                          {isSample ? '예시' : '저장됨'}
                        </span>
                      </td>
                      <td className="date-cell">{creditPackage.purchasedAt}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="no-saved-packages">아직 저장된 크레딧 구매 정보가 없습니다.</p>
        )}
      </section>
    </div>
  )
}

export default CalculatorPage
