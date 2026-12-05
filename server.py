from flask import Flask, jsonify, render_template, request
import pandas as pd
from sqlalchemy import create_engine

db_url = 'sqlite:///enterprise.db'
engine = create_engine(db_url, echo=True)

app = Flask(__name__)


# =========================================================
# 1. SHARED FILTER HELPER (Used by all 3 team members)
# =========================================================
# Maps each checkbox on the page to the category names stored in the database
CATEGORY_GROUPS = {
    'Phones': ['Galaxy A', 'Galaxy M', 'Galaxy S', 'Galaxy Z'],
    'Tablets': ['Galaxy Tab'],
    'Wearables': ['Galaxy Watch'],
    'Audio': ['Galaxy Buds'],
    'Accessories': ['Accessories'],
    'Home and Display': ['Appliances', 'Monitor', 'Smart TV'],
}

def get_filters(year_override=None):
    scope = request.args.get('scope', 'egypt')          # 'egypt' or 'global'
    currency = request.args.get('currency', 'USD')      # 'USD' or 'EGP'
    year = year_override or request.args.get('year', 'all')             # 'all' or e.g. '2025'
    categories = request.args.getlist('category')       # ['Phones', 'Tablets', ...]

    curr_col = 'egp' if currency == 'EGP' else 'usd'
    conditions = []

    if scope == 'egypt':
        conditions.append("l.country = 'Egypt'")
    if year != 'all':
        conditions.append(f"s.year = {int(year)}")
    if categories:
        db_cats = [name for group in categories for name in CATEGORY_GROUPS.get(group, [group])]
        cats_str = ", ".join([f"'{c}'" for c in db_cats])
        conditions.append(f"p.category IN ({cats_str})")

    where_sql = ("WHERE " + " AND ".join(conditions)) if conditions else ""
    return where_sql, curr_col, scope, year, categories


# =========================================================
# 2. HOME ROUTE (Lab 8 Slide 9)
# =========================================================
@app.route('/')
def index():
    return render_template('index.html')


# =========================================================
# 3. MEMBER 1 ROUTES: KPIs, Chart 01 & Chart 02
# =========================================================
def get_revenue(year_override=None):
    where_sql, curr_col, scope, year, categories = get_filters(year_override)
    sql = f"""
        SELECT SUM(s.revenue_{curr_col}) AS revenue
        FROM Sales s
        JOIN Locations l ON s.location_id = l.location_id
        JOIN Products p ON s.product_id = p.product_id
        {where_sql}
    """
    value = pd.read_sql(sql, engine)["revenue"].iloc[0]
    return None if pd.isna(value) else float(value)

def get_return_rate(year_override=None):
    where_sql, curr_col, scope, year, categories = get_filters(year_override)
    sql = f"""
        SELECT SUM(CASE WHEN s.return_status IN ('Returned', 'Exchanged') THEN 1 ELSE 0 END) * 100.0
               / COUNT(*) AS return_rate
        FROM Sales s
        JOIN Locations l ON s.location_id = l.location_id
        JOIN Products p ON s.product_id = p.product_id
        {where_sql}
    """
    value = pd.read_sql(sql, engine)["return_rate"].iloc[0]
    return None if pd.isna(value) else float(value)

def get_profit_margin(year_override=None):
    _, _, scope, year, _ = get_filters(year_override)

    # Only scope and year apply to the margin (no category, always USD)
    conditions = []
    if scope == 'egypt':
        conditions.append("l.country = 'Egypt'")
    if year != 'all':
        conditions.append(f"s.year = {int(year)}")
    where_sql = ("WHERE " + " AND ".join(conditions)) if conditions else ""

    sql = f"""
        SELECT SUM(s.revenue_usd) AS revenue,
               SUM(s.units_sold * pc.unit_cost_usd) AS cost
        FROM Sales s
        JOIN Locations l ON s.location_id = l.location_id
        JOIN Product_Costs pc ON pc.product_id = s.product_id
             AND pc.year = s.year
             AND pc.market = CASE WHEN l.country = 'Egypt' THEN 'Egypt' ELSE 'Global' END
        {where_sql}
    """
    row = pd.read_sql(sql, engine).iloc[0]

    exp_conditions = []
    if scope == 'egypt':
        exp_conditions.append("market = 'Egypt'")
    if year != 'all':
        exp_conditions.append(f"year = {int(year)}")
    exp_where = ("WHERE " + " AND ".join(exp_conditions)) if exp_conditions else ""
    expenses = pd.read_sql(f"SELECT SUM(amount_usd) AS e FROM Expenses {exp_where}", engine)["e"].iloc[0]

    if pd.isna(row["revenue"]) or row["revenue"] == 0:
        return None
    expenses = 0 if pd.isna(expenses) else float(expenses)
    return (float(row["revenue"]) - float(row["cost"]) - expenses) / float(row["revenue"]) * 100

def get_target_achievement(year_override=None):
    _, _, _, year, _ = get_filters(year_override)

    rev_where = "WHERE l.country = 'Egypt'"
    if year != 'all':
        rev_where += f" AND s.year = {int(year)}"
    revenue = pd.read_sql(f"""
        SELECT SUM(s.revenue_usd) AS v
        FROM Sales s JOIN Locations l ON s.location_id = l.location_id
        {rev_where}
    """, engine)["v"].iloc[0]

    tgt_where = f"WHERE year = {int(year)}" if year != 'all' else ""
    target = pd.read_sql(f"SELECT SUM(target_revenue_usd) AS v FROM Sales_Targets {tgt_where}", engine)["v"].iloc[0]

    if pd.isna(target) or target == 0 or pd.isna(revenue):
        return None
    return float(revenue) / float(target) * 100

@app.route('/get-kpis')
def get_kpis():
    year = request.args.get('year', 'all')
    scope = request.args.get('scope', 'egypt')

    # ----- Revenue -----
    revenue = get_revenue()
    revenue_change = None
    if year != 'all':
        previous = get_revenue(str(int(year) - 1))
        if revenue is not None and previous:
            revenue_change = round((revenue - previous) / previous * 100, 1)

    # ----- Return rate -----
    return_rate = get_return_rate()
    return_change = None
    if year != 'all':
        previous_rate = get_return_rate(str(int(year) - 1))
        if return_rate is not None and previous_rate is not None:
            return_change = round(return_rate - previous_rate, 1)

    # ----- Profit margin -----
    margin = get_profit_margin()
    margin_change = None
    if year != 'all':
        previous_margin = get_profit_margin(str(int(year) - 1))
        if margin is not None and previous_margin is not None:
            margin_change = round(margin - previous_margin, 1)

    # ----- Target achievement -----
    target = get_target_achievement()

    return jsonify({
        "revenue": {
            "label": "Egypt revenue" if scope == 'egypt' else "Company revenue",
            "value": round(revenue, 2) if revenue is not None else None,
            "change": revenue_change,
        },
        "returns": {
            "value": round(return_rate, 1) if return_rate is not None else None,
            "change": return_change,
        },
        "margin": {
            "value": round(margin, 1) if margin is not None else None,
            "change": margin_change,
        },
        "target": {
            "value": round(target, 0) if target is not None else None,
            "gap": round(target - 100, 1) if target is not None else None,
        },
    })


@app.route('/get-chart1')
def get_chart1():
    where_sql, curr_col, scope, year, categories = get_filters()
    view = request.args.get('view', 'smooth')          # 'actual' or 'indexed'
    GLOBAL_NAME = 'Global (avg per country)'

    if scope == 'egypt':
        # One line per Egypt branch
        sql = f"""
            SELECT s.year * 100 + s.month AS ym,
                   b.branch_name AS series,
                   SUM(s.revenue_{curr_col}) AS value
            FROM Sales s
            JOIN Locations l ON s.location_id = l.location_id
            JOIN Products p ON s.product_id = p.product_id
            JOIN Branches b ON s.branch_id = b.branch_id
            {where_sql}
            GROUP BY ym, series
        """
    else:
        # Two lines: Egypt, and everything else
        sql = f"""
            SELECT s.year * 100 + s.month AS ym,
                   CASE WHEN l.country = 'Egypt' THEN 'Egypt' ELSE '{GLOBAL_NAME}' END AS series,
                   SUM(s.revenue_{curr_col}) AS value
            FROM Sales s
            JOIN Locations l ON s.location_id = l.location_id
            JOIN Products p ON s.product_id = p.product_id
            {where_sql}
            GROUP BY ym, series
        """

    df = pd.read_sql(sql, engine)
    if df.empty:
        return jsonify({"series": [], "rows": []})

    wide = df.pivot_table(index='ym', columns='series', values='value', fill_value=0)

    if scope == 'egypt':
        wide = wide[wide.sum().nlargest(6).index]       # keep the top 6 branches
    elif GLOBAL_NAME in wide.columns:
        n = pd.read_sql("SELECT COUNT(DISTINCT country) AS n FROM Locations WHERE country != 'Egypt'", engine)["n"].iloc[0]
        wide[GLOBAL_NAME] = wide[GLOBAL_NAME] / n       # total / number of countries

    if view in ('smooth', 'indexed'):
        wide = wide.rolling(3, min_periods=3).mean().dropna()    # 3-month moving average

    if view == 'indexed':
        for col in wide.columns:
            positive = wide[col][wide[col] > 0]
            wide[col] = 0 if positive.empty else wide[col] / positive.iloc[0] * 100

    rows = []
    for ym, values in wide.iterrows():
        row = {"date": f"{ym // 100}-{ym % 100:02d}-01"}
        for name in wide.columns:
            row[name] = round(float(values[name]), 2)
        rows.append(row)

    return jsonify({"series": list(wide.columns), "rows": rows})


@app.route('/get-chart2')
def get_chart2():
    _, _, scope, year, _ = get_filters()
    col = 'egp' if request.args.get('currency') == 'EGP' else 'usd'

    if scope == 'global':
        yr = f"AND s.year = {int(year)}" if year != 'all' else ""
        t_year = f"WHERE year = {int(year)}" if year != 'all' else ""

        egypt_rev = pd.read_sql(f"""
            SELECT SUM(s.revenue_usd) AS v
            FROM Sales s JOIN Locations l ON s.location_id = l.location_id
            WHERE l.country = 'Egypt' {yr}""", engine)["v"].iloc[0]
        global_rev = pd.read_sql(f"""
            SELECT SUM(s.revenue_usd) AS v
            FROM Sales s JOIN Locations l ON s.location_id = l.location_id
            WHERE l.country != 'Egypt' {yr}""", engine)["v"].iloc[0]
        n = pd.read_sql("SELECT COUNT(DISTINCT country) AS n FROM Locations WHERE country != 'Egypt'", engine)["n"].iloc[0]
        egypt_target = pd.read_sql(f"SELECT SUM(target_revenue_usd) AS v FROM Sales_Targets {t_year}", engine)["v"].iloc[0]

        egypt_rev = 0 if pd.isna(egypt_rev) else float(egypt_rev)
        global_avg = 0 if pd.isna(global_rev) else float(global_rev) / n
        target = None if pd.isna(egypt_target) or egypt_target == 0 else float(egypt_target)

        return jsonify([
            {"branch": "Global (avg per country)", "revenue": round(global_avg, 2),
             "target": None, "achievement": None, "kind": "global"},
            {"branch": "Egypt (total)", "revenue": round(egypt_rev, 2),
             "target": round(target, 2) if target is not None else None,
             "achievement": round(egypt_rev / target * 100, 1) if target is not None else None,
             "kind": "egypt"},
        ])

    rev_where = "WHERE l.country = 'Egypt'"
    tgt_where = ""
    if year != 'all':
        rev_where += f" AND s.year = {int(year)}"
        tgt_where = f"WHERE t.year = {int(year)}"

    revenue = pd.read_sql(f"""
        SELECT b.branch_name AS branch, SUM(s.revenue_{col}) AS revenue
        FROM Sales s
        JOIN Locations l ON s.location_id = l.location_id
        JOIN Branches b ON s.branch_id = b.branch_id
        {rev_where}
        GROUP BY b.branch_name
    """, engine)

    targets = pd.read_sql(f"""
        SELECT b.branch_name AS branch, SUM(t.target_revenue_{col}) AS target
        FROM Sales_Targets t
        JOIN Branches b ON t.branch_id = b.branch_id
        {tgt_where}
        GROUP BY b.branch_name
    """, engine)

    df = revenue.merge(targets, on='branch', how='left')      # keep branches even with no target
    df = df.sort_values('revenue')                             # smallest first, so the biggest ends on top

    records = []
    for _, r in df.iterrows():
        target = None if pd.isna(r['target']) or r['target'] == 0 else float(r['target'])
        records.append({
            "branch": r['branch'].replace('Samsung Store - ', ''),
            "revenue": round(float(r['revenue']), 2),
            "target": round(target, 2) if target is not None else None,
            "achievement": round(float(r['revenue']) / target * 100, 1) if target is not None else None,
        })
    return jsonify(records)


# =========================================================
# 4. MEMBER 2 ROUTES: Chart 03, Chart 04 & Chart 05
# =========================================================
@app.route('/get-chart3')
def get_chart3():

    where_sql, curr_col, scope, year, categories = get_filters()

    metric = request.args.get('metric', 'revenue')

    if metric == 'units':
        value_col = 'units_sold'
    else:
        value_col = 'revenue_' + curr_col
    branch_col = "CASE WHEN l.country = 'Egypt' THEN 'Egypt' ELSE 'Global' END" if scope == 'global' else "b.branch_name"
    query = f"""
        SELECT
            b.branch_name AS branch,
            s.sales_channel AS channel,
            SUM(s.{value_col}) AS value
        FROM Sales s
        JOIN Branches b
        ON s.branch_id = b.branch_id
        JOIN Locations l
        ON b.location_id = l.location_id
        JOIN Products p
        ON s.product_id = p.product_id
        {where_sql}
        GROUP BY b.branch_name, s.sales_channel
        ORDER BY b.branch_name
    """

    df = pd.read_sql(query, engine)

    data = df.to_dict(orient='records')

    return jsonify(data)



@app.route('/get-chart4')
def get_chart4():

    where_sql, curr_col, scope, year, categories = get_filters()

    category = request.args.get('drilldown')

    if category:

        if where_sql:
            filter_sql = where_sql + " AND p.category = :category"
        else:
            filter_sql = "WHERE p.category = :category"

        query = f"""
            SELECT
                p.product_name AS product,
                SUM(s.revenue_{curr_col}) AS value
            FROM Sales s
            JOIN Products p
            ON s.product_id = p.product_id
            JOIN Branches b
            ON s.branch_id = b.branch_id
            JOIN Locations l
            ON s.location_id = l.location_id
            {filter_sql}
            GROUP BY p.product_id, p.product_name
            ORDER BY value DESC
        """

        df = pd.read_sql(
            query, engine, params={"category": category}
        )

    else:

        query = f"""
            SELECT
                p.category AS category,
                SUM(s.revenue_{curr_col}) AS value
            FROM Sales s
            JOIN Products p
            ON s.product_id = p.product_id
            JOIN Branches b
            ON s.branch_id = b.branch_id
            JOIN Locations l
            ON s.location_id = l.location_id
            {where_sql}
            GROUP BY p.category
            ORDER BY value DESC
        """

        df = pd.read_sql(query, engine)

    return jsonify(df.to_dict(orient='records'))


@app.route('/get-chart5')
def get_chart5():

    where_sql, curr_col, scope, year, categories = get_filters()

    if curr_col == 'egp':
        revenue_col = 'revenue_egp'
        cost_expression = 'pc.unit_cost_usd * s.fx_rate_egp_per_usd'
    else:
        revenue_col = 'revenue_usd'
        cost_expression = 'pc.unit_cost_usd'

    query = f"""
        SELECT
            p.product_name AS product,

            SUM(s.units_sold) AS units,

            SUM(s.{revenue_col}) AS revenue,

            CASE
                WHEN SUM(s.{revenue_col}) > 0
                THEN
                    (
                        SUM(s.{revenue_col}) -
                        SUM(s.units_sold * {cost_expression})
                    ) * 100.0 / SUM(s.{revenue_col})
                ELSE 0
            END AS margin

        FROM Sales s

        JOIN Products p
        ON s.product_id = p.product_id

        JOIN Locations l
        ON s.location_id = l.location_id

        JOIN Product_Costs pc
        ON s.product_id = pc.product_id
        AND s.year = pc.year
        AND pc.market = (CASE WHEN l.country = 'Egypt' THEN 'Egypt' ELSE 'Global' END)
        {where_sql}

        GROUP BY p.product_id, p.product_name

        ORDER BY revenue DESC
    """

    df = pd.read_sql(query, engine)

    data = df.to_dict(orient='records')

    return jsonify(data)


# =========================================================
# 5. MEMBER 3 ROUTES: Chart 06, Chart 07 & Chart 08
# =========================================================
@app.route('/get-chart6')
def get_chart6():
    # TODO (Member 3): Query expenses by type -> return records JSON
    return jsonify([])


@app.route('/get-chart7')
def get_chart7():
    # TODO (Member 3): Query return reasons by resolution status -> return records JSON
    return jsonify([])


@app.route('/get-chart8')
def get_chart8():
    # TODO (Member 3): Query customer segments by age group / previous device -> return records JSON
    return jsonify([])


# =========================================================
# 6. RUN SERVER
# =========================================================
if __name__ == '__main__':
    app.run(debug=True)


# pip install -r requirements.txt
# python server.py