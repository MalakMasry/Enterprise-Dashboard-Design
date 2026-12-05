// =========================================================
// 1. SHARED GLOBAL STATE & HELPERS
// =========================================================
const state = {
    scope: 'egypt',
    currency: 'USD',
    year: 'all',
        categories: ['Phones', 'Tablets', 'Wearables', 'Audio', 'Accessories', 'Home and Display'],
    theme: 'light',
    chart1View: 'smooth'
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

// Builds URL query string from current global filters (e.g., "scope=egypt&currency=USD...")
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
        .then(res => res.json())
        .then(data => updateKPIs(data))
        .catch(err => console.error('KPI fetch failed:', err));
}

function updateKPIs(data) {
    // ----- Revenue card -----
    const r = data.revenue;
    const symbol = state.currency === 'EGP' ? 'EGP ' : '$';

    document.getElementById('kpi-revenue-title').textContent = r.label.toUpperCase();
    document.getElementById('kpi-revenue').textContent =
        r.value === null ? '—' : symbol + (r.value / 1e6).toFixed(1) + 'M';

    const delta = document.getElementById('kpi-revenue-delta');
    if (r.change === null) {
        delta.textContent = '';
        delta.className = 'kpi-delta';
    } else {
        delta.textContent = (r.change >= 0 ? '▲ ' : '▼ ') + Math.abs(r.change) + '% vs previous year';
        delta.className = 'kpi-delta ' + (r.change >= 0 ? 'positive' : 'negative');
    }

    // ----- Return rate card -----
    const ret = data.returns;
    document.getElementById('kpi-return').textContent =
        ret.value === null ? '—' : ret.value.toFixed(1) + '%';

    const retDelta = document.getElementById('kpi-return-delta');
    if (ret.change === null) {
        retDelta.textContent = '';
        retDelta.className = 'kpi-delta';
    } else {
        retDelta.textContent = (ret.change > 0 ? '▲ ' : '▼ ') + Math.abs(ret.change) + ' pts vs previous year';
        // For returns, DOWN is good
        retDelta.className = 'kpi-delta ' + (ret.change <= 0 ? 'positive' : 'negative');
    }

    // ----- Profit margin card -----
    const m = data.margin;
    document.getElementById('kpi-margin').textContent =
        m.value === null ? '—' : m.value.toFixed(1) + '%';

    const mDelta = document.getElementById('kpi-margin-delta');
    if (m.change === null) {
        mDelta.textContent = '';
        mDelta.className = 'kpi-delta';
    } else {
        mDelta.textContent = (m.change >= 0 ? '▲ ' : '▼ ') + Math.abs(m.change) + ' pts vs previous year';
        mDelta.className = 'kpi-delta ' + (m.change >= 0 ? 'positive' : 'negative');
    }

    // ----- Target achievement card -----
    const t = data.target;
    document.getElementById('kpi-target').textContent =
        t.value === null ? '—' : t.value.toFixed(0) + '%';

    const tDelta = document.getElementById('kpi-target-delta');
    if (t.value === null) {
        tDelta.textContent = 'No targets yet';
        tDelta.className = 'kpi-delta';
    } else {
        const gap = Math.abs(t.gap);
        tDelta.textContent = gap + (t.gap >= 0 ? ' pts above target' : ' pts below target');
        tDelta.className = 'kpi-delta ' +
            (t.value >= 100 ? 'positive' : t.value >= 90 ? 'warning' : 'negative');
    }
}

function fetchChart1(qs) {
    fetch(`/get-chart1?${qs}&view=${state.chart1View}`)
        .then(res => res.json())
        .then(data => updateChart1(data))
        .catch(err => console.error('Chart 1 fetch failed:', err));
}

function updateChart1(data) {
    // Remove the old chart before drawing a new one
    if (root1) { root1.dispose(); root1 = null; }
    if (!data.series || data.series.length === 0) return;

    const c = getThemeColors();

    root1 = am5.Root.new("chartdiv1");
    root1.setThemes([am5themes_Animated.new(root1)]);

    const chart = root1.container.children.push(am5xy.XYChart.new(root1, {
        panX: false, panY: false, wheelX: "none", wheelY: "none",
        layout: root1.verticalLayout
    }));

    // X axis: months
    const xAxis = chart.xAxes.push(am5xy.DateAxis.new(root1, {
        baseInterval: { timeUnit: "month", count: 1 },
        renderer: am5xy.AxisRendererX.new(root1, { minGridDistance: 60 })
    }));

    // Y axis: revenue (or index)
    const yAxis = chart.yAxes.push(am5xy.ValueAxis.new(root1, {
        numberFormat: state.chart1View === 'indexed' ? "#" : "#.#a",
        renderer: am5xy.AxisRendererY.new(root1, {})
    }));

    // Axis text and grid colors follow the theme
    [xAxis, yAxis].forEach(axis => {
        axis.get("renderer").labels.template.setAll({ fill: am5.color(c.secondary), fontSize: 11 });
        axis.get("renderer").grid.template.setAll({ stroke: am5.color(c.secondary), strokeOpacity: 0.2 });
    });

    // Dates arrive as text ("2024-01-01"); amCharts needs timestamps
    const rows = data.rows.map(r => ({ ...r, date: new Date(r.date).getTime() }));

    const palette = [c.egypt, c.teal, c.amber, c.purple, c.global, c.good];

    data.series.forEach((name, i) => {
        let color = palette[i % palette.length];
        if (name === 'Egypt') color = c.egypt;
        if (name.startsWith('Global')) color = c.global;

        const series = chart.series.push(am5xy.LineSeries.new(root1, {
            name: name,
            xAxis: xAxis,
            yAxis: yAxis,
            valueYField: name,
            valueXField: "date",
            stroke: am5.color(color),
            tooltip: am5.Tooltip.new(root1, { labelText: "{name}: {valueY.formatNumber('#,###')}" })
        }));
        series.strokes.template.setAll({ strokeWidth: 2.5 });
        series.data.setAll(rows);
        series.appear(800);
    });

    chart.set("cursor", am5xy.XYCursor.new(root1, { behavior: "none" }));

    const legend = chart.children.push(am5.Legend.new(root1, { centerX: am5.p50, x: am5.p50 }));
    legend.labels.template.setAll({ fill: am5.color(c.text), fontSize: 11 });
    legend.data.setAll(chart.series.values);

    chart.appear(800, 100);
}

function fetchChart2(qs) {
    fetch(`/get-chart2?${qs}`)
        .then(res => res.json())
        .then(data => updateChart2(data))
        .catch(err => console.error('Chart 2 fetch failed:', err));
}

function updateChart2(data) {
    if (root2) { root2.dispose(); root2 = null; }
    if (!data || data.length === 0) return;

    const c = getThemeColors();

    // Bar color shows how each branch is doing against its target
    data.forEach(d => {
        let color = d.kind === 'global' ? c.global : c.egypt;   // grey for the global benchmark
        if (d.achievement !== null) {
            color = d.achievement >= 100 ? c.good : d.achievement >= 90 ? c.warning : c.bad;
        }
        d.columnSettings = { fill: am5.color(color) };
    });

    root2 = am5.Root.new("chartdiv2");
    root2.setThemes([am5themes_Animated.new(root2)]);

    const chart = root2.container.children.push(am5xy.XYChart.new(root2, {
        panX: false, panY: false, wheelX: "none", wheelY: "none"
    }));

    // Y axis: one row per branch
    const yAxis = chart.yAxes.push(am5xy.CategoryAxis.new(root2, {
        categoryField: "branch",
        renderer: am5xy.AxisRendererY.new(root2, { minGridDistance: 20, cellStartLocation: 0.15, cellEndLocation: 0.85 })
    }));
    yAxis.data.setAll(data);

    // X axis: revenue
    const xAxis = chart.xAxes.push(am5xy.ValueAxis.new(root2, {
        numberFormat: "#.#a",
        min: 0,
        renderer: am5xy.AxisRendererX.new(root2, {})
    }));

    [xAxis, yAxis].forEach(axis => {
        axis.get("renderer").labels.template.setAll({ fill: am5.color(c.secondary), fontSize: 11 });
        axis.get("renderer").grid.template.setAll({ stroke: am5.color(c.secondary), strokeOpacity: 0.2 });
    });

    // Revenue bars
    const bars = chart.series.push(am5xy.ColumnSeries.new(root2, {
        name: "Revenue",
        xAxis: xAxis,
        yAxis: yAxis,
        valueXField: "revenue",
        categoryYField: "branch",
        tooltip: am5.Tooltip.new(root2, {
            labelText: "{categoryY}\nRevenue: {valueX.formatNumber('#,###')}\nTarget: {target.formatNumber('#,###')}\nAchieved: {achievement}%"
        })
    }));
    bars.columns.template.setAll({ templateField: "columnSettings", cornerRadiusTR: 3, cornerRadiusBR: 3 });
    bars.data.setAll(data);

    // Target marker: a thin vertical line on each bar's row
    const markers = chart.series.push(am5xy.LineSeries.new(root2, {
        name: "Target",
        xAxis: xAxis,
        yAxis: yAxis,
        valueXField: "target",
        categoryYField: "branch",
        strokeOpacity: 0
    }));
    markers.bullets.push(function () {
        return am5.Bullet.new(root2, {
            locationY: 0.5,
            sprite: am5.Rectangle.new(root2, {
                width: 3, height: 26,
                centerX: am5.p50, centerY: am5.p50,
                fill: am5.color(c.text)
            })
        });
    });
    markers.data.setAll(data);

    chart.set("cursor", am5xy.XYCursor.new(root2, { behavior: "none" }));
    bars.appear(800);
    chart.appear(800, 100);
}


// =========================================================
// 3. MEMBER 2: CHART 03, CHART 04 & CHART 05
// =========================================================
let root3 = null;
let root4 = null;
let root5 = null;

function fetchChart3(qs) {
    // TODO (Member 2): fetch(`/get-chart3?${qs}`) -> updateChart3(data)
}
function updateChart3(data) {
    // TODO (Member 2): Dispose root3 if exists, render Clustered Column Chart in "chartdiv3"
}

function fetchChart4(qs) {
    // TODO (Member 2): fetch(`/get-chart4?${qs}`) -> updateChart4(data)
}
function updateChart4(data) {
    // TODO (Member 2): Dispose root4 if exists, render Drill-down Column Chart in "chartdiv4"
}

function fetchChart5(qs) {
    // TODO (Member 2): fetch(`/get-chart5?${qs}`) -> updateChart5(data)
}
function updateChart5(data) {
    // TODO (Member 2): Dispose root5 if exists, render Quadrant Bubble Scatter in "chartdiv5"
}


// =========================================================
// 4. MEMBER 3: CHART 06, CHART 07 & CHART 08
// =========================================================
let root6 = null;
let root7 = null;
let root8 = null;

function fetchChart6(qs) {
    // TODO (Member 3): fetch(`/get-chart6?${qs}`) -> updateChart6(data)
}
function updateChart6(data) {
    // TODO (Member 3): Dispose root6 if exists, render Donut Chart in "chartdiv6"
}

function fetchChart7(qs) {
    // TODO (Member 3): fetch(`/get-chart7?${qs}`) -> updateChart7(data)
}
function updateChart7(data) {
    // TODO (Member 3): Dispose root7 if exists, render Stacked Returns Bar Chart in "chartdiv7"
}

function fetchChart8(qs) {
    // TODO (Member 3): fetch(`/get-chart8?${qs}`) -> updateChart8(data)
}
function updateChart8(data) {
    // TODO (Member 3): Dispose root8 if exists, render Stacked Segments Bar Chart in "chartdiv8"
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
    document.getElementById('filter-year').addEventListener('change', function () {
        state.year = this.value;
        refreshDashboard();
    });

    // Category Checkboxes
    document.querySelectorAll('input[name="category"]').forEach(cb => {
        cb.addEventListener('change', function () {
            state.categories = Array.from(document.querySelectorAll('input[name="category"]:checked'))
                .map(el => el.value);
            refreshDashboard();
        });
    });

    // Card-level Pill Toggles (Charts 1, 3, 7, 8)
    document.querySelectorAll('.pill-toggle button').forEach(btn => {
        btn.addEventListener('click', function () {
            const group = this.parentElement;
            group.querySelectorAll('button').forEach(b => b.classList.remove('active'));
            this.classList.add('active');

            if (group.id === 'toggle-chart1') state.chart1View = this.dataset.val;   // <- add this line

            refreshDashboard();
        });
    });

    // Initial Load
    refreshDashboard();
});