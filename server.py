from flask import Flask, jsonify, render_template, request
import pandas as pd
from sqlalchemy import create_engine

db_url = 'sqlite:///enterprise.db'
engine = create_engine(db_url, echo=True)

app = Flask(__name__)


# =========================================================
# 1. SHARED FILTER HELPER (Used by all 3 team members)
# =========================================================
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
        cats_str = ", ".join([f"'{c}'" for c in categories])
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

@app.route('/get-kpis')
def get_kpis():
    year = request.args.get('year', 'all')
    scope = request.args.get('scope', 'egypt')

    revenue = get_revenue()

    revenue_change = None
    if year != 'all':
        previous = get_revenue(str(int(year) - 1))
        if revenue is not None and previous:
            revenue_change = round((revenue - previous) / previous * 100, 1)

    return jsonify({
        "revenue": {
            "label": "Egypt revenue" if scope == 'egypt' else "Company revenue",
            "value": round(revenue, 2) if revenue is not None else None,
            "change": revenue_change,
        }
    })


@app.route('/get-chart1')
def get_chart1():
    # TODO (Member 1): Query monthly revenue (Egypt vs Global) -> return records JSON
    return jsonify([])


@app.route('/get-chart2')
def get_chart2():
    # TODO (Member 1): Query revenue vs target by branch -> return records JSON
    return jsonify([])


# =========================================================
# 4. MEMBER 2 ROUTES: Chart 03, Chart 04 & Chart 05
# =========================================================
@app.route('/get-chart3')
def get_chart3():
    # TODO (Member 2): Query sales channels by branch -> return records JSON
    return jsonify([])


@app.route('/get-chart4')
def get_chart4():
    # TODO (Member 2): Query revenue by product category (and drill-down) -> return records JSON
    return jsonify([])


@app.route('/get-chart5')
def get_chart5():
    # TODO (Member 2): Query product volume, margin, and revenue -> return records JSON
    return jsonify([])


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