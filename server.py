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

    # 1. Read filters
    scope = request.args.get('scope', 'egypt').strip().lower()
    currency = request.args.get('currency', 'USD').strip().upper()
    year = request.args.get('year', 'all').strip().lower()

    # 2. Normalize year
    if year in ['', 'all', 'all years']:
        year = 'all'

    # 3. Validate filters
    if scope not in ['egypt', 'global']:
        return jsonify({'error': 'Invalid scope'}), 400

    if currency not in ['USD', 'EGP']:
        return jsonify({'error': 'Invalid currency'}), 400

    if year != 'all' and not year.isdigit():
        return jsonify({'error': 'Invalid year'}), 400

    # 4. Choose currency column
    amount_col = 'amount_egp' if currency == 'EGP' else 'amount_usd'

    # 5. Build conditions
    conditions = ['market = :market']
    params = {'market': scope.capitalize()}

    conditions.append(f'{amount_col} IS NOT NULL')

    if year != 'all':
        conditions.append('year = :year')
        params['year'] = int(year)

    where_clause = ' AND '.join(conditions)

    # 6. SQL Query
    query = f"""
        SELECT
            expense_type,
            COUNT(*) AS expense_records,
            ROUND(SUM({amount_col}), 2) AS total_expense,
            ROUND(
                100.0 * SUM({amount_col})
                / SUM(SUM({amount_col})) OVER (),
                2
            ) AS percentage

        FROM Expenses
        WHERE {where_clause}
        GROUP BY expense_type
        ORDER BY total_expense DESC
    """

    # 7. Execute query
    try:
        from sqlalchemy import text

        df = pd.read_sql_query(
            text(query),
            engine,
            params=params
        )

        if df.empty:
            return jsonify([])

        records = df.to_dict(orient='records')

        if year == 'all':
            years_df = pd.read_sql_query(
                text(f"""
                    SELECT DISTINCT year
                    FROM Expenses
                    WHERE market = :market
                      AND {amount_col} IS NOT NULL
                    ORDER BY year DESC
                    LIMIT 1
                """),
                engine,
                params={'market': scope.capitalize()}
            )
            if years_df.empty:
                return jsonify(records)
            comparison_year = int(years_df.iloc[0]['year'])
        else:
            comparison_year = int(year)

        previous_year = comparison_year - 1
        comparison_query = f"""
            SELECT
                expense_type,
                SUM(
                    CASE WHEN year = :comparison_year
                    THEN {amount_col} ELSE 0 END
                ) AS comparison_total,
                SUM(
                    CASE WHEN year = :previous_year
                    THEN {amount_col} ELSE 0 END
                ) AS previous_total,
                COUNT(
                    CASE WHEN year = :previous_year THEN 1 END
                ) AS previous_records
            FROM Expenses
            WHERE market = :market
              AND {amount_col} IS NOT NULL
              AND year IN (:comparison_year, :previous_year)
            GROUP BY expense_type
        """
        comparison_df = pd.read_sql_query(
            text(comparison_query),
            engine,
            params={
                'market': scope.capitalize(),
                'comparison_year': comparison_year,
                'previous_year': previous_year
            }
        )

        records_by_type = {
            record['expense_type']: record
            for record in records
        }
        comparison_by_type = {
            record['expense_type']: record
            for record in comparison_df.to_dict(orient='records')
        }

        for expense_type in comparison_by_type:
            if expense_type not in records_by_type:
                records_by_type[expense_type] = {
                    'expense_type': expense_type,
                    'expense_records': 0,
                    'total_expense': 0,
                    'percentage': 0
                }

        comparison_label = (
            'Latest YoY'
            if year == 'all'
            else 'YoY'
        )
        for record in records_by_type.values():
            comparison = comparison_by_type.get(record['expense_type'], {})
            comparison_total = float(
                comparison.get('comparison_total') or 0
            )
            previous_total = float(
                comparison.get('previous_total') or 0
            )
            has_previous_data = int(
                comparison.get('previous_records') or 0
            ) > 0

            record['comparison_year'] = comparison_year
            record['previous_year'] = previous_year
            record['comparison_label'] = (
                f'{comparison_label} '
                f'({comparison_year} vs {previous_year})'
            )
            record['comparison_total'] = comparison_total
            record['previous_total'] = previous_total
            record['has_previous_data'] = has_previous_data
            record['yoy_percentage'] = (
                round(
                    100 * (comparison_total - previous_total)
                    / previous_total,
                    2
                )
                if has_previous_data and previous_total > 0
                else None
            )

        records = sorted(
            records_by_type.values(),
            key=lambda record: record['total_expense'],
            reverse=True
        )
        return jsonify(records)

    except Exception as e:
        app.logger.exception("Chart 6 query failed")
        return jsonify({'error': 'Could not load expenses data'}), 500



#chart 7
@app.route('/get-chart7')
def get_chart7():

    # 1. Read global filters
    scope = request.args.get('scope', 'egypt').strip().lower()
    year = request.args.get('year', 'all').strip().lower()
    selected_categories = request.args.getlist('category')

    # 2. Normalize year
    if year in ['', 'all', 'all years']:
        year = 'all'

    # 3. Validate filters
    if scope not in ['egypt', 'global']:
        return jsonify({'error': 'Invalid scope'}), 400

    if year != 'all' and not year.isdigit():
        return jsonify({'error': 'Invalid year'}), 400

    # 4. Map shared filter names to the product categories in the database
    category_mapping = {
        'Phones': ['Galaxy A', 'Galaxy M', 'Galaxy S', 'Galaxy Z'],
        'Tablets': ['Galaxy Tab'],
        'Wearables': ['Galaxy Watch'],
        'Audio': ['Galaxy Buds'],
        'Accessories': ['Accessories']
    }

    conditions = []

    params = {}

    # Scope filter
    if scope == 'egypt':
        conditions.append("l.country = :country")
        params['country'] = 'Egypt'
    else:
        conditions.append("l.country != :country")
        params['country'] = 'Egypt'

    # Year filter
    if year != 'all':
        conditions.append("s.year = :year")
        params['year'] = int(year)

    # Category filter
    if selected_categories:
        actual_categories = []
        for category in selected_categories:
            actual_categories.extend(category_mapping.get(category, []))

        if not actual_categories:
            return jsonify({
                'reasons': [],
                'summary': {
                    'Returned': 0,
                    'Exchanged': 0,
                    'Kept': 0
                }
            })

        category_placeholders = []
        for i, category in enumerate(actual_categories):
            key = f'category_{i}'
            category_placeholders.append(f':{key}')
            params[key] = category

        conditions.append(
            f"p.category IN ({', '.join(category_placeholders)})"
        )

    where_clause = " AND ".join(conditions)

    # 5. Query return reasons and status summary using the same filters
    reasons_query = f"""
        SELECT
            s.return_reason,
            SUM(CASE WHEN s.return_status = 'Returned' THEN 1 ELSE 0 END)
                AS returned_count,
            SUM(CASE WHEN s.return_status = 'Exchanged' THEN 1 ELSE 0 END)
                AS exchanged_count,
            COUNT(*) AS total_count
        FROM Sales s
        JOIN Locations l
            ON s.location_id = l.location_id
        JOIN Products p
            ON s.product_id = p.product_id
        WHERE {where_clause}
          AND s.return_status IN ('Returned', 'Exchanged')
          AND s.return_reason IS NOT NULL
          AND TRIM(s.return_reason) != ''
        GROUP BY s.return_reason
        ORDER BY total_count DESC
    """

    summary_query = f"""
        SELECT s.return_status, COUNT(*) AS total_count
        FROM Sales s
        JOIN Locations l
            ON s.location_id = l.location_id
        JOIN Products p
            ON s.product_id = p.product_id
        WHERE {where_clause}
          AND s.return_status IN ('Returned', 'Exchanged', 'Kept')
        GROUP BY s.return_status
    """

    try:
        from sqlalchemy import text

        reasons_df = pd.read_sql_query(
            text(reasons_query),
            engine,
            params=params
        )
        summary_df = pd.read_sql_query(
            text(summary_query),
            engine,
            params=params
        )

        summary = {
            'Returned': 0,
            'Exchanged': 0,
            'Kept': 0
        }
        for _, row in summary_df.iterrows():
            summary[row['return_status']] = int(row['total_count'])

        return jsonify({
            'reasons': reasons_df.to_dict(orient='records'),
            'summary': summary
        })

    except Exception:
        app.logger.exception("Chart 7 query failed")
        return jsonify({'error': 'Could not load returns data'}), 500


# Chart 8 - Customer Segments
@app.route('/get-chart8')
def get_chart8():
    # 1. Read and validate global filters and Chart 8 controls
    scope = request.args.get('scope', 'egypt').strip().lower()
    currency = request.args.get('currency', 'USD').strip().upper()
    year = request.args.get('year', 'all').strip().lower()
    categories = request.args.getlist('category')
    dimension = request.args.get('dimension', 'age').strip().lower()
    metric = request.args.get('metric', 'revenue').strip().lower()

    if year in ['', 'all', 'all years']:
        year = 'all'

    if scope not in ['egypt', 'global']:
        return jsonify({'error': 'Invalid scope'}), 400

    if currency not in ['USD', 'EGP']:
        return jsonify({'error': 'Invalid currency'}), 400

    if year != 'all' and not year.isdigit():
        return jsonify({'error': 'Invalid year'}), 400

    if dimension not in ['age', 'device']:
        return jsonify({'error': 'Invalid customer dimension'}), 400

    if metric not in ['revenue', 'customers']:
        return jsonify({'error': 'Invalid chart metric'}), 400

    # 2. Map shared category names to the product categories in the database
    category_mapping = {
        'Phones': ['Galaxy A', 'Galaxy M', 'Galaxy S', 'Galaxy Z'],
        'Tablets': ['Galaxy Tab'],
        'Wearables': ['Galaxy Watch'],
        'Audio': ['Galaxy Buds'],
        'Accessories': ['Accessories']
    }

    conditions = []
    params = {}

    if scope == 'egypt':
        conditions.append('l.country = :country')
    else:
        conditions.append('l.country != :country')
    params['country'] = 'Egypt'

    if year != 'all':
        conditions.append('s.year = :year')
        params['year'] = int(year)

    if categories:
        actual_categories = []
        for category in categories:
            actual_categories.extend(category_mapping.get(category, []))

        if not actual_categories:
            return jsonify([])

        category_placeholders = []
        for i, category in enumerate(actual_categories):
            key = f'category_{i}'
            category_placeholders.append(f':{key}')
            params[key] = category

        conditions.append(
            f"p.category IN ({', '.join(category_placeholders)})"
        )

    dimension_column = (
        'c.customer_age_group'
        if dimension == 'age'
        else 'c.previous_device_os'
    )
    revenue_column = 'revenue_egp' if currency == 'EGP' else 'revenue_usd'
    metric_expression = (
        f'SUM(s.{revenue_column})'
        if metric == 'revenue'
        else 'COUNT(DISTINCT s.customer_id)'
    )

    where_clause = ' AND '.join(conditions)

    # 3. Aggregate revenue or unique customers by segment and dimension
    query = f"""
        SELECT
            c.customer_segment,
            {dimension_column} AS breakdown,
            {metric_expression} AS value
        FROM Sales s
        JOIN Customers c
            ON s.customer_id = c.customer_id
        JOIN Locations l
            ON s.location_id = l.location_id
        JOIN Products p
            ON s.product_id = p.product_id
        WHERE {where_clause}
          AND c.customer_segment IS NOT NULL
          AND TRIM(c.customer_segment) != ''
          AND {dimension_column} IS NOT NULL
          AND TRIM({dimension_column}) != ''
        GROUP BY c.customer_segment, {dimension_column}
        ORDER BY c.customer_segment, breakdown
    """

    try:
        from sqlalchemy import text

        df = pd.read_sql_query(
            text(query),
            engine,
            params=params
        )
        return jsonify(df.to_dict(orient='records'))

    except Exception:
        app.logger.exception("Chart 8 query failed")
        return jsonify({'error': 'Could not load customer segment data'}), 500


# =========================================================
# 6. RUN SERVER
# =========================================================
if __name__ == '__main__':
    app.run(debug=True)


# pip install -r requirements.txt
# python server.py