
// =========================================================
// 1. SHARED GLOBAL STATE & HELPERS
// =========================================================
const state = {
    scope: 'egypt',
    currency: 'USD',
    year: 'all',
    categories: ['Phones', 'Tablets', 'Wearables', 'Audio', 'Accessories', 'Home and Display'],
    theme: 'light',
    chart1View: 'smooth',
    chart3Metric: 'revenue',
    chart7Metric: 'count'
};

// Reads active CSS variables so amCharts colors match Light/Dark mode
function getThemeColors() {
    const styles = getComputedStyle(document.documentElement);
    return {
        text: styles.getPropertyValue('--text-primary').trim(),
        secondary: styles.getPropertyValue('--text-secondary').trim(),
        egypt: styles.getPropertyValue('--color-egypt').trim(),
        global: styles.getPropertyValue('--color-global').trim(),
        teal: styles.getPropertyValue('--accent-teal').trim(),
        amber: styles.getPropertyValue('--accent-amber').trim(),
        purple: styles.getPropertyValue('--accent-purple').trim(),
        good: styles.getPropertyValue('--status-good').trim(),
        warning: styles.getPropertyValue('--status-warning').trim(),
        bad: styles.getPropertyValue('--status-bad').trim()
    };
}

// Builds URL query string from current global filters
function getQueryString() {
    const params = new URLSearchParams();
    params.append('scope', state.scope);
    params.append('currency', state.currency);
    params.append('year', state.year);
    state.categories.forEach(cat => params.append('category', cat));
    return params.toString();
}

// Master function called on page load, theme switch, and filter changes
function refreshDashboard() {
    const qs = getQueryString();

    // Member 1
    fetchKPIs(qs);
    fetchChart1(qs);
    fetchChart2(qs);

    // Member 2
    fetchChart3(qs);
    fetchChart4(qs);
    fetchChart5(qs);

    // Member 3
    fetchChart6(qs);
    fetchChart7(qs);
    fetchChart8(qs);
}


// =========================================================
// 2. MEMBER 1: KPIs, CHART 01 & CHART 02
// =========================================================
let root1 = null;
let root2 = null;

function fetchKPIs(qs) {
    fetch(`/get-kpis?${qs}`)
        .then(response => {
            if (!response.ok) throw new Error(`Server error: ${response.status}`);
            return response.json();
        })
        .then(updateKPIs)
        .catch(error => console.error('KPI fetch failed:', error));
}

function updateKPIs(data) {
    const symbol = state.currency === 'EGP' ? 'EGP ' : '$';
    const revenue = data.revenue;
    document.getElementById('kpi-revenue-title').textContent = revenue.label.toUpperCase();
    document.getElementById('kpi-revenue').textContent =
        revenue.value === null ? '—' : `${symbol}${(revenue.value / 1e6).toFixed(1)}M`;
    setDelta('kpi-revenue-delta', revenue.change, '% vs previous year', false);
    document.getElementById('kpi-margin').textContent =
        data.margin.value === null ? '—' : `${data.margin.value.toFixed(1)}%`;
    setDelta('kpi-margin-delta', data.margin.change, ' pts vs previous year', false);
    document.getElementById('kpi-target').textContent =
        data.target.value === null ? '—' : `${data.target.value.toFixed(0)}%`;
    const targetDelta = document.getElementById('kpi-target-delta');
    targetDelta.textContent = data.target.gap === null
        ? 'No targets yet'
        : `${Math.abs(data.target.gap).toFixed(1)} pts ${data.target.gap >= 0 ? 'above' : 'below'} target`;
    targetDelta.className = 'kpi-delta ' +
        (data.target.gap === null ? '' : data.target.gap >= 0 ? 'positive' : 'warning');
    document.getElementById('kpi-return').textContent =
        data.returns.value === null ? '—' : `${data.returns.value.toFixed(1)}%`;
    setDelta('kpi-return-delta', data.returns.change, ' pts vs previous year', true);
}

function setDelta(elementId, change, suffix, lowerIsBetter) {
    const element = document.getElementById(elementId);
    if (change === null) {
        element.textContent = '';
        element.className = 'kpi-delta';
        return;
    }
    element.textContent =
        `${change >= 0 ? '▲ ' : '▼ '}${Math.abs(change)}${suffix}`;
    const positive = lowerIsBetter ? change <= 0 : change >= 0;
    element.className = `kpi-delta ${positive ? 'positive' : 'negative'}`;
}

function fetchChart1(qs) {
    fetch(`/get-chart1?${qs}&view=${state.chart1View}`)
        .then(response => {
            if (!response.ok) throw new Error(`Server error: ${response.status}`);
            return response.json();
        })
        .then(updateChart1)
        .catch(error => showChartError('chartdiv1', error));
}

function updateChart1(data) {
    if (root1) root1.dispose();
    const container = document.getElementById('chartdiv1');
    container.innerHTML = '';

    // Dynamically update card title & subtitle based on active scope
    const cardHeader = container.closest('.card')?.querySelector('.card-header');
    if (cardHeader) {
        const titleEl = cardHeader.querySelector('h3');
        const subEl = cardHeader.querySelector('.subtitle');
        if (titleEl && subEl) {
            if (state.scope === 'global') {
                titleEl.textContent = 'Monthly Revenue: Egypt vs Global';
                subEl.textContent = 'Regional benchmark comparison over time';
            } else {
                titleEl.textContent = 'Monthly Revenue by Branch';
                subEl.textContent = 'Hover legend to spotlight · Click to toggle';
            }
        }
    }

    if (!data.series || data.series.length === 0) {
        container.textContent = 'No revenue data available for these filters.';
        return;
    }

    const colors = getThemeColors();
    root1 = am5.Root.new('chartdiv1');
    root1.setThemes([am5themes_Animated.new(root1)]);

    const chart = root1.container.children.push(am5xy.XYChart.new(root1, {
        panX: false,
        panY: false,
        wheelX: 'none',
        wheelY: 'none',
        layout: root1.verticalLayout
    }));

    const xAxis = chart.xAxes.push(am5xy.DateAxis.new(root1, {
        baseInterval: { timeUnit: 'month', count: 1 },
        renderer: am5xy.AxisRendererX.new(root1, { minGridDistance: 60 })
    }));

    const yAxis = chart.yAxes.push(am5xy.ValueAxis.new(root1, {
        numberFormat: state.chart1View === 'indexed' ? '#' : '#.#a',
        renderer: am5xy.AxisRendererY.new(root1, {})
    }));

    [xAxis, yAxis].forEach(axis => {
        axis.get('renderer').labels.template.setAll({
            fill: am5.color(colors.secondary),
            fontSize: 11
        });
        axis.get('renderer').grid.template.setAll({
            stroke: am5.color(colors.secondary),
            strokeOpacity: 0.15
        });
    });

    // Add a dashed 100 baseline when viewing Indexed mode
    if (state.chart1View === 'indexed') {
        const rangeDataItem = yAxis.makeDataItem({ value: 100 });
        const range = yAxis.createAxisRange(rangeDataItem);
        range.get('grid').setAll({
            stroke: am5.color(colors.secondary),
            strokeOpacity: 0.6,
            strokeDasharray: [4, 4],
            strokeWidth: 1.5
        });
        range.get('label').setAll({
            text: 'Base 100',
            fill: am5.color(colors.secondary),
            fontSize: 10,
            fontWeight: '600',
            inside: true,
            centerY: am5.p100
        });
    }

    const rows = data.rows.map(row => ({ ...row, date: new Date(row.date).getTime() }));
    const palette = [colors.egypt, colors.teal, colors.amber, colors.purple, '#E05A47', colors.good];

    data.series.forEach((rawName, index) => {
        const isGlobal = rawName.startsWith('Global');
        const cleanName = rawName.replace(/^Samsung Store\s*-\s*/i, '');
        const color = isGlobal ? colors.global : palette[index % palette.length];

        // Compact tooltip so 6 stacked items don't cover the chart
        const tooltip = am5.Tooltip.new(root1, {
            getFillFromSprite: false,
            autoTextColor: false,
            paddingTop: 4,
            paddingBottom: 4,
            paddingLeft: 8,
            paddingRight: 8,
            labelText: state.chart1View === 'indexed'
                ? "[bold]{name}[/]: {valueY.formatNumber('#.0')}"
                : "[bold]{name}[/]: {valueY.formatNumber('#,###')}"
        });

        tooltip.get('background').setAll({
            fill: am5.color(color),
            fillOpacity: 0.92,
            strokeWidth: 0,
            cornerRadius: 4
        });

        tooltip.label.setAll({
            fill: am5.color('#FFFFFF'),
            fontSize: 11
        });

        const series = chart.series.push(am5xy.SmoothedXLineSeries.new(root1, {
            name: cleanName,
            xAxis,
            yAxis,
            valueYField: rawName,
            valueXField: 'date',
            stroke: am5.color(color),
            fill: am5.color(color),
            legendLabelText: '{name}',
            legendValueText: '',
            tooltip
        }));

        series.strokes.template.setAll({
            strokeWidth: 2.5,
            strokeDasharray: isGlobal ? [6, 4] : undefined
        });

        series.bullets.push(() => {
            const circle = am5.Circle.new(root1, {
                radius: 4,
                fill: am5.color(color),
                stroke: am5.color('#ffffff'),
                strokeWidth: 1.5,
                opacity: 0
            });
            circle.states.create('hover', { opacity: 1 });
            return am5.Bullet.new(root1, { sprite: circle });
        });

        series.data.setAll(rows);
    });

    const cursor = chart.set('cursor', am5xy.XYCursor.new(root1, {
        behavior: 'none',
        xAxis
    }));
    cursor.lineY.set('visible', false);

    // Interactive Legend: Hover to highlight line, Click to toggle visibility
    const legend = chart.children.push(am5.Legend.new(root1, {
        centerX: am5.p50,
        x: am5.p50,
        marginTop: 10,
        useDefaultMarker: true
    }));

    legend.labels.template.setAll({
        fill: am5.color(colors.text),
        fontSize: 11,
        fontWeight: '500',
        cursorOverStyle: 'pointer'
    });

    legend.itemContainers.template.setAll({
        cursorOverStyle: 'pointer'
    });

    // Spotlight hovered series and dim others
    legend.itemContainers.template.events.on('pointerover', (ev) => {
        const hoveredSeries = ev.dataItem?.dataContext;
        chart.series.each(s => {
            if (s === hoveredSeries) {
                s.strokes.template.setAll({ strokeWidth: 4, strokeOpacity: 1 });
            } else {
                s.strokes.template.setAll({ strokeOpacity: 0.18 });
            }
        });
    });

    legend.itemContainers.template.events.on('pointerout', () => {
        chart.series.each(s => {
            s.strokes.template.setAll({ strokeWidth: 2.5, strokeOpacity: 1 });
        });
    });

    legend.itemContainers.template.events.on('click', (ev) => {
        const series = ev.dataItem?.dataContext;
        if (series) {
            series.isHidden() ? series.show() : series.hide();
        }
    });

    legend.data.setAll(chart.series.values);
    chart.appear(800, 100);
}

function fetchChart2(qs) {
    fetch(`/get-chart2?${qs}`)
        .then(response => {
            if (!response.ok) throw new Error(`Server error: ${response.status}`);
            return response.json();
        })
        .then(updateChart2)
        .catch(error => showChartError('chartdiv2', error));
}

function updateChart2(data) {
    if (root2) root2.dispose();
    const container = document.getElementById('chartdiv2');
    container.innerHTML = '';

    if (!data || data.length === 0) {
        container.textContent = 'No branch target data available.';
        return;
    }

    // Normalize values and compute achievement fallback if backend returns target without percentage
    const normalizedData = data.map(item => {
        const revenue = Number(item.revenue || 0);
        const target = (item.target !== null && item.target !== undefined && Number(item.target) > 0)
            ? Number(item.target)
            : null;
        const achievement = (item.achievement !== null && item.achievement !== undefined)
            ? Number(item.achievement)
            : (target ? Number(((revenue / target) * 100).toFixed(1)) : null);

        return {
            ...item,
            revenue,
            target,
            achievement,
            cleanBranch: String(item.branch).replace(/^Samsung Store\s*-\s*/i, '')
        };
    });

    const hasTargets = normalizedData.some(item => item.target !== null);

    // Update subtitle dynamically based on whether targets exist
    const subEl = container.closest('.card')?.querySelector('.subtitle');
    if (subEl) {
        subEl.textContent = hasTargets
            ? (state.year === 'all' ? 'Cumulative revenue vs. cumulative target' : 'Actual revenue vs. target benchmark')
            : 'Branch revenue ranking (no targets configured yet)';
    }

    // Sort highest revenue first
    const sortedData = [...normalizedData].sort((a, b) => b.revenue - a.revenue);

    const colors = getThemeColors();
    root2 = am5.Root.new('chartdiv2');
    root2.setThemes([am5themes_Animated.new(root2)]);

    const chart = root2.container.children.push(am5xy.XYChart.new(root2, {
        panX: false,
        panY: false,
        wheelX: 'none',
        wheelY: 'none',
        layout: root2.verticalLayout,
        paddingRight: 42
    }));

    const yRenderer = am5xy.AxisRendererY.new(root2, {
        inversed: true,
        minGridDistance: 20,
        cellStartLocation: 0.18,
        cellEndLocation: 0.82
    });

    yRenderer.labels.template.setAll({
        fill: am5.color(colors.text),
        fontSize: 11,
        fontWeight: '500'
    });
    yRenderer.grid.template.set('visible', false);

    const yAxis = chart.yAxes.push(am5xy.CategoryAxis.new(root2, {
        categoryField: 'cleanBranch',
        renderer: yRenderer
    }));
    yAxis.data.setAll(sortedData);

    const xRenderer = am5xy.AxisRendererX.new(root2, {});
    xRenderer.labels.template.setAll({
        fill: am5.color(colors.secondary),
        fontSize: 10
    });
    xRenderer.grid.template.setAll({
        stroke: am5.color(colors.secondary),
        strokeOpacity: 0.15
    });

    const xAxis = chart.xAxes.push(am5xy.ValueAxis.new(root2, {
        min: 0,
        extraMax: 0.12,
        numberFormat: '#.#a',
        renderer: xRenderer
    }));

    // 1. Actual Revenue Bars
    const bars = chart.series.push(am5xy.ColumnSeries.new(root2, {
        name: hasTargets ? 'Actual Revenue' : 'Revenue',
        xAxis,
        yAxis,
        valueXField: 'revenue',
        categoryYField: 'cleanBranch',
        fill: am5.color(colors.egypt),
        tooltip: am5.Tooltip.new(root2, {
            labelText: hasTargets
                ? "[bold]{categoryY}[/]\nRevenue: {valueX.formatNumber('#,###')}\nTarget: {target.formatNumber('#,###')}\nAchievement: {achievement}%"
                : "[bold]{categoryY}[/]\nRevenue: {valueX.formatNumber('#,###')}"
        })
    }));

    bars.columns.template.setAll({
        cornerRadiusTR: 4,
        cornerRadiusBR: 4,
        strokeOpacity: 0,
        fill: am5.color(colors.egypt)
    });

    // Color-code by target achievement when targets exist
    bars.columns.template.adapters.add('fill', (fill, target) => {
        const achievement = target.dataItem?.dataContext?.achievement;
        if (achievement === null || achievement === undefined) return fill;
        return am5.color(
            achievement >= 100 ? colors.good :
            achievement >= 90 ? colors.warning : colors.bad
        );
    });

    // Direct compact value label at the tip of each bar
    bars.bullets.push(() => am5.Bullet.new(root2, {
        locationX: 1,
        sprite: am5.Label.new(root2, {
            text: "{valueX.formatNumber('#.#a')}",
            fill: am5.color(colors.secondary),
            fontSize: 10,
            fontWeight: '600',
            centerY: am5.p50,
            centerX: am5.p0,
            dx: 6,
            populateText: true
        })
    }));

    bars.data.setAll(sortedData);

    // 2. Target Benchmark Markers (automatically renders once Sales_Targets has rows)
    if (hasTargets) {
        const markers = chart.series.push(am5xy.LineSeries.new(root2, {
            name: 'Target',
            xAxis,
            yAxis,
            valueXField: 'target',
            categoryYField: 'cleanBranch',
            strokeOpacity: 0,
            fill: am5.color(colors.text)
        }));

        markers.bullets.push(() => am5.Bullet.new(root2, {
            locationY: 0.5,
            sprite: am5.Rectangle.new(root2, {
                width: 3,
                height: 20,
                centerX: am5.p50,
                centerY: am5.p50,
                fill: am5.color(colors.text),
                cornerRadiusTL: 1,
                cornerRadiusBL: 1,
                cornerRadiusTR: 1,
                cornerRadiusBR: 1
            })
        }));

        markers.data.setAll(sortedData.filter(item => item.target !== null));

        const legend = chart.children.push(am5.Legend.new(root2, {
            centerX: am5.p50,
            x: am5.p50,
            marginTop: 6
        }));
        legend.labels.template.setAll({
            fill: am5.color(colors.text),
            fontSize: 10
        });
        legend.data.setAll([bars, markers]);
    }

    chart.appear(800, 100);
}

function showChartError(containerId, error) {
    const container = document.getElementById(containerId);
    if (container) container.textContent = `Unable to load chart data: ${error.message}`;
}



 // =========================================================
 // 3. MEMBER 2: CHART 03, CHART 04 & CHART 05
 // =========================================================

let root3 = null;
let root4 = null;
let root5 = null;
let drilldownCategory = null;

// =========================================================
// CHART 03: Branches & Sales Channels
// =========================================================

function fetchChart3(qs) {
    fetch(`/get-chart3?${qs}&metric=${state.chart3Metric}`)
        .then(response => {
            if (!response.ok) throw new Error(`Server error: ${response.status}`);
            return response.json();
        })
        .then(updateChart3)
        .catch(error => showChartError('chartdiv3', error));
}


function updateChart3(data) {
    if (root3) root3.dispose();
    const container = document.getElementById('chartdiv3');
    container.innerHTML = '';

    if (!data || data.length === 0) {
        container.textContent = 'No channel data available for these filters.';
        return;
    }

    root3 = am5.Root.new('chartdiv3');
    root3.setThemes([am5themes_Animated.new(root3)]);
    const colors = getThemeColors();

    const chart = root3.container.children.push(am5xy.XYChart.new(root3, {
        layout: root3.verticalLayout,
        panX: false,
        panY: false,
        wheelX: 'none',
        wheelY: 'none'
    }));

    const cleanBranch = (raw) => String(raw)
        .replace(/^Samsung Store\s*-\s*/i, '')
        .replace('Shubra El Kheima', 'Shubra');

    const branchTotals = {};
    data.forEach(item => {
        const b = cleanBranch(item.branch);
        branchTotals[b] = (branchTotals[b] || 0) + Number(item.value || 0);
    });

    const branches = Object.keys(branchTotals).sort((a, b) => branchTotals[b] - branchTotals[a]);
    const channels = [...new Set(data.map(item => item.channel))];

    const xRenderer = am5xy.AxisRendererX.new(root3, {
        minGridDistance: 20,
        cellStartLocation: 0.16,
        cellEndLocation: 0.84
    });

    xRenderer.labels.template.setAll({
        fill: am5.color(colors.text),
        fontSize: 11,
        fontWeight: '500',
        rotation: -25,
        centerY: am5.p50,
        centerX: am5.p100,
        paddingTop: 6
    });

    xRenderer.grid.template.setAll({
        visible: true,
        location: 1,
        stroke: am5.color(colors.secondary),
        strokeOpacity: 0.14
    });

    const xAxis = chart.xAxes.push(am5xy.CategoryAxis.new(root3, {
        categoryField: 'branch',
        renderer: xRenderer
    }));
    xAxis.data.setAll(branches.map(branch => ({ branch })));

    const yRenderer = am5xy.AxisRendererY.new(root3, {});
    yRenderer.labels.template.setAll({
        fill: am5.color(colors.secondary),
        fontSize: 11
    });
    yRenderer.grid.template.setAll({
        stroke: am5.color(colors.secondary),
        strokeOpacity: 0.15
    });

    const yAxis = chart.yAxes.push(am5xy.ValueAxis.new(root3, {
        min: 0,
        numberFormat: state.chart3Metric === 'units' ? '#,###' : '#.#a',
        renderer: yRenderer
    }));

    const channelColors = [colors.egypt, colors.teal, colors.amber, colors.purple];

    channels.forEach((channel, index) => {
        const color = channelColors[index % channelColors.length];
        const series = chart.series.push(am5xy.ColumnSeries.new(root3, {
            name: channel,
            xAxis,
            yAxis,
            valueYField: 'value',
            categoryXField: 'branch',
            clustered: true,
            fill: am5.color(color),
            stroke: am5.color(color),
            tooltip: am5.Tooltip.new(root3, {
                labelText: '[bold]{categoryX}[/] · {name}: {valueY.formatNumber("#,###")}'
            })
        }));

        series.columns.template.setAll({
            fill: am5.color(color),
            strokeOpacity: 0,
            cornerRadiusTL: 3,
            cornerRadiusTR: 3,
            width: am5.percent(88),
            tooltipText: '[bold]{categoryX}[/] · {name}: {valueY.formatNumber("#,###")}'
        });

        series.columns.template.states.create('hover', {
            fillOpacity: 0.85
        });

        series.data.setAll(branches.map(branch => {
            const item = data.find(record =>
                cleanBranch(record.branch) === branch && record.channel === channel
            );
            return { branch, value: item ? Number(item.value) : 0 };
        }));
    });

    const legend = chart.children.unshift(am5.Legend.new(root3, {
        centerX: am5.p50,
        x: am5.p50,
        marginBottom: 8,
        layout: root3.horizontalLayout,
        useDefaultMarker: true
    }));

    legend.labels.template.setAll({
        fill: am5.color(colors.text),
        fontSize: 11,
        fontWeight: '500',
        cursorOverStyle: 'pointer'
    });

    legend.itemContainers.template.events.on('click', (ev) => {
        const series = ev.dataItem?.dataContext;
        if (series) {
            series.isHidden() ? series.show() : series.hide();
        }
    });

    legend.data.setAll(chart.series.values);
    chart.appear(800, 100);
}

// =========================================================
// CHART 04: Revenue by Category + Drill Down
// =========================================================

function fetchChart4(qs) {
    const drilldown = drilldownCategory
        ? `&drilldown=${encodeURIComponent(drilldownCategory)}`
        : '';
    fetch(`/get-chart4?${qs}${drilldown}`)
        .then(response => {
            if (!response.ok) throw new Error(`Server error: ${response.status}`);
            return response.json();
        })
        .then(updateChart4)
        .catch(error => showChartError('chartdiv4', error));
}


function updateChart4(data) {
    if (root4) root4.dispose();
    const container = document.getElementById('chartdiv4');
    container.innerHTML = '';

    const cardHeader = container.closest('.card')?.querySelector('.card-header');
    const titleEl = cardHeader?.querySelector('h3');
    const subEl = cardHeader?.querySelector('.subtitle');

    if (titleEl && subEl) {
        if (drilldownCategory) {
            titleEl.textContent = `Revenue: ${drilldownCategory}`;
            subEl.textContent = 'Top products in category · Click Back to return';
        } else {
            titleEl.textContent = 'Revenue by Product Category';
            subEl.textContent = 'Click any bar to drill down into products';
        }
    }

    const resetButton = document.getElementById('reset-chart4');
    resetButton.style.display = drilldownCategory ? '' : 'none';
    resetButton.onclick = () => {
        drilldownCategory = null;
        fetchChart4(getQueryString());
    };

    if (!data || data.length === 0) {
        container.textContent = 'No product category data available for these filters.';
        return;
    }

    root4 = am5.Root.new('chartdiv4');
    root4.setThemes([am5themes_Animated.new(root4)]);
    const colors = getThemeColors();
    const field = drilldownCategory ? 'product' : 'category';

    // Sort descending so top seller is at the top
    const sortedData = [...data].sort((a, b) => Number(b.value || 0) - Number(a.value || 0));

    const chart = root4.container.children.push(am5xy.XYChart.new(root4, {
        panX: false,
        panY: false,
        wheelX: 'none',
        wheelY: 'none',
        paddingRight: 42
    }));

    const yRenderer = am5xy.AxisRendererY.new(root4, {
        inversed: true,
        minGridDistance: 18,
        cellStartLocation: 0.16,
        cellEndLocation: 0.84
    });
    yRenderer.labels.template.setAll({
        fill: am5.color(colors.text),
        fontSize: 11,
        fontWeight: '500',
        maxWidth: 115,
        oversizedBehavior: 'truncate'
    });
    yRenderer.grid.template.set('visible', false);

    const yAxis = chart.yAxes.push(am5xy.CategoryAxis.new(root4, {
        categoryField: field,
        renderer: yRenderer
    }));
    yAxis.data.setAll(sortedData);

    const xRenderer = am5xy.AxisRendererX.new(root4, {});
    xRenderer.labels.template.setAll({
        fill: am5.color(colors.secondary),
        fontSize: 10
    });
    xRenderer.grid.template.setAll({
        stroke: am5.color(colors.secondary),
        strokeOpacity: 0.15
    });

    const xAxis = chart.xAxes.push(am5xy.ValueAxis.new(root4, {
        min: 0,
        extraMax: 0.12,
        numberFormat: '#.#a',
        renderer: xRenderer
    }));

    const barColor = drilldownCategory ? colors.teal : colors.egypt;

    const series = chart.series.push(am5xy.ColumnSeries.new(root4, {
        xAxis,
        yAxis,
        valueXField: 'value',
        categoryYField: field,
        tooltip: am5.Tooltip.new(root4, {
            labelText: drilldownCategory
                ? '[bold]{categoryY}[/]: {valueX.formatNumber("#,###")}'
                : '[bold]{categoryY}[/]: {valueX.formatNumber("#,###")}\n(Click to drill down)'
        })
    }));

    series.columns.template.setAll({
        fill: am5.color(barColor),
        strokeOpacity: 0,
        cornerRadiusTR: 4,
        cornerRadiusBR: 4,
        cursorOverStyle: drilldownCategory ? 'default' : 'pointer'
    });

    // Subtle hover highlight
    series.columns.template.states.create('hover', {
        fillOpacity: 0.85
    });

    // Direct compact value label at the end of each bar
    series.bullets.push(() => am5.Bullet.new(root4, {
        locationX: 1,
        sprite: am5.Label.new(root4, {
            text: "{valueX.formatNumber('#.#a')}",
            fill: am5.color(colors.secondary),
            fontSize: 10,
            fontWeight: '600',
            centerY: am5.p50,
            centerX: am5.p0,
            dx: 6,
            populateText: true
        })
    }));

    series.columns.template.events.on('click', event => {
        if (!drilldownCategory && event.target.dataItem) {
            drilldownCategory = event.target.dataItem.dataContext.category;
            fetchChart4(getQueryString());
        }
    });

    series.data.setAll(sortedData);
    chart.appear(800, 100);
}


// =========================================================
// CHART 05: Product Performance Bubble Chart
// =========================================================

function fetchChart5(qs) {
    fetch(`/get-chart5?${qs}`)
        .then(response => {
            if (!response.ok) throw new Error(`Server error: ${response.status}`);
            return response.json();
        })
        .then(updateChart5)
        .catch(error => showChartError('chartdiv5', error));
}

const CATEGORY_GROUPS = {
    'Phones': ['Galaxy A', 'Galaxy M', 'Galaxy S', 'Galaxy Z'],
    'Tablets': ['Galaxy Tab'],
    'Wearables': ['Galaxy Watch', 'Galaxy Fit', 'Galaxy Ring'],
    'Audio': ['Galaxy Buds'],
    'Accessories': ['Accessories', 'Charger', 'Case', 'Cover', 'Cable', 'Adapter', 'Power Bank', 'S Pen', 'Tag'],
    'Home and Display': ['Appliances', 'Monitor', 'Smart TV', 'OLED', 'QLED', 'Crystal UHD', 'Refrigerator', 'Washer', 'Dryer', 'Microwave', 'Vacuum', 'Air Conditioner', 'Odyssey', 'Smart Monitor']
};

function resolveProductCategory(item) {
    if (item.category && CATEGORY_GROUPS[item.category]) {
        return item.category;
    }
    const raw = `${item.category || ''} ${item.product || ''}`.toLowerCase();
    for (const [groupName, keywords] of Object.entries(CATEGORY_GROUPS)) {
        if (keywords.some(kw => raw.includes(kw.toLowerCase()))) {
            return groupName;
        }
    }
    return 'Accessories';
}

function updateChart5(data) {
    if (root5) root5.dispose();
    const container = document.getElementById('chartdiv5');
    container.innerHTML = '';

    if (!data || data.length === 0) {
        container.textContent = 'No portfolio data available for these filters.';
        return;
    }

    root5 = am5.Root.new('chartdiv5');
    root5.setThemes([am5themes_Animated.new(root5)]);
    const colors = getThemeColors();

    const chart = root5.container.children.push(am5xy.XYChart.new(root5, {
        panX: true,
        panY: true,
        wheelX: 'zoomX',
        wheelY: 'zoomY',
        layout: root5.verticalLayout
    }));

    const enrichedData = data.map(item => ({
        ...item,
        product: String(item.product || 'Unknown SKU'),
        units: Number(item.units) || 0,
        margin: Number(item.margin) || 0,
        revenue: Number(item.revenue) || 0,
        group: resolveProductCategory(item)
    }));

    const maxRevenue = Math.max(...enrichedData.map(d => d.revenue), 1);
    const avgUnits = enrichedData.reduce((sum, d) => sum + d.units, 0) / enrichedData.length;
    const avgMargin = enrichedData.reduce((sum, d) => sum + d.margin, 0) / enrichedData.length;

    // X-Axis: Units Sold
    const xRenderer = am5xy.AxisRendererX.new(root5, { minGridDistance: 55 });
    xRenderer.labels.template.setAll({ fill: am5.color(colors.secondary), fontSize: 11 });
    xRenderer.grid.template.setAll({ stroke: am5.color(colors.secondary), strokeOpacity: 0.14 });

    const xAxis = chart.xAxes.push(am5xy.ValueAxis.new(root5, {
        min: 0,
        extraMax: 0.08,
        renderer: xRenderer
    }));

    xAxis.children.push(am5.Label.new(root5, {
        text: 'Units Sold (Bubble size = Revenue)',
        x: am5.p50,
        centerX: am5.p50,
        fill: am5.color(colors.secondary),
        fontSize: 11,
        fontWeight: '600',
        paddingTop: 6
    }));

    // Y-Axis: Profit Margin (%)
    const yRenderer = am5xy.AxisRendererY.new(root5, {});
    yRenderer.labels.template.setAll({ fill: am5.color(colors.secondary), fontSize: 11 });
    yRenderer.grid.template.setAll({ stroke: am5.color(colors.secondary), strokeOpacity: 0.14 });

    const yAxis = chart.yAxes.push(am5xy.ValueAxis.new(root5, {
        min: 10,
        extraMax: 0.1,
        numberFormat: "#'%'",
        renderer: yRenderer
    }));

    yAxis.children.unshift(am5.Label.new(root5, {
        text: 'Profit Margin (%)',
        rotation: -90,
        y: am5.p50,
        centerX: am5.p50,
        fill: am5.color(colors.secondary),
        fontSize: 11,
        fontWeight: '600',
        paddingBottom: 6
    }));

    // Horizontal Avg Margin Line (label pinned neatly on left above line)
    const marginRange = yAxis.createAxisRange(yAxis.makeDataItem({ value: avgMargin }));
    marginRange.get('grid').setAll({
        stroke: am5.color(colors.secondary),
        strokeOpacity: 0.45,
        strokeDasharray: [4, 4],
        strokeWidth: 1.2
    });
    marginRange.get('label').setAll({
        text: `Avg Margin ${avgMargin.toFixed(1)}%`,
        fill: am5.color(colors.secondary),
        fontSize: 10,
        fontWeight: '600',
        inside: true,
        centerY: am5.p100,
        centerX: am5.p0,
        dx: 6,
        dy: -2
    });

    // Vertical Avg Volume Line (label pinned at TOP so it never collides with X-axis numbers)
    const volRange = xAxis.createAxisRange(xAxis.makeDataItem({ value: avgUnits }));
    volRange.get('grid').setAll({
        stroke: am5.color(colors.secondary),
        strokeOpacity: 0.45,
        strokeDasharray: [4, 4],
        strokeWidth: 1.2
    });
    volRange.get('label').setAll({
        text: `Avg Vol: ${Math.round(avgUnits)}`,
        fill: am5.color(colors.secondary),
        fontSize: 10,
        fontWeight: '600',
        inside: true,
        location: 1,
        centerY: am5.p0,
        centerX: am5.p0,
        dx: 6,
        dy: 6
    });

    const categoryColorMap = {
        'Phones': colors.egypt,
        'Tablets': colors.teal,
        'Wearables': colors.amber,
        'Audio': colors.purple,
        'Accessories': colors.good,
        'Home and Display': '#E05A47'
    };

    const orderedGroups = Object.keys(CATEGORY_GROUPS).filter(g =>
        enrichedData.some(d => d.group === g)
    );

    orderedGroups.forEach(groupName => {
        const color = categoryColorMap[groupName] || colors.egypt;
        const series = chart.series.push(am5xy.LineSeries.new(root5, {
            name: groupName,
            xAxis,
            yAxis,
            valueXField: 'units',
            valueYField: 'margin',
            fill: am5.color(color),
            stroke: am5.color(color)
        }));

        series.strokes.template.set('visible', false);

        series.bullets.push((root, currentSeries, dataItem) => {
            const ctx = dataItem.dataContext;
            const radius = 6 + 14 * Math.sqrt(ctx.revenue / maxRevenue);

            const circle = am5.Circle.new(root, {
                radius,
                fill: am5.color(color),
                fillOpacity: 0.72,
                stroke: am5.color(state.theme === 'dark' ? '#171C2E' : '#FFFFFF'),
                strokeWidth: 1.5,
                cursorOverStyle: 'pointer',
                tooltipText: '[bold]{product}[/] · {group}\nUnits Sold: {units.formatNumber("#,###")}\nProfit Margin: {margin.formatNumber("#.0")}%\nRevenue: {revenue.formatNumber("#,###")}'
            });

            circle.states.create('hover', {
                fillOpacity: 1,
                scale: 1.18,
                strokeWidth: 2
            });

            return am5.Bullet.new(root, { sprite: circle });
        });

        series.data.setAll(enrichedData.filter(d => d.group === groupName));
    });

    // Interactive Legend: Click to toggle category, Hover to spotlight category bubbles
    const legend = chart.children.push(am5.Legend.new(root5, {
        centerX: am5.p50,
        x: am5.p50,
        marginTop: 10,
        useDefaultMarker: true
    }));

    legend.labels.template.setAll({
        fill: am5.color(colors.text),
        fontSize: 11,
        fontWeight: '500',
        cursorOverStyle: 'pointer'
    });

    legend.itemContainers.template.setAll({
        cursorOverStyle: 'pointer'
    });

    legend.itemContainers.template.events.on('pointerover', (ev) => {
        const hoveredSeries = ev.dataItem?.dataContext;
        chart.series.each(s => {
            s.bulletsContainer.set('opacity', s === hoveredSeries ? 1 : 0.15);
        });
    });

    legend.itemContainers.template.events.on('pointerout', () => {
        chart.series.each(s => {
            s.bulletsContainer.set('opacity', 1);
        });
    });

    legend.itemContainers.template.events.on('click', (ev) => {
        const series = ev.dataItem?.dataContext;
        if (series) {
            series.isHidden() ? series.show() : series.hide();
        }
    });

    legend.data.setAll(chart.series.values);
    chart.appear(800, 100);
}



// =========================================================
// 4. MEMBER 3: CHART 06, CHART 07 & CHART 08
// =========================================================
let root6 = null;
let root7 = null;
let root8 = null;
const chart8State = {
    dimension: 'age',
    metric: 'revenue',
    focus: 'all'
}; // added by beshoy for chart 8 state management

// CHART 06
// 1. Fetch data from Flask
function fetchChart6(qs) {

    fetch(`/get-chart6?${qs}`)
        .then(response => {
            if (!response.ok) {
                throw new Error(`Server error: ${response.status}`);
            }

            return response.json();
        })
        .then(data => {

            if (data.error) {
                throw new Error(data.error);
            }

            updateChart6(data);

        })
        .catch(error => {

            console.error('Chart 6 Error:', error);

            const container = document.getElementById('chartdiv6');
            const summaryContainer =
                document.getElementById('chart6-summary');
            const yoyContainer = document.getElementById('chart6-yoy');

            if (root6) {
                root6.dispose();
                root6 = null;
            }

            container.innerHTML =
                `<p style="padding:20px;color:red;">
                    Unable to load expenses data: ${error.message}
                </p>`;
            summaryContainer.innerHTML = '';
            yoyContainer.innerHTML = '';
        });
}


// 2. Create and update Donut Chart
function updateChart6(data) {

    // Remove previous chart
    if (root6) {
        root6.dispose();
        root6 = null;
    }

    const container = document.getElementById('chartdiv6');
    const summaryContainer =
        document.getElementById('chart6-summary');
    const yoyContainer = document.getElementById('chart6-yoy');

    container.innerHTML = '';
    summaryContainer.innerHTML = '';
    yoyContainer.innerHTML = '';

    const totalExpenses = (data || []).reduce(
        (total, item) => total + Number(item.total_expense || 0),
        0
    );
    const formatter = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: state.currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    const summaryItem = document.createElement('div');
    summaryItem.className = 'chart6-summary-item';

    const summaryLabel = document.createElement('span');
    summaryLabel.className = 'chart6-summary-label';
    summaryLabel.textContent = 'Total Expenses';

    const summaryValue = document.createElement('strong');
    summaryValue.className = 'chart6-summary-value';
    summaryValue.textContent = formatter.format(totalExpenses);

    summaryItem.appendChild(summaryLabel);
    summaryItem.appendChild(summaryValue);
    summaryContainer.appendChild(summaryItem);

    if (data && data.length > 0) {
        const comparison = data[0];
        const comparisonItem = document.createElement('div');
        comparisonItem.className =
            'chart6-summary-item chart6-summary-comparison';

        const comparisonLabel = document.createElement('span');
        comparisonLabel.className = 'chart6-summary-label';
        comparisonLabel.textContent = comparison.comparison_label;

        const comparisonValue = document.createElement('strong');
        comparisonValue.className = 'chart6-summary-value';

        const comparisonTotal = data.reduce(
            (total, item) => total + Number(item.comparison_total || 0),
            0
        );
        const previousTotal = data.reduce(
            (total, item) => total + Number(item.previous_total || 0),
            0
        );
        const hasPreviousData = data.some(item => item.has_previous_data);

        if (hasPreviousData && previousTotal > 0) {
            const change = comparisonTotal - previousTotal;
            const percentageChange = change / previousTotal * 100;
            const changeFormatter = new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: state.currency,
                notation: 'compact',
                maximumFractionDigits: 1
            });
            const sign = percentageChange > 0 ? '+' : '';
            comparisonValue.textContent =
                `${sign}${percentageChange.toFixed(1)}% ` +
                `(${changeFormatter.format(change)})`;
        } else {
            comparisonValue.textContent = 'No prior-year data';
        }

        comparisonItem.appendChild(comparisonLabel);
        comparisonItem.appendChild(comparisonValue);
        summaryContainer.appendChild(comparisonItem);

        const yoyHeading = document.createElement('span');
        yoyHeading.className = 'chart6-yoy-heading';
        yoyHeading.textContent =
            `${comparison.comparison_label} by expense type`;
        yoyContainer.appendChild(yoyHeading);

        const changeFormatter = new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: state.currency,
            notation: 'compact',
            maximumFractionDigits: 1
        });

        data.forEach(item => {
            const yoyItem = document.createElement('div');
            yoyItem.className = 'chart6-yoy-item';

            const expenseType = document.createElement('span');
            expenseType.textContent = item.expense_type;

            const yoyValue = document.createElement('strong');
            yoyValue.className = 'chart6-yoy-value';

            if (
                item.has_previous_data &&
                item.yoy_percentage !== null &&
                Number.isFinite(Number(item.yoy_percentage))
            ) {
                const percentage = Number(item.yoy_percentage);
                const sign = percentage > 0 ? '+' : '';
                yoyValue.textContent = `${sign}${percentage.toFixed(1)}%`;

                const change =
                    Number(item.comparison_total || 0) -
                    Number(item.previous_total || 0);
                yoyItem.title =
                    `Change: ${changeFormatter.format(change)}`;
            } else {
                yoyValue.textContent = 'N/A';
                yoyItem.title = 'No prior-year comparison available';
            }

            yoyItem.appendChild(expenseType);
            yoyItem.appendChild(yoyValue);
            yoyContainer.appendChild(yoyItem);
        });
    }

    if (!data || data.length === 0) {
        container.innerHTML =
            '<p style="padding:20px;">No expense data available for these filters.</p>';
        return;
    }

    // Create amCharts Root
    root6 = am5.Root.new('chartdiv6');

    root6.setThemes([
        am5themes_Animated.new(root6)
    ]);

    // Get colors from CSS
    const colors = getThemeColors();

    // Create Pie Chart with a hole (Donut)
    const chart = root6.container.children.push(
        am5percent.PieChart.new(root6, {
            innerRadius: am5.percent(55),
            layout: root6.horizontalLayout
        })
    );

    // Create Pie Series
    const series = chart.series.push(
        am5percent.PieSeries.new(root6, {
            valueField: 'value',
            categoryField: 'category',
            alignLabels: false
        })
    );

    const expenseColors = {
        Salaries: 0x2563EB,
        Marketing: 0xF59E0B,
        Rent: 0x10B981,
        Logistics: 0xEF4444,
        Utilities: 0x8B5CF6,
        Maintenance: 0x64748B
    };

    // Donut appearance
    series.slices.template.setAll({
        templateField: 'sliceSettings',
        stroke: am5.color(0xffffff),
        strokeWidth: 2,
        tooltipText:
            '{category}: {value.formatNumber("#,###.00")} ({valuePercentTotal.formatNumber("#.0")}% )'
    });

    // Hide labels and ticks around slices
    series.labels.template.set('forceHidden', true);
    series.ticks.template.set('forceHidden', true);

    // Prepare data for amCharts
    const chartData = data.map(item => ({
        category: item.expense_type,
        value: Number(item.total_expense),
        percentage: Number(item.percentage),
        sliceSettings: {
            fill: am5.color(expenseColors[item.expense_type] || 0x64748B)
        }
    }));

    // Insert data
    series.data.setAll(chartData);

    // Create legend
    const legend = chart.children.push(
        am5.Legend.new(root6, {
            centerY: am5.percent(50),
            y: am5.percent(50),
            layout: root6.verticalLayout
        })
    );

    legend.data.setAll(series.dataItems);

    // Format legend labels
    legend.labels.template.setAll({
        fill: am5.color(colors.text),
        fontSize: 12
    });

    // Animate chart
    series.appear(1000, 100);
}



// Chart 7
// 1. Fetch data from Flask
function fetchChart7(qs) {
    fetch(`/get-chart7?${qs}&metric=${state.chart7Metric}`)
        .then(response => {
            if (!response.ok) {
                throw new Error(`Server error: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            if (data.error) {
                throw new Error(data.error);
            }

            updateChart7(data);
        })
        .catch(error => {
            console.error('Chart 7 Error:', error);

            const chartContainer =
                document.getElementById('chartdiv7');

            const summaryContainer =
                document.getElementById('chart7-summary');

            if (root7) {
                root7.dispose();
                root7 = null;
            }

            chartContainer.innerHTML =
                `<p style="padding:20px;color:red;">
                    Unable to load returns data: ${error.message}
                </p>`;

            summaryContainer.innerHTML = '';
        });
}

// 2. Create and update Stacked Bar Chart with Summary
function updateChart7(data) {

    // Remove previous chart
    if (root7) {
        root7.dispose();
        root7 = null;
    }

    const chartContainer =
        document.getElementById('chartdiv7');

    const summaryContainer =
        document.getElementById('chart7-summary');

    chartContainer.innerHTML = '';
    summaryContainer.innerHTML = '';

    const reasons = data.reasons || [];
    const summary = data.summary || {};

    // 1. Update status summary
    const statuses = [
        {
            name: 'Returned',
            color: '#D64545'
        },
        {
            name: 'Exchanged',
            color: '#F2A541'
        },
        {
            name: 'Kept',
            color: '#12B3A8'
        }
    ];

    const total =
        (summary.Returned || 0) +
        (summary.Exchanged || 0) +
        (summary.Kept || 0);

    statuses.forEach(status => {

        const count = summary[status.name] || 0;
        const amount = summary[`${status.name}_value`] || 0;

        const percentage = total > 0
            ? (count / total * 100).toFixed(1)
            : '0.0';

        const item = document.createElement('div');
        item.className = 'chart7-summary-item';

        const label = document.createElement('span');
        label.className = 'chart7-summary-label';
        label.textContent = status.name;

        const value = document.createElement('strong');
        value.className = 'chart7-summary-value';
        value.textContent = state.chart7Metric === 'value'
            ? new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: state.currency,
                notation: 'compact',
                maximumFractionDigits: 1
            }).format(amount)
            : `${count.toLocaleString()} (${percentage}%)`;

        const dot = document.createElement('span');
        dot.className = 'chart7-summary-dot';
        dot.style.backgroundColor = status.color;

        item.appendChild(dot);
        item.appendChild(label);
        item.appendChild(value);

        summaryContainer.appendChild(item);
    });

    if (reasons.length === 0) {
        chartContainer.innerHTML =
            '<p style="padding:20px;">No returns data available for these filters.</p>';
        return;
    }

    // 2. Create amCharts Root
    root7 = am5.Root.new('chartdiv7');

    root7.setThemes([
        am5themes_Animated.new(root7)
    ]);

    const colors = getThemeColors();

    // 3. Create horizontal XY chart
    const chart = root7.container.children.push(
        am5xy.XYChart.new(root7, {
            panX: false,
            panY: false,
            wheelX: 'none',
            wheelY: 'none',
            layout: root7.verticalLayout
        })
    );

    // 4. Y axis: Return reasons
    const yRenderer = am5xy.AxisRendererY.new(root7, {
        inversed: true,
        minGridDistance: 30
    });

    yRenderer.labels.template.setAll({
        fill: am5.color(colors.text),
        fontSize: 11
    });

    yRenderer.grid.template.set('visible', false);

    const yAxis = chart.yAxes.push(
        am5xy.CategoryAxis.new(root7, {
            categoryField: 'return_reason',
            renderer: yRenderer
        })
    );

    // 5. X axis: Count
    const xRenderer = am5xy.AxisRendererX.new(root7, {});

    xRenderer.labels.template.setAll({
        fill: am5.color(colors.secondary),
        fontSize: 11
    });

    const xAxis = chart.xAxes.push(
        am5xy.ValueAxis.new(root7, {
            min: 0,
            extraMax: 0.05,
            numberFormat: state.chart7Metric === 'value' ? '#.#a' : '#,###',
            renderer: xRenderer
        })
    );

    // 6. Set category data
    yAxis.data.setAll(reasons);

    // 7. Helper to create each stacked series
    function createSeries(name, field, color) {

        const series = chart.series.push(
            am5xy.ColumnSeries.new(root7, {
                name: name,
                xAxis: xAxis,
                yAxis: yAxis,
                valueXField: field,
                categoryYField: 'return_reason',
                stacked: true
            })
        );

        series.columns.template.setAll({
            height: am5.percent(65),
            fill: am5.color(color),
            strokeOpacity: 0,
            tooltipText: `${name}: {${field}}`
        });

        series.data.setAll(reasons);
        series.appear(800);

        return series;
    }

    // Returned and Exchanged are stacked together
    const returnedField = state.chart7Metric === 'value' ? 'returned_value' : 'returned_count';
    const exchangedField = state.chart7Metric === 'value' ? 'exchanged_value' : 'exchanged_count';
    createSeries('Returned', returnedField, '#D64545');
    createSeries('Exchanged', exchangedField, '#F2A541');

    // 8. Legend
    const legend = chart.children.push(
        am5.Legend.new(root7, {
            centerX: am5.percent(50),
            x: am5.percent(50),
            layout: root7.horizontalLayout
        })
    );

    legend.labels.template.setAll({
        fill: am5.color(colors.text),
        fontSize: 11
    });

    legend.data.setAll(chart.series.values);

    // 9. Animate chart
    chart.appear(800, 100);
}


// Chart 8 - Customer Segments
function fetchChart8(qs) {
    const params = new URLSearchParams(qs);
    params.set('dimension', chart8State.dimension);
    params.set('metric', chart8State.metric);

    fetch(`/get-chart8?${params.toString()}`)
        .then(response => {
            if (!response.ok) {
                throw new Error(`Server error: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            if (data.error) {
                throw new Error(data.error);
            }
            updateChart8(data);
        })
        .catch(error => {
            console.error('Chart 8 Error:', error);

            const container = document.getElementById('chartdiv8');
            if (root8) {
                root8.dispose();
                root8 = null;
            }

            container.innerHTML =
                `<p style="padding:20px;color:red;">
                    Unable to load customer segment data: ${error.message}
                </p>`;
        });
}

function updateChart8(data) {
    if (root8) {
        root8.dispose();
        root8 = null;
    }

    const container = document.getElementById('chartdiv8');
    container.innerHTML = '';

    if (!data || data.length === 0) {
        container.innerHTML =
            '<p style="padding:20px;">No customer segment data available for these filters.</p>';
        return;
    }

    root8 = am5.Root.new('chartdiv8');
    root8.setThemes([
        am5themes_Animated.new(root8)
    ]);

    const colors = getThemeColors();
    const chart = root8.container.children.push(
        am5xy.XYChart.new(root8, {
            panX: false,
            panY: false,
            wheelX: 'none',
            wheelY: 'none',
            layout: root8.verticalLayout
        })
    );

    const legend = chart.children.push(
        am5.Legend.new(root8, {
            centerX: am5.percent(50),
            x: am5.percent(50),
            layout: root8.horizontalLayout
        })
    );
    legend.labels.template.setAll({
        fill: am5.color(colors.text),
        fontSize: 11
    });

    const expectedBreakdowns = chart8State.dimension === 'age'
        ? ['18-24', '25-34', '35-44', '45-54', '55+']
        : ['Android', 'iOS', 'Other'];
    const breakdownsInData = Array.from(
        new Set(data.map(item => item.breakdown))
    );
    const breakdowns = expectedBreakdowns.filter(
        value => breakdownsInData.includes(value)
    );
    breakdownsInData.forEach(value => {
        if (!breakdowns.includes(value)) {
            breakdowns.push(value);
        }
    });

    const segmentOrder = chart8State.focus === 'all'
        ? ['Regular', 'Premium', 'Business']
        : [chart8State.focus];
    const segmentValues = Array.from(
        new Set(data.map(item => item.customer_segment))
    );
    if (chart8State.focus === 'all') {
        segmentValues.forEach(value => {
            if (!segmentOrder.includes(value)) {
                segmentOrder.push(value);
            }
        });
    }

    const valuesBySegment = {};
    const totalsBySegment = {};
    segmentOrder.forEach(segment => {
        valuesBySegment[segment] = {};
        totalsBySegment[segment] = 0;
    });

    data.forEach(item => {
        const segment = item.customer_segment;
        const value = Number(item.value) || 0;
        if (!valuesBySegment[segment]) {
            valuesBySegment[segment] = {};
            totalsBySegment[segment] = 0;
        }
        valuesBySegment[segment][item.breakdown] = value;
        totalsBySegment[segment] += value;
    });

    function formatTotal(value) {
        if (chart8State.metric === 'customers') {
            return Math.round(value).toLocaleString('en-US');
        }

        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: state.currency,
            notation: 'compact',
            maximumFractionDigits: 1
        }).format(value);
    }

    const yRenderer = am5xy.AxisRendererY.new(root8, {
        inversed: true,
        minGridDistance: 30
    });
    yRenderer.labels.template.setAll({
        fill: am5.color(colors.text),
        fontSize: 11
    });
    yRenderer.grid.template.set('visible', false);

    const yAxis = chart.yAxes.push(
        am5xy.CategoryAxis.new(root8, {
            categoryField: 'customer_segment',
            renderer: yRenderer
        })
    );
    yAxis.data.setAll(
        segmentOrder.map(segment => ({ customer_segment: segment }))
    );

    const xRenderer = am5xy.AxisRendererX.new(root8, {});
    xRenderer.labels.template.setAll({
        fill: am5.color(colors.secondary),
        fontSize: 11
    });
    const numberFormat = chart8State.metric === 'customers'
        ? '#,###'
        : state.currency === 'EGP'
            ? 'EGP #,###.0a'
            : '$#,###.0a';
    const xAxis = chart.xAxes.push(
        am5xy.ValueAxis.new(root8, {
            min: 0,
            extraMax: 0.2,
            numberFormat: numberFormat,
            renderer: xRenderer
        })
    );

    const metricTitle = chart8State.metric === 'customers'
        ? 'Customer count'
        : `Revenue (${state.currency})`;
    const axisTitle = chart8State.focus !== 'all'
        ? `${metricTitle} - ${chart8State.focus} focus`
        : metricTitle;
    xAxis.children.push(
        am5.Label.new(root8, {
            text: axisTitle,
            x: am5.percent(50),
            centerX: am5.percent(50),
            fill: am5.color(colors.secondary),
            fontSize: 11,
            paddingTop: 6
        })
    );

    const breakdownColors = {
        '18-24': 0x355C8A,
        '25-34': 0x1F8A83,
        '35-44': 0xD99A2B,
        '45-54': 0x795A9E,
        '55+': 0xC65F59,
        Android: 0x1F8A83,
        iOS: 0x355C8A,
        Other: 0x82909A
    };

    breakdowns.forEach((breakdown, index) => {
        const series = chart.series.push(
            am5xy.ColumnSeries.new(root8, {
                name: breakdown,
                xAxis: xAxis,
                yAxis: yAxis,
                valueXField: 'value',
                categoryYField: 'customer_segment',
                stacked: true
            })
        );

        const seriesData = segmentOrder.map(segment => ({
            customer_segment: segment,
            value: valuesBySegment[segment][breakdown] || 0,
            total_label: formatTotal(totalsBySegment[segment] || 0)
        }));

        series.columns.template.setAll({
            height: am5.percent(60),
            fill: am5.color(breakdownColors[breakdown] || 0x64748B),
            stroke: am5.color(0xffffff),
            strokeWidth: 1,
            tooltipText: chart8State.metric === 'customers'
                ? `${breakdown}: {valueX.formatNumber("#,###")}`
                : `${breakdown}: {valueX.formatNumber("#,###.00")} ${state.currency}`
        });

        series.data.setAll(seriesData);

        if (index === breakdowns.length - 1) {
            series.bullets.push(() =>
                am5.Bullet.new(root8, {
                    locationX: 1,
                    sprite: am5.Label.new(root8, {
                        text: '{total_label}',
                        populateText: true,
                        centerY: am5.p50,
                        centerX: am5.p0,
                        dx: 8,
                        fill: am5.color(colors.text),
                        fontSize: 11,
                        fontWeight: '600'
                    })
                })
            );
        }

        series.appear(800);
    });

    legend.data.setAll(chart.series.values);
    chart.appear(800, 100);
}


// =========================================================
// 5. START-UP & GLOBAL EVENT LISTENERS (Lab 8 Slide 13)
// =========================================================
document.addEventListener('DOMContentLoaded', function () {

    // Light / Dark Theme Toggle
    document.querySelectorAll('.theme-toggle button').forEach(btn => {
        btn.addEventListener('click', function () {
            document.querySelectorAll('.theme-toggle button').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            state.theme = this.dataset.theme;
            document.documentElement.setAttribute('data-theme', state.theme);
            refreshDashboard();
        });
    });

    // Scope Radio Buttons
    document.querySelectorAll('input[name="scope"]').forEach(radio => {
        radio.addEventListener('change', function () {
            state.scope = this.value;
            refreshDashboard();
        });
    });

    // Currency Radio Buttons
    document.querySelectorAll('input[name="currency"]').forEach(radio => {
        radio.addEventListener('change', function () {
            state.currency = this.value;
            refreshDashboard();
        });
    });


// Year Dropdown
const yearFilter = document.getElementById('filter-year');

if (yearFilter) {
    yearFilter.addEventListener('change', function () {
        state.year = this.value;
        refreshDashboard();
    });
}
    // Category Checkboxes
    document.querySelectorAll('input[name="category"]').forEach(cb => {
        cb.addEventListener('change', function () {
            state.categories = Array.from(document.querySelectorAll('input[name="category"]:checked'))
                .map(el => el.value);
            refreshDashboard();
        });
    });

    // Card-level controls
    document.querySelectorAll('.pill-toggle button').forEach(btn => {
        btn.addEventListener('click', function () {
            const group = this.parentElement;
            group.querySelectorAll('button').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            if (group.id === 'toggle-chart1') state.chart1View = this.dataset.val;
            if (group.id === 'toggle-chart3') state.chart3Metric = this.dataset.val;
            if (group.id === 'toggle-chart7') state.chart7Metric = this.dataset.val;
            if (group.id === 'toggle-chart8') chart8State.dimension = this.dataset.val;
            refreshDashboard();
        });
    });

    // Initial Load
    refreshDashboard();
});
