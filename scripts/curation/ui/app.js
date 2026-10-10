const fields = [
  ['names.zh', '宝石中文名'], ['names.en', '宝石英文名'],
  ['category.mineral_zh', '矿物族（中文）'], ['category.mineral_en', '矿物族（英文）'],
  ['category.chemical_formula', '化学式'], ['category.crystal_system', '晶系 ID'],
  ['physical.hardness_note_zh', '硬度说明（中文）'], ['physical.hardness_note_en', '硬度说明（英文）'],
  ['physical.specific_gravity', '比重'], ['physical.refractive_index', '折射率'],
  ['optical.pleochroism', '多色性'], ['optical.typical_colors', '典型颜色（中英数组）'],
  ['optical.color_causes_zh', '颜色成因（中文）'], ['optical.color_causes_en', '颜色成因（英文）'],
  ['treatments.common', '常见优化处理'], ['treatments.disclosure_required', '是否要求处理披露'],
  ['treatments.note_zh', '处理说明（中文）'], ['treatments.note_en', '处理说明（英文）'],
  ['origin', '代表性产地（中英数组）'], ['history_zh', '历史说明（中文）'], ['history_en', '历史说明（英文）'],
]
const $ = id => document.getElementById(id)
const form = $('curation-form')
let runtime = { mode: 'mock', model: 'unknown' }
let lastRequest = null
let currentResult = null

function error(code) {
  const messages = {
    INVALID_REQUEST: '提交内容不符合要求，请检查字段和来源信息。', BODY_TOO_LARGE: '请求内容过大，请缩短摘录。',
    UNKNOWN_GEM: '找不到对应宝石条目，请重新选择。', FIELD_NOT_ALLOWED: '字段不在允许范围内，请重新选择。',
    AUTO_SELECTION_UNAVAILABLE: '当前 Mock 模式不执行真实字段识别；请切换到真实模型，或改用手动选择。',
    QUOTE_NOT_IN_EXCERPT: '引句必须逐字存在于你粘贴的摘录中。', PROVIDER_TIMEOUT: '模型请求超时；表单内容仍保留，请检查后重试。',
    PROVIDER_FAILED: '模型服务调用失败；表单内容仍保留，请稍后重试。', OUTPUT_SCHEMA_MISMATCH: '模型回包不符合字段契约，已拒绝生成建议。', INVALID_EXPORT: '导出数据未通过完整 GemSchema 校验，请检查已接受的字段值。', INVALID_JSON: '请求格式无法解析，请重新提交。',
    NOTHING_ACCEPTED: '至少接受一项字段后才能导出。', QUOTE_REQUIRED: '已接受字段必须补充一段摘录中的原文引句。', ORIGIN_DENIED: '请求来源未获允许。', LOCAL_ONLY: '此工具只允许从本机访问。', EXTERNAL_SEND_NOT_CONFIRMED: '请先明确确认外发数据范围。',
  }
  return messages[code] || '操作失败，请检查输入后重试。'
}

function showError(message, issues = []) {
  const box = $('error-summary')
  box.replaceChildren()
  const heading = document.createElement('strong')
  heading.textContent = message
  box.append(heading)
  if (issues.length) {
    const list = document.createElement('ul')
    for (const issue of issues) {
      const item = document.createElement('li')
      const link = document.createElement('a')
      link.href = `#${issue.target}`
      link.textContent = issue.message
      item.append(link)
      list.append(item)
    }
    box.append(list)
  }
  box.hidden = false
  box.focus()
}
function clearError() { $('error-summary').hidden = true; $('error-summary').replaceChildren() }

function buildFieldPicker() {
  const container = $('field-options')
  for (const [path, label] of fields) {
    const item = document.createElement('label')
    item.className = 'field-option'
    const checkbox = document.createElement('input')
    checkbox.type = 'checkbox'; checkbox.name = 'fieldPath'; checkbox.value = path
    const text = document.createElement('span'); text.textContent = `${label} · ${path}`
    item.append(checkbox, text); container.append(item)
  }
}

async function loadRuntime() {
  const response = await fetch('/health')
  if (!response.ok) throw new Error('health')
  runtime = await response.json()
  $('runtime-label').textContent = `${runtime.mode === 'mock' ? 'Mock 演示模式' : 'Real 模型模式'} · ${runtime.model}`
  $('mode-indicator').classList.toggle('real', runtime.mode === 'real')
  $('demo-banner').hidden = runtime.mode !== 'mock'
  $('real-confirm-panel').hidden = runtime.mode !== 'real'
  $('selection-auto').disabled = runtime.mode !== 'real'
  if (runtime.mode === 'mock') $('selection-manual').checked = true
  updateSelectionMode()
}

function selectionMode() {
  return document.querySelector('input[name="selection-mode"]:checked')?.value || 'manual'
}

function updateSelectionMode() {
  const mode = selectionMode()
  const isAuto = mode === 'auto' && runtime.mode === 'real'
  $('field-picker').hidden = isAuto
  $('generate-label').textContent = isAuto ? '识别字段并生成待审核草稿' : '生成待审核草稿'
  $('selection-help').textContent = mode === 'auto' && runtime.mode === 'mock'
    ? 'Mock 模式不提供自动字段识别；请切换到真实模型或使用手动模式。'
    : ''
  $('external-send-copy').textContent = isAuto
    ? '将发送：原文摘录、允许字段路径及类型说明；不会发送当前宝石字段值、来源标题、URL 或页码。'
    : '将发送：原文摘录、所选字段路径及对应当前值；不会发送来源标题、URL 或页码。'
}

function resetExternalConsent() {
  if (runtime.mode !== 'real' || !$('real-confirm').checked) return
  $('real-confirm').checked = false
  $('real-confirm-error').textContent = ''
  $('real-confirm').removeAttribute('aria-invalid')
}

async function loadGems() {
  const response = await fetch('/api/gems')
  if (!response.ok) throw new Error('catalog')
  const gems = await response.json()
  const select = $('gem-id')
  select.replaceChildren(new Option('请选择宝石…', ''))
  for (const gem of gems) select.add(new Option(`${gem.name} · ${gem.englishName}`, gem.id))
}

function validateForm() {
  clearError()
  const issues = []
  const checks = [
    ['gem-id', 'gem-error', $('gem-id').value ? '' : '请选择一个宝石条目。'],
    ['source-title', 'title-error', $('source-title').value.trim() ? '' : '请填写来源标题。'],
    ['source-url', 'url-error', (() => { try { return new URL($('source-url').value).protocol === 'https:' ? '' : '来源 URL 必须为 HTTPS。' } catch { return '请填写有效的 HTTPS URL。' } })()],
    ['excerpt', 'excerpt-error', [...$('excerpt').value.trim()].length >= 20 ? '' : '摘录至少需要 20 个字符。'],
  ]
  let failed = false
  for (const [inputId, errorId, message] of checks) {
    $(inputId).classList.toggle('invalid', Boolean(message))
    if (message) $(inputId).setAttribute('aria-invalid', 'true')
    else $(inputId).removeAttribute('aria-invalid')
    $(errorId).textContent = message
    if (message) { failed = true; issues.push({ target: inputId, message }) }
  }
  const selected = [...document.querySelectorAll('input[name="fieldPath"]:checked')]
  const fieldError = $('field-error')
  const picker = $('field-picker')
  const mode = selectionMode()
  if (mode === 'manual' && (selected.length < 1 || selected.length > 8)) {
    const message = '请选择 1–8 个目标字段。'
    fieldError.textContent = message
    picker.setAttribute('aria-invalid', 'true')
    failed = true
    issues.push({ target: 'field-picker', message })
  } else {
    fieldError.textContent = ''
    picker.removeAttribute('aria-invalid')
  }
  if (mode === 'auto' && runtime.mode !== 'real') {
    const message = '自动识别仅在真实模型模式下可用。'
    $('selection-help').textContent = message
    failed = true
    issues.push({ target: 'selection-manual', message })
  }
  if (runtime.mode === 'real' && !$('real-confirm').checked) {
    const message = '请确认本次外发数据范围。'
    $('real-confirm-error').textContent = message
    $('real-confirm').setAttribute('aria-invalid', 'true')
    failed = true
    issues.push({ target: 'real-confirm', message })
  } else {
    $('real-confirm-error').textContent = ''
    $('real-confirm').removeAttribute('aria-invalid')
  }
  if (failed) showError('提交未通过验证，请检查以下项目：', issues)
  return !failed
}

function currentInput() {
  const input = {
    gemId: $('gem-id').value,
    source: { title: $('source-title').value.trim(), url: $('source-url').value.trim(), locator: $('source-locator').value.trim(), language: $('source-language').value },
    excerpt: $('excerpt').value.trim(),
    confirmExternalSend: runtime.mode === 'real' && $('real-confirm').checked,
  }
  if (selectionMode() === 'manual') input.fieldPaths = [...document.querySelectorAll('input[name="fieldPath"]:checked')].map(field => field.value)
  return input
}

function compactValue(value) {
  const serialized = JSON.stringify(value)
  return serialized === undefined ? '未定义' : serialized
}

function getQuoteState(sourceQuote) {
  if (!sourceQuote.trim()) return { key: 'missing', label: '未提供引用' }
  if (lastRequest?.excerpt?.includes(sourceQuote)) return { key: 'matched', label: '与摘录匹配' }
  return { key: 'unmatched', label: '与摘录不匹配' }
}

function updateProposalOverview(announcement = '') {
  const proposals = currentResult?.proposals || []
  const acceptedCount = proposals.filter((_, index) => document.querySelector(`[data-accept="${index}"]`).checked).length
  const quoteCounts = { matched: 0, unmatched: 0, missing: 0 }

  for (const [index] of proposals.entries()) {
    const accepted = document.querySelector(`[data-accept="${index}"]`).checked
    const quoteState = getQuoteState(document.querySelector(`[data-quote="${index}"]`).value)
    quoteCounts[quoteState.key] += 1

    const reviewBadge = document.querySelector(`[data-review-state="${index}"]`)
    reviewBadge.dataset.state = accepted ? 'accepted' : 'pending'
    reviewBadge.textContent = accepted ? '已接受' : '待审核'

    const quoteBadge = document.querySelector(`[data-quote-state="${index}"]`)
    quoteBadge.dataset.state = quoteState.key
    quoteBadge.textContent = quoteState.label
  }

  const pendingCount = proposals.length - acceptedCount
  $('review-progress').textContent = `审核：已接受 ${acceptedCount} 项 · 待审核 ${pendingCount} 项`
  $('review-evidence').textContent = `引用校验：匹配 ${quoteCounts.matched} 项 · 未匹配 ${quoteCounts.unmatched} 项 · 未提供 ${quoteCounts.missing} 项`

  if (announcement === 'review') {
    $('review-live').textContent = `审核进度更新：已接受 ${acceptedCount} 项，待审核 ${pendingCount} 项。`
  } else if (announcement === 'quote') {
    $('review-live').textContent = `引用校验更新：${$('review-evidence').textContent.replace('引用校验：', '')}。`
  }
}

function renderProposals(result) {
  const list = $('proposal-list')
  list.replaceChildren()

  const summary = document.createElement('div'); summary.className = 'batch-summary'
  const summaryTitle = document.createElement('strong'); summaryTitle.textContent = `本批共 ${result.proposals.length} 个字段`
  const reviewProgress = document.createElement('p'); reviewProgress.id = 'review-progress'; reviewProgress.className = 'batch-count'
  const evidenceProgress = document.createElement('p'); evidenceProgress.id = 'review-evidence'; evidenceProgress.className = 'batch-count'
  const selectionInfo = document.createElement('p'); selectionInfo.className = 'batch-count'
  selectionInfo.textContent = result.selectionMode === 'auto' ? '字段来源：模型从白名单中识别；请逐项核验后再决定。' : '字段来源：人工选择。'
  summary.append(summaryTitle, selectionInfo, reviewProgress, evidenceProgress)

  const live = document.createElement('span'); live.id = 'review-live'; live.className = 'sr-only'
  live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite'); live.setAttribute('aria-atomic', 'true')
  list.append(summary, live)

  if (!result.proposals.length) {
    const empty = document.createElement('p'); empty.className = 'no-proposals'; empty.setAttribute('role', 'status')
    empty.textContent = '未识别到有直接原文依据的可支持字段。可补充更相关的摘录，或切换到手动选择字段。'
    list.append(empty)
    $('export-actions').hidden = true
  } else {
    $('export-actions').hidden = false
  }

  for (const [index, proposal] of result.proposals.entries()) {
    const card = document.createElement('details'); card.className = 'proposal'
    const heading = document.createElement('summary'); heading.className = 'proposal-summary'

    const nameBlock = document.createElement('span'); nameBlock.className = 'proposal-heading'
    const title = document.createElement('span'); title.className = 'proposal-title'
    title.textContent = `${String(index + 1).padStart(2, '0')} · ${fields.find(([path]) => path === proposal.fieldPath)?.[1] || proposal.fieldPath}`
    const toggleHint = document.createElement('span'); toggleHint.className = 'proposal-toggle-hint'; toggleHint.textContent = '展开查看并审核'
    nameBlock.append(title, toggleHint)

    const values = document.createElement('span'); values.className = 'proposal-values'
    const oldPreview = document.createElement('span'); oldPreview.className = 'proposal-value'
    const oldLabel = document.createElement('span'); oldLabel.className = 'proposal-value-label'; oldLabel.textContent = '当前'
    const oldValue = document.createElement('code'); oldValue.textContent = compactValue(proposal.currentValue)
    oldPreview.append(oldLabel, oldValue)
    const arrow = document.createElement('span'); arrow.className = 'proposal-arrow'; arrow.setAttribute('aria-hidden', 'true'); arrow.textContent = '→'
    const nextPreview = document.createElement('span'); nextPreview.className = 'proposal-value'
    const nextLabel = document.createElement('span'); nextLabel.className = 'proposal-value-label'; nextLabel.textContent = '候选'
    const nextValue = document.createElement('code'); nextValue.dataset.preview = String(index); nextValue.textContent = compactValue(proposal.proposedValue)
    nextPreview.append(nextLabel, nextValue)
    values.append(oldPreview, arrow, nextPreview)

    const states = document.createElement('span'); states.className = 'proposal-statuses'
    const reviewState = document.createElement('span'); reviewState.className = 'proposal-chip'; reviewState.dataset.reviewState = String(index)
    const quoteState = document.createElement('span'); quoteState.className = 'proposal-chip'; quoteState.dataset.quoteState = String(index)
    states.append(reviewState, quoteState)
    const summaryContent = document.createElement('span'); summaryContent.className = 'proposal-summary-grid'
    summaryContent.append(nameBlock, values, states)
    heading.append(summaryContent)
    card.addEventListener('toggle', () => { toggleHint.textContent = card.open ? '收起审核详情' : '展开查看并审核' })

    const detail = document.createElement('div'); detail.className = 'proposal-detail'
    const grid = document.createElement('div'); grid.className = 'proposal-grid'
    const oldWrap = document.createElement('label'); oldWrap.textContent = '当前值 · 只读'
    const oldText = document.createElement('textarea'); oldText.readOnly = true; oldText.value = JSON.stringify(proposal.currentValue, null, 2); oldWrap.append(oldText)
    const nextWrap = document.createElement('label'); nextWrap.textContent = '建议值 · 可编辑 JSON'
    const nextText = document.createElement('textarea'); nextText.dataset.proposed = String(index); nextText.value = JSON.stringify(proposal.proposedValue, null, 2); nextWrap.append(nextText)
    nextText.addEventListener('input', () => {
      try {
        nextValue.textContent = compactValue(JSON.parse(nextText.value))
        nextValue.dataset.invalid = 'false'
      } catch {
        nextValue.textContent = 'JSON 格式待修正'
        nextValue.dataset.invalid = 'true'
      }
    })
    grid.append(oldWrap, nextWrap)

    const quoteWrap = document.createElement('label'); quoteWrap.textContent = '原文引句 · 必须逐字来自摘录'
    const quote = document.createElement('textarea'); quote.dataset.quote = String(index); quote.value = proposal.sourceQuote; quoteWrap.append(quote)
    quote.addEventListener('input', () => updateProposalOverview())
    quote.addEventListener('change', () => updateProposalOverview('quote'))

    const reason = document.createElement('div'); reason.className = 'rationale'
    const reasonLabel = document.createElement('strong'); reasonLabel.textContent = '生成说明'
    const reasonText = document.createElement('p'); reasonText.textContent = proposal.rationale
    reason.append(reasonLabel, reasonText)

    const acceptLabel = document.createElement('label'); acceptLabel.className = 'accept-line'
    const accept = document.createElement('input'); accept.type = 'checkbox'; accept.dataset.accept = String(index)
    const acceptText = document.createElement('span'); acceptText.textContent = '接受此字段，纳入待复核 YAML 建议包'
    acceptLabel.append(accept, acceptText)
    accept.addEventListener('change', () => updateProposalOverview('review'))

    detail.append(grid, quoteWrap, reason, acceptLabel)
    card.append(heading, detail)
    list.append(card)
  }

  updateProposalOverview()
  $('review-panel').hidden = false
  $('review-panel').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
}

form.addEventListener('submit', async event => {
  event.preventDefault()
  if (!validateForm()) return
  clearError()
  const button = $('generate-button'); button.disabled = true; form.setAttribute('aria-busy', 'true'); $('form-status').textContent = '正在生成…'
  lastRequest = currentInput()
  try {
    const response = await fetch('/api/draft', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(lastRequest) })
    const payload = await response.json()
    if (!response.ok) throw new Error(payload.error || 'FAILED')
    currentResult = payload
    if (payload.selectionMode === 'auto' && payload.proposals.length) {
      lastRequest = { ...lastRequest, fieldPaths: payload.proposals.map(proposal => proposal.fieldPath) }
    }
    renderProposals(payload)
    $('form-status').textContent = payload.proposals.length ? '草稿已返回，请逐项核对，不要跳过人工审核。' : '没有生成候选字段；可补充摘录或改用手动选择。'
  } catch (failure) { showError(error(failure.message)); $('form-status').textContent = '' }
  finally { button.disabled = false; form.removeAttribute('aria-busy') }
})

$('export-button').addEventListener('click', async () => {
  clearError(); $('export-status').textContent = '正在校验接受项…'
  try {
    const changes = currentResult.proposals.map((proposal, index) => {
      let value
      try { value = JSON.parse(document.querySelector(`[data-proposed="${index}"]`).value) } catch { throw new Error('INVALID_JSON_VALUE') }
      return { fieldPath: proposal.fieldPath, value, sourceQuote: document.querySelector(`[data-quote="${index}"]`).value, accepted: document.querySelector(`[data-accept="${index}"]`).checked }
    })
    const response = await fetch('/api/export', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ request: lastRequest, changes, providerMode: currentResult.providerMode, model: currentResult.model }) })
    const payload = await response.json()
    if (!response.ok) throw new Error(payload.error || 'FAILED')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([payload.yaml], { type: 'text/yaml;charset=utf-8' }))
    link.download = payload.filename
    document.body.append(link)
    link.click()
    setTimeout(() => { URL.revokeObjectURL(link.href); link.remove() }, 1000)
    $('export-status').textContent = currentResult.demoOnly ? '已下载演示建议包；demo_only=true，不构成事实依据。' : '已下载待复核建议包；未写入正式知识库。'
  } catch (failure) {
    $('export-status').textContent = ''
    showError(failure.message === 'INVALID_JSON_VALUE' ? '有字段建议不是有效 JSON，请修正后再导出。' : error(failure.message))
  }
})

$('excerpt').addEventListener('input', () => { $('excerpt-count').textContent = `${[...$('excerpt').value].length.toLocaleString()} / 6,000` })
for (const input of document.querySelectorAll('input[name="selection-mode"]')) {
  input.addEventListener('change', () => { resetExternalConsent(); updateSelectionMode() })
}
$('field-options').addEventListener('change', event => {
  if (event.target.matches('input[name="fieldPath"]')) resetExternalConsent()
})
$('excerpt').addEventListener('input', resetExternalConsent)
$('gem-id').addEventListener('change', resetExternalConsent)
buildFieldPicker()
Promise.all([loadRuntime(), loadGems()]).catch(() => showError('无法连接本机工作台服务。请确认服务在 127.0.0.1:4318 运行。'))
