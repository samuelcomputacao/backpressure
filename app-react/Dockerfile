FROM node:22-alpine AS build

# Argumento para URL da API
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL

RUN apk add --no-cache yarn

WORKDIR /app

COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile

COPY . .
RUN yarn build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 5671
CMD ["nginx", "-g", "daemon off;"]