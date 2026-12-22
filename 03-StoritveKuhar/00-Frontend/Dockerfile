# build stage
FROM node:24-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_HEARTBEAT_URL
ENV VITE_HEARTBEAT_URL=$VITE_HEARTBEAT_URL
RUN npm run build

# run stage: statične datoteke + proxy /api na Gateway
FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 80
