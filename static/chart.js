// =========================================================
// 1. SHARED GLOBAL STATE & HELPERS
// =========================================================
const state = {
    scope: 'egypt',
    currency: 'USD',
    year: 'all',
    categories: ['Phones', 'Tablets', 'Wearables', 'Audio', 'Accessories'],
    theme: 'light'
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
    // TODO (Member 1): fetch(`/get-kpis?${qs}`) -> updateKPIs(data)
}
function updateKPIs(data) {
    // TODO (Member 1): Populate #kpi-revenue, #kpi-margin, #kpi-target, #kpi-return
}

function fetchChart1(qs) {
    // TODO (Member 1): fetch(`/get-chart1?${qs}`) -> updateChart1(data)
}
function updateChart1(data) {
    // TODO (Member 1): Dispose root1 if exists, render Line Chart in "chartdiv1"
}

function fetchChart2(qs) {
    // TODO (Member 1): fetch(`/get-chart2?${qs}`) -> updateChart2(data)
}
function updateChart2(data) {
    // TODO (Member 1): Dispose root2 if exists, render Bullet Target Bar Chart in "chartdiv2"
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
    fetch(`/get-chart7?${qs}`)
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
        value.textContent =
            `${count.toLocaleString()} (${percentage}%)`;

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
    createSeries('Returned', 'returned_count', '#D64545');
    createSeries('Exchanged', 'exchanged_count', '#F2A541');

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

    // Card-level Pill Toggles (Charts 1, 3, 7, 8)
    document.querySelectorAll('.pill-toggle button').forEach(btn => {
        btn.addEventListener('click', function () {
            const group = this.parentElement;
            group.querySelectorAll('button').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            refreshDashboard();
        });
    });

    // Initial Load
    refreshDashboard();
});

// Chart 8 controls only refresh Chart 8 and do not trigger shared dashboard filters.
document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.chart8-toggle button').forEach(button => {
        button.addEventListener('click', function () {
            const group = this.parentElement;
            group.querySelectorAll('button').forEach(groupButton => {
                groupButton.classList.remove('active');
                groupButton.setAttribute('aria-pressed', 'false');
            });

            this.classList.add('active');
            this.setAttribute('aria-pressed', 'true');

            if (this.dataset.dimension) {
                chart8State.dimension = this.dataset.dimension;
            }
            if (this.dataset.metric) {
                chart8State.metric = this.dataset.metric;
            }
            if (this.dataset.focus) {
                chart8State.focus = this.dataset.focus;
            }

            fetchChart8(getQueryString());
        });
    });
});