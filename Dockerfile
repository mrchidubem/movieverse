FROM node:22-alpine AS build
WORKDIR /app
COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN npm install
COPY . .
RUN npm run build -w @movieverse/web

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8788
COPY --from=build /app /app
EXPOSE 8788
CMD ["npm", "start", "-w", "@movieverse/api"]
