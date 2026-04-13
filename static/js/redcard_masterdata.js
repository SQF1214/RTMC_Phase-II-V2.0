async function fetchJson(url, options) {
    const resp = await fetch(url, options)
    const data = await resp.json().catch(() => ({}))
    if (!resp.ok) {
        throw new Error(data.error || '请求失败')
    }
    return data
}

function openModal(modalId) {
    document.getElementById(modalId).classList.remove('hidden')
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.add('hidden')
}

function escapeHtml(value) {
    const text = value == null ? '' : String(value)
    return text
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;')
}

let cachedTypes = null
let cachedJobTitles = null
let cachedMachineTypes = null
let cachedHpts = null

function setActiveTab(tab) {
    const typesBtn = document.getElementById('tabRedcardTypesBtn')
    const dutyBtn = document.getElementById('tabTypeDutyBtn')
    const hptMachineTypeBtn = document.getElementById('tabHptMachineTypeBtn')
    const typesPanel = document.getElementById('tabRedcardTypesPanel')
    const dutyPanel = document.getElementById('tabTypeDutyPanel')
    const hptMachineTypePanel = document.getElementById('tabHptMachineTypePanel')

    const isTypes = tab === 'types'
    const isDuty = tab === 'duty'
    const isHptMachineType = tab === 'hpt_machine_type'

    typesPanel.classList.toggle('hidden', !isTypes)
    dutyPanel.classList.toggle('hidden', !isDuty)
    hptMachineTypePanel.classList.toggle('hidden', !isHptMachineType)

    typesBtn.classList.toggle('border-goodyear-blue', isTypes)
    typesBtn.classList.toggle('text-goodyear-blue', isTypes)
    typesBtn.classList.toggle('border-transparent', !isTypes)
    typesBtn.classList.toggle('text-slate-600', !isTypes)

    dutyBtn.classList.toggle('border-goodyear-blue', isDuty)
    dutyBtn.classList.toggle('text-goodyear-blue', isDuty)
    dutyBtn.classList.toggle('border-transparent', !isDuty)
    dutyBtn.classList.toggle('text-slate-600', !isDuty)

    hptMachineTypeBtn.classList.toggle('border-goodyear-blue', isHptMachineType)
    hptMachineTypeBtn.classList.toggle('text-goodyear-blue', isHptMachineType)
    hptMachineTypeBtn.classList.toggle('border-transparent', !isHptMachineType)
    hptMachineTypeBtn.classList.toggle('text-slate-600', !isHptMachineType)
}

async function loadRedcardTypes() {
    const tbody = document.getElementById('redcardTypeTableBody')
    const types = await fetchJson('/api/redcard-types?all=1')
    cachedTypes = types
    tbody.innerHTML = ''
    if (!types.length) {
        const tr = document.createElement('tr')
        tr.innerHTML = `<td class="px-6 py-4 text-sm text-slate-500" colspan="4">暂无数据</td>`
        tbody.appendChild(tr)
        return
    }
    types.forEach(t => {
        const tr = document.createElement('tr')
        tr.innerHTML = `
            <td class="px-6 py-4 whitespace-nowrap text-sm text-slate-900">${escapeHtml(t.name)}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-slate-700">${escapeHtml(t.sort_order)}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-slate-700">${t.is_active ? '是' : '否'}</td>
            <td class="px-6 py-4 whitespace-nowrap text-right text-sm">
                <button class="edit-redcard-type text-goodyear-blue hover:underline mr-3" data-id="${t.id}">编辑</button>
                <button class="delete-redcard-type text-red-600 hover:underline" data-id="${t.id}">删除</button>
            </td>
        `
        tbody.appendChild(tr)
    })

    tbody.querySelectorAll('.edit-redcard-type').forEach(btn => {
        btn.addEventListener('click', () => openEditModal(btn.getAttribute('data-id')))
    })
    tbody.querySelectorAll('.delete-redcard-type').forEach(btn => {
        btn.addEventListener('click', () => deleteType(btn.getAttribute('data-id')))
    })
}

function resetFormForCreate() {
    document.getElementById('redcardTypeModalTitle').textContent = '新增红卡类型'
    document.getElementById('redcardTypeId').value = ''
    document.getElementById('redcardTypeName').value = ''
    document.getElementById('redcardTypeSortOrder').value = '0'
    document.getElementById('redcardTypeIsActive').checked = true
}

async function openEditModal(id) {
    const item = await fetchJson(`/api/redcard-types/${encodeURIComponent(id)}`)
    document.getElementById('redcardTypeModalTitle').textContent = '编辑红卡类型'
    document.getElementById('redcardTypeId').value = item.id
    document.getElementById('redcardTypeName').value = item.name || ''
    document.getElementById('redcardTypeSortOrder').value = String(item.sort_order ?? 0)
    document.getElementById('redcardTypeIsActive').checked = !!item.is_active
    openModal('redcardTypeModal')
}

async function saveType() {
    const id = (document.getElementById('redcardTypeId').value || '').trim()
    const payload = {
        name: (document.getElementById('redcardTypeName').value || '').trim(),
        sort_order: parseInt(document.getElementById('redcardTypeSortOrder').value, 10) || 0,
        is_active: document.getElementById('redcardTypeIsActive').checked
    }
    if (!payload.name) {
        alert('名称不能为空')
        return
    }
    if (!id) {
        await fetchJson('/api/redcard-types', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        })
    } else {
        await fetchJson(`/api/redcard-types/${encodeURIComponent(id)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        })
    }
    closeModal('redcardTypeModal')
    await loadRedcardTypes()
}

async function deleteType(id) {
    if (!confirm('确认删除该红卡类型？')) return
    await fetchJson(`/api/redcard-types/${encodeURIComponent(id)}`, { method: 'DELETE' })
    await loadRedcardTypes()
}

async function ensureTypesLoaded() {
    if (!cachedTypes) {
        cachedTypes = await fetchJson('/api/redcard-types?all=1')
    }
    return cachedTypes
}

async function ensureJobTitlesLoaded() {
    if (!cachedJobTitles) {
        cachedJobTitles = await fetchJson('/api/job-titles')
    }
    return cachedJobTitles
}

async function ensureMachineTypesLoaded() {
    if (!cachedMachineTypes) {
        cachedMachineTypes = await fetchJson('/api/machine-types')
    }
    return cachedMachineTypes
}

async function ensureHptsLoaded() {
    if (!cachedHpts) {
        cachedHpts = await fetchJson('/api/hpts')
    }
    return cachedHpts
}

async function loadTypeDutyMappings() {
    const tbody = document.getElementById('typeDutyTableBody')
    const list = await fetchJson('/api/redcard-type-job-titles')
    tbody.innerHTML = ''
    if (!list.length) {
        const tr = document.createElement('tr')
        tr.innerHTML = `<td class="px-6 py-4 text-sm text-slate-500" colspan="3">暂无数据</td>`
        tbody.appendChild(tr)
        return
    }
    list.forEach(item => {
        const tr = document.createElement('tr')
        tr.innerHTML = `
            <td class="px-6 py-4 whitespace-nowrap text-sm text-slate-900">${escapeHtml(item.red_card_type_name)}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-slate-700">${escapeHtml(item.job_title_name)}</td>
            <td class="px-6 py-4 whitespace-nowrap text-right text-sm">
                <button class="delete-type-duty text-red-600 hover:underline" data-id="${item.id}">删除</button>
            </td>
        `
        tbody.appendChild(tr)
    })
    tbody.querySelectorAll('.delete-type-duty').forEach(btn => {
        btn.addEventListener('click', () => deleteTypeDuty(btn.getAttribute('data-id')))
    })
}

async function openTypeDutyModal() {
    const typeSelect = document.getElementById('typeDutyRedcardTypeSelect')
    const jobSelect = document.getElementById('typeDutyJobTitleSelect')
    const types = await ensureTypesLoaded()
    const jobs = await ensureJobTitlesLoaded()

    typeSelect.innerHTML = ''
    ;(types || []).forEach(t => {
        const opt = document.createElement('option')
        opt.value = String(t.id)
        opt.textContent = t.name
        typeSelect.appendChild(opt)
    })

    jobSelect.innerHTML = ''
    ;(jobs || []).forEach(j => {
        const opt = document.createElement('option')
        opt.value = String(j.id)
        opt.textContent = j.title
        jobSelect.appendChild(opt)
    })

    openModal('typeDutyModal')
}

async function saveTypeDuty() {
    const red_card_type_id = document.getElementById('typeDutyRedcardTypeSelect').value
    const job_title_id = document.getElementById('typeDutyJobTitleSelect').value
    await fetchJson('/api/redcard-type-job-titles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ red_card_type_id, job_title_id })
    })
    closeModal('typeDutyModal')
    await loadTypeDutyMappings()
}

async function deleteTypeDuty(id) {
    if (!confirm('确认删除该组合？')) return
    await fetchJson(`/api/redcard-type-job-titles/${encodeURIComponent(id)}`, { method: 'DELETE' })
    await loadTypeDutyMappings()
}

async function loadHptMachineTypeMappings() {
    const tbody = document.getElementById('hptMachineTypeTableBody')
    const list = await fetchJson('/api/hpt-machine-types')
    tbody.innerHTML = ''
    if (!list.length) {
        const tr = document.createElement('tr')
        tr.innerHTML = `<td class="px-6 py-4 text-sm text-slate-500" colspan="3">暂无数据</td>`
        tbody.appendChild(tr)
        return
    }
    list.forEach(item => {
        const tr = document.createElement('tr')
        tr.innerHTML = `
            <td class="px-6 py-4 whitespace-nowrap text-sm text-slate-900">${escapeHtml(item.hpt_name)}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-slate-700">${escapeHtml(item.machine_type_name)}</td>
            <td class="px-6 py-4 whitespace-nowrap text-right text-sm">
                <button class="delete-hpt-machine-type text-red-600 hover:underline" data-id="${item.id}">删除</button>
            </td>
        `
        tbody.appendChild(tr)
    })
    tbody.querySelectorAll('.delete-hpt-machine-type').forEach(btn => {
        btn.addEventListener('click', () => deleteHptMachineType(btn.getAttribute('data-id')))
    })
}

async function openHptMachineTypeModal() {
    const hptSelect = document.getElementById('hptMachineTypeHptSelect')
    const machineTypeSelect = document.getElementById('hptMachineTypeMachineTypeSelect')
    const hpts = await ensureHptsLoaded()
    const machineTypes = await ensureMachineTypesLoaded()

    hptSelect.innerHTML = ''
    ;(hpts || []).forEach(h => {
        const opt = document.createElement('option')
        opt.value = String(h.id)
        opt.textContent = h.name
        hptSelect.appendChild(opt)
    })

    machineTypeSelect.innerHTML = ''
    ;(machineTypes || []).forEach(mt => {
        const opt = document.createElement('option')
        opt.value = String(mt.id)
        opt.textContent = mt.name
        machineTypeSelect.appendChild(opt)
    })

    openModal('hptMachineTypeModal')
}

async function saveHptMachineType() {
    const hpt_id = document.getElementById('hptMachineTypeHptSelect').value
    const machine_type_id = document.getElementById('hptMachineTypeMachineTypeSelect').value
    await fetchJson('/api/hpt-machine-types', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hpt_id, machine_type_id })
    })
    closeModal('hptMachineTypeModal')
    await loadHptMachineTypeMappings()
}

async function deleteHptMachineType(id) {
    if (!confirm('确认删除该组合？')) return
    await fetchJson(`/api/hpt-machine-types/${encodeURIComponent(id)}`, { method: 'DELETE' })
    await loadHptMachineTypeMappings()
}

document.addEventListener('DOMContentLoaded', async () => {
    const tabTypesBtn = document.getElementById('tabRedcardTypesBtn')
    const tabDutyBtn = document.getElementById('tabTypeDutyBtn')
    const tabHptMachineTypeBtn = document.getElementById('tabHptMachineTypeBtn')
    tabTypesBtn.addEventListener('click', async () => {
        setActiveTab('types')
        try {
            await loadRedcardTypes()
        } catch (e) {
            alert(e.message || '加载失败')
        }
    })
    tabDutyBtn.addEventListener('click', async () => {
        setActiveTab('duty')
        try {
            await loadTypeDutyMappings()
        } catch (e) {
            alert(e.message || '加载失败')
        }
    })
    tabHptMachineTypeBtn.addEventListener('click', async () => {
        setActiveTab('hpt_machine_type')
        try {
            await loadHptMachineTypeMappings()
        } catch (e) {
            alert(e.message || '加载失败')
        }
    })

    document.getElementById('createRedcardTypeBtn').addEventListener('click', () => {
        resetFormForCreate()
        openModal('redcardTypeModal')
    })
    document.getElementById('closeRedcardTypeModalBtn').addEventListener('click', () => closeModal('redcardTypeModal'))
    document.getElementById('cancelRedcardTypeBtn').addEventListener('click', () => closeModal('redcardTypeModal'))
    document.getElementById('saveRedcardTypeBtn').addEventListener('click', async () => {
        try {
            await saveType()
        } catch (e) {
            alert(e.message || '保存失败')
        }
    })

    document.getElementById('createTypeDutyBtn').addEventListener('click', async () => {
        try {
            await openTypeDutyModal()
        } catch (e) {
            alert(e.message || '加载失败')
        }
    })
    document.getElementById('closeTypeDutyModalBtn').addEventListener('click', () => closeModal('typeDutyModal'))
    document.getElementById('cancelTypeDutyBtn').addEventListener('click', () => closeModal('typeDutyModal'))
    document.getElementById('saveTypeDutyBtn').addEventListener('click', async () => {
        try {
            await saveTypeDuty()
        } catch (e) {
            alert(e.message || '保存失败')
        }
    })

    document.getElementById('createHptMachineTypeBtn').addEventListener('click', async () => {
        try {
            await openHptMachineTypeModal()
        } catch (e) {
            alert(e.message || '加载失败')
        }
    })
    document.getElementById('closeHptMachineTypeModalBtn').addEventListener('click', () => closeModal('hptMachineTypeModal'))
    document.getElementById('cancelHptMachineTypeBtn').addEventListener('click', () => closeModal('hptMachineTypeModal'))
    document.getElementById('saveHptMachineTypeBtn').addEventListener('click', async () => {
        try {
            await saveHptMachineType()
        } catch (e) {
            alert(e.message || '保存失败')
        }
    })

    try {
        setActiveTab('types')
        await loadRedcardTypes()
    } catch (e) {
        alert(e.message || '加载失败')
    }
})
