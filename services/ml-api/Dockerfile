FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
# Research tree mounted at /ml in compose (models + registry src).
ENV AFRICARE_ML_ROOT=/ml
ENV PYTHONPATH=/ml/src

COPY services/ml-api/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY services/ml-api/app ./app

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
