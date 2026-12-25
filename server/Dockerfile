FROM node:22-alpine

WORKDIR /app
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev
COPY server/src ./src
COPY server/create-admin.js ./create-admin.js

CMD ["node", "src/index.js"]
