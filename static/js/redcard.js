let redcardScope = window.REDCARD_DEFAULT_SCOPE || 'my_tasks'
let currentUser = null
let masterdataOptions = []
let redcardFilterMachineTypesLoaded = false
let redcardFilterMachinesLoadedForType = null
let statsMode = window.REDCARD_DEFAULT_STATS_MODE || 'tasks'
let redcardTypes = null
let cachedTaskTodoCount = null
let canDeleteRedcards = false

function escapeHtml(value) {
    const text = value == null ? '' : String(value)
    return text
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;')
}

function fmtMinuteStack(isoString) {
    if (!isoString) return '<span class="text-slate-400">-</span>'
    const d = new Date(isoString)
    if (Number.isNaN(d.getTime())) return '<span class="text-slate-400">-</span>'
    const date = new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Asia/Shanghai',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(d)
    const time = new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Asia/Shanghai',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    }).format(d)
    return `<div class="leading-tight"><div>${date}</div><div class="text-xs text-slate-500">${time}</div></div>`
}

function getSelectedStatusFilters() {
    const unprocessed = document.getElementById('filterStatusUnprocessed')
    const inProgress = document.getElementById('filterStatusInProgress')
    const completed = document.getElementById('filterStatusCompleted')
    const verifiedClosed = document.getElementById('filterStatusVerifiedClosed')
    if (!unprocessed && !inProgress && !completed && !verifiedClosed) return null
    const out = []
    if (unprocessed?.checked) out.push('unprocessed')
    if (inProgress?.checked) out.push('in_progress')
    if (completed?.checked) out.push('completed')
    if (verifiedClosed?.checked) out.push('verified_closed')
    return out
}

function openModal(modalId) {
    document.getElementById(modalId).classList.remove('hidden')
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.add('hidden')
}

function urgencyBadge(urgency) {
    if (urgency === 'high') return '<span class="px-2 py-1 text-xs rounded-full bg-red-100 text-red-800">高</span>'
    if (urgency === 'medium') return '<span class="px-2 py-1 text-xs rounded-full bg-orange-100 text-orange-800">中</span>'
    return '<span class="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-800">低</span>'
}

function statusBadge(status) {
    if (status === 'draft') return '<span class="px-2 py-1 text-xs rounded-full bg-slate-100 text-slate-800">未提交</span>'
    if (status === 'unprocessed') return '<span class="px-2 py-1 text-xs rounded-full bg-red-100 text-red-800">未处理</span>'
    if (status === 'in_progress') return '<span class="px-2 py-1 text-xs rounded-full bg-yellow-100 text-yellow-800">处理中</span>'
    if (status === 'completed') return '<span class="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-800">已完成</span>'
    if (status === 'verified_closed') return '<span class="px-2 py-1 text-xs rounded-full bg-green-100 text-green-800">已验证关闭</span>'
    return escapeHtml(status)
}

function formatLocationOption(type, label, level) {
    const typeText = {
        machine_type: '机器类型',
        machine: '机器',
        component: '部件',
        equipment: '设备'
    }[type] || type
    const prefix = '\u00A0'.repeat(level * 2)
    return `${prefix}${typeText}：${label}`
}

function flattenTree(nodes, level) {
    const list = []
    ;(nodes || []).forEach(n => {
        const label = (n.code || n.name) + (n.description || n.name ? `-${n.description || n.name}` : '')
        list.push({
            type: n.type,
            id: n.id,
            label: n.description ? `${n.code || n.name}-${n.description}` : (n.code || n.name),
            level
        })
        if (n.children && n.children.length) {
            list.push(...flattenTree(n.children, level + 1))
        }
    })
    return list
}

async function fetchJson(url, options) {
    const resp = await fetch(url, options)
    const data = await resp.json().catch(() => ({}))
    if (!resp.ok) {
        throw new Error(data.error || '请求失败')
    }
    return data
}

function ensureSelectHasValue(select, value) {
    if (!select || !value) return
    const exists = Array.from(select.options).some(o => o.value === value)
    if (exists) return
    const opt = document.createElement('option')
    opt.value = value
    opt.textContent = value
    opt.dataset.temp = '1'
    select.appendChild(opt)
}

async function ensureRedcardTypesLoaded() {
    if (!redcardTypes) {
        redcardTypes = await fetchJson('/api/redcard-types')
    }
    const select = document.getElementById('redcardType')
    if (select) {
        const current = select.value
        select.innerHTML = '<option value="">请选择</option>'
        ;(redcardTypes || []).forEach(t => {
            const opt = document.createElement('option')
            opt.value = t.name
            opt.textContent = t.name
            select.appendChild(opt)
        })
        if (current) {
            ensureSelectHasValue(select, current)
            select.value = current
        }
    }
    const filterSelect = document.getElementById('filterRedcardTypeSelect')
    if (filterSelect) {
        const current = filterSelect.value
        filterSelect.innerHTML = '<option value="">全部红卡类型</option>'
        ;(redcardTypes || []).forEach(t => {
            const opt = document.createElement('option')
            opt.value = t.name
            opt.textContent = t.name
            filterSelect.appendChild(opt)
        })
        if (current) {
            ensureSelectHasValue(filterSelect, current)
            filterSelect.value = current
        }
    }
    return redcardTypes || []
}

function setDateTime() {
    const formatter = new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
    })
    document.getElementById('currentDateTime').textContent = formatter.format(new Date())
}

function shanghaiDateIso() {
    const parts = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' })
        .formatToParts(new Date())
    const y = parts.find(p => p.type === 'year')?.value || ''
    const m = parts.find(p => p.type === 'month')?.value || ''
    const d = parts.find(p => p.type === 'day')?.value || ''
    return `${y}-${m}-${d}`
}

async function loadStats() {
    const stats = await fetchJson(`/api/redcards/stats?mode=${encodeURIComponent(statsMode)}`)
    const unprocessed = document.getElementById('statUnprocessed')
    if (unprocessed) unprocessed.textContent = stats.unprocessed
    const inProgress = document.getElementById('statInProgress')
    if (inProgress) inProgress.textContent = stats.in_progress
    const completed = document.getElementById('statCompleted')
    if (completed) completed.textContent = stats.completed
    const verified = document.getElementById('statVerifiedClosed')
    if (verified) {
        if (window.REDCARD_STATUS_FILTER === 'verified_closed') {
            verified.textContent = stats.verified_closed
        } else {
            verified.textContent = `${stats.verified_closed_today || 0}/${stats.verified_closed_mtd || 0}`
        }
    }
    const scopeLabel = document.getElementById('statScopeLabel')
    const scopeTotal = document.getElementById('statScopeTotal')
    if (scopeLabel) {
        scopeLabel.textContent = statsMode === 'mine' ? '我发起' : (statsMode === 'tasks' ? '我的任务' : '所有单据')
    }
    if (scopeTotal) {
        scopeTotal.textContent = stats.total
    }

    await refreshTaskBadge(statsMode === 'tasks' ? stats : null)
}

function renderTaskBadge(raw) {
    const taskBadge = document.getElementById('taskCountBadge')
    if (!taskBadge) return

    if (!raw || raw <= 0) {
        taskBadge.textContent = ''
        taskBadge.classList.add('hidden')
        return
    }
    if (raw > 99) {
        taskBadge.textContent = '99+'
        taskBadge.classList.remove('hidden')
        return
    }
    taskBadge.textContent = String(raw)
    taskBadge.classList.remove('hidden')
}

async function refreshTaskBadge(stats) {
    if (stats && typeof stats.tasks_todo_count !== 'undefined') {
        cachedTaskTodoCount = Number(stats.tasks_todo_count || 0)
        renderTaskBadge(cachedTaskTodoCount)
        return
    }
    try {
        const tasksStats = await fetchJson('/api/redcards/stats?mode=tasks')
        cachedTaskTodoCount = Number(tasksStats.tasks_todo_count || 0)
        renderTaskBadge(cachedTaskTodoCount)
    } catch (e) {
        if (cachedTaskTodoCount != null) {
            renderTaskBadge(cachedTaskTodoCount)
        }
    }
}

async function loadTable() {
    const params = new URLSearchParams()
    params.set('scope', redcardScope)
    const machineTypeName = document.getElementById('filterMachineTypeSelect')?.selectedOptions?.[0]?.textContent
    const machineTypeValue = document.getElementById('filterMachineTypeSelect')?.value || ''
    const machineValue = document.getElementById('filterMachineSelect')?.value || ''
    if (machineTypeValue) {
        params.set('machine_type_id', machineTypeValue)
    }
    if (machineValue) {
        params.set('machine_id', machineValue)
    }
    const typeValue = document.getElementById('filterRedcardTypeSelect')?.value || ''
    if (typeValue) {
        params.set('card_type', typeValue)
    }
    const statusFilter = window.REDCARD_STATUS_FILTER
    if (statusFilter) {
        params.set('status', statusFilter)
    } else {
        const statusFilters = getSelectedStatusFilters()
        if (statusFilters && statusFilters.length) {
            params.set('status', statusFilters.join(','))
            if (statusFilters.includes('verified_closed')) {
                params.set('verified_mtd_only', '1')
            }
        }
    }
    const list = await fetchJson(`/api/redcards?${params.toString()}`)
    const tbody = document.getElementById('redcardTableBody')
    tbody.innerHTML = ''
    list.forEach(item => {
        const tr = document.createElement('tr')
        tr.className = 'cursor-pointer hover:bg-slate-50'
        const machineLine = (item.machine_type_name || item.machine_id)
            ? `<div class="text-xs text-slate-500 mt-1">${escapeHtml(item.machine_type_name || '-')}${item.machine_id ? ` / ${escapeHtml(item.machine_id)}` : ''}</div>`
            : ''
        const reporterName = (item.reporter_name || '').trim() || item.creator_email || '-'
        const deleteBtn = canDeleteRedcards
            ? `<button type="button" class="text-red-600 hover:text-red-900 text-sm delete-redcard" data-id="${item.id}">删除</button>`
            : ''
        tr.innerHTML = `
            <td class="px-6 py-4">
                <div class="font-medium text-slate-900">${escapeHtml(item.location_label)}</div>
                ${machineLine}
            </td>
            <td class="px-6 py-4 whitespace-nowrap">${escapeHtml(item.card_type || '-')}</td>
            <td class="px-6 py-4 whitespace-nowrap">${escapeHtml(reporterName)}</td>
            <td class="px-6 py-4 whitespace-nowrap">${fmtMinuteStack(item.submitted_at || item.created_at)}</td>
            <td class="px-6 py-4 whitespace-nowrap">${escapeHtml(item.handler_name || '-')}</td>
            <td class="px-6 py-4 whitespace-nowrap">${fmtMinuteStack(item.processing_started_at)}</td>
            <td class="px-6 py-4 whitespace-nowrap">${fmtMinuteStack(item.completed_at)}</td>
            <td class="px-6 py-4 whitespace-nowrap">${fmtMinuteStack(item.verified_at)}</td>
            <td class="px-6 py-4 whitespace-nowrap">
                <div class="flex items-center justify-between gap-3">
                    <div>${statusBadge(item.status)}</div>
                    ${deleteBtn}
                </div>
            </td>
        `
        tbody.appendChild(tr)
        tr.addEventListener('click', () => openRedcard(item.id))
    })

    tbody.querySelectorAll('.delete-redcard').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            e.stopPropagation()
            const id = btn.getAttribute('data-id')
            if (!confirm('确认删除该红卡记录？')) return
            try {
                await fetchJson(`/api/redcards/${id}`, { method: 'DELETE' })
                await loadStats()
                await loadTable()
            } catch (err) {
                alert(err.message || '删除失败')
            }
        })
    })
}

async function ensureRedcardFilterMachineTypes() {
    if (redcardFilterMachineTypesLoaded) {
        return
    }
    const list = await fetchJson('/api/machine-types')
    const select = document.getElementById('filterMachineTypeSelect')
    select.innerHTML = '<option value="">全部机器类型</option>'
    list.forEach(t => {
        const opt = document.createElement('option')
        opt.value = t.id
        opt.textContent = t.description ? `${t.name}-${t.description}` : t.name
        select.appendChild(opt)
    })
    redcardFilterMachineTypesLoaded = true
}

async function loadRedcardFilterMachines(machineTypeId) {
    const select = document.getElementById('filterMachineSelect')
    select.innerHTML = '<option value="">全部机器ID</option>'
    select.disabled = true
    redcardFilterMachinesLoadedForType = machineTypeId || null
    if (!machineTypeId) {
        await loadTable()
        return
    }
    const list = await fetchJson(`/api/machines?machine_type_id=${encodeURIComponent(machineTypeId)}`)
    list.forEach(m => {
        const opt = document.createElement('option')
        opt.value = m.machine_id
        opt.textContent = m.name ? `${m.machine_id}-${m.name}` : m.machine_id
        select.appendChild(opt)
    })
    select.disabled = false
    await loadTable()
}

let rcMachineTypesLoaded = false
let rcMachinesLoadedForType = null
let rcMachineTree = null
let rcExpandedComponents = new Set()
let rcSearchTimer = null

function pickRcLocation(type, id, label) {
    document.getElementById('redcardLocationType').value = type
    document.getElementById('redcardLocationId').value = id
    document.getElementById('redcardLocationText').textContent = label
    closeModal('locationPickerModal')
}

function normalizeText(value) {
    return (value || '').toString().toLowerCase()
}

async function ensureRcMachineTypesLoaded() {
    if (rcMachineTypesLoaded) {
        return
    }
    const list = await fetchJson('/api/machine-types')
    const select = document.getElementById('rcMachineTypeSelect')
    select.innerHTML = '<option value="">请选择机器类型</option>'
    list.forEach(t => {
        const opt = document.createElement('option')
        opt.value = t.id
        opt.textContent = t.description ? `${t.name}-${t.description}` : t.name
        select.appendChild(opt)
    })
    rcMachineTypesLoaded = true
}

async function loadRcMachines(machineTypeId) {
    const machineSelect = document.getElementById('rcMachineSelect')
    const searchInput = document.getElementById('rcMachineSearch')
    const results = document.getElementById('rcMachineResults')

    machineSelect.innerHTML = '<option value="">请选择机器ID</option>'
    machineSelect.disabled = true
    searchInput.value = ''
    searchInput.disabled = true
    rcMachineTree = null
    rcExpandedComponents = new Set()

    if (!machineTypeId) {
        results.innerHTML = `<div class="p-4 text-sm text-slate-500">请选择机器类型</div>`
        rcMachinesLoadedForType = null
        return
    }

    const machines = await fetchJson(`/api/machines?machine_type_id=${encodeURIComponent(machineTypeId)}`)
    machines.forEach(m => {
        const opt = document.createElement('option')
        opt.value = m.id
        opt.textContent = m.name ? `${m.machine_id}-${m.name}` : m.machine_id
        machineSelect.appendChild(opt)
    })
    machineSelect.disabled = false
    rcMachinesLoadedForType = machineTypeId
    results.innerHTML = `<div class="p-4 text-sm text-slate-500">请选择机器ID</div>`
}

async function loadRcMachineTree(machineId) {
    const searchInput = document.getElementById('rcMachineSearch')
    const results = document.getElementById('rcMachineResults')
    searchInput.value = ''
    searchInput.disabled = true
    results.innerHTML = `<div class="p-4 text-sm text-slate-500">加载中...</div>`
    rcExpandedComponents = new Set()

    if (!machineId) {
        rcMachineTree = null
        results.innerHTML = `<div class="p-4 text-sm text-slate-500">请选择机器ID</div>`
        return
    }

    rcMachineTree = await fetchJson(`/api/machines/${encodeURIComponent(machineId)}/tree`)
    ;(rcMachineTree.components || []).forEach(c => rcExpandedComponents.add(String(c.id)))
    searchInput.disabled = false
    renderRcMachineTree()
}

function renderRcMachineTree() {
    const results = document.getElementById('rcMachineResults')
    if (!rcMachineTree) {
        results.innerHTML = `<div class="p-4 text-sm text-slate-500">请选择机器ID</div>`
        return
    }

    const q = normalizeText(document.getElementById('rcMachineSearch').value.trim())
    const machine = rcMachineTree.machine
    const machineLabel = machine.name ? `${machine.machine_id}-${machine.name}` : machine.machine_id

    if (q) {
        const matches = []
        if (normalizeText(machineLabel).includes(q) || normalizeText(machine.machine_type_name).includes(q)) {
            matches.push({ type: 'machine', id: machine.id, label: machineLabel, path: `${machine.machine_type_name} / ${machine.machine_id}` })
        }
        ;(rcMachineTree.components || []).forEach(c => {
            const compLabel = c.description ? `${c.component_name}-${c.description}` : c.component_name
            if (normalizeText(compLabel).includes(q)) {
                matches.push({ type: 'component', id: c.id, label: compLabel, path: `${machine.machine_type_name} / ${machine.machine_id} / ${c.component_name}` })
            }
            ;(c.equipments || []).forEach(e => {
                const eqLabel = e.name ? `${e.equipment_id}-${e.name}` : e.equipment_id
                if (normalizeText(eqLabel).includes(q) || normalizeText(e.description).includes(q)) {
                    matches.push({ type: 'equipment', id: e.id, label: eqLabel, path: `${machine.machine_type_name} / ${machine.machine_id} / ${c.component_name} / ${e.equipment_id}` })
                }
            })
        })

        if (matches.length === 0) {
            results.innerHTML = `<div class="p-4 text-sm text-slate-500">无匹配结果</div>`
            return
        }

        results.innerHTML = matches.slice(0, 200).map(i => `
            <button type="button" class="w-full text-left p-3 hover:bg-slate-50 rc-pick" data-type="${i.type}" data-id="${i.id}" data-label="${escapeHtml(i.label)}">
                <div class="font-medium text-slate-900">${escapeHtml(i.label)}</div>
                <div class="text-xs text-slate-500 mt-1">${escapeHtml(i.path)}</div>
            </button>
        `).join('')
    } else {
        const componentsHtml = (rcMachineTree.components || []).map(c => {
            const compId = String(c.id)
            const expanded = rcExpandedComponents.has(compId)
            const compLabel = c.description ? `${c.component_name}-${c.description}` : c.component_name
            const eqs = c.equipments || []
            const children = expanded ? eqs.map(e => {
                const eqLabel = e.name ? `${e.equipment_id}-${e.name}` : e.equipment_id
                return `
                    <button type="button" class="w-full text-left pl-12 pr-3 py-2 hover:bg-slate-50 rc-pick" data-type="equipment" data-id="${e.id}" data-label="${escapeHtml(eqLabel)}">
                        <div class="text-sm text-slate-900">${escapeHtml(eqLabel)}</div>
                        <div class="text-xs text-slate-500 mt-1">${escapeHtml(e.description || '')}</div>
                    </button>
                `
            }).join('') : ''
            const chevron = expanded ? '▾' : '▸'
            return `
                <div class="py-1">
                    <div class="flex items-center justify-between px-3 py-2">
                        <button type="button" class="text-left flex-1 rc-pick" data-type="component" data-id="${c.id}" data-label="${escapeHtml(compLabel)}">
                            <div class="text-sm font-medium text-slate-900">${escapeHtml(compLabel)}</div>
                            <div class="text-xs text-slate-500 mt-1">设备数：${eqs.length}</div>
                        </button>
                        <button type="button" class="ml-2 text-slate-500 rc-toggle" data-id="${c.id}">${chevron}</button>
                    </div>
                    ${children}
                </div>
            `
        }).join('')

        results.innerHTML = `
            <button type="button" class="w-full text-left p-3 hover:bg-slate-50 rc-pick" data-type="machine" data-id="${machine.id}" data-label="${escapeHtml(machineLabel)}">
                <div class="font-medium text-slate-900">选择整台机器：${escapeHtml(machineLabel)}</div>
                <div class="text-xs text-slate-500 mt-1">${escapeHtml(machine.machine_type_name)} / ${escapeHtml(machine.machine_id)}</div>
            </button>
            <div class="border-t border-slate-200"></div>
            ${componentsHtml || `<div class="p-4 text-sm text-slate-500">该机器暂无部件</div>`}
        `

        results.querySelectorAll('.rc-toggle').forEach(btn => {
            btn.addEventListener('click', function () {
                const id = String(this.getAttribute('data-id'))
                if (rcExpandedComponents.has(id)) {
                    rcExpandedComponents.delete(id)
                } else {
                    rcExpandedComponents.add(id)
                }
                renderRcMachineTree()
            })
        })
    }

    results.querySelectorAll('.rc-pick').forEach(btn => {
        btn.addEventListener('click', function () {
            pickRcLocation(this.getAttribute('data-type'), this.getAttribute('data-id'), this.getAttribute('data-label') || '')
        })
    })
}

async function openLocationPicker() {
    await ensureRcMachineTypesLoaded()
    document.getElementById('rcMachineTypeSelect').value = ''
    document.getElementById('rcMachineSelect').innerHTML = '<option value="">请选择机器ID</option>'
    document.getElementById('rcMachineSelect').disabled = true
    document.getElementById('rcMachineSearch').value = ''
    document.getElementById('rcMachineSearch').disabled = true
    document.getElementById('rcMachineResults').innerHTML = `<div class="p-4 text-sm text-slate-500">请选择机器类型</div>`
    rcMachineTree = null
    rcMachinesLoadedForType = null
    rcExpandedComponents = new Set()
    openModal('locationPickerModal')
}

function updateProcessFieldsVisibility() {
    const status = document.getElementById('redcardStatus')?.value || ''
    const processing = document.getElementById('processingFields')
    const completion = document.getElementById('completionTimeField')
    if (processing) {
        processing.classList.toggle('hidden', !(status === 'in_progress' || status === 'completed' || status === 'verified_closed'))
    }
    if (completion) {
        completion.classList.toggle('hidden', !(status === 'completed' || status === 'verified_closed'))
    }
}

async function resetModalForCreate() {
    document.getElementById('redcardModalTitle').textContent = '红卡创建'
    document.getElementById('redcardId').value = ''
    document.getElementById('redcardIsPublic').value = ''
    document.getElementById('redcardCreatorId').value = ''
    
    // 加载下一个流水号和日期
    try {
        const meta = await fetchJson('/api/redcards/next-meta')
        document.getElementById('redcardSerialNo').value = meta.serial_no
        document.getElementById('redcardReportDate').value = meta.report_date
    } catch (e) {
        document.getElementById('redcardSerialNo').value = ''
        document.getElementById('redcardReportDate').value = shanghaiDateIso()
    }
    
    document.getElementById('redcardReporterName').value = ''
    document.getElementById('redcardShift').value = '早'
    document.getElementById('redcardType').value = ''
    document.getElementById('redcardDescription').value = ''
    document.getElementById('redcardSuggestion').value = ''
    document.getElementById('redcardStatus').value = 'draft'
    document.getElementById('redcardHandlerName').value = ''
    document.getElementById('redcardTemporaryMeasures').value = ''
    document.getElementById('redcardCorrectiveMeasures').value = ''
    document.getElementById('redcardExpectedCompletionDate').value = ''
    document.getElementById('redcardCountermeasureLevel').value = ''
    document.getElementById('redcardCompletionTime').value = ''
    document.getElementById('redcardStatus').value = 'unprocessed'
    updateProcessFieldsVisibility()

    document.getElementById('redcardLocationType').value = ''
    document.getElementById('redcardLocationId').value = ''
    document.getElementById('redcardLocationText').textContent = '请选择位置'
    document.getElementById('openLocationPickerBtn').disabled = false
    document.getElementById('redcardReporterName').disabled = false
    document.getElementById('redcardShift').disabled = false
    document.getElementById('redcardType').disabled = false
    document.getElementById('redcardDescription').disabled = false
    document.getElementById('redcardSuggestion').disabled = false
    document.getElementById('redcardStatus').disabled = true
    document.getElementById('submitBtn').classList.remove('hidden')
    document.getElementById('saveChangesBtn')?.classList.add('hidden')
    document.getElementById('updateStatusBtn').classList.add('hidden')
    document.getElementById('verifyCloseBtn').classList.add('hidden')
}

async function openRedcard(id) {
    const item = await fetchJson(`/api/redcards/${id}`)
    await ensureRedcardTypesLoaded()
    document.getElementById('redcardModalTitle').textContent = '红卡详情'
    document.getElementById('redcardId').value = item.id
    document.getElementById('redcardIsPublic').value = item.is_public ? '1' : ''
    document.getElementById('redcardCreatorId').value = item.creator_id
    document.getElementById('redcardSerialNo').value = item.serial_no || ''
    document.getElementById('redcardReportDate').value = item.report_date || ''
    document.getElementById('redcardReporterName').value = item.reporter_name || ''
    document.getElementById('redcardShift').value = item.shift || '早'
    ensureSelectHasValue(document.getElementById('redcardType'), item.card_type)
    document.getElementById('redcardType').value = item.card_type || ''
    document.getElementById('redcardDescription').value = item.problem_description
    document.getElementById('redcardSuggestion').value = item.improvement_suggestion || ''
    document.getElementById('redcardHandlerName').value = item.handler_name || ''
    document.getElementById('redcardTemporaryMeasures').value = item.temporary_measures || ''
    document.getElementById('redcardCorrectiveMeasures').value = item.corrective_measures || ''
    document.getElementById('redcardExpectedCompletionDate').value = item.expected_completion_date || ''
    document.getElementById('redcardCountermeasureLevel').value = item.countermeasure_level || ''
    document.getElementById('redcardCompletionTime').value = item.completion_time || ''
    document.getElementById('redcardLocationType').value = item.location_type
    document.getElementById('redcardLocationId').value = item.location_id
    document.getElementById('redcardLocationText').textContent = item.location_label

    document.getElementById('openLocationPickerBtn').disabled = true
    document.getElementById('redcardReporterName').disabled = true
    document.getElementById('redcardShift').disabled = true
    document.getElementById('redcardType').disabled = true
    document.getElementById('redcardDescription').disabled = item.status === 'verified_closed'
    document.getElementById('redcardSuggestion').disabled = item.status === 'verified_closed'
    const processEditable = item.is_public && (item.status === 'unprocessed' || item.status === 'in_progress')
    document.getElementById('redcardHandlerName').disabled = !processEditable
    document.getElementById('redcardTemporaryMeasures').disabled = !processEditable
    document.getElementById('redcardCorrectiveMeasures').disabled = !processEditable
    document.getElementById('redcardExpectedCompletionDate').disabled = !processEditable
    document.getElementById('redcardCountermeasureLevel').disabled = !processEditable
    document.getElementById('redcardCompletionTime').disabled = !(item.is_public && item.status === 'in_progress')

    document.getElementById('submitBtn').classList.add('hidden')
    document.getElementById('saveChangesBtn')?.classList.toggle('hidden', !(item.is_public && item.status !== 'verified_closed'))

    const statusSelect = document.getElementById('redcardStatus')
    statusSelect.querySelectorAll('option[data-temp="1"]').forEach(o => o.remove())
    if (item.status === 'verified_closed' && !statusSelect.querySelector('option[value="verified_closed"]')) {
        const opt = document.createElement('option')
        opt.value = 'verified_closed'
        opt.textContent = '已验证关闭'
        opt.dataset.temp = '1'
        statusSelect.appendChild(opt)
    }
    statusSelect.value = item.status
    statusSelect.disabled = !item.is_public || item.status === 'completed' || item.status === 'verified_closed'
    const optCompleted = statusSelect.querySelector('option[value="completed"]')
    if (optCompleted) {
        optCompleted.disabled = item.status === 'unprocessed'
    }
    updateProcessFieldsVisibility()

    const canUpdateStatus = item.is_public && (item.status === 'unprocessed' || item.status === 'in_progress')
    document.getElementById('updateStatusBtn').classList.toggle('hidden', !canUpdateStatus)
    const isCreator = currentUser && String(currentUser.id) === String(item.creator_id)
    document.getElementById('verifyCloseBtn').classList.toggle('hidden', !(item.is_public && item.status === 'completed' && isCreator))

    openModal('redcardModal')
}

async function createOrUpdate() {
    const serial_no = document.getElementById('redcardSerialNo').value.trim()
    const reporter_name = document.getElementById('redcardReporterName').value.trim()
    const shift = document.getElementById('redcardShift').value.trim()
    const card_type = document.getElementById('redcardType').value.trim()
    const location_type = document.getElementById('redcardLocationType').value
    const location_id_text = document.getElementById('redcardLocationId').value
    const problem_description = document.getElementById('redcardDescription').value.trim()
    
    // 前端验证必填项
    const missingFields = []
    if (!serial_no) missingFields.push('流水号')
    if (!reporter_name) missingFields.push('报告人')
    if (!shift) missingFields.push('班次')
    if (!card_type) missingFields.push('红卡类型')
    if (!location_type || !location_id_text) missingFields.push('问题位置')
    if (!problem_description) missingFields.push('问题描述')
    
    if (missingFields.length > 0) {
        alert('请先填写必填项：' + missingFields.join('、'))
        throw new Error('Missing required fields')
    }
    
    const payload = {
        serial_no,
        reporter_name,
        shift,
        card_type,
        location_type,
        location_id: parseInt(location_id_text),
        problem_description,
        improvement_suggestion: document.getElementById('redcardSuggestion').value,
        action: 'submit'
    }
    
    try {
        await fetchJson('/api/redcards', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        })
    } catch (error) {
        if (error.message !== 'Missing required fields') {
            alert(error.message || '创建红卡失败')
        }
        throw error  // 抛出错误，让按钮点击事件处理知道出错了
    }
}

async function saveChanges() {
    const id = document.getElementById('redcardId').value
    try {
        await fetchJson(`/api/redcards/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                problem_description: document.getElementById('redcardDescription').value,
                improvement_suggestion: document.getElementById('redcardSuggestion').value
            })
        })
    } catch (error) {
        alert(error.message || '保存修改失败')
        throw error
    }
}

async function updateStatus() {
    const id = document.getElementById('redcardId').value
    const status = document.getElementById('redcardStatus').value
    if (status === 'verified_closed') {
        await verifyClose()
        return
    }
    const body = { status }
    if (status === 'in_progress') {
        body.handler_name = (document.getElementById('redcardHandlerName').value || '').trim()
        if (!body.handler_name && currentUser && currentUser.name) {
            body.handler_name = String(currentUser.name).trim()
            document.getElementById('redcardHandlerName').value = body.handler_name
        }
        body.temporary_measures = (document.getElementById('redcardTemporaryMeasures').value || '').trim()
        body.corrective_measures = (document.getElementById('redcardCorrectiveMeasures').value || '').trim()
        body.expected_completion_date = (document.getElementById('redcardExpectedCompletionDate').value || '').trim()
        body.countermeasure_level = (document.getElementById('redcardCountermeasureLevel').value || '').trim()
        if (!body.handler_name || !body.temporary_measures || !body.corrective_measures || !body.expected_completion_date || !body.countermeasure_level) {
            alert('请先填写：处理人姓名、临时措施、整改措施、预计完成日期、对策等级')
            throw new Error('Missing required fields')
        }
    }
    try {
        await fetchJson(`/api/redcards/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        })
    } catch (error) {
        if (error.message !== 'Missing required fields') {
            alert(error.message || '更新状态失败')
        }
        throw error
    }
}

async function verifyClose() {
    const id = document.getElementById('redcardId').value
    try {
        await fetchJson(`/api/redcards/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'verified_closed' })
        })
    } catch (error) {
        alert(error.message || '验证关闭失败')
        throw error
    }
}

document.addEventListener('DOMContentLoaded', async function () {
    if (window.lucide) {
        window.lucide.createIcons()
    }

    const sidebar = document.getElementById('sidebar')
    const toggleSidebarBtn = document.getElementById('toggleSidebarBtn')
    if (toggleSidebarBtn && sidebar) {
        toggleSidebarBtn.addEventListener('click', function () {
            sidebar.classList.toggle('w-64')
            sidebar.classList.toggle('w-0')
            sidebar.classList.toggle('hidden')
        })
    }

    const userButton = document.querySelector('button.flex.items-center.gap-2')
    const dropdownMenu = document.querySelector('.absolute.right-0.mt-2.w-48')
    if (userButton && dropdownMenu) {
        userButton.addEventListener('click', function () {
            dropdownMenu.classList.toggle('hidden')
        })
        document.addEventListener('click', function (event) {
            if (!userButton.contains(event.target) && !dropdownMenu.contains(event.target)) {
                dropdownMenu.classList.add('hidden')
            }
        })
    }

    setDateTime()
    setInterval(setDateTime, 1000)

    try {
        currentUser = await fetchJson('/api/me')
        canDeleteRedcards = !!(currentUser.permissions && currentUser.permissions.redcards && currentUser.permissions.redcards.includes('delete'))
        await ensureRedcardTypesLoaded()
        await ensureRedcardFilterMachineTypes()
        await loadStats()
        await loadTable()
    } catch (e) {
        alert(e.message || '加载失败')
    }

    const scopeToggle = document.getElementById('statScopeToggle')
    if (scopeToggle) {
        scopeToggle.addEventListener('click', async function () {
            statsMode = statsMode === 'mine' ? 'all' : 'mine'
            await loadStats()
        })
    }

    const openLocationPickerBtn = document.getElementById('openLocationPickerBtn')
    if (openLocationPickerBtn) {
        openLocationPickerBtn.addEventListener('click', openLocationPicker)
    }
    
    const closeLocationPickerBtn = document.getElementById('closeLocationPickerBtn')
    if (closeLocationPickerBtn) {
        closeLocationPickerBtn.addEventListener('click', () => closeModal('locationPickerModal'))
    }
    
    const redcardStatus = document.getElementById('redcardStatus')
    if (redcardStatus) {
        redcardStatus.addEventListener('change', updateProcessFieldsVisibility)
    }
    
    const rcMachineTypeSelect = document.getElementById('rcMachineTypeSelect')
    if (rcMachineTypeSelect) {
        rcMachineTypeSelect.addEventListener('change', async function () {
            await loadRcMachines(this.value)
        })
    }
    
    const rcMachineSelect = document.getElementById('rcMachineSelect')
    if (rcMachineSelect) {
        rcMachineSelect.addEventListener('change', async function () {
            await loadRcMachineTree(this.value)
        })
    }
    
    const rcMachineSearch = document.getElementById('rcMachineSearch')
    if (rcMachineSearch) {
        rcMachineSearch.addEventListener('input', function () {
            if (rcSearchTimer) {
                clearTimeout(rcSearchTimer)
            }
            rcSearchTimer = setTimeout(renderRcMachineTree, 250)
        })
    }

    const filterPoolBtn = document.getElementById('filterPoolBtn')
    const filterTaskBtn = document.getElementById('filterTaskBtn')
    const filterMineBtn = document.getElementById('filterMineBtn')
    const filterHandledBtn = document.getElementById('filterHandledBtn')

    function updateFilterButtons(activeBtnId) {
        [filterPoolBtn, filterTaskBtn, filterMineBtn, filterHandledBtn].forEach(btn => {
            if (!btn) return
            if (btn.id === activeBtnId) {
                btn.classList.remove('bg-white', 'hover:bg-slate-50')
                btn.classList.add('bg-slate-200', 'font-medium')
            } else {
                btn.classList.add('bg-white', 'hover:bg-slate-50')
                btn.classList.remove('bg-slate-200', 'font-medium')
            }
        })
    }

    if (filterPoolBtn) {
        filterPoolBtn.addEventListener('click', async function () {
            redcardScope = 'pool'
            statsMode = 'all'
            updateFilterButtons('filterPoolBtn')
            await loadStats()
            await loadTable()
        })
    }
    if (filterTaskBtn) {
        filterTaskBtn.addEventListener('click', async function () {
            redcardScope = 'my_tasks'
            statsMode = 'tasks'
            updateFilterButtons('filterTaskBtn')
            await loadStats()
            await loadTable()
        })
    }
    if (filterMineBtn) {
        filterMineBtn.addEventListener('click', async function () {
            redcardScope = 'my_all'
            statsMode = 'mine'
            updateFilterButtons('filterMineBtn')
            await loadStats()
            await loadTable()
        })
    }
    if (filterHandledBtn) {
        filterHandledBtn.addEventListener('click', async function () {
            redcardScope = 'my_handled'
            updateFilterButtons('filterHandledBtn')
            await loadTable()
        })
    }
    const filterMachineTypeSelect = document.getElementById('filterMachineTypeSelect')
    if (filterMachineTypeSelect) {
        filterMachineTypeSelect.addEventListener('change', async function () {
            await loadRedcardFilterMachines(this.value)
        })
    }
    
    const filterMachineSelect = document.getElementById('filterMachineSelect')
    if (filterMachineSelect) {
        filterMachineSelect.addEventListener('change', async function () {
            await loadTable()
        })
    }
    
    const typeSelect = document.getElementById('filterRedcardTypeSelect')
    if (typeSelect) {
        typeSelect.addEventListener('change', async function () {
            await loadTable()
        })
    }
    
    const clearRedcardFilterBtn = document.getElementById('clearRedcardFilterBtn')
    if (clearRedcardFilterBtn) {
        clearRedcardFilterBtn.addEventListener('click', async function () {
            const filterMachineTypeSelectLocal = document.getElementById('filterMachineTypeSelect')
            const filterMachineSelectLocal = document.getElementById('filterMachineSelect')
            if (filterMachineTypeSelectLocal) {
                filterMachineTypeSelectLocal.value = ''
            }
            if (filterMachineSelectLocal) {
                filterMachineSelectLocal.innerHTML = '<option value="">全部机器ID</option>'
                filterMachineSelectLocal.disabled = true
            }
            redcardFilterMachinesLoadedForType = null
            if (typeSelect) typeSelect.value = ''
            const statusIds = ['filterStatusUnprocessed', 'filterStatusInProgress', 'filterStatusCompleted', 'filterStatusVerifiedClosed']
            statusIds.forEach(id => {
                const el = document.getElementById(id)
                if (el) el.checked = true
            })
            await loadTable()
        })
    }

    ;['filterStatusUnprocessed', 'filterStatusInProgress', 'filterStatusCompleted', 'filterStatusVerifiedClosed'].forEach(id => {
        const el = document.getElementById(id)
        if (el) {
            el.addEventListener('change', async () => {
                await loadTable()
            })
        }
    })

    const createBtn = document.getElementById('createRedcardBtn')
    if (createBtn) {
        createBtn.addEventListener('click', async function () {
            await resetModalForCreate()
            const types = await ensureRedcardTypesLoaded()
            const typeSelect = document.getElementById('redcardType')
            if (typeSelect && !typeSelect.value && types && types.length) {
                typeSelect.value = types[0].name
            }
            openModal('redcardModal')
        })
    }

    const closeRedcardModalBtn = document.getElementById('closeRedcardModalBtn')
    if (closeRedcardModalBtn) {
        closeRedcardModalBtn.addEventListener('click', () => closeModal('redcardModal'))
    }

    const submitBtn = document.getElementById('submitBtn')
    if (submitBtn) {
        submitBtn.addEventListener('click', async function () {
            try {
                await createOrUpdate()
                closeModal('redcardModal')
                redcardScope = 'pool'
                await loadStats()
                await loadTable()
            } catch (error) {
                // 错误已经在 createOrUpdate 中处理了，只需要阻止表单关闭
            }
        })
    }

    const saveChangesBtn = document.getElementById('saveChangesBtn')
    if (saveChangesBtn) {
        saveChangesBtn.addEventListener('click', async function () {
            try {
                await saveChanges()
                closeModal('redcardModal')
                await loadTable()
            } catch (error) {
                // 错误已经在 saveChanges 中处理了，只需要阻止表单关闭
            }
        })
    }

    const updateStatusBtn = document.getElementById('updateStatusBtn')
    if (updateStatusBtn) {
        updateStatusBtn.addEventListener('click', async function () {
            try {
                await updateStatus()
                closeModal('redcardModal')
                await loadStats()
                await loadTable()
            } catch (error) {
                // 错误已经在 updateStatus 中处理了，只需要阻止表单关闭
            }
        })
    }

    const verifyCloseBtn = document.getElementById('verifyCloseBtn')
    if (verifyCloseBtn) {
        verifyCloseBtn.addEventListener('click', async function () {
            try {
                await verifyClose()
                closeModal('redcardModal')
                await loadStats()
                await loadTable()
            } catch (error) {
                // 错误已经在 verifyClose 中处理了，只需要阻止表单关闭
            }
        })
    }
})
