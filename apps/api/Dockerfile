FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/contracts/package.json packages/contracts/package.json
RUN npm install
COPY . .
RUN npm --workspace @pesalinc/api run db:generate
EXPOSE 4000
CMD ["npm","--workspace","@pesalinc/api","run","start:dev"]
