# sebanne-portfolio — 個人ポートフォリオ ＆ 共通デザインシステム（案 B：ウォーム・アトリエ統一型）

Cloudflare Pages 向けの個人ポートフォリオサイト（`public/`）と、ポートフォリオ・BOOTH サムネ・X 記事ヘッダー・88×31 バナーを 1 系統で揃える共通デザインシステム（`design-system/`）のリポジトリです。

## 構成

```text
sebanne-portfolio/
├── design-system/                 # 案 B（ウォーム・アトリエ統一型）の正本
│   ├── DESIGN_SYSTEM.md           # 色・タイポ・白紙マット枠・3媒体展開ルール
│   ├── tokens.json                # Web / Python 共通の単一トークン定義
│   ├── tokens.css                 # CSS Custom Properties & 共通クラス
│   └── templates/
│       ├── booth-thumbnail.html   # BOOTH サムネ統一テンプレート (1080x1080)
│       ├── x-article-header.html  # X 記事ヘッダー HTML プレビュー (1500x600)
│       └── generate_x_header.py   # X 記事ヘッダー PNG 生成 CLI (tokens.json 参照)
├── scripts/
│   └── build_assets.py            # tokens.css 同期 + banner-88x31.png / og-card.png 生成
└── public/                        # Cloudflare Pages の公開ディレクトリ（ビルド不要）
    ├── _headers                   # Cloudflare Pages セキュリティ・キャッシュヘッダー
    ├── index.html                 # ポートフォリオ本体（Works / AI観 / 変化ログ / おすすめ棚 / 相互リンク）
    ├── design-guide.html          # 共通デザインシステム確認用ショーケース
    ├── design-tokens.css          # design-system/tokens.css の同期コピー
    ├── styles.css                 # ポートフォリオ用スタイル
    ├── app.js                     # フィルタ・検索・段階表示・JSON 描画・ワンクリックコピー
    ├── data/                      # コンテンツデータ（JSON 追記だけで更新可能）
    │   ├── harness-cycle.json     # AI ハーネス・ワンサイクル構成＆具体実例
    │   ├── ai-views.json          # AI 観ノート一覧
    │   ├── shifts.json            # 自分の変化ログ（BEFORE → AFTER）
    │   ├── timeline.json          # AI生タイムライン（変遷年表）
    │   └── shelf.json             # おすすめ棚（↓おもろい）
    └── assets/
        ├── favicon.svg
        ├── banner-88x31.svg / .png
        ├── og-card.png
        └── sample-x-header.png
```

## ローカル確認

ビルドツール不要の静的サイトです。任意の簡易 HTTP サーバでそのまま確認できます。

```powershell
py -3 -m http.server 8788 -d public
# http://localhost:8788/
```

## アセット再生成・X 記事ヘッダー生成

```powershell
# design-system/tokens.css の同期と 88x31 / OGP 画像の再生成
py -3 scripts/build_assets.py

# X 記事ヘッダー (1500x600 PNG) の生成
py -3 design-system/templates/generate_x_header.py `
  --series "【VRC改変お助け録 #3】" `
  --line "見出し 1 行目" `
  --line "見出し 2 行目" `
  -o out.png
```

## Cloudflare Pages デプロイ設定

依存ゼロの純粋静的構成のため、ビルドコマンドは不要です。

- **Build command**: （空欄）
- **Build output directory**: `public`

または Wrangler CLI を使う場合:

```powershell
npx wrangler pages deploy public --project-name sebanne-portfolio
```

## 今後の更新ポイント

- **YouTube チャンネルリンク追加**: 動画投稿後、`public/index.html` 内の `<!-- YouTube ... -->` コメント箇所（Hero ボタン列と Footer）にリンクを追記する。
- **作品 / AI 変化ログ / 相互リンクの追加**: `public/index.html` の該当セクションにカード（`.work-card` / `.shift-item` / `.mutual-slot`）を 1 ブロック追加するだけで反映されます。
- **本番 URL 確定後**: `public/index.html` の 88×31 HTML タグ初期値と `og:image` を本番 URL（例: `https://<project>.pages.dev/` または独自ドメイン）へ更新します（HTTPS 本番環境では `app.js` が自動で現在の origin を反映します）。
