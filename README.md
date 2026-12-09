# Kids Garments Ledger

React + Vite + Firebase app for shop owners: daily sales & expenses, periodic stock counts, and a supplier ledger (khata). Multiple shops per user; each user sees only their own data.

## Run locally

```bash
cp .env.example .env   # fill in your Firebase keys
npm install
npm run dev
npm test               # calculation + stock-adjustment checks
```

## Firebase setup (once)

1. Authentication > Sign-in method: enable **Email/Password**. Add users under Authentication > Users (there is no self sign-up).
2. Firestore > Rules: paste `firestore.rules` and **Publish**. Each document carries an `ownerId`; rules let a user touch only their own.
3. Authentication > Settings > Authorized domains: add your Vercel domain.

## Deploy (Vercel)

Import the GitHub repo, add the six `VITE_FIREBASE_*` variables from `.env.example` (Production, Preview, Development), then redeploy. Variables are baked in at build time, so changing them needs a new deploy.

## How the numbers work

- **Net Day End Cash** = Sales - Rent - Supplier Payments - Other Expense. Salary is a monthly deduction.
- **Supplier Payments** come from the Supplier Ledger (money actually paid, never the credit bill).
- A stock **purchase** adds a stock count (latest count + pcs). Editing or deleting the purchase corrects the stock and the balance together; a hand-entered physical count is never shifted.
