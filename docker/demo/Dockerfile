# Optional: bake a single packed recipe into an image (normally use bind-mounts).
# Prefer: pnpm demos:pack && compose volume → dist/<recipe>/runtime
#
#   pnpm demos:pack blog
#   docker build -f docker/demo/Dockerfile --build-arg RECIPE=blog -t dkit-demo:blog .
ARG RECIPE=blog
FROM node:22-alpine
WORKDIR /app
ARG RECIPE
COPY docker/demo/dist/${RECIPE}/runtime/ /app/
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
EXPOSE 3000
CMD ["node", "server.js"]
