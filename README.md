# 📦 StockPulse — Angular + Firebase Inventory Tracker

Real-time inventory management system built with **Angular 17** (standalone components, signals) and **Firebase Firestore** as the live database. Deployed automatically to **GitHub Pages** via GitHub Actions.

---

## ✨ Features

| Feature | Detail |
|---|---|
| 🔴 **Live Firebase Sync** | All data streams in real-time via Firestore listeners |
| 📊 **Dashboard** | KPI cards, stock bar chart, low-stock alerts, out-of-stock list, activity feed |
| 📦 **Inventory CRUD** | Add/Edit/Delete products, sort/filter/search, quick stock-in/out buttons |
| 🔴 **Stock-Out Tracker** | Dedicated view with days-out, estimated lost revenue, priority badges |
| 📋 **Movement Log** | Full audit trail with type, qty change, before/after, reference |
| 📈 **Reports** | Valuation, category breakdown, status distribution, 30-day summary |
| ⬇ **CSV Export** | Export inventory, stock-outs, movements, valuation — all views |
| 🌱 **Auto-seed** | Seeds 12 demo products into Firestore on first launch |
| 📱 **Responsive** | Mobile-friendly sidebar with hamburger menu |

---

## 🏗 Tech Stack

```
Frontend:  Angular 17 (standalone components, signals, lazy routes)
Database:  Firebase Firestore (real-time listeners via AngularFire)
CI/CD:     GitHub Actions
Hosting:   GitHub Pages
Styling:   SCSS (dark industrial theme, CSS variables)
```

---

## 🚀 Deployment Guide (Step by Step)

### Step 1 — Create Firebase Project

1. Go to [console.firebase.google.com](https://console.firebase.google.com)
2. Click **Add project** → Name it `stockpulse` → Continue
3. Disable Google Analytics (optional) → **Create project**
4. Click **Firestore Database** → **Create database** → **Start in test mode** → Choose region → **Enable**
5. Click the **⚙ gear icon** → **Project settings** → **Your apps** → click **</>** (Web)
6. Register app name `stockpulse` → Copy the `firebaseConfig` object:

```js
// You'll get something like this:
const firebaseConfig = {
  apiKey: "AIzaSy...",
  authDomain: "stockpulse-abc12.firebaseapp.com",
  projectId: "stockpulse-abc12",
  storageBucket: "stockpulse-abc12.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abc123"
};
```

### Step 2 — Create GitHub Repository

1. Go to [github.com/new](https://github.com/new)
2. Name it `stockpulse` → **Public** → **Create repository**

### Step 3 — Add Firebase Secrets to GitHub

In your GitHub repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**

Add each of these:

| Secret Name | Value (from your Firebase config) |
|---|---|
| `FIREBASE_API_KEY` | `AIzaSy...` |
| `FIREBASE_AUTH_DOMAIN` | `your-project.firebaseapp.com` |
| `FIREBASE_PROJECT_ID` | `your-project-id` |
| `FIREBASE_STORAGE_BUCKET` | `your-project.appspot.com` |
| `FIREBASE_MESSAGING_SENDER_ID` | `1234567890` |
| `FIREBASE_APP_ID` | `1:...:web:...` |

### Step 4 — Update Local Environment File

Edit `src/environments/environment.ts` and replace placeholder values with your Firebase config (for local development only — the CI injects them for production):

```ts
export const environment = {
  production: false,
  firebase: {
    apiKey: "AIzaSy...",          // ← your real key
    authDomain: "...",
    projectId: "...",
    storageBucket: "...",
    messagingSenderId: "...",
    appId: "..."
  }
};
```

### Step 5 — Push Code

```bash
cd stockpulse-ng
git init
git add .
git commit -m "feat: Initial StockPulse app - Angular 17 + Firebase"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/stockpulse.git
git push -u origin main
```

### Step 6 — Enable GitHub Pages

1. In your repo → **Settings** → **Pages**
2. Under **Source** → select **GitHub Actions**
3. The workflow triggers automatically on push
4. Wait ~2-3 minutes → your live URL appears:

```
https://YOUR_USERNAME.github.io/stockpulse/
```

### Step 7 — Set Firestore Security Rules (Production)

In Firebase Console → Firestore → **Rules**, replace with:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // For production, add proper auth rules:
    match /products/{id}  { allow read, write: if true; }
    match /movements/{id} { allow read, write: if true; }
  }
}
```

> ⚠️ For a real production app, add Firebase Authentication and restrict access.

---

## 💻 Local Development

```bash
# Install dependencies
npm install

# Update src/environments/environment.ts with your Firebase config

# Run dev server
npm start
# → http://localhost:4200
```

---

## 📁 Project Structure

```
stockpulse-ng/
├── src/
│   ├── app/
│   │   ├── core/
│   │   │   ├── models/
│   │   │   │   └── inventory.model.ts      # TypeScript interfaces
│   │   │   └── services/
│   │   │       ├── inventory.service.ts    # All Firebase CRUD + real-time
│   │   │       └── toast.service.ts        # Notification service
│   │   ├── features/
│   │   │   ├── dashboard/                  # KPIs, charts, alerts
│   │   │   ├── inventory/                  # Full CRUD table + modals
│   │   │   ├── stockouts/                  # Stock-out tracker
│   │   │   ├── movements/                  # Audit log
│   │   │   └── reports/                    # Analytics + export
│   │   ├── app.component.ts                # Shell with sidebar
│   │   ├── app.config.ts                   # Firebase providers
│   │   └── app.routes.ts                   # Lazy-loaded routes
│   ├── environments/
│   │   ├── environment.ts                  # Dev config (placeholder)
│   │   └── environment.prod.ts             # Prod config (CI-injected)
│   ├── styles.scss                         # Global design system
│   └── index.html
├── .github/workflows/deploy.yml            # CI/CD → GitHub Pages
├── angular.json
├── package.json
└── tsconfig.json
```

---

## 🗄 Firestore Data Model

**Collection: `products`**
```json
{
  "name": "Wireless Keyboard Pro",
  "sku": "EL-WK001",
  "category": "Electronics",
  "quantity": 142,
  "threshold": 20,
  "unitPrice": 1299,
  "supplier": "TechMart India",
  "location": "Rack A1",
  "lastStockoutAt": null,
  "createdAt": "Firestore Timestamp",
  "updatedAt": "Firestore Timestamp"
}
```

**Collection: `movements`**
```json
{
  "productId": "abc123",
  "productName": "Wireless Keyboard Pro",
  "productSku": "EL-WK001",
  "type": "IN",
  "quantity": 50,
  "quantityBefore": 92,
  "quantityAfter": 142,
  "reference": "PO-2024-001",
  "note": "Monthly restock",
  "performedBy": "Operator",
  "createdAt": "Firestore Timestamp"
}
```
