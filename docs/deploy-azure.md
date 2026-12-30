# Azure Container Apps'ga deploy (build · deploy · log · rollback)

GoGo Pizza (Next.js) ilovasini **Azure Container Apps**'ga joylash. Infratuzilma
Bicep (IaC) bilan: [`infra/azure/main.bicep`](../infra/azure/main.bicep).

> Eslatma: production hamon Vercel'da. Bu — o'rganish/demo deploy'i. Cloud resurslar
> pul turadi — ishlatib bo'lgach o'chiring (pastга qarang).

## 0. Nima quriladi

```
Log Analytics  ←logs←  Container Apps Environment  ──  Container App (Next.js :3000)
                                                         ↑ image: ghcr.io/<owner>/gogo-pizza
```

## 1. Oldindan kerak

- Azure obuna + `az login`
- Konteyner image GHCR'da (CI buni `main`da avtomatik quradi: `ghcr.io/<owner>/gogo-pizza`)
- GHCR private bo'lsa — `read:packages` huquqli PAT (image tortish uchun)

## 2. Birinchi deploy (lokaldan)

```bash
az login
IMAGE=ghcr.io/<owner>/gogo-pizza:latest \
REGISTRY_USERNAME=<github-login> REGISTRY_PASSWORD=<read:packages PAT> \
MONGODB_URI='mongodb+srv://...' \
SESSION_SECRET='<32+ belgi>' \
./infra/azure/deploy.sh
```

Oxirida ilova manzili (`https://<app>.<region>.azurecontainerapps.io`) chiqadi.

## 3. CI/CD orqali deploy

GitHub Actions: **Deploy to Azure** (`.github/workflows/deploy-azure.yml`) — qo'lda
(`workflow_dispatch`) ishga tushiriladi. Kerakli **GitHub secrets**:

| Secret | Nima |
|---|---|
| `AZURE_CREDENTIALS` | `az ad sp create-for-rbac --name gogo-ci --role contributor --scopes /subscriptions/<id>/resourceGroups/gogo-pizza-rg --sdk-auth` natijasi (JSON) |
| `GHCR_PAT` | `read:packages` PAT (Container App image tortishi uchun) |
| `MONGODB_URI`, `SESSION_SECRET`, `BOT_TOKEN`, `ADMIN_PASSWORD` | ilova sozlamalari |

Actions > *Deploy to Azure* > **Run workflow** → image tegini kiriting. Yangi image
har deploy'da yangi **revizia** yaratadi.

## 4. Loglarni ko'rish

```bash
# Jonli oqim
az containerapp logs show -n gogo-pizza -g gogo-pizza-rg --follow

# Log Analytics'da so'rov (oxirgi xatolar)
az monitor log-analytics query \
  -w "$(az monitor log-analytics workspace show -g gogo-pizza-rg -n gogo-pizza-logs --query customerId -o tsv)" \
  --analytics-query "ContainerAppConsoleLogs_CL | where Log_s contains 'error' | take 50"
```

## 5. Rollback (oldingi reviziyaga qaytish)

Har deploy yangi revizia yaratadi; eski reviziyalar saqlanadi.

```bash
# Reviziyalar ro'yxati (faol/eski)
az containerapp revision list -n gogo-pizza -g gogo-pizza-rg \
  --query "[].{name:name, active:properties.active, created:properties.createdTime}" -o table

# Trafikni oldingi reviziyaga o'tkazish (rollback)
az containerapp ingress traffic set -n gogo-pizza -g gogo-pizza-rg \
  --revision-weight <oldingi-revizia-nomi>=100

# Yoki o'chirilgan reviziyani qayta faollashtirish
az containerapp revision activate -n gogo-pizza -g gogo-pizza-rg --revision <nomi>
```

## 6. Masshtab (scale)

Bicep'da: `minReplicas: 0` (trafik yo'q bo'lsa 0 gacha — arzon), `maxReplicas: 2`,
HTTP concurrency = 50. O'zgartirish: `main.bicep` > `template.scale`.

## 7. Xarajat va tozalash

- `minReplicas: 0` — bo'sh turganda deyarli bepul.
- Byudjet ogohlantirishi: Azure Portal > Cost Management > Budgets.
- **Tozalash (hammasi):**

```bash
az group delete --name gogo-pizza-rg --yes --no-wait
```
