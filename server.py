from flask import Flask, jsonify, render_template, request
import pandas as pd
from sqlalchemy import create_engine

db_url = 'sqlite:///enterprise.db'
engine = create_engine(db_url, echo=True)

df_test = pd.read_sql('SELECT * FROM Branches', engine)
print(df_test)

#pip install -r requirements.txt
#python server.py


