#use the official Bun image
FROM oven/bun:latest
WORKDIR /usr/src/app

# install dependencies
COPY package.json bun.lock /temp/dev/
RUN bun install --frozen-lockfile

# Copy app
COPY . .

# run the app
USER bun
EXPOSE 3000


CMD ["bun", "run", "start"]
