FROM python:3.12-slim
WORKDIR /app
RUN pip install --no-cache-dir 'aiohttp>=3.12,<4' tzdata
COPY alarm.py server.py weather_display.py lighting_display.py ./
COPY web ./web
EXPOSE 8099
CMD ["python", "-u", "server.py"]
