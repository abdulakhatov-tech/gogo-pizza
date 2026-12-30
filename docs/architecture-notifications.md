# Notifications mikroservisi — arxitektura (bir sahifa)

## Muammo

GoGo Pizza — Next.js monolit (Mini App + bot + admin + API). Telegram xabar
yuborish mantig'i buyurtma kodiga aralashgan. Maqsad: xabarnoma mas'uliyatini
**alohida, mustaqil deploy qilinadigan servis**ga ajratish — mikroservis
uslubini amalda ko'rsatish, bog'liqlikni kamaytirish.

## Komponentlar

```mermaid
flowchart LR
  Mijoz["Mijoz / Mini App"] -->|HTTP| App["Next.js App\n(buyurtma, menyu, admin)"]
  App -->|"Mongoose"| DB[("MongoDB")]
  App -->|"HTTP (NOTIFICATIONS_URL)\nPOST /notifications/*"| Notif["Notifications servisi\n(NestJS)"]
  Notif -->|"Bot API"| TG["Telegram"]
  App -. "flag yo'q bo'lsa\nto'g'ridan-to'g'ri" .-> TG
```

- **Next.js App** — buyurtma/menyu/admin domeni, haqiqat manbai (MongoDB).
- **Notifications (NestJS)** — Telegram'ga xabar yuborishning yagona egasi;
  xabar matnini o'zi shakllantiradi (`order-status`), DTO validatsiyasi, Swagger
  (`/docs`), `/health`. BOT_TOKEN bo'lmasa demo rejimda logga yozadi.
- **Aloqa** — sinxron HTTP + JSON. Shartnoma: `POST /notifications/message`,
  `POST /notifications/order-status`.

## Asosiy qarorlar

1. **Chegara (boundary):** servis faqat "chiquvchi xabar" mas'uliyatini oladi.
   Buyurtma holati va ma'lumotlar monolitda qoladi — bitta aniq, tor mas'uliyat.
2. **Monorepo:** servis shu repoda (`services/notifications`), lekin o'z
   `package.json`, Docker va deploy'i bilan — mustaqilligini saqlab, boshqaruvni
   soddalashtiradi.
3. **Best-effort + flag:** asosiy ilova servisga `NOTIFICATIONS_URL` orqali
   ulanadi; belgilanmasa, eski to'g'ridan-to'g'ri yo'l ishlaydi. Shu bois
   **production (Vercel) tegilmaydi**, migratsiya bosqichma-bosqich bo'ladi.
4. **Shartnoma avval:** har endpoint DTO + Swagger bilan hujjatlangan.

## Trade-off'lar

| Yutuq | Narx |
|---|---|
| Mas'uliyat ajraldi, alohida deploy/scale | Tarmoq chaqiruvi = qo'shimcha nosozlik nuqtasi (best-effort bilan yumshatildi) |
| Telegram mantig'i bir joyda | Ikki stack (Next.js + NestJS) saqlash kerak |
| Monorepo: yagona versiya/CI | To'liq mikroservis izolyatsiyasi emas (umumiy repo) |

## Keyingi qadamlar

- Mijozga holat xabarlarini ham servis orqali yuborish (`order-status`), hozir
  monolitdagi "o'z-o'zini yangilovchi xabar" optimizatsiyasi saqlanyapti.
- Sinxron HTTP o'rniga navbat (queue) — ishonchli yetkazish uchun.
