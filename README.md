# shogi-app
将棋マスターズ - 本格将棋アプリ

## Setup

Node.js 20.19 以降の 20 系、22.12 以降の 22 系、または 24 以降が必要です。

```bash
npm ci
npm start
```

## Build

```bash
npm run build
```

## Deploy to Vercel

1. Vercel CLI をインストール
   ```bash
   npm install -g vercel
   ```
2. Vercel にログイン
   ```bash
   vercel login
   ```
3. 本番デプロイ
   ```bash
   vercel --prod
   ```

`vercel.json` は Vite の `build` 出力を配信し、SPA ルーティング用に `index.html` へ rewrite する設定です。
