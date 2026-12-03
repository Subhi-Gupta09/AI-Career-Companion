from sqlalchemy import inspect, text
from app.database import engine

inspector = inspect(engine)

if "students" in inspector.get_table_names():
    columns = [
        column["name"]
        for column in inspector.get_columns("students")
    ]

    if "password_hash" not in columns:
        with engine.begin() as connection:
            connection.execute(
                text(
                    "ALTER TABLE students "
                    "ADD COLUMN password_hash VARCHAR(255)"
                )
            )
        print("password_hash column added successfully!")
    else:
        print("password_hash column already exists!")
else:
    print("Students table not found. Check database setup.")