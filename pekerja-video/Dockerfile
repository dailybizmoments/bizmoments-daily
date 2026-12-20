FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg fonts-dejavu-core python3 python3-pip python3-venv ca-certificates \
 && rm -rf /var/lib/apt/lists/*
RUN python3 -m venv /opt/py && /opt/py/bin/pip install --no-cache-dir faster-whisper yt-dlp
ENV PATH="/opt/py/bin:$PATH"
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY . .
VOLUME /app/data
CMD ["node", "src/worker.mjs"]
