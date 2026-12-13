FROM node:22-alpine
WORKDIR /app
COPY --chown=node:node package.json server.js game.js uno-game.js slave-game.js poker-game.js monopoly-game.js kaeng-game.js maid-game.js snakes-game.js checkers-game.js bots.js forum.js pet.js luck.js admin-tools.js ./
COPY --chown=node:node public ./public
RUN mkdir -p /app/data && chown node:node /app/data
USER node
CMD ["node", "server.js"]
