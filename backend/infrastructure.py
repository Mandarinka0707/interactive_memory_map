import os

from celery import Celery
from dotenv import load_dotenv
from minio import Minio
from redis import Redis
from sqlalchemy import create_engine

load_dotenv()
memory_db = create_engine(
    f"postgresql+psycopg://postgres:{os.environ['MEMORY_PASSWORD']}@127.0.0.1:55433/memory",
    pool_pre_ping=True,
)
cache = Redis(host="127.0.0.1", port=56379, password=os.environ["REDIS_PASSWORD"])
photos = Minio(
    "127.0.0.1:59000", access_key="sledy", secret_key=os.environ["STORAGE_PASSWORD"], secure=False
)
worker = Celery("sledy", broker=f"amqp://sledy:{os.environ['QUEUE_PASSWORD']}@127.0.0.1:55672//")
