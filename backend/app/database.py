import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

_PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
_DEFAULT_SQLITE = f"sqlite:///{os.path.join(_PROJECT_ROOT, 'poker.db')}"

DATABASE_URL = os.getenv("DATABASE_URL", _DEFAULT_SQLITE)
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

# For SQLite, connect_args check_same_thread=False
connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def init_db():
    Base.metadata.create_all(bind=engine)
    # Safe migration for newly added columns if tables already existed
    if DATABASE_URL.startswith("sqlite"):
        with engine.connect() as conn:
            try:
                user_cols = {row[1] for row in conn.exec_driver_sql("PRAGMA table_info(users)").fetchall()}
                if "password_hash" not in user_cols:
                    conn.exec_driver_sql("ALTER TABLE users ADD COLUMN password_hash VARCHAR")
                if "session_token" not in user_cols:
                    conn.exec_driver_sql("ALTER TABLE users ADD COLUMN session_token VARCHAR")

                stats_cols = {row[1] for row in conn.exec_driver_sql("PRAGMA table_info(player_stats)").fetchall()}
                if stats_cols and "best_winning_hand" not in stats_cols:
                    conn.exec_driver_sql("ALTER TABLE player_stats ADD COLUMN best_winning_hand VARCHAR DEFAULT ''")
                if stats_cols and "challenges_solved" not in stats_cols:
                    conn.exec_driver_sql("ALTER TABLE player_stats ADD COLUMN challenges_solved INTEGER DEFAULT 0")
                conn.commit()
            except Exception as e:
                print(f"DB Migration warning: {e}")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
