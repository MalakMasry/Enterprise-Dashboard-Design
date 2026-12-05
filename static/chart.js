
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

let drilldownCategory = null;


// =========================================================
// CHART 03: Branches & Sales Channels
// =========================================================

function fetchChart3(qs) {

    fetch(`/get-chart3?${qs}`)
        .then(response => response.json())
        .then(data => {
            updateChart3(data);
        })
        .catch(error => console.error('Error:', error));
}


function updateChart3(data) {

    if (root3) {
        root3.dispose();
    }

    am5.ready(function () {

        root3 = am5.Root.new("chartdiv3");

        root3.setThemes([
            am5themes_Animated.new(root3)
        ]);

        var chart = root3.container.children.push(
            am5xy.XYChart.new(root3, {
                layout: root3.verticalLayout,
                panX: true,
                panY: true,
                wheelX: "panX",
                wheelY: "zoomX",
                pinchZoomX: true
            })
        );

        var legend = chart.children.unshift(
            am5.Legend.new(root3, {
                centerX: am5.p50,
                x: am5.p50,
                layout: root3.horizontalLayout
            })
        );

        legend.labels.template.setAll({
            fontSize: 10
        });

        legend.markers.template.setAll({
            width: 10,
            height: 10
        });

        var cursor = chart.set("cursor",
            am5xy.XYCursor.new(root3, {})
        );

        cursor.lineY.set("visible", false);

        var xRenderer = am5xy.AxisRendererX.new(root3, {
            minGridDistance: 10
        });

        xRenderer.labels.template.setAll({
            fontSize: 10,
            rotation: -35,
            centerY: am5.p50,
            centerX: am5.p100
        });

        var xAxis = chart.xAxes.push(
            am5xy.CategoryAxis.new(root3, {
                categoryField: "branch",
                renderer: xRenderer,
                tooltip: am5.Tooltip.new(root3, {})
            })
        );

        var yAxis = chart.yAxes.push(
            am5xy.ValueAxis.new(root3, {
                min: 0,
                renderer: am5xy.AxisRendererY.new(root3, {
                    strokeOpacity: 0.1
                })
            })
        );

        var branches = [...new Set(
            data.map(item =>
                String(item.branch).replace("Samsung Store - ", "")
            )
        )];

        xAxis.data.setAll(
            branches.map(branch => ({
                branch: branch
            }))
        );

        var channels = [...new Set(
            data.map(item => item.channel)
        )];

        channels.forEach(function (channel) {

            var series = chart.series.push(
                am5xy.ColumnSeries.new(root3, {
                    name: channel,
                    xAxis: xAxis,
                    yAxis: yAxis,
                    valueYField: "value",
                    categoryXField: "branch",
                    clustered: true,
                    tooltip: am5.Tooltip.new(root3, {
                        labelText: "{name}\nBranch: {categoryX}\nSales: {valueY}"
                    })
                })
            );

            var seriesData = branches.map(function (branch) {

                var item = data.find(function (record) {

                    return String(record.branch).replace("Samsung Store - ", "") === branch &&
                           record.channel === channel;

                });

                return {
                    branch: branch,
                    value: item ? Number(item.value) : 0
                };

            });

            series.columns.template.setAll({
                cornerRadiusTL: 5,
                cornerRadiusTR: 5
            });

            series.data.setAll(seriesData);

            series.appear(1000);
        });

        legend.data.setAll(chart.series.values);

        chart.appear(1000, 100);

    });
}


// =========================================================
// CHART 04: Revenue by Category + Drill Down
// =========================================================

function fetchChart4(qs) {

    let url = `/get-chart4?${qs}`;

    if (drilldownCategory) {
        url += `&drilldown=${encodeURIComponent(drilldownCategory)}`;
    }

    fetch(url)
        .then(response => response.json())
        .then(data => {
            updateChart4(data);
        })
        .catch(error => console.error('Error:', error));
}


function updateChart4(data) {

    if (root4) {
        root4.dispose();
    }

    am5.ready(function () {

        root4 = am5.Root.new("chartdiv4");

        root4.numberFormatter.set(
            "numberFormat",
            state.currency === "EGP" ? "#,### 'EGP'" : "$#,###"
        );

        root4.setThemes([
            am5themes_Animated.new(root4)
        ]);

        var chart = root4.container.children.push(
            am5xy.XYChart.new(root4, {
                panX: true,
                panY: false,
                wheelX: "panX",
                wheelY: "zoomX"
            })
        );

        var xRenderer = am5xy.AxisRendererX.new(root4, {
            minGridDistance: 10
        });

        xRenderer.labels.template.setAll({
            fontSize: 10,
            rotation: -25,
            centerY: am5.p50,
            centerX: am5.p100,
            maxWidth: 95,
            oversizedBehavior: "truncate"
        });

        var xAxis = chart.xAxes.push(
            am5xy.CategoryAxis.new(root4, {
                categoryField: drilldownCategory ? "product" : "category",
                renderer: xRenderer,
                tooltip: am5.Tooltip.new(root4, {})
            })
        );

        var yAxis = chart.yAxes.push(
            am5xy.ValueAxis.new(root4, {
                min: 0,
                renderer: am5xy.AxisRendererY.new(root4, {})
            })
        );

        var series = chart.series.push(
            am5xy.ColumnSeries.new(root4, {
                name: "Revenue",
                xAxis: xAxis,
                yAxis: yAxis,
                valueYField: "value",
                categoryXField: drilldownCategory ? "product" : "category",
                tooltip: am5.Tooltip.new(root4, {
                    labelText: "{categoryX}: {valueY}"
                })
            })
        );

        xAxis.data.setAll(data);
        series.data.setAll(data);

        series.columns.template.setAll({
            cornerRadiusTL: 5,
            cornerRadiusTR: 5,
            cursorOverStyle: "pointer"
        });

        series.columns.template.adapters.add(
            "fill",
            function(fill, target) {
                return root4.interfaceColors.get("primaryButton");
            }
        );

        series.columns.template.events.on("click", function(ev) {

            if (!drilldownCategory && ev.target.dataItem) {

                drilldownCategory =
                    ev.target.dataItem.dataContext.category;

                fetchChart4(getQueryString());

            }

        });

        var resetButton = document.getElementById("reset-chart4");

        if (resetButton) {

            resetButton.style.display =
                drilldownCategory ? "block" : "none";

            resetButton.onclick = function() {

                drilldownCategory = null;

                fetchChart4(getQueryString());

            };

        }

        series.appear(1000);
        chart.appear(1000, 100);

    });
}


// =========================================================
// CHART 05: Product Performance Bubble Chart
// =========================================================

function fetchChart5(qs) {

    fetch(`/get-chart5?${qs}`)
        .then(response => response.json())
        .then(data => {
            updateChart5(data);
        })
        .catch(error => console.error('Error:', error));
}




function updateChart5(data) {
    if (root5) {
        root5.dispose();
    }

    root5 = am5.Root.new("chartdiv5");
    root5.setThemes([am5themes_Animated.new(root5)]);

    let chart = root5.container.children.push(
        am5xy.XYChart.new(root5, {
            panX: true,
            panY: true,
            wheelX: "zoomX",
            wheelY: "zoomY",
            layout: root5.verticalLayout
        })
    );

    let unitsValues = data.map(item => Number(item.units) || 0);
    let marginValues = data.map(item => Number(item.margin) || 0);

    let unitsRange = Math.max(...unitsValues) - Math.min(...unitsValues);
    let marginRange = Math.max(...marginValues) - Math.min(...marginValues);

    let unitsOffset = unitsRange * 0.025 || 1;
    let marginOffset = marginRange * 0.025 || 1;

    let chartData = data.map((item, index) => {
        let angle = index * 2.4;

        return {
            ...item,
            plotUnits: Number(item.units) + Math.cos(angle) * unitsOffset,
            plotMargin: Number(item.margin) + Math.sin(angle) * marginOffset
        };
    });

    let maxRevenue = Math.max(
        ...data.map(item => Number(item.revenue) || 0),
        1
    );

    let xAxis = chart.xAxes.push(
        am5xy.ValueAxis.new(root5, {
            renderer: am5xy.AxisRendererX.new(root5, {}),
            min: 0
        })
    );

    let yAxis = chart.yAxes.push(
        am5xy.ValueAxis.new(root5, {
            renderer: am5xy.AxisRendererY.new(root5, {}),
            min: 0
        })
    );

    let series = chart.series.push(
        am5xy.LineSeries.new(root5, {
            xAxis: xAxis,
            yAxis: yAxis,
            valueXField: "plotUnits",
            valueYField: "plotMargin",
            tooltip: am5.Tooltip.new(root5, {
                labelText: "{product}\nUnits: {units}\nMargin: {margin}%\nRevenue: {revenue}"
            })
        })
    );

    series.strokes.template.set("visible", false);

    series.bullets.push(function(root, series, dataItem) {
        let revenue = Number(dataItem.dataContext.revenue) || 0;
        let radius = 6 + 14 * Math.sqrt(revenue / maxRevenue);

        return am5.Bullet.new(root, {
            sprite: am5.Circle.new(root, {
                radius: radius,
                fill: series.get("fill"),
                fillOpacity: 0.65,
                stroke: root.interfaceColors.get("background"),
                strokeWidth: 2
            })
        });
    });

    series.data.setAll(chartData);

    chart.set("cursor", am5xy.XYCursor.new(root5, {}));

    chart.appear(1000, 100);
    series.appear(1000);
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
            refreshDashboard();
        });
    });

    // Initial Load
    refreshDashboard();
});
