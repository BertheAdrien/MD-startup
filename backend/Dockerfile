FROM node:24-alpine
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src

ENV PORT=3000
ENV DB_FILE=/data/menage.db
VOLUME /data
EXPOSE 3000

CMD ["npx", "tsx", "src/index.ts"]
