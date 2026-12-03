from flask import Flask, jsonify, render_template
import sqlite3
import pandas as pandas
from sqlalcchemy import create_engine

def create_connection(db_file):
    #create a databse connection to an SQLite database
    conn = None
    try:
        conn = sqlite3.connect(db_file)
    except Error as e:
        print(e)
    return conn

df = pd.read_csv("Heart.csv")
connection = create_connection("demo.db")
df.to_sql('heart_data', connection, if_exists='replace')
connection.close();

db_url = 'sqlite:///demo.db'
engine = create_engine(db_url, echo=True)
df_2 = pd.read_sql('select * from heart_data', engine)
print(df_2)

app = Flask(__name__)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/get-data')
def get_data():
    data = [{}]
    return jsonify(data)

#to run the app, use the command: flask --app server run