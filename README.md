# VELOCITY DEFENSE

**VELOCITY DEFENSE** — harbiy aviatsiya, zirhli texnika, harbiy kemalar, dronlar, himoya vositalari, harbiy kiyimlar, tarixiy qurol tizimlari hamda yadroviy texnologiyalar tarixi va xalqaro xavfsizlik shartnomalarini oʻrganishga moʻljallangan uch tilli (**Oʻzbek / Русский / English**) taʼlimiy va tarixiy platforma.

> **Muhim eslatma:** Platforma 100% taʼlimiy va tarixiy maʼlumotlarga yoʻnaltirilgan. Qurol, oʻq-dori yoki yadroviy qurilmalarni yasash, modifikatsiya qilish, sotib olish, yetkazib berish yoki sinash funksiyalari mavjud emas.

---

## Loyiha tuzilishi

```text
velocity-defense/
├── index.html               # Asosiy semantik HTML5 sahifa
├── style.css                # SCSS dan kompilyatsiya qilingan asosiy CSS3
├── responsive.css           # Mobil, planshet va desktop moslashuvchan stillar
├── app.js                   # Vanilla JS ilova kontrolleri (katalog, qidiruv, taqqoslash, AI, i18n)
├── package.json             # Node.js / Express va Sass skriptlari
├── .env.example             # Server va OpenAI API sozlamalari namunasi
├── data/
│   ├── catalog-data.js      # 236 ta tasdiqlangan eksponat maʼlumotlar bazasi
│   ├── nuclear-data.js      # Yadroviy raketalar, tarixiy boblar, sinovlar jadvali va xarita
│   └── i18n-data.js         # Oʻzbek, Rus va Ingliz tillari tarjimalari
├── scss/
│   ├── main.scss
│   ├── _variables.scss
│   ├── _header.scss
│   ├── _hero.scss
│   ├── _catalog.scss
│   ├── _components.scss
│   └── _responsive.scss
├── backend/
│   ├── server.js            # Express server, Helmet CSP, Rate Limit, Static serving
│   ├── routes/apiRoutes.js
│   ├── controllers/
│   └── services/
└── assets/
    ├── images/fallback.svg  # Buzilgan rasmlar uchun zaxira rasm
    ├── icons/favicon.svg
    └── fonts/
```

---

## Katalog qamrovi

- **Harbiy samolyotlar:** 20 ta (F-16, F-22, F-35, F-15, Su-27/30/35/57, MiG-29/31, Rafale, Typhoon, Gripen, A-10, B-1B, B-2, B-52, Tu-160, J-20, J-10)
- **Tanklar:** 20 ta (M1 Abrams, Leopard 2, Challenger 2/3, Merkava Mk.4, T-72/80/90/14, Type 99/96/10, K2, Leclerc, Ariete, VT-4, Altay, M60, T-62, T-55)
- **Harbiy vertolyotlar:** 20 ta (AH-64, UH-60, CH-47, CH-53E, Mi-24/28/8/17/26, Ka-52, Z-10/19, Tiger, NH90, AW101/149, AH-1Z, Bell 412, MH-6, S-70)
- **Harbiy qurollar (taʼlimiy va tarixiy):** 100 ta (8 ta kategoriya: tarixiy miltiqlar, tarixiy avtomatlar, zamonaviy miltiqlar, tarixiy va zamonaviy pulemyotlar, tarixiy artilleriya, harbiy texnologiyalar tarixi, tarixiy qurol tizimlari)
- **Kaska va bronya:** 14 ta
- **Granatalar va flashbang (xavfsiz taʼlimiy sharh):** 8 ta
- **Harbiy kiyimlar va jihozlar:** 12 ta
- **Harbiy kemalar:** 22 ta (aviatashuvchilar, frigatlar, esminetslar, korvetlar, transport va tarixiy kemalar, patrul kemalari)
- **Harbiy dronlar:** 20 ta
- **Yadroviy texnologiyalar va tarix:** Yadroviy raketalar tarixi (8), atom bombalari tarixi (6 bob), tarixiy sinovlar jadvali (12), xavfsizlik shartnomalari (6) va interaktiv tarixiy xarita (12 nuqta).

---

## Ishga tushirish

### 1. Faqat Frontend (statik koʻrish)
`index.html` faylini brauzerda oching yoki istalgan statik serverdan foydalaning. Katalog, qidiruv, filtrlar, taqqoslash, sevimlilar, 3 til va yadroviy tarix xaritasi toʻliq ishlaydi.

### 2. Toʻliq Backend + AI Yordamchi (Node.js 18+)
```bash
npm install
cp .env.example .env
# .env ichida OPENAI_API_KEY ni kiriting
npm start
```
Brauzerda oching: `http://localhost:3000`

### 3. SCSS kompilyatsiyasi (ixtiyoriy)
```bash
npm run sass
```
