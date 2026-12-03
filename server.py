from flask import Flask, jsonify, render_template
import sqlite3
from sqlite3 import Error
import pandas as pd
from sqlalchemy import create_engine

def create_connection(db_file):
    conn = None
    try:
        conn = sqlite3.connect(db_file)
    except Error as e:
        print(e)
    return conn

df = pd.read_csv("enterprise_data.csv")
connection = create_connection("enterprise.db")
df.to_sql("enterprise_data", connection, if_exists="replace", index=False)
connection.close()

engine = create_engine("sqlite:///enterprise.db")
df_2 = pd.read_sql("select * from enterprise_data", engine)

app = Flask(__name__)

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/get-data")
def get_data():
    counts = df_2["Branch"].value_counts()
    data = [{"status": name, "value": int(n)} for name, n in counts.items()]
    return jsonify(data)

if __name__ == "__main__":
    app.run(debug=True)

#to run the app, use the command: flask --app server run

#pip install -r requirements.txt
#python server.py