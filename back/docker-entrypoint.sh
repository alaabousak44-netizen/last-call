#!/bin/sh
set -eu

echo '{"level":"log","context":"Entrypoint","message":"Running Prisma database migrations"}'
node scripts/prisma-env.mjs migrate deploy

echo '{"level":"log","context":"Entrypoint","message":"Starting LastCall NestJS backend"}'
exec node dist/main.js
