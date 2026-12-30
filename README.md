# 🍕 GoGo Pizza Zafarobod — buyurtma tizimi

Telegram Mini App menyu + Telegram bot + admin panel.

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind · MongoDB (Mongoose) · grammY

## Nima bor

**Mijoz (Telegram Mini App):**
- Rasmli menyu, bo'limlar, pitsa o'lchamlari (25/30/35 sm)
- Savat (qayta ochganda ham saqlanib qoladi)
- Yetkazib berish yoki olib ketish, manzil, izoh
- To'lov olganda: naqd, Click yoki karta
- "Buyurtmalarim": holatni kuzatish
- Ism, telefon va manzil keyingi buyurtmada o'zi to'ldiriladi

**Do'kon xodimlari (Telegram guruh):**
- Har bir buyurtma tugmalar bilan keladi: Qabul qilish → Tayyor → Yo'lga chiqdi → Topshirildi
- Holat o'zgarsa, mijozga avtomatik xabar boradi
- `/hisobot` (bugun), `/hisobot 7` (haftalik)
- Har kuni 23:00 da kunlik hisobot

**Egasi (admin panel, `/admin`):**
- Buyurtmalar paneli: har 10 soniyada yangilanadi, yangi buyurtmada ovozli signal
- Menyu: bo'lim va mahsulot qo'shish, narx/o'lcham, rasm yuklash, "tugadi" tugmasi
- Statistika: tushum, o'rtacha chek, kunlik grafik, top mahsulotlar, to'lov turlari
- Sozlamalar: do'kon ochiq/yopiq, yetkazib berish narxi, minimal buyurtma, ish vaqti

**Xavfsizlik:**
- Narxlar serverda bazadan hisoblanadi, mijoz narxni o'zgartira olmaydi
- Har bir buyurtma Telegram imzosi (initData) bilan tekshiriladi
- Admin panel parol va shifrlangan cookie bilan himoyalangan
- Webhook va cron maxfiy kalit bilan himoyalangan

---

## 1. MongoDB Atlas (bepul)

1. https://www.mongodb.com/cloud/atlas → ro'yxatdan o'ting → **Create** → **Free** klaster.
2. **Database Access** → foydalanuvchi va parol yarating.
3. **Network Access** → `0.0.0.0/0` qo'shing (Vercel IP'lari doimiy emas).
4. **Connect** → **Drivers** → ulanish satrini nusxalang va `MONGODB_URI` ga yozing.
   Satrda `/gogo-pizza?` qismi bo'lsin, ya'ni baza nomi ko'rsatilsin.

## 2. Vercel'ga joylash

1. Loyihani GitHub'ga yuklang (`.env` yuklanmaydi, u `.gitignore` da).
2. https://vercel.com → **Add New Project** → repo'ni tanlang.
3. **Environment Variables** bo'limiga `.env.example` dagi barcha qiymatlarni kiriting.
   - `APP_URL`: Vercel bergan manzil, masalan `https://gogo-pizza.vercel.app`
   - Maxfiy kalitlarni yaratish: `openssl rand -hex 32` (har biriga alohida)
4. **Deploy**.

## 3. Botni ulash

1. `https://SIZNING-SAYT/admin` → parol bilan kiring.
2. **Menyu** → **Namuna menyuni yuklash** → narxlarni haqiqiy narxlarga o'zgartiring, rasmlar qo'shing.
3. **Sozlamalar** → **Botni ulash** tugmasini bosing. Webhook, chat pastidagi "🍕 Menyu" tugmasi va buyruqlar sozlanadi.
4. Botni xodimlar guruhiga qo'shing va admin qiling. Guruhda `/id` yozing va chiqqan raqamni **Sozlamalar → Buyurtmalar guruhi ID** ga kiriting.
5. Botga `/start` bosing → **Menyuni ochish** → sinov buyurtma bering.

BotFather'da `/setuserpic` buyrug'i bilan `public/logo.png` ni bot rasmi qiling.

## Lokal ishlab chiqish

```bash
npm install
cp .env.example .env     # qiymatlarni to'ldiring
npm run dev              # sayt: http://localhost:3000
npm run bot:dev          # bot (polling rejimida, alohida terminalda)
```

- Admin panel va menyuni brauzerda `localhost:3000` da ko'rsa bo'ladi. Buyurtma berish ham to'g'ridan-to'g'ri saytda (Telegramsiz) ishlaydi.
- Telegram Mini App faqat **https** manzilda ochiladi. Lokal sinash uchun tunnel ishlating (`cloudflared tunnel --url http://localhost:3000` yoki ngrok) va o'sha manzilni `APP_URL` ga yozing.
- `bot:dev` webhook'ni o'chiradi. Keyin production'ga qaytish uchun admin paneldagi **Botni ulash** ni qayta bosing.

## Muhim eslatmalar

- **Vercel Hobby (bepul) rejasi faqat shaxsiy, notijoriy loyihalar uchun.** Sinov davri uchun mos. Do'kon pul to'lay boshlasa, Vercel Pro'ga o'ting yoki arzon VPS'da `npm run build && npm start` bilan ishga tushiring. Kod ikkala holatda ham o'zgarmaydi.
- Vercel Hobby'da kunlik hisobot belgilangan soat ichida (23:00–23:59 oralig'ida) keladi.
- MongoDB bepul klasteri 512 MB. Bitta do'kon uchun bu yillarga yetadi: rasmlar brauzerda ~50–100 KB gacha siqib yuklanadi.
- Atlas uzoq vaqt ishlatilmagan bepul klasterlarni to'xtatishi mumkin. Faol do'konda bu muammo emas.
- **Saytdan (Telegramsiz) kelgan buyurtmalarda telefon raqami tasdiqlanmagan** (Telegram imzosi yo'q). Admin panelda ular `🌐 Sayt` deb belgilanadi — xodim buyurtmani qabul qilishdan oldin mijozga qo'ng'iroq qilib tasdiqlab olsin. `BOT_USERNAME` berilgan bo'lsa, mijoz "Buyurtma qabul qilindi" ekranidagi tugma orqali buyurtmasini o'z Telegram hisobiga bog'lab, holat xabarlarini bevosita olishi mumkin.

## Tuzilma

```
src/
  app/
    app/              Telegram Mini App (mijoz menyusi)
    admin/            Admin panel sahifalari
    api/
      menu/           Ochiq menyu
      orders/         Buyurtma berish (initData bilan)
      bot/            Telegram webhook
      cron/report/    Kunlik hisobot
      admin/*         Admin API (parol bilan)
  lib/
    models.ts         MongoDB modellari
    orders.ts         Buyurtma logikasi va xabarnomalar
    bot.ts            Bot buyruqlari
    stats.ts          Statistika
    telegram-auth.ts  Mini App imzosini tekshirish
  middleware.ts       Admin himoyasi
```

## API hujjati (OpenAPI)

Public API spec: [`public/openapi.yaml`](public/openapi.yaml) (OpenAPI 3.1).
Ishga tushgach interaktiv hujjat: **http://localhost:3000/api-docs** (Swagger UI).

Qamrab olingan endpoint'lar:

| Metod | Yo'l | Tavsif |
|---|---|---|
| `GET`  | `/api/menu`         | Menyu va do'kon ma'lumotlari |
| `POST` | `/api/orders`       | Buyurtma berish |
| `GET`  | `/api/orders/mine`  | Mening buyurtmalarim (Telegram) |
| `POST` | `/api/orders/track` | Holatni kuzatish (saytdan, token bilan) |

Spec'dan TypeScript client generatsiya qilish (masalan):

```bash
npx openapi-typescript public/openapi.yaml -o src/lib/api-types.ts
```

## Docker bilan lokal ishga tushirish

Ilova + MongoDB bitta buyruqda (Atlas shart emas):

```bash
docker compose up --build
```

- Sayt: http://localhost:3000 · API hujjati: http://localhost:3000/api-docs
- Ma'lumot `mongo-data` volume'da saqlanadi. To'xtatish: `docker compose down`
  (ma'lumotni ham o'chirish: `docker compose down -v`).
- Bot/Telegram kerak bo'lsa, `.env`'da `BOT_TOKEN` va boshqalarni bering.

`Dockerfile` — ko'p bosqichli (deps → build → run), Next.js `standalone`
chiqishi asosida minimal va root bo'lmagan foydalanuvchi ostida ishlaydi;
`HEALTHCHECK` menyu API orqali konteyner sog'lig'ini tekshiradi.

> Eslatma: production hamon Vercel'da. `output: "standalone"` Vercel deploy'iga
> ta'sir qilmaydi — faqat Docker uchun kerak.

## AI buyurtma yordamchisi

Erkin matnni ("2 ta katta pepperoni, Zafarobodga yetkazib ber") menyuga mos
**buyurtma qoralamasiga** aylantiradi. Qoralama faqat ko'rsatiladi — buyurtma
mijoz tasdiqlagach (`POST /api/orders`) yaratiladi.

- **Endpoint:** `POST /api/ai/order` → `{ text }` → `{ draft }`
- **Model:** `claude-haiku-5-5` (standart, arzon) — `AI_MODEL` bilan o'zgartiriladi.
- **Kalit:** `ANTHROPIC_API_KEY`. Bo'sh bo'lsa endpoint 503 qaytaradi, qolgan
  tizim ishlayveradi.

Dizayn (AI Native):

- **Strukturaviy prompt** — rol + qat'iy cheklovlar + misollar
  ([`src/lib/ai/order-parser.ts`](src/lib/ai/order-parser.ts)).
- **Tool/JSON chiqish** — model erkin matn emas, qat'iy sxema qaytaradi.
- **Serverda qayta tekshirish** — model tanlagan har bir mahsulot menyuga qarab
  tasdiqlanadi; narx serverda hisoblanadi, modelga ishonilmaydi.

### Eval (baholangan test to'plami)

13 ta test case, 4 mezon bo'yicha avtomatik ball (items 0.6 · type 0.2 ·
address 0.1 · unmatched 0.1), case ≥ 0.8 bo'lsa "o'tdi":

```bash
ANTHROPIC_API_KEY=sk-... npm run eval:ai
```

Case'lar: [`evals/order-parser/cases.json`](evals/order-parser/cases.json),
menyu fixture: [`evals/order-parser/menu.fixture.json`](evals/order-parser/menu.fixture.json),
runner: [`scripts/eval-order-parser.ts`](scripts/eval-order-parser.ts).

### Ishlab chiqishda AI'dan qanday foydalanildi

Boilerplate, CRUD va test qoralamalari AI bilan tez yozildi; arxitektura
qarorlari, promptdagi cheklovlar va serverdagi tekshiruv mantig'i qo'lda ishlab
chiqildi va review qilindi.

## Notifications mikroservisi (NestJS)

Telegram xabarlarini yuboradigan **alohida servis**:
[`services/notifications`](services/notifications). Arxitektura (component
diagram, qarorlar, trade-off'lar): [`docs/architecture-notifications.md`](docs/architecture-notifications.md).

- **Stack:** NestJS + Swagger + class-validator, grammY.
- **Endpoint'lar:** `POST /notifications/message`, `POST /notifications/order-status`, `GET /health`.
- **Swagger:** servis ishga tushgach `/docs`.
- **Demo rejim:** `BOT_TOKEN` bo'lmasa xabar yuborilmaydi, logga yoziladi.

Asosiy ilova servisga `NOTIFICATIONS_URL` orqali ulanadi (best-effort). Flag
belgilanmasa — ilova xabarlarni o'zi yuboradi (production holati, Vercel). Butun
tizim bitta buyruqda (app + mongo + notifications):

```bash
docker compose up --build
```

Servisni alohida ishlatish va test:

```bash
cd services/notifications && npm install && npm test && npm run build && npm start
```

## Admin login — Microsoft Entra ID (OAuth 2.0 / PKCE)

Admin panelга parol bilan kirishdan tashqari **"Microsoft bilan kirish"** (ixtiyoriy).
Authorization Code + PKCE **qo'lda** amalga oshirilgan; `id_token` Entra JWKS bilan
tekshiriladi, rol/guruh da'volari ichki rolga (admin/superadmin/owner) map qilinadi.

Oqim ([`src/lib/entra.ts`](src/lib/entra.ts)):

1. `GET /api/admin/oauth/login` → PKCE (verifier+challenge), `state`, `nonce` yaratadi
   (qisqa muddatli cookie'ga yozadi), Entra authorize sahifasiga yo'naltiradi.
2. Entra `code` bilan `GET /api/admin/oauth/callback`'ga qaytaradi.
3. `state` tekshiriladi → `code` token'ga almashtiriladi (PKCE verifier bilan) →
   `id_token` JWKS/iss/aud/nonce bo'yicha tekshiriladi → rol aniqlanadi → mavjud
   admin cookie (JWT) beriladi.

Sozlash: `.env`'da `AZURE_AD_TENANT_ID`, `AZURE_AD_CLIENT_ID` (va "web" ilova uchun
`AZURE_AD_CLIENT_SECRET`). Azure App registration'da redirect URI:
`https://<sayt>/api/admin/oauth/callback`. Sozlanmagan bo'lsa, tugma ko'rinmaydi va
faqat parol bilan kirish ishlaydi.

Entra app rollari ("admin"/"superadmin"/"owner") `roles` da'vosi orqali keladi;
topilmasa `AZURE_AD_DEFAULT_ROLE` ishlatiladi.

## Cloud deploy — Azure Container Apps

Ilovani Azure Container Apps'ga joylash (IaC + CI/CD): Bicep
[`infra/azure/main.bicep`](infra/azure/main.bicep), qo'lda deploy skripti
[`infra/azure/deploy.sh`](infra/azure/deploy.sh), GitHub Actions
`.github/workflows/deploy-azure.yml`. To'liq yo'riqnoma (build, deploy, **log**,
**rollback**, xarajat): [`docs/deploy-azure.md`](docs/deploy-azure.md).

> Production hamon Vercel'da — bu o'rganish/demo deploy'i.

## Cloud deploy — AWS ECS Fargate

Xuddi shu image'ni AWS'da: CloudFormation [`infra/aws/ecs.yaml`](infra/aws/ecs.yaml)
(ALB + ECS service + task + CloudWatch), GitHub Actions `.github/workflows/deploy-aws.yml`.
To'liq yo'riqnoma: [`docs/deploy-aws.md`](docs/deploy-aws.md).

## Testlar — E2E + accessibility (Cypress + axe)

- `npm run e2e` — Cypress headless (`cypress/e2e/`): buyurtma oqimi (web)
  + WCAG tekshiruvi (`axe-core`). `CYPRESS_BASE_URL` bilan portni o'zgartirish mumkin.
- `npm run e2e:open` — Cypress interaktiv rejimda.

A11y testi `/app` va `/admin/login` sahifalarida `critical`/`serious` buzilishlarga
yiqiladi. Shu test topgan **color-contrast** muammolari (brand tugmalar, discount
badge'lar) tuzatildi.

## Keyingi qadamlar

- [ ] Click/Payme orqali onlayn to'lov
- [ ] Bir nechta do'kon (multi-tenant): bitta tizimni boshqa fast food'larga sotish
- [ ] Promo-kod va keshbek
- [ ] Kuryer uchun alohida guruh/rol
