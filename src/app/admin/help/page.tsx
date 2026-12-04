"use client";

import { useRole } from "@/components/admin/AdminShell";
import { Card } from "@/components/admin/ui";
import { Role, ROLE_LABELS, roleAtLeast } from "@/lib/roles";

/** Bo'lim qaysi roldan boshlab ko'rinishini bildiradi */
const ACCESS_LABEL: Record<Role, string> = {
  admin: "Hamma xodimlar",
  superadmin: "Super admin va Egasi",
  owner: "Faqat Egasi",
};
const ACCESS_STYLE: Record<Role, string> = {
  admin: "border-green-500/40 text-green-300",
  superadmin: "border-sky-500/40 text-sky-300",
  owner: "border-gold/40 text-gold",
};

interface Section {
  min: Role;
  icon: string;
  title: string;
  intro?: string;
  steps: string[];
}

const SECTIONS: Section[] = [
  {
    min: "admin",
    icon: "🔑",
    title: "Kirish va chiqish",
    steps: [
      "Panelga kirish uchun sizga berilgan parolni kiriting. Har rolning (admin / super admin / egasi) o'z paroli bor.",
      "Ishni tugatgach, «↪ Chiqish» tugmasini bosing (kompyuterda chap menyuda, telefonda yuqorida) — ayniqsa umumiy qurilmada.",
    ],
  },
  {
    min: "admin",
    icon: "🧾",
    title: "Buyurtmalar bilan ishlash",
    intro: "Asosiy ish shu yerda: yangi buyurtmalarni qabul qilib, bosqichma-bosqich yakunlaysiz.",
    steps: [
      "Yangi buyurtma kelganda ovozli signal chaladi. Birinchi marta ekranni bir bosib ovozni «yoqib» qo'ying; brauzer bildirishnoma so'rasa — ruxsat bering (shu bilan boshqa oyna ochiq bo'lsa ham xabar ko'rasiz).",
      "Buyurtmani ochsangiz: mijoz ismi, telefoni (bosib qo'ng'iroq qilasiz), manzil yoki xarita, tanlagan taomlar va jami summa ko'rinadi.",
      "Qadamlar: «👨‍🍳 Qabul qilish» → «✅ Tayyor» → yetkazib berish bo'lsa «🚗 Yo'lga chiqdi» → «📦 Topshirildi». Olib ketish bo'lsa to'g'ridan «📦 Topshirildi».",
      "«Bekor» — faqat chindan kerak bo'lganda (mijoz voz kechdi, ulgurmaymiz va h.k.).",
      "Har bir qadamda mijozga Telegram orqali avtomatik xabar boradi — qo'lda yozish shart emas.",
      "Yuqorida filtr bor: «Faol» (ishdagi buyurtmalar) · «Bugun» · «Hammasi». Qidiruvdan raqam, ism yoki telefon bo'yicha toping.",
      "Telegram guruhidagi xabardagi tugmalardan ham to'g'ridan-to'g'ri qabul qilsa yoki bekor qilsa bo'ladi.",
    ],
  },
  {
    min: "admin",
    icon: "🍕",
    title: "Menyuni boshqarish",
    intro: "Kategoriya va taomlarni shu yerdan qo'shasiz, narx va chegirmani o'zgartirasiz.",
    steps: [
      "Kategoriya qo'shish: «+» tugmasi → nomi (masalan «Pitsalar») va emoji.",
      "Taom qo'shish: nomi, qisqa tavsif, o'lcham(lar) va har biriga narx, rasm (yuklash mumkin).",
      "Chegirma: taomga foiz (%) qo'ysangiz, chegirmali narx saytda va menyuda hamma joyda avtomatik ko'rinadi.",
      "Vaqtincha yashirish: taom yoki kategoriyani «faolsizlantirish» — o'chirmasdan menyudan olib turasiz.",
      "O'chirish: «O'chirish» tugmasi — tasdiqlash so'raladi (tasodifan o'chib ketmasligi uchun).",
      "Menyu bo'sh bo'lsa, «Namuna menyuni yuklash» bilan tez boshlab olishingiz mumkin.",
    ],
  },
  {
    min: "superadmin",
    icon: "📱",
    title: "Stol QR kodlari",
    intro: "Stolda o'tirgan mijoz QR orqali menyuni ochib buyurtma bersin.",
    steps: [
      "Sahifada stollar uchun QR kodlar chiqadi.",
      "«🖨 Chop etish» bilan chiqarib, har bir stolga qo'ying. Mijoz skanerlaganda menyu ochiladi.",
    ],
  },
  {
    min: "owner",
    icon: "📊",
    title: "Statistika",
    intro: "Savdo holatini kuzatish.",
    steps: [
      "Tushum, eng ko'p sotilgan taomlar, to'lov va olish turi (yetkazib berish/olib ketish), kunlik tushum ko'rinadi.",
      "Yuqoridan kun oralig'ini tanlang.",
      "Telegramdan ham: guruhda «/hisobot» (bugungi) yoki «/hisobot 7» (so'nggi 7 kun) yozing.",
    ],
  },
  {
    min: "owner",
    icon: "📣",
    title: "Chegirma e'loni",
    intro: "Mijozlarga chegirmalar haqida Telegram orqali ommaviy xabar yuborish.",
    steps: [
      "Avval Menyuda kerakli taomlarga chegirma qo'ying.",
      "Bu sahifada xabar matni va hozirgi chegirmalar ro'yxati ko'rinadi.",
      "«📣 E'lon qilish» — xabar mijozlarga yuboriladi. Jarayonni «⏸ To'xtatish» va keyin «Davom ettirish» mumkin.",
      "Xabar faqat obuna bo'lgan mijozlarga boradi (voz kechganlarga yuborilmaydi).",
    ],
  },
  {
    min: "owner",
    icon: "⚙️",
    title: "Sozlamalar",
    intro: "Do'kon ma'lumotlari va bot sozlamalari.",
    steps: [
      "Do'kon nomi, telefon, manzil, ish vaqti, Instagram, yetkazib berish narxi va minimal buyurtmani shu yerda o'zgartirasiz.",
      "🟢/🔴 Do'konni ochish/yopish: yopiq bo'lsa mijozlar menyuni ko'radi, lekin buyurtma bera olmaydi.",
      "Buyurtmalar guruhi ID: guruhda «/id» yozib olingan raqamni kiriting — yangi buyurtmalar o'sha guruhga tushadi.",
      "«Botni ulash»: saytni serverga joylagandan keyin bir marta bosiladi (webhook va «🍕 Menyu» tugmasini sozlaydi).",
    ],
  },
];

function Badge({ min }: { min: Role }) {
  return (
    <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${ACCESS_STYLE[min]}`}>
      {ACCESS_LABEL[min]}
    </span>
  );
}

export default function HelpPage() {
  const role = useRole();
  const visible = SECTIONS.filter((s) => roleAtLeast(role, s.min));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">📖 Qo&apos;llanma</h1>
        <p className="mt-1 text-sm text-muted">
          Panel va Telegram bot bilan ishlash bo&apos;yicha qisqa yo&apos;riqnoma.
          {role && <> Siz <b className="text-white">{ROLE_LABELS[role]}</b> sifatida kirgansiz — quyida sizga tegishli bo&apos;limlar ko&apos;rsatilgan.</>}
        </p>
      </div>

      {/* Rollar — kim nimaga kira oladi */}
      <Card className="space-y-3">
        <h2 className="font-bold">👥 Rollar</h2>
        <ul className="space-y-2 text-sm">
          <li className="flex gap-2">
            <Badge min="admin" />
            <span className="text-muted"><b className="text-white">Admin:</b> Buyurtmalar va Menyu.</span>
          </li>
          <li className="flex gap-2">
            <Badge min="superadmin" />
            <span className="text-muted"><b className="text-white">Super admin:</b> yuqoridagilar + Stol QR.</span>
          </li>
          <li className="flex gap-2">
            <Badge min="owner" />
            <span className="text-muted"><b className="text-white">Egasi (owner):</b> hamma narsa — Statistika, E&apos;lon, Sozlamalar.</span>
          </li>
        </ul>
      </Card>

      {/* Rolga mos bo'limlar */}
      {visible.map((s) => (
        <Card key={s.title} className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold">{s.icon} {s.title}</h2>
            <Badge min={s.min} />
          </div>
          {s.intro && <p className="text-sm text-muted">{s.intro}</p>}
          <ol className="list-inside list-decimal space-y-1.5 text-sm text-white/90 marker:text-muted">
            {s.steps.map((t, i) => (
              <li key={i} className="pl-1">{t}</li>
            ))}
          </ol>
        </Card>
      ))}

      <p className="px-1 pt-2 text-center text-xs text-muted">
        Savol bo&apos;lsa yoki biror narsa ishlamasa — do&apos;kon egasiga murojaat qiling.
      </p>
    </div>
  );
}
