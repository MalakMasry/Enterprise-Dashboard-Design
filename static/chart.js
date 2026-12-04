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