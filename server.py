from flask import Flask, jsonify, render_template, request
import pandas as pd
from sqlalchemy import create_engine

db_url = 'sqlite:///enterprise.db'
engine = create_engine(db_url, echo=True)

app = Flask(__name__)


# =========================================================
# 1. SHARED FILTER HELPER (Used by all 3 team members)
# =========================================================
def get_filters():
    scope = request.args.get('scope', 'egypt')          # 'egypt' or 'global'
    currency = request.args.get('currency', 'USD')      # 'USD' or 'EGP'
    year = request.args.get('year', 'all')              # 'all' or e.g. '2025'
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
@app.route('/get-kpis')
def get_kpis():
    # TODO (Member 1): Query Sales, Sales_Targets, Product_Costs, Expenses -> return KPI JSON
    return jsonify({})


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