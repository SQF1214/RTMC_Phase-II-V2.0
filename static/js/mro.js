let materialTypes = []

function escapeHtml(value) {
    const text = value == null ? '' : String(value)
    return text
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;')
}

function showTab(tabId) {
    document.querySelectorAll('#mroTabs button').forEach(btn => {
        const active = btn.getAttribute('data-tab') === tabId
        btn.classList.toggle('border-goodyear-blue', active)
        btn.classList.toggle('text-goodyear-blue', active)
        btn.classList.toggle('border-transparent', !active)
    })
    document.getElementById('materials-content').classList.toggle('hidden', tabId !== 'materials')
    document.getElementById('material-types-content').classList.toggle('hidden', tabId !== 'material-types')
}

function openModal(modalId) {
    document.getElementById(modalId).classList.remove('hidden')
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.add('hidden')
}

async function fetchJson(url, options) {
    const resp = await fetch(url, options)
    const data = await resp.json().catch(() => ({}))
    if (!resp.ok) {
        throw new Error(data.error || '请求失败')
    }
    return data
}

async function loadMaterialTypes() {
    materialTypes = await fetchJson('/api/material-types')
    const filter = document.getElementById('materialTypeFilter')
    const select = document.getElementById('materialTypeSelect')

    filter.innerHTML = '<option value=\"\">全部种类</option>'
    select.innerHTML = ''

    materialTypes.forEach(t => {
        const opt1 = document.createElement('option')
        opt1.value = t.id
        opt1.textContent = t.material_type
        filter.appendChild(opt1)

        const opt2 = document.createElement('option')
        opt2.value = t.id
        opt2.textContent = t.material_type
        select.appendChild(opt2)
    })

    const tbody = document.getElementById('materialTypesTableBody')
    tbody.innerHTML = ''
    materialTypes.forEach(t => {
        const tr = document.createElement('tr')
        tr.innerHTML = `
            <td class=\"px-6 py-4 whitespace-nowrap\">${escapeHtml(t.material_type)}</td>
            <td class=\"px-6 py-4 whitespace-nowrap text-sm font-medium text-right\">
                <button class=\"text-blue-600 hover:text-blue-900 mr-3 edit-material-type\" data-id=\"${t.id}\">编辑</button>
                <button class=\"text-red-600 hover:text-red-900 delete-material-type\" data-id=\"${t.id}\">删除</button>
            </td>
        `
        tbody.appendChild(tr)
    })

    document.querySelectorAll('.edit-material-type').forEach(btn => {
        btn.addEventListener('click', () => openMaterialTypeModal(btn.getAttribute('data-id')))
    })
    document.querySelectorAll('.delete-material-type').forEach(btn => {
        btn.addEventListener('click', () => deleteMaterialType(btn.getAttribute('data-id')))
    })
}

async function loadMaterials() {
    const q = document.getElementById('materialSearch').value.trim()
    const typeId = document.getElementById('materialTypeFilter').value
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (typeId) params.set('material_type_id', typeId)
    const list = await fetchJson(`/api/materials?${params.toString()}`)

    const tbody = document.getElementById('materialsTableBody')
    tbody.innerHTML = ''
    list.forEach(m => {
        const tr = document.createElement('tr')
        tr.innerHTML = `
            <td class=\"px-6 py-4 whitespace-nowrap\">${escapeHtml(m.material_number)}</td>
            <td class=\"px-6 py-4\">${escapeHtml(m.material_description)}</td>
            <td class=\"px-6 py-4 whitespace-nowrap\">${escapeHtml(m.material_type || '')}</td>
            <td class=\"px-6 py-4 whitespace-nowrap text-sm font-medium text-right\">
                <button class=\"text-blue-600 hover:text-blue-900 mr-3 edit-material\" data-id=\"${m.id}\">编辑</button>
                <button class=\"text-red-600 hover:text-red-900 delete-material\" data-id=\"${m.id}\">删除</button>
            </td>
        `
        tbody.appendChild(tr)
    })

    document.querySelectorAll('.edit-material').forEach(btn => {
        btn.addEventListener('click', () => openMaterialModal(btn.getAttribute('data-id')))
    })
    document.querySelectorAll('.delete-material').forEach(btn => {
        btn.addEventListener('click', () => deleteMaterial(btn.getAttribute('data-id')))
    })
}

async function openMaterialTypeModal(id) {
    document.getElementById('materialTypeId').value = id || ''
    document.getElementById('materialTypeModalTitle').textContent = id ? '编辑物料种类' : '添加物料种类'
    document.getElementById('materialTypeName').value = ''
    if (id) {
        const data = await fetchJson(`/api/material-types/${id}`)
        document.getElementById('materialTypeName').value = data.material_type || ''
    }
    openModal('materialTypeModal')
}

async function deleteMaterialType(id) {
    if (!confirm('确定要删除该物料种类吗？')) return
    await fetchJson(`/api/material-types/${id}`, { method: 'DELETE' })
    await loadMaterialTypes()
    await loadMaterials()
}

async function openMaterialModal(id) {
    document.getElementById('materialId').value = id || ''
    document.getElementById('materialModalTitle').textContent = id ? '编辑物料' : '添加物料'
    document.getElementById('materialDescription').value = ''
    document.getElementById('materialNumber').value = ''
    await loadMaterialTypes()

    if (id) {
        const data = await fetchJson(`/api/materials/${id}`)
        document.getElementById('materialDescription').value = data.material_description || ''
        document.getElementById('materialTypeSelect').value = data.material_type_id
        document.getElementById('materialNumber').value = data.material_number || ''
    }

    openModal('materialModal')
}

async function deleteMaterial(id) {
    if (!confirm('确定要删除该物料吗？')) return
    await fetchJson(`/api/materials/${id}`, { method: 'DELETE' })
    await loadMaterials()
}

document.addEventListener('DOMContentLoaded', async function() {
    if (window.lucide) {
        window.lucide.createIcons()
    }

    const toggleSidebarBtn = document.getElementById('toggleSidebarBtn')
    if (toggleSidebarBtn) {
        toggleSidebarBtn.addEventListener('click', function() {
            const sidebar = document.getElementById('sidebar')
            if (sidebar) {
                sidebar.classList.toggle('w-64')
                sidebar.classList.toggle('w-0')
                sidebar.classList.toggle('hidden')
            }
        })
    }

    const userButton = document.querySelector('button.flex.items-center.gap-2')
    const dropdownMenu = document.querySelector('.absolute.right-0.mt-2.w-48')
    if (userButton && dropdownMenu) {
        userButton.addEventListener('click', function() {
            dropdownMenu.classList.toggle('hidden')
        })
        document.addEventListener('click', function(event) {
            if (!userButton.contains(event.target) && !dropdownMenu.contains(event.target)) {
                dropdownMenu.classList.add('hidden')
            }
        })
    }

    function updateDateTime() {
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
    updateDateTime()
    setInterval(updateDateTime, 1000)

    document.querySelectorAll('#mroTabs button').forEach(btn => {
        btn.addEventListener('click', () => showTab(btn.getAttribute('data-tab')))
    })

    document.getElementById('addMaterialTypeBtn').addEventListener('click', () => openMaterialTypeModal(null))
    document.getElementById('closeMaterialTypeModalBtn').addEventListener('click', () => closeModal('materialTypeModal'))
    document.getElementById('cancelMaterialTypeBtn').addEventListener('click', () => closeModal('materialTypeModal'))
    document.getElementById('materialTypeForm').addEventListener('submit', async function(e) {
        e.preventDefault()
        const id = document.getElementById('materialTypeId').value
        const payload = { material_type: document.getElementById('materialTypeName').value }
        const url = id ? `/api/material-types/${id}` : '/api/material-types'
        const method = id ? 'PUT' : 'POST'
        await fetchJson(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        closeModal('materialTypeModal')
        await loadMaterialTypes()
        await loadMaterials()
    })

    document.getElementById('addMaterialBtn').addEventListener('click', () => openMaterialModal(null))
    document.getElementById('closeMaterialModalBtn').addEventListener('click', () => closeModal('materialModal'))
    document.getElementById('cancelMaterialBtn').addEventListener('click', () => closeModal('materialModal'))
    document.getElementById('materialForm').addEventListener('submit', async function(e) {
        e.preventDefault()
        const id = document.getElementById('materialId').value
        const payload = {
            material_description: document.getElementById('materialDescription').value,
            material_type_id: parseInt(document.getElementById('materialTypeSelect').value),
            material_number: document.getElementById('materialNumber').value
        }
        const url = id ? `/api/materials/${id}` : '/api/materials'
        const method = id ? 'PUT' : 'POST'
        await fetchJson(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        closeModal('materialModal')
        await loadMaterials()
    })

    document.getElementById('materialSearchBtn').addEventListener('click', loadMaterials)

    await loadMaterialTypes()
    await loadMaterials()
})
