﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿// 全局变量
        let masterDataTree = [];
        let selectedNode = null;
        let treeDisplayMode = localStorage.getItem('mdm_tree_display_mode') || 'both';

        function escapeHtml(value) {
            const text = value == null ? '' : String(value);
            return text
                .replaceAll('&', '&amp;')
                .replaceAll('<', '&lt;')
                .replaceAll('>', '&gt;')
                .replaceAll('"', '&quot;')
                .replaceAll("'", '&#39;');
        }

        function normalizeText(value) {
            if (value == null) {
                return '';
            }
            return String(value).trim();
        }

        function getNodeDisplayText(node) {
            const code = normalizeText(node.code);
            const name = normalizeText(node.name);
            const description = normalizeText(node.description);

            if (treeDisplayMode === 'code') {
                return code || name;
            }

            if (treeDisplayMode === 'name_desc') {
                if (node.type === 'machine') {
                    return name || description || code;
                }
                return description || name || code;
            }

            const primary = code || name;
            const secondary = node.type === 'machine' ? (name || description) : (description || name);

            if (!secondary || secondary === primary) {
                return primary;
            }
            return `${primary}-${secondary}`;
        }

        function findNodeByIdType(nodes, id, type) {
            const idText = String(id);
            for (const n of nodes || []) {
                if (String(n.id) === idText && n.type === type) {
                    return n;
                }
                const found = findNodeByIdType(n.children || [], id, type);
                if (found) {
                    return found;
                }
            }
            return null;
        }

        function expandNodeRecursively(node, level, parentDiv) {
            if (!node || !parentDiv || !node.children || node.children.length === 0) {
                return;
            }

            const expandBtn = parentDiv.querySelector('.expand-icon');
            if (expandBtn) {
                expandBtn.classList.add('expanded');
            }

            let childrenContainer = parentDiv.nextElementSibling;
            if (!(childrenContainer && childrenContainer.classList && childrenContainer.classList.contains('children-container'))) {
                childrenContainer = document.createElement('div');
                childrenContainer.className = 'children-container';

                node.children.forEach((child, index) => {
                    const childElement = createTreeNode(child, level + 1, index);
                    childrenContainer.appendChild(childElement);
                });

                parentDiv.parentNode.insertBefore(childrenContainer, parentDiv.nextSibling);
            }

            const childNodeDivs = Array.from(childrenContainer.children).filter(el => el.classList && el.classList.contains('tree-node'));
            node.children.forEach((child, index) => {
                const childDiv = childNodeDivs[index];
                if (childDiv) {
                    expandNodeRecursively(child, level + 1, childDiv);
                }
            });
        }

        let bomEquipmentId = null;

        function renderBomList(items) {
            const container = document.getElementById('bomList');
            if (!container) {
                return;
            }
            if (!items || items.length === 0) {
                container.innerHTML = `
                    <div class="text-sm text-slate-500 bg-slate-50 border border-slate-200 rounded-md p-4">
                        暂无物料
                    </div>
                `;
                return;
            }
            container.innerHTML = items.map(m => `
                <div class="flex items-center justify-between p-3 bg-slate-50 rounded-md">
                    <div class="min-w-0">
                        <div class="font-medium text-slate-900 truncate">${escapeHtml(m.material_number)} - ${escapeHtml(m.material_description)}</div>
                        <div class="text-xs text-slate-500 mt-1">${escapeHtml(m.material_type || '')}</div>
                    </div>
                    <button class="text-red-600 hover:text-red-900 text-sm remove-bom-material" data-material-id="${m.id}">
                        移除
                    </button>
                </div>
            `).join('');

            container.querySelectorAll('.remove-bom-material').forEach(btn => {
                btn.addEventListener('click', async function() {
                    const materialId = this.getAttribute('data-material-id');
                    if (!bomEquipmentId) {
                        return;
                    }
                    if (!confirm('确定要从该设备BOM移除此物料吗？')) {
                        return;
                    }
                    await fetch(`/api/equipments/${bomEquipmentId}/bom/${materialId}`, { method: 'DELETE' });
                    await loadEquipmentBom(bomEquipmentId);
                    loadMasterDataTree();
                });
            });
        }

        async function loadEquipmentBom(equipmentId) {
            const resp = await fetch(`/api/equipments/${equipmentId}/bom`);
            const data = await resp.json().catch(() => []);
            if (!resp.ok) {
                renderBomList([]);
                return;
            }
            renderBomList(data);
        }

        async function openBomModal() {
            if (!bomEquipmentId) {
                return;
            }
            await setupBomModalData();
            openModal('bomModal');
        }

        function setupEquipmentBom(equipmentId) {
            bomEquipmentId = equipmentId;
            loadEquipmentBom(equipmentId);

            const openBtn = document.getElementById('addBomMaterialBtn');
            if (openBtn) {
                openBtn.addEventListener('click', openBomModal);
            }
        }

        let bomSearchTimer = null;

        async function setupBomModalData() {
            const typeSelect = document.getElementById('bomTypeFilter');
            if (typeSelect) {
                const resp = await fetch('/api/material-types');
                const types = await resp.json().catch(() => []);
                const current = typeSelect.value;
                typeSelect.innerHTML = '<option value=\"\">全部</option>';
                types.forEach(t => {
                    const opt = document.createElement('option');
                    opt.value = t.id;
                    opt.textContent = t.material_type;
                    typeSelect.appendChild(opt);
                });
                typeSelect.value = current;
            }

            const selectedIdInput = document.getElementById('bomSelectedMaterialId');
            if (selectedIdInput) {
                selectedIdInput.value = '';
            }

            await searchBomMaterials();

            const searchBtn = document.getElementById('bomSearchBtn');
            if (searchBtn && !searchBtn.dataset.bound) {
                searchBtn.dataset.bound = '1';
                searchBtn.addEventListener('click', searchBomMaterials);
            }

            const qInput = document.getElementById('bomSearchInput');
            if (qInput && !qInput.dataset.bound) {
                qInput.dataset.bound = '1';
                qInput.addEventListener('input', function() {
                    if (bomSearchTimer) {
                        clearTimeout(bomSearchTimer);
                    }
                    bomSearchTimer = setTimeout(searchBomMaterials, 300);
                });
            }

            if (typeSelect && !typeSelect.dataset.bound) {
                typeSelect.dataset.bound = '1';
                typeSelect.addEventListener('change', searchBomMaterials);
            }
        }

        async function searchBomMaterials() {
            const results = document.getElementById('bomSearchResults');
            if (!results) {
                return;
            }

            const q = (document.getElementById('bomSearchInput')?.value || '').trim();
            const typeId = document.getElementById('bomTypeFilter')?.value || '';
            const params = new URLSearchParams();
            if (q) {
                params.set('q', q);
            }
            if (typeId) {
                params.set('material_type_id', typeId);
            }

            const resp = await fetch(`/api/materials?${params.toString()}`);
            const list = await resp.json().catch(() => []);

            if (!resp.ok) {
                results.innerHTML = `<div class="p-3 text-sm text-slate-500">加载失败</div>`;
                return;
            }

            if (!list || list.length === 0) {
                results.innerHTML = `<div class="p-3 text-sm text-slate-500">无匹配结果</div>`;
                return;
            }

            results.innerHTML = list.map(m => `
                <button type="button" class="w-full text-left p-3 hover:bg-slate-50 select-bom-material" data-id="${m.id}">
                    <div class="font-medium text-slate-900">${escapeHtml(m.material_number)} - ${escapeHtml(m.material_description)}</div>
                    <div class="text-xs text-slate-500 mt-1">${escapeHtml(m.material_type || '')}</div>
                </button>
            `).join('');

            results.querySelectorAll('.select-bom-material').forEach(btn => {
                btn.addEventListener('click', function() {
                    const id = this.getAttribute('data-id');
                    const selectedIdInput = document.getElementById('bomSelectedMaterialId');
                    if (selectedIdInput) {
                        selectedIdInput.value = id;
                    }
                    results.querySelectorAll('.select-bom-material').forEach(b => b.classList.remove('bg-slate-50'));
                    this.classList.add('bg-slate-50');
                });
            });
        }
        
        // 初始化
        document.addEventListener('DOMContentLoaded', function() {
            loadMasterDataTree();
            setupEventListeners();
            updateDateTime();
            setInterval(updateDateTime, 1000);
        });
        
        // 更新时间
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
            });
            document.getElementById('currentDateTime').textContent = formatter.format(new Date());
        }
        
        // 设置事件监听器
        function setupEventListeners() {
            // 侧边栏切换
            const toggleSidebarBtn = document.getElementById('toggleSidebarBtn');
            if (toggleSidebarBtn) {
                toggleSidebarBtn.addEventListener('click', function() {
                    const sidebar = document.getElementById('sidebar');
                    if (sidebar) {
                        sidebar.classList.toggle('w-64');
                        sidebar.classList.toggle('w-0');
                        sidebar.classList.toggle('hidden');
                    }
                });
            }
            
            // 用户下拉菜单
            const userButton = document.querySelector('button.flex.items-center.gap-2');
            const dropdownMenu = document.querySelector('.absolute.right-0.mt-2.w-48');
            if (userButton && dropdownMenu) {
                userButton.addEventListener('click', function() {
                    dropdownMenu.classList.toggle('hidden');
                });
                document.addEventListener('click', function(event) {
                    if (!userButton.contains(event.target) && !dropdownMenu.contains(event.target)) {
                        dropdownMenu.classList.add('hidden');
                    }
                });
            }
            
            // 模态框关闭按钮
            setupModalCloseButtons();
            
            // 表单提交
            setupFormSubmissions();
            
            // 添加按钮
            document.getElementById('addTypeBtn').addEventListener('click', function() {
                openTypeModal();
            });

            const treeDisplayModeSelect = document.getElementById('treeDisplayMode');
            if (treeDisplayModeSelect) {
                treeDisplayModeSelect.value = treeDisplayMode;
                treeDisplayModeSelect.addEventListener('change', function() {
                    treeDisplayMode = this.value;
                    localStorage.setItem('mdm_tree_display_mode', treeDisplayMode);
                    renderTree();
                    if (selectedNode) {
                        updateBreadcrumb(selectedNode);
                    }
                });
            }

            const expandToLeafBtn = document.getElementById('expandToLeafBtn');
            if (expandToLeafBtn) {
                expandToLeafBtn.addEventListener('click', function() {
                    if (!selectedNode) {
                        return;
                    }
                    const selector = `.tree-node[data-id="${selectedNode.id}"][data-type="${selectedNode.type}"]`;
                    const el = document.querySelector(selector);
                    if (!el) {
                        return;
                    }
                    expandNodeRecursively(selectedNode, 1, el);
                });
            }
        }
        
        // 设置模态框关闭按钮
        function setupModalCloseButtons() {
            const modals = ['typeModal', 'machineModal', 'componentModal', 'equipmentModal', 'bomModal'];
            modals.forEach(modalId => {
                const modal = document.getElementById(modalId);
                const closeBtn = document.getElementById('close' + modalId.charAt(0).toUpperCase() + modalId.slice(1) + 'Btn');
                const cancelBtn = document.getElementById('cancel' + modalId.charAt(0).toUpperCase() + modalId.slice(1).replace('Modal', '') + 'Btn');
                
                if (closeBtn) {
                    closeBtn.addEventListener('click', () => closeModal(modalId));
                }
                if (cancelBtn) {
                    cancelBtn.addEventListener('click', () => closeModal(modalId));
                }
                if (modal) {
                    modal.addEventListener('click', function(event) {
                        if (event.target === modal) {
                            closeModal(modalId);
                        }
                    });
                }
            });
        }
        
        // 关闭模态框
        function closeModal(modalId) {
            document.getElementById(modalId).classList.add('hidden');
        }
        
        // 打开模态框
        function openModal(modalId) {
            document.getElementById(modalId).classList.remove('hidden');
        }
        
        // 加载主数据树
        function loadMasterDataTree() {
            fetch('/api/masterdata/tree')
                .then(response => response.json())
                .then(data => {
                    const prevSelected = selectedNode ? { id: selectedNode.id, type: selectedNode.type } : null;
                    masterDataTree = data;
                    renderTree();
                    if (prevSelected) {
                        const newSelected = findNodeByIdType(masterDataTree, prevSelected.id, prevSelected.type);
                        if (newSelected) {
                            selectedNode = newSelected;
                            updateBreadcrumb(newSelected);
                            updateDetails(newSelected);
                        } else {
                            selectedNode = null;
                        }
                    }
                })
                .catch(error => console.error('Error loading master data tree:', error));
        }
        
        // 渲染树
        function renderTree() {
            const container = document.getElementById('treeContainer');
            container.innerHTML = '';
            
            masterDataTree.forEach((node, index) => {
                const nodeElement = createTreeNode(node, 1, index);
                container.appendChild(nodeElement);
            });

            if (selectedNode) {
                const selector = `.tree-node[data-id="${selectedNode.id}"][data-type="${selectedNode.type}"]`;
                const el = container.querySelector(selector);
                if (el) {
                    el.classList.add('selected');
                }
            }
        }
        
        // 创建树节点
        function createTreeNode(node, level, index) {
            const div = document.createElement('div');
            div.className = 'tree-node py-2 pr-3 rounded-md mb-1';
            div.style.paddingLeft = `${0.75 + Math.max(0, level - 1) * 1.25}rem`;
            div.setAttribute('data-id', node.id);
            div.setAttribute('data-type', node.type);
            
            const hasChildren = node.children && node.children.length > 0;
            const expandIcon = hasChildren ? 
                `<svg class="expand-icon w-4 h-4 inline-block mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path></svg>` : 
                `<span class="w-4 h-4 inline-block mr-1"></span>`;
            
            const icon = getNodeIcon(node.type);
            const displayText = escapeHtml(getNodeDisplayText(node));
            const bomCount = Number(node.bom_count || 0);
            const bomBadge = bomCount > 0
                ? `<span class="text-xs text-slate-600 bg-slate-100 border border-slate-200 rounded-full px-2 py-0.5">${bomCount}</span>`
                : '';
            
            div.innerHTML = `
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center min-w-0">
                        ${expandIcon}
                        ${icon}
                        <span class="text-sm font-medium truncate">${displayText}</span>
                    </div>
                    ${bomBadge}
                </div>
            `;
            
            // 点击事件
            div.addEventListener('click', function(e) {
                e.stopPropagation();
                selectNode(node, div);
            });

            div.addEventListener('dblclick', function(e) {
                e.stopPropagation();
                expandNodeRecursively(node, level, div);
            });
            
            // 展开/折叠事件
            if (hasChildren) {
                const expandBtn = div.querySelector('.expand-icon');
                expandBtn.addEventListener('click', function(e) {
                    e.stopPropagation();
                    toggleNode(this, node, level, div);
                });
            }
            
            return div;
        }
        
        // 获取节点图标
        function getNodeIcon(type) {
            const icons = {
                'machine_type': '<svg class="w-4 h-4 inline-block mr-1 text-goodyear-blue" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg>',
                'machine': '<svg class="w-4 h-4 inline-block mr-1 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>',
                'component': '<svg class="w-4 h-4 inline-block mr-1 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"></path></svg>',
                'equipment': '<svg class="w-4 h-4 inline-block mr-1 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path></svg>'
            };
            return icons[type] || '';
        }
        
        // 切换节点展开/折叠
        function toggleNode(expandBtn, node, level, parentDiv) {
            expandBtn.classList.toggle('expanded');
            
            // 检查是否已展开
            const nextSibling = parentDiv.nextElementSibling;
            if (nextSibling && nextSibling.classList.contains('children-container')) {
                nextSibling.remove();
                return;
            }
            
            // 展开子节点
            if (node.children && node.children.length > 0) {
                const childrenContainer = document.createElement('div');
                childrenContainer.className = 'children-container';
                
                node.children.forEach((child, index) => {
                    const childElement = createTreeNode(child, level + 1, index);
                    childrenContainer.appendChild(childElement);
                });
                
                parentDiv.parentNode.insertBefore(childrenContainer, parentDiv.nextSibling);
            }
        }
        
        // 选择节点
        function selectNode(node, element) {
            // 移除之前的选中状态
            document.querySelectorAll('.tree-node').forEach(el => {
                el.classList.remove('selected');
            });
            
            // 添加选中状态
            element.classList.add('selected');
            selectedNode = node;
            
            // 更新面包屑和详情
            updateBreadcrumb(node);
            updateDetails(node);
        }
        
        // 更新面包屑
        function updateBreadcrumb(node) {
            const breadcrumb = document.getElementById('breadcrumb');
            const typeNames = {
                'machine_type': '机器类型',
                'machine': '机器',
                'component': '机器部件',
                'equipment': '设备'
            };

            const displayText = escapeHtml(getNodeDisplayText(node));
            
            breadcrumb.innerHTML = `
                <li class="inline-flex items-center">
                    <span class="text-sm font-medium text-slate-500">主数据</span>
                </li>
                <li>
                    <div class="flex items-center">
                        <svg class="w-3 h-3 text-slate-400 mx-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path></svg>
                        <span class="text-sm font-medium text-slate-900">${typeNames[node.type]}</span>
                    </div>
                </li>
                <li>
                    <div class="flex items-center">
                        <svg class="w-3 h-3 text-slate-400 mx-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path></svg>
                        <span class="text-sm font-medium text-goodyear-blue">${displayText}</span>
                    </div>
                </li>
            `;
        }
        
        // 更新详情面板
        function updateDetails(node) {
            const container = document.getElementById('detailsContainer');
            const typeNames = {
                'machine_type': '机器类型',
                'machine': '机器',
                'component': '机器部件',
                'equipment': '设备'
            };

            const displayText = escapeHtml(getNodeDisplayText(node));
            
            let actionButtons = '';
            if (node.type === 'machine_type') {
                actionButtons = `
                    <button onclick="openMachineModal(${node.id})" class="bg-goodyear-blue text-white px-4 py-2 rounded-md font-medium hover:bg-opacity-90 transition-opacity mr-2">
                        + 添加机器
                    </button>
                `;
            } else if (node.type === 'machine') {
                actionButtons = `
                    <button onclick="openComponentModal(${node.id})" class="bg-goodyear-blue text-white px-4 py-2 rounded-md font-medium hover:bg-opacity-90 transition-opacity mr-2">
                        + 添加部件
                    </button>
                `;
            } else if (node.type === 'component') {
                actionButtons = `
                    <button onclick="openEquipmentModal(${node.id})" class="bg-goodyear-blue text-white px-4 py-2 rounded-md font-medium hover:bg-opacity-90 transition-opacity mr-2">
                        + 添加设备
                    </button>
                `;
            }
            
            actionButtons += `
                <button onclick="editNode('${node.type}', ${node.id})" class="bg-slate-600 text-white px-4 py-2 rounded-md font-medium hover:bg-opacity-90 transition-opacity mr-2">
                    编辑
                </button>
                <button onclick="deleteNode('${node.type}', ${node.id})" class="bg-red-600 text-white px-4 py-2 rounded-md font-medium hover:bg-opacity-90 transition-opacity">
                    删除
                </button>
            `;

            const bomCount = Number(node.bom_count || 0);
            const bomSection = node.type === 'equipment' ? `
                <div class="border-t border-slate-200 pt-6 mt-6">
                    <div class="flex items-center justify-between mb-4">
                        <h3 class="text-lg font-semibold text-slate-900">BOM (${bomCount})</h3>
                        <button id="addBomMaterialBtn" class="bg-goodyear-blue text-white px-4 py-2 rounded-md font-medium hover:bg-opacity-90 transition-opacity">
                            + 关联物料
                        </button>
                    </div>
                    <div id="bomList" class="space-y-2"></div>
                </div>
            ` : '';
            
            // 传感器Tab
            const sensorSection = (node.type === 'machine_type' || node.type === 'machine' || node.type === 'component' || node.type === 'equipment') ? `
                <div class="border-t border-slate-200 pt-6 mt-6">
                    <h3 class="text-lg font-semibold text-slate-900 mb-4">传感器</h3>
                    <div id="sensorList" class="space-y-2">
                        <div class="text-sm text-slate-500 bg-slate-50 border border-slate-200 rounded-md p-4">
                            暂无传感器
                        </div>
                    </div>
                </div>
            ` : '';
            
            container.innerHTML = `
                <div class="bg-white rounded-lg shadow-sm p-6">
                    <div class="flex justify-between items-start mb-6">
                        <div>
                            <h2 class="text-2xl font-bold text-slate-900">${displayText}</h2>
                            <p class="text-sm text-slate-500 mt-1">类型: ${typeNames[node.type]}</p>
                        </div>
                        <div class="flex">
                            ${actionButtons}
                        </div>
                    </div>
                    
                    <div class="border-t border-slate-200 pt-6">
                        <h3 class="text-lg font-semibold text-slate-900 mb-4">基本信息</h3>
                        <div class="grid grid-cols-2 gap-4">
                            <div class="bg-slate-50 p-4 rounded-md">
                                <p class="text-sm text-slate-500">ID</p>
                                <p class="text-lg font-medium text-slate-900">${node.id}</p>
                            </div>
                            <div class="bg-slate-50 p-4 rounded-md">
                                <p class="text-sm text-slate-500">类型</p>
                                <p class="text-lg font-medium text-slate-900">${typeNames[node.type]}</p>
                            </div>
                            ${node.status ? `
                            <div class="bg-slate-50 p-4 rounded-md">
                                <p class="text-sm text-slate-500">状态</p>
                                <p class="text-lg font-medium ${getStatusColor(node.status)}">${getStatusText(node.status)}</p>
                            </div>
                            ` : ''}
                        </div>
                    </div>
                    
                    <!-- Tab Navigation -->
                    ${(node.children && node.children.length > 0) || (node.type === 'equipment') || (node.type === 'machine_type' || node.type === 'machine' || node.type === 'component' || node.type === 'equipment') ? `
                    <div class="border-t border-slate-200 pt-6 mt-6">
                        <div class="border-b border-slate-200 mb-4">
                            <ul class="flex space-x-6">
                                ${node.children && node.children.length > 0 ? `
                                <li>
                                    <button class="tab-button px-1 py-3 border-b-2 border-goodyear-blue text-goodyear-blue font-medium" data-tab="children">
                                        子项 (${node.children.length})
                                    </button>
                                </li>
                                ` : ''}
                                ${node.type === 'equipment' ? `
                                <li>
                                    <button class="tab-button px-1 py-3 border-b-2 ${!node.children ? 'border-goodyear-blue text-goodyear-blue' : 'border-transparent text-slate-500 hover:text-slate-700'} font-medium" data-tab="bom">
                                        BOM (${bomCount})
                                    </button>
                                </li>
                                ` : ''}
                                ${(node.type === 'machine' || node.type === 'component' || node.type === 'equipment') ? `
                                <li>
                                    <button class="tab-button px-1 py-3 border-b-2 ${!node.children && node.type !== 'equipment' ? 'border-goodyear-blue text-goodyear-blue' : 'border-transparent text-slate-500 hover:text-slate-700'} font-medium" data-tab="sensors">
                                        传感器
                                    </button>
                                </li>
                                ` : ''}
                            </ul>
                        </div>
                        
                        <!-- Tab Content -->
                        <div class="tab-content">
                            ${node.children && node.children.length > 0 ? `
                            <div id="children-tab" class="tab-pane ${!node.children ? 'hidden' : ''}">
                                <div class="space-y-2">
                                    ${node.children.map(child => `
                                        <div class="flex items-center justify-between p-3 bg-slate-50 rounded-md">
                                            <div class="flex items-center">
                                                ${getNodeIcon(child.type)}
                                                <span class="ml-2 font-medium">${escapeHtml(getNodeDisplayText(child))}</span>
                                            </div>
                                            ${child.status ? `<span class="px-2 py-1 text-xs rounded-full ${getStatusBadgeColor(child.status)}">${getStatusText(child.status)}</span>` : ''}
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                            ` : ''}
                            
                            ${node.type === 'equipment' ? `
                            <div id="bom-tab" class="tab-pane hidden">
                                <div class="flex items-center justify-between mb-4">
                                    <h3 class="text-lg font-semibold text-slate-900">BOM (${bomCount})</h3>
                                    <button id="addBomMaterialBtn" class="bg-goodyear-blue text-white px-4 py-2 rounded-md font-medium hover:bg-opacity-90 transition-opacity">
                                        + 关联物料
                                    </button>
                                </div>
                                <div id="bomList" class="space-y-2"></div>
                            </div>
                            ` : ''}
                            
                            ${(node.type === 'machine' || node.type === 'component' || node.type === 'equipment') ? `
                            <div id="sensors-tab" class="tab-pane hidden">
                                <h3 class="text-lg font-semibold text-slate-900 mb-4">传感器</h3>
                                <div id="sensorList" class="space-y-2">
                                    <div class="text-sm text-slate-500 bg-slate-50 border border-slate-200 rounded-md p-4">
                                        暂无传感器
                                    </div>
                                </div>
                            </div>
                            ` : ''}
                        </div>
                    </div>
                    ` : ''}
                </div>
            `;
            
            // 设置Tab切换
            setupTabs();

            if (node.type === 'equipment') {
                setupEquipmentBom(node.id);
            }
        }
        
        // 设置Tab切换
        function setupTabs() {
            const tabButtons = document.querySelectorAll('.tab-button');
            tabButtons.forEach(button => {
                button.addEventListener('click', function() {
                    const tabName = this.getAttribute('data-tab');
                    
                    // 移除所有tab按钮的活跃状态
                    tabButtons.forEach(btn => {
                        btn.classList.remove('border-goodyear-blue', 'text-goodyear-blue');
                        btn.classList.add('border-transparent', 'text-slate-500', 'hover:text-slate-700');
                    });
                    
                    // 添加当前tab按钮的活跃状态
                    this.classList.remove('border-transparent', 'text-slate-500', 'hover:text-slate-700');
                    this.classList.add('border-goodyear-blue', 'text-goodyear-blue');
                    
                    // 隐藏所有tab内容
                    const tabPanes = document.querySelectorAll('.tab-pane');
                    tabPanes.forEach(pane => {
                        pane.classList.add('hidden');
                    });
                    
                    // 显示当前tab内容
                    const currentTab = document.getElementById(`${tabName}-tab`);
                    if (currentTab) {
                        currentTab.classList.remove('hidden');
                    }
                });
            });
        }
        
        // 获取状态颜色
        function getStatusColor(status) {
            const colors = {
                'normal': 'text-green-600',
                'maintenance': 'text-yellow-600',
                'fault': 'text-red-600'
            };
            return colors[status] || 'text-slate-600';
        }
        
        function getStatusBadgeColor(status) {
            const colors = {
                'normal': 'bg-green-100 text-green-800',
                'maintenance': 'bg-yellow-100 text-yellow-800',
                'fault': 'bg-red-100 text-red-800'
            };
            return colors[status] || 'bg-slate-100 text-slate-800';
        }
        
        function getStatusText(status) {
            const texts = {
                'normal': '正常',
                'maintenance': '维护中',
                'fault': '故障'
            };
            return texts[status] || status;
        }
        
        // 打开机器类型模态框
        function openTypeModal(typeId = null) {
            document.getElementById('typeModalTitle').textContent = typeId ? '编辑机器类型' : '添加机器类型';
            document.getElementById('typeId').value = typeId || '';
            document.getElementById('typeName').value = '';
            document.getElementById('typeDescription').value = '';
            
            if (typeId) {
                // 加载现有数据
                fetch(`/api/machine-types/${typeId}`)
                    .then(response => response.json())
                    .then(data => {
                        document.getElementById('typeName').value = data.name;
                        document.getElementById('typeDescription').value = data.description || '';
                    });
            }
            
            openModal('typeModal');
        }
        
        // 打开机器模态框
        function openMachineModal(typeId) {
            document.getElementById('machineModalTitle').textContent = '添加机器';
            document.getElementById('machineId').value = '';
            document.getElementById('machineTypeId').value = typeId;
            document.getElementById('machineCode').value = '';
            document.getElementById('machineName').value = '';
            document.getElementById('machineDescription').value = '';
            openModal('machineModal');
        }
        
        // 打开部件模态框
        function openComponentModal(machineId) {
            document.getElementById('componentModalTitle').textContent = '添加机器部件';
            document.getElementById('componentId').value = '';
            document.getElementById('componentMachineId').value = machineId;
            document.getElementById('componentName').value = '';
            document.getElementById('componentDescription').value = '';
            openModal('componentModal');
        }
        
        // 打开设备模态框
        function openEquipmentModal(componentId) {
            document.getElementById('equipmentModalTitle').textContent = '添加设备';
            document.getElementById('equipmentId').value = '';
            document.getElementById('equipmentComponentId').value = componentId;
            document.getElementById('equipmentCode').value = '';
            document.getElementById('equipmentName').value = '';
            document.getElementById('equipmentStatus').value = 'normal';
            document.getElementById('equipmentDescription').value = '';
            openModal('equipmentModal');
        }
        
        // 设置表单提交
        function setupFormSubmissions() {
            // 机器类型表单
            document.getElementById('typeForm').addEventListener('submit', function(e) {
                e.preventDefault();
                const typeId = document.getElementById('typeId').value;
                const data = {
                    name: document.getElementById('typeName').value,
                    description: document.getElementById('typeDescription').value
                };
                
                const url = typeId ? `/api/machine-types/${typeId}` : '/api/machine-types';
                const method = typeId ? 'PUT' : 'POST';
                
                fetch(url, {
                    method: method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                })
                .then(response => {
                    if (response.ok) {
                        closeModal('typeModal');
                        loadMasterDataTree();
                    } else {
                        alert('保存失败');
                    }
                });
            });
            
            // 机器表单
            document.getElementById('machineForm').addEventListener('submit', function(e) {
                e.preventDefault();
            const machineId = document.getElementById('machineId').value;
                const data = {
                    machine_id: document.getElementById('machineCode').value,
                    name: document.getElementById('machineName').value,
                    description: document.getElementById('machineDescription').value,
                    machine_type_id: parseInt(document.getElementById('machineTypeId').value)
                };

                const url = machineId ? `/api/machines/${machineId}` : '/api/machines';
                const method = machineId ? 'PUT' : 'POST';
                fetch(url, {
                    method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                })
                .then(response => {
                    if (response.ok) {
                        closeModal('machineModal');
                        loadMasterDataTree();
                    } else {
                        alert('保存失败');
                    }
                });
            });
            
            // 部件表单
            document.getElementById('componentForm').addEventListener('submit', function(e) {
                e.preventDefault();
            const componentId = document.getElementById('componentId').value;
                const data = {
                    component_name: document.getElementById('componentName').value,
                    description: document.getElementById('componentDescription').value,
                    machine_id: parseInt(document.getElementById('componentMachineId').value)
                };

                const url = componentId ? `/api/machine-components/${componentId}` : '/api/machine-components';
                const method = componentId ? 'PUT' : 'POST';
                fetch(url, {
                    method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                })
                .then(response => {
                    if (response.ok) {
                        closeModal('componentModal');
                        loadMasterDataTree();
                    } else {
                        alert('保存失败');
                    }
                });
            });
            
            // 设备表单
            document.getElementById('equipmentForm').addEventListener('submit', function(e) {
                e.preventDefault();
            const equipmentId = document.getElementById('equipmentId').value;
                const data = {
                    equipment_id: document.getElementById('equipmentCode').value,
                    name: document.getElementById('equipmentName').value,
                    description: document.getElementById('equipmentDescription').value,
                    component_id: parseInt(document.getElementById('equipmentComponentId').value),
                    status: document.getElementById('equipmentStatus').value
                };

                const url = equipmentId ? `/api/equipments/${equipmentId}` : '/api/equipments';
                const method = equipmentId ? 'PUT' : 'POST';
                fetch(url, {
                    method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                })
                .then(response => {
                    if (response.ok) {
                        closeModal('equipmentModal');
                        loadMasterDataTree();
                    } else {
                        alert('保存失败');
                    }
                });
            });

            document.getElementById('bomForm').addEventListener('submit', function(e) {
                e.preventDefault();
                if (!bomEquipmentId) {
                    return;
                }
                const rawId = document.getElementById('bomSelectedMaterialId').value;
                if (!rawId) {
                    alert('请先从列表中选择一个物料');
                    return;
                }
                const materialId = parseInt(rawId);
                fetch(`/api/equipments/${bomEquipmentId}/bom`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ material_id: materialId })
                })
                .then(response => {
                    if (response.ok) {
                        closeModal('bomModal');
                        loadEquipmentBom(bomEquipmentId);
                        loadMasterDataTree();
                    } else {
                        alert('保存失败');
                    }
                });
            });
        }
        
        // 编辑节点
        function editNode(type, id) {
            if (type === 'machine_type') {
                openTypeModal(id);
                return;
            }

            if (type === 'machine') {
                fetch(`/api/machines/${id}`)
                    .then(response => response.json())
                    .then(data => {
                        document.getElementById('machineModalTitle').textContent = '编辑机器';
                        document.getElementById('machineId').value = data.id;
                        document.getElementById('machineTypeId').value = data.machine_type_id;
                        document.getElementById('machineName').value = data.name || '';
                        document.getElementById('machineCode').value = data.machine_id || '';
                        document.getElementById('machineDescription').value = data.description || '';
                        openModal('machineModal');
                    })
                    .catch(() => alert('加载失败'));
                return;
            }

            if (type === 'component') {
                fetch(`/api/machine-components/${id}`)
                    .then(response => response.json())
                    .then(data => {
                        document.getElementById('componentModalTitle').textContent = '编辑机器部件';
                        document.getElementById('componentId').value = data.id;
                        document.getElementById('componentMachineId').value = data.machine_id;
                        document.getElementById('componentDescription').value = data.description || '';
                        document.getElementById('componentName').value = data.component_name || '';
                        openModal('componentModal');
                    })
                    .catch(() => alert('加载失败'));
                return;
            }

            if (type === 'equipment') {
                fetch(`/api/equipments/${id}`)
                    .then(response => response.json())
                    .then(data => {
                        document.getElementById('equipmentModalTitle').textContent = '编辑设备';
                        document.getElementById('equipmentId').value = data.id;
                        document.getElementById('equipmentComponentId').value = data.component_id;
                        document.getElementById('equipmentName').value = data.name || '';
                        document.getElementById('equipmentCode').value = data.equipment_id || '';
                        document.getElementById('equipmentStatus').value = data.status || 'normal';
                        document.getElementById('equipmentDescription').value = data.description || '';
                        openModal('equipmentModal');
                    })
                    .catch(() => alert('加载失败'));
            }
        }
        
        // 删除节点
        function deleteNode(type, id) {
            const node = findNodeByIdType(masterDataTree, id, type);
            const name = node ? getNodeDisplayText(node) : '';
            const message = name
                ? `确定要删除“${name}”吗？将同时删除其下所有子项。`
                : '确定要删除此项吗？将同时删除其下所有子项。';
            if (!confirm(message)) {
                return;
            }
            
            let url;
            switch(type) {
                case 'machine_type':
                    url = `/api/machine-types/${id}`;
                    break;
                case 'machine':
                    url = `/api/machines/${id}`;
                    break;
                case 'component':
                    url = `/api/machine-components/${id}`;
                    break;
                case 'equipment':
                    url = `/api/equipments/${id}`;
                    break;
                default:
                    return;
            }
            
            fetch(url, { method: 'DELETE' })
                .then(response => {
                    if (response.ok) {
                        loadMasterDataTree();
                        // 清空详情面板
                        document.getElementById('detailsContainer').innerHTML = `
                            <div class="bg-white rounded-lg shadow-sm p-6">
                                <div class="text-center text-slate-500 py-12">
                                    <p class="text-lg font-medium">已删除</p>
                                    <p class="text-sm mt-2">请从左侧选择其他节点</p>
                                </div>
                            </div>
                        `;
                    } else {
                        response.json().then(data => {
                            alert(data.error || '删除失败');
                        });
                    }
                });
        }
