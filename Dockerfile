FROM node:24-alpine

WORKDIR /app

COPY package.json server.js db.js index.html admin.html ./
COPY assets ./assets
COPY css ./css
COPY js ./js

RUN mkdir -p /data/data /data/uploads/projects /data/uploads/materials

ENV NODE_ENV=production
ENV PORT=3000
ENV STORAGE_DIR=/data

EXPOSE 3000

CMD ["node", "server.js"]
