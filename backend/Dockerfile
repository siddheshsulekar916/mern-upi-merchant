FROM node:22-alpine

WORKDIR /app

# Install dependencies first (leverages Docker layer caching)
COPY package*.json ./
RUN npm ci --omit=dev

# Copy application source
COPY src ./src

# Create logs directory for Winston telemetry
RUN mkdir -p logs

EXPOSE 5000

CMD ["node", "src/server.js"]