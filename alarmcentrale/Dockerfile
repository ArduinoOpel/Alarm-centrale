FROM python:3.12-slim
WORKDIR /app
RUN pip install --no-cache-dir 'aiohttp>=3.12,<4'
COPY alarm.py server.py ./
COPY web ./web
EXPOSE 8099
CMD ["python", "-u", "server.py"]
