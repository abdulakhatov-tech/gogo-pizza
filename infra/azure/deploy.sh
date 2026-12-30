#!/usr/bin/env bash
# GoGo Pizza — Azure Container Apps'ga qo'lda deploy (birinchi marta / lokaldan).
#
# Oldindan: `az login` qilingan bo'lsin. Kerakli o'zgaruvchilar quyida.
# Ishlatish:
#   IMAGE=ghcr.io/<owner>/gogo-pizza:latest \
#   REGISTRY_USERNAME=<github-login> REGISTRY_PASSWORD=<PAT> \
#   MONGODB_URI=... SESSION_SECRET=... \
#   ./infra/azure/deploy.sh
set -euo pipefail

RG="${RG:-gogo-pizza-rg}"
LOCATION="${LOCATION:-westeurope}"
APP_NAME="${APP_NAME:-gogo-pizza}"
IMAGE="${IMAGE:?IMAGE kerak (masalan ghcr.io/owner/gogo-pizza:latest)}"
REGISTRY_SERVER="${REGISTRY_SERVER:-ghcr.io}"
REGISTRY_USERNAME="${REGISTRY_USERNAME:?REGISTRY_USERNAME kerak}"
REGISTRY_PASSWORD="${REGISTRY_PASSWORD:?REGISTRY_PASSWORD kerak (read:packages PAT)}"
MONGODB_URI="${MONGODB_URI:?MONGODB_URI kerak}"
SESSION_SECRET="${SESSION_SECRET:?SESSION_SECRET kerak (>=32 belgi)}"
BOT_TOKEN="${BOT_TOKEN:-}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "▶ Resurs guruhi: $RG ($LOCATION)"
az group create --name "$RG" --location "$LOCATION" --output none

echo "▶ Container Apps provayderi (bir martalik)"
az provider register --namespace Microsoft.App --wait
az provider register --namespace Microsoft.OperationalInsights --wait

echo "▶ Deploy (Bicep)"
az deployment group create \
  --resource-group "$RG" \
  --template-file "$SCRIPT_DIR/main.bicep" \
  --parameters \
    appName="$APP_NAME" \
    containerImage="$IMAGE" \
    registryServer="$REGISTRY_SERVER" \
    registryUsername="$REGISTRY_USERNAME" \
    registryPassword="$REGISTRY_PASSWORD" \
    mongoUri="$MONGODB_URI" \
    sessionSecret="$SESSION_SECRET" \
    botToken="$BOT_TOKEN" \
    adminPassword="$ADMIN_PASSWORD" \
  --query properties.outputs.appUrl.value -o tsv
