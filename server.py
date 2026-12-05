from flask import Flask, abort, jsonify, render_template, request
import pandas as pd
from sqlalchemy import create_engine, text

db_url = 'sqlite:///enterprise.db'
engine = create_engine(db_url, echo=False)

app = Flask(__name__)

CATEGORY_GROUPS = {
    'Phones': ['Galaxy A', 'Galaxy M', 'Galaxy S', 'Galaxy Z'],
    'Tablets': ['Galaxy Tab'],
    'Wearables': ['Galaxy Watch'],
    'Audio': ['Galaxy Buds'],
    'Accessories': ['Accessories'],
    'Home and Display': ['Appliances', 'Monitor', 'Smart TV'],
}

# =========================================================
# 1. SHARED FILTER HELPER (Used by all 3 team members)
# =========================================================
def get_filters(year_override=None):
    scope = request.args.get('scope', 'egypt').lower()
    currency = request.args.get('currency', 'USD').upper()
    year = str(year_override) if year_override is not None else request.args.get('year', 'all').lower()
    categories = request.args.getlist('category')

    if scope not in ('egypt', 'global'):
        abort(400, description='Invalid scope')
    if currency not in ('USD', 'EGP'):
        abort(400, description='Invalid currency')
    if year != 'all':
        if not year.isdigit():
            abort(400, description='Invalid year')
        year = str(int(year))

    curr_col = 'egp' if currency == 'EGP' else 'usd'
    conditions = []

    if scope == 'egypt':
        conditions.append("l.country = 'Egypt'")
    if year != 'all':
        conditions.append(f"s.year = {year}")
    if categories:
        db_categories = [
            item
            for category in categories
            for item in CATEGORY_GROUPS.get(category, [])
        ]
        if not db_categories:
            conditions.append('1 = 0')
        else:
            cats_sql = ', '.join("'" + category.replace("'", "''") + "'" for category in db_categories)
            conditions.append(f"p.category IN ({cats_sql})")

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
    where_sql, curr_col, _, _, _ = get_filters(year_override)
    value = pd.read_sql_query(text(f"""
        SELECT SUM(s.revenue_{curr_col}) AS revenue
        FROM Sales s
        JOIN Locations l ON s.location_id = l.location_id
        JOIN Products p ON s.product_id = p.product_id
        {where_sql}
    """), engine)['revenue'].iloc[0]
    return None if pd.isna(value) else float(value)


def get_return_rate(year_override=None):
    where_sql, _, _, _, _ = get_filters(year_override)
    value = pd.read_sql_query(text(f"""
        SELECT 100.0 * SUM(CASE WHEN s.return_status IN ('Returned', 'Exchanged') THEN 1 ELSE 0 END)
               / NULLIF(COUNT(*), 0) AS return_rate
        FROM Sales s
        JOIN Locations l ON s.location_id = l.location_id
        JOIN Products p ON s.product_id = p.product_id
        {where_sql}
    """), engine)['return_rate'].iloc[0]
    return None if pd.isna(value) else float(value)


def get_profit_margin(year_override=None):
    _, _, scope, year, _ = get_filters(year_override)
    conditions = []
    if scope == 'egypt':
        conditions.append("l.country = 'Egypt'")
    if year != 'all':
        conditions.append(f"s.year = {year}")
    where_sql = ('WHERE ' + ' AND '.join(conditions)) if conditions else ''
    row = pd.read_sql_query(text(f"""
        SELECT SUM(s.revenue_usd) AS revenue,
               SUM(s.units_sold * pc.unit_cost_usd) AS cost
        FROM Sales s
        JOIN Locations l ON s.location_id = l.location_id
        JOIN Product_Costs pc ON pc.product_id = s.product_id
             AND pc.year = s.year
             AND pc.market = CASE WHEN l.country = 'Egypt' THEN 'Egypt' ELSE 'Global' END
        {where_sql}
    """), engine).iloc[0]
    expense_conditions = []
    if scope == 'egypt':
        expense_conditions.append("market = 'Egypt'")
    elif scope == 'global':
        expense_conditions.append("market = 'Global'")
    expense_year = year if year != 'all' else None
    if expense_year is not None:
        expense_conditions.append(f"year = {int(expense_year)}")
    expense_where = ('WHERE ' + ' AND '.join(expense_conditions)) if expense_conditions else ''
    expenses = pd.read_sql_query(
        text(f"SELECT SUM(amount_usd) AS total FROM Expenses {expense_where}"),
        engine
    )['total'].iloc[0]
    if pd.isna(row['revenue']) or row['revenue'] == 0:
        return None
    expenses = 0 if pd.isna(expenses) else float(expenses)
    return (float(row['revenue']) - float(row['cost'] or 0) - expenses) / float(row['revenue']) * 100


def get_target_achievement(year_override=None):
    year = year_override if year_override is not None else request.args.get('year', 'all')
    year_filter = '' if year == 'all' else f' AND s.year = {int(year)}'
    target_filter = '' if year == 'all' else f' WHERE year = {int(year)}'
    row = pd.read_sql_query(text(f"""
        SELECT SUM(s.revenue_usd) AS revenue
        FROM Sales s JOIN Locations l ON s.location_id = l.location_id
        WHERE l.country = 'Egypt'{year_filter}
    """), engine)['revenue'].iloc[0]
    target = pd.read_sql_query(text(
        f"SELECT SUM(target_revenue_usd) AS target FROM Sales_Targets{target_filter}"
    ), engine)['target'].iloc[0]
    if pd.isna(target) or target == 0 or pd.isna(row):
        return None
    return float(row) / float(target) * 100


@app.route('/get-kpis')
def get_kpis():
    year = request.args.get('year', 'all')
    scope = request.args.get('scope', 'egypt')
    revenue = get_revenue()
    returns = get_return_rate()
    margin = get_profit_margin()
    target = get_target_achievement()
    revenue_change = return_change = margin_change = None
    if year != 'all' and year.isdigit():
        previous_year = str(int(year) - 1)
        previous_revenue = get_revenue(previous_year)
        previous_returns = get_return_rate(previous_year)
        previous_margin = get_profit_margin(previous_year)
        if revenue is not None and previous_revenue:
            revenue_change = round((revenue - previous_revenue) / previous_revenue * 100, 1)
        if returns is not None and previous_returns is not None:
            return_change = round(returns - previous_returns, 1)
        if margin is not None and previous_margin is not None:
            margin_change = round(margin - previous_margin, 1)
    return jsonify({
        'revenue': {
            'label': 'Egypt revenue' if scope == 'egypt' else 'Company revenue',
            'value': round(revenue, 2) if revenue is not None else None,
            'change': revenue_change,
        },
        'returns': {
            'value': round(returns, 1) if returns is not None else None,
            'change': return_change,
        },
        'margin': {
            'value': round(margin, 1) if margin is not None else None,
            'change': margin_change,
        },
        'target': {
            'value': round(target, 1) if target is not None else None,
            'gap': round(target - 100, 1) if target is not None else None,
        },
    })


@app.route('/get-chart1')
def get_chart1():
    where_sql, curr_col, scope, _, _ = get_filters()
    view = request.args.get('view', 'smooth')
    if view not in ('monthly', 'smooth', 'indexed'):
        abort(400, description='Invalid chart view')
    global_name = 'Global (avg per country)'
    if scope == 'egypt':
        query = f"""
            SELECT s.year * 100 + s.month AS ym, b.branch_name AS series,
                   SUM(s.revenue_{curr_col}) AS value
            FROM Sales s
            JOIN Locations l ON s.location_id = l.location_id
            JOIN Products p ON s.product_id = p.product_id
            JOIN Branches b ON s.branch_id = b.branch_id
            {where_sql}
            GROUP BY ym, series
        """
    else:
        query = f"""
            SELECT s.year * 100 + s.month AS ym,
                   CASE WHEN l.country = 'Egypt' THEN 'Egypt' ELSE '{global_name}' END AS series,
                   SUM(s.revenue_{curr_col}) AS value
            FROM Sales s
            JOIN Locations l ON s.location_id = l.location_id
            JOIN Products p ON s.product_id = p.product_id
            {where_sql}
            GROUP BY ym, series
        """
    df = pd.read_sql_query(text(query), engine)
    if df.empty:
        return jsonify({'series': [], 'rows': []})
    wide = df.pivot_table(index='ym', columns='series', values='value', fill_value=0)
    if scope == 'egypt':
        wide = wide[wide.sum().nlargest(6).index]
    elif global_name in wide.columns:
        countries = pd.read_sql_query(text(
            "SELECT COUNT(DISTINCT country) AS count FROM Locations WHERE country != 'Egypt'"
        ), engine)['count'].iloc[0]
        if countries:
            wide[global_name] = wide[global_name] / countries
    if view in ('smooth', 'indexed'):
        wide = wide.rolling(3, min_periods=3).mean().dropna()
    if view == 'indexed':
        for column in wide.columns:
            positive = wide[column][wide[column] > 0]
            wide[column] = 0 if positive.empty else wide[column] / positive.iloc[0] * 100
    rows = []
    for ym, values in wide.iterrows():
        row = {'date': f'{ym // 100}-{ym % 100:02d}-01'}
        row.update({name: round(float(values[name]), 2) for name in wide.columns})
        rows.append(row)
    return jsonify({'series': list(wide.columns), 'rows': rows})


@app.route('/get-chart2')
def get_chart2():
    _, curr_col, scope, year, _ = get_filters()
    if scope == 'global':
        year_sales = '' if year == 'all' else f' AND s.year = {year}'
        year_targets = '' if year == 'all' else f' WHERE year = {year}'
        revenue_col = f'revenue_{curr_col}'
        target_col = f'target_revenue_{curr_col}'
        values = pd.read_sql_query(text(f"""
            SELECT l.country, SUM(s.{revenue_col}) AS revenue
            FROM Sales s JOIN Locations l ON s.location_id = l.location_id
            WHERE l.country = 'Egypt'{year_sales}
            UNION ALL
            SELECT 'Global' AS country, SUM(s.{revenue_col}) AS revenue
            FROM Sales s JOIN Locations l ON s.location_id = l.location_id
            WHERE l.country != 'Egypt'{year_sales}
        """), engine)
        global_revenue = values.loc[values.country == 'Global', 'revenue']
        egypt_revenue = values.loc[values.country == 'Egypt', 'revenue']
        country_count = pd.read_sql_query(text(
            "SELECT COUNT(DISTINCT country) AS count FROM Locations WHERE country != 'Egypt'"
        ), engine)['count'].iloc[0]
        target = pd.read_sql_query(text(
            f"SELECT SUM({target_col}) AS target FROM Sales_Targets{year_targets}"
        ), engine)['target'].iloc[0]
        global_value = 0 if global_revenue.empty or pd.isna(global_revenue.iloc[0]) or not country_count else float(global_revenue.iloc[0]) / country_count
        egypt_value = 0 if egypt_revenue.empty or pd.isna(egypt_revenue.iloc[0]) else float(egypt_revenue.iloc[0])
        target_value = None if pd.isna(target) or target == 0 else float(target)
        return jsonify([
            {'branch': 'Global (avg per country)', 'revenue': global_value, 'target': None, 'achievement': None, 'kind': 'global'},
            {'branch': 'Egypt (total)', 'revenue': egypt_value, 'target': target_value,
             'achievement': round(egypt_value / target_value * 100, 1) if target_value else None, 'kind': 'egypt'},
        ])
    year_sales = '' if year == 'all' else f' AND s.year = {year}'
    year_targets = '' if year == 'all' else f' WHERE t.year = {year}'
    revenue = pd.read_sql_query(text(f"""
        SELECT b.branch_name AS branch, SUM(s.revenue_{curr_col}) AS revenue
        FROM Sales s
        JOIN Locations l ON s.location_id = l.location_id
        JOIN Branches b ON s.branch_id = b.branch_id
        WHERE l.country = 'Egypt'{year_sales}
        GROUP BY b.branch_name
    """), engine)
    targets = pd.read_sql_query(text(f"""
        SELECT b.branch_name AS branch, SUM(t.target_revenue_{curr_col}) AS target
        FROM Sales_Targets t JOIN Branches b ON t.branch_id = b.branch_id
        {year_targets}
        GROUP BY b.branch_name
    """), engine)
    result = revenue.merge(targets, on='branch', how='left').sort_values('revenue')
    records = []
    for _, row in result.iterrows():
        target = None if pd.isna(row['target']) or row['target'] == 0 else float(row['target'])
        records.append({
            'branch': row['branch'].replace('Samsung Store - ', ''),
            'revenue': round(float(row['revenue']), 2),
            'target': round(target, 2) if target is not None else None,
            'achievement': round(float(row['revenue']) / target * 100, 1) if target is not None else None,
        })
    return jsonify(records)


# =========================================================
# 4. MEMBER 2 ROUTES: Chart 03, Chart 04 & Chart 05
# =========================================================
@app.route('/get-chart3')
def get_chart3():
    where_sql, curr_col, scope, _, _ = get_filters()
    metric = request.args.get('metric', 'revenue')
    if metric not in ('revenue', 'units'):
        abort(400, description='Invalid chart metric')
    value_col = 'units_sold' if metric == 'units' else f'revenue_{curr_col}'
    branch_expr = "b.branch_name" if scope == 'egypt' else "CASE WHEN l.country = 'Egypt' THEN 'Egypt' ELSE 'Global' END"
    query = f"""
        SELECT {branch_expr} AS branch, s.sales_channel AS channel,
               SUM(s.{value_col}) AS value
        FROM Sales s
        JOIN Branches b ON s.branch_id = b.branch_id
        JOIN Locations l ON s.location_id = l.location_id
        JOIN Products p ON s.product_id = p.product_id
        {where_sql}
        GROUP BY branch, channel
        ORDER BY branch
    """
    return jsonify(pd.read_sql_query(text(query), engine).to_dict(orient='records'))


@app.route('/get-chart4')
def get_chart4():
    where_sql, curr_col, _, _, _ = get_filters()
    drilldown = request.args.get('drilldown')
    if drilldown:
        filter_sql = f"{where_sql} AND p.category = :drilldown" if where_sql else "WHERE p.category = :drilldown"
        query = f"""
            SELECT p.product_name AS product, SUM(s.revenue_{curr_col}) AS value
            FROM Sales s
            JOIN Products p ON s.product_id = p.product_id
            JOIN Locations l ON s.location_id = l.location_id
            {filter_sql}
            GROUP BY p.product_id, p.product_name
            ORDER BY value DESC
        """
        df = pd.read_sql_query(text(query), engine, params={'drilldown': drilldown})
    else:
        query = f"""
            SELECT p.category, SUM(s.revenue_{curr_col}) AS value
            FROM Sales s
            JOIN Products p ON s.product_id = p.product_id
            JOIN Locations l ON s.location_id = l.location_id
            {where_sql}
            GROUP BY p.category
            ORDER BY value DESC
        """
        df = pd.read_sql_query(text(query), engine)
    return jsonify(df.to_dict(orient='records'))


@app.route('/get-chart5')
def get_chart5():
    where_sql, curr_col, _, _, _ = get_filters()
    revenue_col = f'revenue_{curr_col}'
    cost_expression = 'pc.unit_cost_usd * s.fx_rate_egp_per_usd' if curr_col == 'egp' else 'pc.unit_cost_usd'
    query = f"""
        SELECT p.product_name AS product, SUM(s.units_sold) AS units,
               SUM(s.{revenue_col}) AS revenue,
               CASE WHEN SUM(s.{revenue_col}) > 0 THEN
                    (SUM(s.{revenue_col}) - SUM(s.units_sold * {cost_expression}))
                    * 100.0 / SUM(s.{revenue_col})
               ELSE 0 END AS margin
        FROM Sales s
        JOIN Products p ON s.product_id = p.product_id
        JOIN Locations l ON s.location_id = l.location_id
        JOIN Product_Costs pc ON s.product_id = pc.product_id
             AND s.year = pc.year
             AND pc.market = CASE WHEN l.country = 'Egypt' THEN 'Egypt' ELSE 'Global' END
        {where_sql}
        GROUP BY p.product_id, p.product_name
        ORDER BY revenue DESC
    """
    return jsonify(pd.read_sql_query(text(query), engine).to_dict(orient='records'))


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
    metric = request.args.get('metric', 'count').strip().lower()
    selected_categories = request.args.getlist('category')

    # 2. Normalize year
    if year in ['', 'all', 'all years']:
        year = 'all'

    # 3. Validate filters
    if scope not in ['egypt', 'global']:
        return jsonify({'error': 'Invalid scope'}), 400

    if year != 'all' and not year.isdigit():
        return jsonify({'error': 'Invalid year'}), 400
    if metric not in ['count', 'value']:
        return jsonify({'error': 'Invalid chart metric'}), 400

    # 4. Map shared filter names to the product categories in the database
    category_mapping = {
        'Phones': ['Galaxy A', 'Galaxy M', 'Galaxy S', 'Galaxy Z'],
        'Tablets': ['Galaxy Tab'],
        'Wearables': ['Galaxy Watch'],
        'Audio': ['Galaxy Buds'],
        'Accessories': ['Accessories'],
        'Home and Display': ['Appliances', 'Monitor', 'Smart TV'],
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

    currency = request.args.get('currency', 'USD').strip().upper()
    if currency not in ('USD', 'EGP'):
        return jsonify({'error': 'Invalid currency'}), 400
    revenue_column = 'revenue_egp' if currency == 'EGP' else 'revenue_usd'

    # 5. Query return reasons and status summary using the same filters
    reasons_query = f"""
        SELECT
            s.return_reason,
            SUM(CASE WHEN s.return_status = 'Returned' THEN 1 ELSE 0 END)
                AS returned_count,
            SUM(CASE WHEN s.return_status = 'Exchanged' THEN 1 ELSE 0 END)
                AS exchanged_count,
            SUM(CASE WHEN s.return_status = 'Returned' THEN s.{revenue_column} ELSE 0 END)
                AS returned_value,
            SUM(CASE WHEN s.return_status = 'Exchanged' THEN s.{revenue_column} ELSE 0 END)
                AS exchanged_value,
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
        SELECT s.return_status, COUNT(*) AS total_count,
               SUM(s.{revenue_column}) AS total_value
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
            'Kept': 0,
            'Returned_value': 0,
            'Exchanged_value': 0,
            'Kept_value': 0
        }
        for _, row in summary_df.iterrows():
            summary[row['return_status']] = int(row['total_count'])
            summary[f"{row['return_status']}_value"] = float(row['total_value'] or 0)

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
        'Accessories': ['Accessories'],
        'Home and Display': ['Appliances', 'Monitor', 'Smart TV'],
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