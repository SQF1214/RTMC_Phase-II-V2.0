document.addEventListener('DOMContentLoaded', function () {
    function setup(toggleId, submenuId, storageKey) {
        const toggle = document.getElementById(toggleId)
        const submenu = document.getElementById(submenuId)
        if (!toggle || !submenu) {
            return
        }

        const arrow = toggle.querySelector('[data-arrow]')

        function setOpen(open) {
            submenu.classList.toggle('hidden', !open)
            if (arrow) {
                arrow.classList.toggle('rotate-90', open)
            }
        }

        const stored = localStorage.getItem(storageKey)
        let open = stored === null ? null : stored === '1'
        if (open === null) {
            open = !!submenu.querySelector('a.text-goodyear-blue')
        }
        setOpen(open)

        toggle.addEventListener('click', function () {
            const nextOpen = submenu.classList.contains('hidden')
            setOpen(nextOpen)
            localStorage.setItem(storageKey, nextOpen ? '1' : '0')
        })
    }

    // 设置子菜单
    setup('masterdataMenuToggle', 'masterdataSubMenu', 'nav_masterdata_open')
    setup('redcardMenuToggle', 'redcardSubMenu', 'nav_redcard_open')
    setup('machineStatusMenuToggle', 'machineStatusSubMenu', 'nav_machine_status_open')
    setup('sensorMenuToggle', 'sensorSubMenu', 'nav_sensor_open')
    setup('reMenuToggle', 'reSubMenu', 'nav_re_open')
    setup('whywhyMenuToggle', 'whywhySubMenu', 'nav_whywhy_open')

    // 侧边栏显示/隐藏功能
    const sidebar = document.getElementById('sidebar')
    const toggleSidebarBtn = document.getElementById('toggleSidebarBtn')
    if (toggleSidebarBtn && sidebar) {
        toggleSidebarBtn.addEventListener('click', function () {
            sidebar.classList.toggle('w-64')
            sidebar.classList.toggle('w-0')
            sidebar.classList.toggle('hidden')
        })
    }
})
