function rcShanghaiDateIso(daysOffset) {
    const d = new Date()
    d.setDate(d.getDate() + (daysOffset || 0))
    const parts = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d)
    const y = parts.find(p => p.type === 'year')?.value || ''
    const m = parts.find(p => p.type === 'month')?.value || ''
    const dd = parts.find(p => p.type === 'day')?.value || ''
    return `${y}-${m}-${dd}`
}

async function rcFetchJson(url, options) {
    if (typeof fetchJson === 'function') {
        return await fetchJson(url, options)
    }
    const resp = await fetch(url, options)
    const data = await resp.json().catch(() => ({}))
    if (!resp.ok) throw new Error(data.error || '请求失败')
    return data
}

function rcSetAnalyticsDefaults() {
    const start = document.getElementById('rcAnalyticsStart')
    const end = document.getElementById('rcAnalyticsEnd')
    if (start && !start.value) start.value = rcShanghaiDateIso(-30)
    if (end && !end.value) end.value = rcShanghaiDateIso(0)
}

function rcRenderChart(report, result) {
    const el = document.getElementById('rcAnalyticsChart')
    if (!el || !window.echarts) return
    const chart = window.echarts.getInstanceByDom(el) || window.echarts.init(el)

    if (result.kind === 'time') {
        const unit = result.unit || ''
        const option = {
            tooltip: {
                trigger: 'axis',
                valueFormatter: (v) => {
                    if (v == null) return '-'
                    if (typeof v === 'number') return `${v.toFixed(2)}${unit}`
                    return String(v)
                }
            },
            grid: { left: 48, right: 24, top: 24, bottom: 48 },
            xAxis: { type: 'category', data: result.labels || [], axisLabel: { rotate: 35 } },
            yAxis: { type: 'value' },
            series: [{
                type: report === 'trend_bar' ? 'bar' : 'line',
                data: result.values || [],
                smooth: report !== 'trend_bar'
            }]
        }
        chart.setOption(option, true)
        return
    }

    const items = result.items || []
    if (report === 'category_pie') {
        chart.setOption({
            tooltip: { trigger: 'item' },
            legend: { type: 'scroll', top: 8 },
            series: [{
                type: 'pie',
                radius: ['35%', '70%'],
                avoidLabelOverlap: true,
                label: { show: true, formatter: '{b}\n{d}%' },
                data: items.map(i => ({ name: i.name, value: i.value }))
            }]
        }, true)
        return
    }

    chart.setOption({
        tooltip: { trigger: 'axis' },
        grid: { left: 48, right: 24, top: 24, bottom: 72 },
        xAxis: { type: 'category', data: items.map(i => i.name), axisLabel: { rotate: 35 } },
        yAxis: { type: 'value' },
        series: [{ type: 'bar', data: items.map(i => i.value) }]
    }, true)
}

async function rcRunAnalytics() {
    const report = document.getElementById('rcAnalyticsReport')?.value || 'trend_line'
    const metric = document.getElementById('rcAnalyticsMetric')?.value || 'count'
    const timeField = document.getElementById('rcAnalyticsTimeField')?.value || 'verified_at'
    const grain = document.getElementById('rcAnalyticsGrain')?.value || 'day'
    const groupBy = document.getElementById('rcAnalyticsGroupBy')?.value || 'card_type'
    const start = document.getElementById('rcAnalyticsStart')?.value || ''
    const end = document.getElementById('rcAnalyticsEnd')?.value || ''
    const topN = Number(document.getElementById('rcAnalyticsTopN')?.value || 10)
    const machineTypeId = document.getElementById('filterMachineTypeSelect')?.value || ''
    const machineId = document.getElementById('filterMachineSelect')?.value || ''

    const params = new URLSearchParams()
    params.set('report', report)
    params.set('metric', metric)
    params.set('time_field', timeField)
    params.set('grain', grain)
    params.set('group_by', report.startsWith('trend') ? 'time' : groupBy)
    if (start) params.set('start', start)
    if (end) params.set('end', end)
    if (topN && topN > 0) params.set('top_n', String(topN))
    if (machineTypeId) params.set('machine_type_id', machineTypeId)
    if (machineId) params.set('machine_id', machineId)

    const result = await rcFetchJson(`/api/redcards/history/analytics?${params.toString()}`)
    rcRenderChart(report, result)
}

function rcSyncAnalyticsControls() {
    const report = document.getElementById('rcAnalyticsReport')?.value || 'trend_line'
    const metric = document.getElementById('rcAnalyticsMetric')?.value || 'count'
    const groupBy = document.getElementById('rcAnalyticsGroupBy')
    const grain = document.getElementById('rcAnalyticsGrain')
    const topN = document.getElementById('rcAnalyticsTopN')
    const timeField = document.getElementById('rcAnalyticsTimeField')
    const hint = document.getElementById('rcAnalyticsHint')

    const isTrend = report.startsWith('trend')
    const isAvg = metric === 'avg_response_hours' || metric === 'avg_completion_hours'

    if (isAvg && !isTrend) {
        const reportEl = document.getElementById('rcAnalyticsReport')
        if (reportEl) reportEl.value = 'trend_line'
    }
    if (groupBy) groupBy.disabled = isTrend
    if (grain) grain.disabled = !isTrend
    if (topN) topN.disabled = isTrend
    if (timeField) timeField.disabled = isAvg

    if (hint) {
        if (isAvg) {
            hint.textContent = '平均时长报表按“红卡发起日”聚合（不随关闭日变化）；仅支持趋势报表。'
        } else if (isTrend) {
            hint.textContent = '趋势报表按时间聚合，分类字段与 Top N 不参与；可切换“分类报表”查看分布。'
        } else {
            hint.textContent = '分类报表按选择的分类字段聚合；时间维度不参与（仅使用开始/结束日期进行筛选）。'
        }
    }
}

document.addEventListener('DOMContentLoaded', function () {
    rcSetAnalyticsDefaults()
    rcSyncAnalyticsControls()
    const btn = document.getElementById('rcAnalyticsRun')
    if (btn) {
        btn.addEventListener('click', async () => {
            try {
                await rcRunAnalytics()
            } catch (e) {
                alert(e.message || '生成失败')
            }
        })
    }
    const report = document.getElementById('rcAnalyticsReport')
    if (report) {
        report.addEventListener('change', rcSyncAnalyticsControls)
    }

    let timer = null
    function scheduleRun() {
        if (timer) clearTimeout(timer)
        timer = setTimeout(async () => {
            try {
                await rcRunAnalytics()
            } catch (e) {}
        }, 250)
    }

    ;[
        'rcAnalyticsReport',
        'rcAnalyticsMetric',
        'rcAnalyticsTimeField',
        'rcAnalyticsGrain',
        'rcAnalyticsGroupBy',
        'rcAnalyticsStart',
        'rcAnalyticsEnd',
        'rcAnalyticsTopN',
        'filterMachineTypeSelect',
        'filterMachineSelect',
    ].forEach(id => {
        const el = document.getElementById(id)
        if (el) {
            el.addEventListener('change', () => {
                rcSyncAnalyticsControls()
                scheduleRun()
            })
        }
    })

    const el = document.getElementById('rcAnalyticsChart')
    if (el && window.echarts) {
        const chart = window.echarts.getInstanceByDom(el) || window.echarts.init(el)
        window.addEventListener('resize', () => chart.resize())
    }
})
