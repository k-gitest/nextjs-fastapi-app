# Next.js-FastAPI-APP

Next.js/FastAPI モノレポベースのWebアプリケーション

## 概要

拡張性と保守性を重視したフルスタックWebアプリケーションです。TypeScriptを採用し、レイヤードアーキテクチャによる明確な責務分離を実現しています。

このプロジェクトはdjango-react-appをベースにして開発されています。基本構造などはそちらをご覧下さい。

## Issue / PR / Commit管理

新機能・拡張および既存の残課題の対応は、GitHub Issueをベースに進める。

Issueの完了記録の書き方は `doc/issue-summary.md` を参照。
Issue・PR・Commitの役割分担およびSquash mergeの運用は
`doc/development-workflow.md` を参照。

## 技術スタック

### バックエンド

- **フレームワーク**: fastapi 0.115.0
- **データベース**: PostgreSQL 17 (psycopg2-binary 2.9.9)
- **データウェアハウス**: MotherDuck (DuckDB), dlt 1.20.0
- **キャッシュ/セッション**: Redis (Upstash)
- **メール送信**: Resend 2.27.0
- **非同期処理**: QStash (Upstash)
- **レートリミット**: Upstash Ratelimit (Redis)
- **ベクトル検索**: Google Gemini API (gemini-embedding-001, 1536次元), Upstash Vector
- **サーバー**: gunicorn 21.2.0

### フロントエンド

- **フレームワーク**: Next 16.4.5, React 19.2.4, TypeScript 5.9.3
- **API(graphql)**: graphql-yoga 5.21.0
- **ORM**: prisma 6.19.0
- **認証 (オプション)**: @auth0/nextjs-auth0 4.16.0
- **状態管理**: Zustand 5.0.9, TanStack Query 5.90.12,
- **フォーム**: React Hook Form 7.68.0, Zod 4.1.13
- **UI**: Tailwind CSS 4.1.17, shadcn/ui, @dnd-kit/core, @dnd-kit/sortable, @dnd-kit/utilities, react-textarea-autosize
- **HTTPクライアント**: openapi-fetch 0.15.0, graphql-request 7.4.0
- **型定義・パース**: Zod 4.1.13, graphql 16.10.0
- **テスト**: Playwright 1.57.0, Vitest 4.0.15, MSW 2.12.4
- **Linter**: ESLint 9.39.1

### インフラ（Terraform管理）

- **Neon**: PostgreSQLデータベース
- **Backblaze B2**: オブジェクトストレージ（S3互換）
- **Render**: フロントエンド・バックエンド・ワーカーホスティング
- **Terraform Cloud**: インフラ状態管理

## プロジェクト構成

```text
/
├── apps/                   # Next.js
│   ├── web/
│   │   ├── public
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── api/
│   │   │   │   │   ├── todos/
│   │   │   │   │   │   ├── route.ts
│   │   │   │   │   │   ├── [id]/route.ts
│   │   │   │   │   │   ├── stats/route.ts
│   │   │   │   │   │   └── progress-stats/route.ts
│   │   │   │   │   ├── albums/
│   │   │   │   │   ├── images/
│   │   │   │   │   └── graphql/
│   │   │   │   │       └── route.ts    # Yoga サーバー
│   │   │   │   ├── (auth)/
│   │   │   │   │   ├── dashboard/
│   │   │   │   │   ├── todo/
│   │   │   │   │   │   ├── error.tsx
│   │   │   │   │   │   ├── layout.tsx
│   │   │   │   │   │   └── page.tsx
│   │   │   │   │   └── layout.tsx
│   │   │   │   ├── (guest)/
│   │   │   │   │   ├── login/
│   │   │   │   │   └── register/
│   │   │   │   │
│   │   │   │   ├── global-error.tsx
│   │   │   │   ├── globals.css
│   │   │   │   ├── layout.tsx
│   │   │   │   └── page.tsx
│   │   │   │
│   │   │   ├── features/
│   │   │   │   ├── auth/
│   │   │   │   │   ├── services/
│   │   │   │   │   └── types/
│   │   │   │   ├── images/                         # 複雑なドメインの構成例
│   │   │   │   │   ├── components/
│   │   │   │   │   ├── hooks/
│   │   │   │   │   ├── lib/
│   │   │   │   │   ├── schemas/
│   │   │   │   │   ├── services/
│   │   │   │   │   │   ├── imageService.ts         # REST実装
│   │   │   │   │   │   ├── imageServiceGraphQL.ts  # GraphQL実装
│   │   │   │   │   │   ├── imageUploadService.ts   # Presigned URL/B2 upload
│   │   │   │   │   │   ├── internal/               # 外部公開しない内部処理
│   │   │   │   │   │   │   ├── createImage.ts
│   │   │   │   │   │   │   ├── deleteImage.ts
│   │   │   │   │   │   │   ├── storageCleanup.ts
│   │   │   │   │   │   │   └── storageCleanupTask.ts
│   │   │   │   │   │   └── index.ts                # REST/GraphQL switch layer
│   │   │   │   │   └── types/
│   │   │   │   ├── todos/                          # 同じfeature構成
│   │   │   │   │   ├── components/
│   │   │   │   │   ├── hooks/
│   │   │   │   │   ├── lib/
│   │   │   │   │   │   ├── queryKeys.ts
│   │   │   │   │   │   └── todoImageMapper.ts      # 公開DTO変換（storageKey等を除外）
│   │   │   │   │   ├── services/
│   │   │   │   │   │   ├── todoService.ts          # REST実装
│   │   │   │   │   │   ├── todoServiceGraphQL.ts   # GraphQL実装
│   │   │   │   │   │   └── index.ts                # switch layer
│   │   │   │   │   ├── schemas/
│   │   │   │   │   └── types/
│   │   │   │   ├── albums/                         # 同じfeature構成
│   │   │   │
│   │   │   ├── graphql/
│   │   │   │   ├── schema.ts       # スキーマ統合
│   │   │   │   ├── context.ts      # Auth0 + Prisma
│   │   │   │   └── modules/
│   │   │   │       ├── albums/       # todos同一パターン
│   │   │   │       ├── images/       # todos同一パターン
│   │   │   │       └── todos/
│   │   │   │            ├── fragments.ts
│   │   │   │            ├── mutations.ts
│   │   │   │            ├── queries.ts
│   │   │   │            ├── schema.graphql # SDL定義
│   │   │   │            └── resolvers.ts
│   │   │   ├── components/
│   │   │   │   ├── form/
│   │   │   │   ├── ui/
│   │   │   │   ├── async-boundary.tsx
│   │   │   │   └── navBar.tsx
│   │   │   ├── hooks/
│   │   │   │   ├── use-session-store.ts
│   │   │   │   ├── useExclusiveModal.tsx
│   │   │   │   ├── useSuspenseQuery.ts
│   │   │   │   └── useApiMutation.ts
│   │   │   ├── errors/
│   │   │   │   ├── api-error.ts
│   │   │   │   ├── error-boundary.tsx
│   │   │   │   ├── error-handler.ts
│   │   │   │   ├── network-error.ts
│   │   │   │   ├── sentry-logger.ts
│   │   │   │   ├── validation-error.ts
│   │   │   │   └── ...
│   │   │   ├── lib/
│   │   │   │   ├── auth0.ts
│   │   │   │   ├── constants.ts
│   │   │   │   ├── prisma.ts
│   │   │   │   ├── ratelimit.ts
│   │   │   │   ├── queryClient.tsx
│   │   │   │   ├── graphql-client.tsx
│   │   │   │   ├── utils.ts
│   │   │   │   └── ...
│   │   │   ├── instrumentation-client.ts
│   │   │   ├── instrumentation.ts
│   │   │   └── proxy.ts    # middleware
│   │   │
│   │   ├── tests/                 # テスト構成
│   │   │   ├── e2e/               # E2Eテスト（Playwright専用）
│   │   │   ├── unit/              # ユニットテスト（Vitest）
│   │   │   ├── integration/       # 統合テスト（Vitest）
│   │   │   ├── setup/             # セットアップファイル
│   │   │   ├── mocks/             # MSW設定
│   │   │   └── test-utils/        # テストユーティリティ
│   │   │
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   ├── next.config.ts
│   │   ├── tsconfig.json
│   │   ├── eslint.config.json
│   │   ├── vitest.config.json
│   │   └── playwright.config.json
│   │
│   ├── api/                       # FastAPI
│   │   ├── infrastructure/
│   │   │   ├── db.py
│   │   │   ├── idempotency.py
│   │   │   ├── internal_auth.py
│   │   │   ├── mail_client.py     # メールクライアント設定
│   │   │   ├── vector_client.py   # ベクタークライアント設定
│   │   │   ├── motherduck_client.py
│   │   │   ├── ratelimit.py
│   │   │   ├── redis_client.py
│   │   │   └── security.py        # トークン検証
│   │   ├── routers/
│   │   │   ├── internal.py
│   │   │   ├── search.py
│   │   │   └── webhooks.py        # ルーティング設定
│   │   ├── schemas/
│   │   │   ├── search.py
│   │   │   └── webhook.py
│   │   ├── services/
│   │   │   ├── analytics_webhook_service.py
│   │   │   ├── base_analytics_service.py
│   │   │   ├── base_embedding_service.py
│   │   │   ├── base_vector_service.py
│   │   │   ├── dlt_pipline_service.py
│   │   │   ├── mail_service.py
│   │   │   ├── maintenance_service.py
│   │   │   ├── todo_embedding_service.py
│   │   │   ├── todo_vector_service.py
│   │   │   └── todo_webhook_service.py
│   │   ├── tests/
│   │   │   ├── integration/
│   │   │   ├── unit/
│   │   │   └── conftest.py
│   │   │
│   │   ├── error_decorators.py
│   │   ├── error_handlers.py
│   │   ├── error_reporting.py
│   │   ├── exceptions.py
│   │   ├── config.py
│   │   ├── Dokerfile
│   │   ├── main.py
│   │   ├── pyproject.toml
│   │   └── uv.lock
│   │
│   └── worker/               # Node.js Worker
│       ├── src/
│       │   ├── index.ts      # 起動時スイープ
│       │   ├── worker.ts     # ポーリングロジック
│       │   ├── processor.ts  # QStash/FastAPIへの送信
│       │   ├── recovery.ts   # stale event recovery
│       │   ├── db.ts         # Prisma初期化
│       │   ├── monitor*.ts        # Outbox / QStash monitoring
│       │   ├── storageCleanup*.ts # Storage cleanup
│       │   ├── utils/logger.ts
│       │   └── ...
│       ├── scripts/                   # 運用・復旧・検証用スクリプト
│       │   ├── requeueFailedEvent.ts  # 運用時に手動実行する管理スクリプト
│       │   ├── check-outbox.ts
│       │   └── ...
│       ├── config.ts
│       ├── package.json
│       ├── tsconfig.json
│       └── Dockerfile
│
├── packages/               # パッケージ共通
│   └── db/
│       ├── schema.prisma
│       └── migrations/
│
├── .devcontainer/             # Dev Container設定
│   ├── devcontainer.json      # Codespaces/ローカル手動起動型
│   └── devcontainer-compose.json  # ローカルCompose統合型（自動起動）
│
├── terraform/                 # terraform設定
│   ├── modules/               # 共通モジュール（部品）
│   │   ├── neon/
│   │   │   ├── main.tf        # リソース
│   │   │   ├── outputs.tf
│   │   │   └── variables.tf
│   │   ├── render/
│   │   ├── backblaze/
│   │   ├── github/
│   │   ├── upstash/
│   │   ├── auth0/
│   │   └── ...
│   └── envs/                  # 環境ごとの定義
│       ├── production/        # 本番環境
│       │   ├── main.tf        # 各moduleを呼び出し、本番用変数を渡す
│       │   ├── outputs.tf
│       │   ├── variables.tf
│       │   ├── locals.tf
│       │   └── provider.tf
│       └── staging/           # ステージング環境
│
├── .github/
│   ├── actions/               # 再利用可能なカスタムアクション
│   │   ├── setup-node/
│   │   │   └── actions.yml
│   │   └── setup-python/
│   ├── scripts/  
│   └── workflows/             # CI/CDワークフロー
│
├── docker-compose.yml         # Docker構成
├── .dockerignore 
├── .gitignore
├── package.json               # ルートパッケージ設定
└── README.md
```

## バックエンド処理の振り分け

基本的にnext.jsとfastapiは通信はせずqstashを通じてデータ送信を行う

### fastapi

fastapiでは重い処理を担当、基本的にDBはもたない、分析DBを担当する

### next.js

CRUDなど一般的な処理を担当、メインのDBを担当する

### qstash

非同期保存の送受信を担当する

## packages/db による スキーマ・クライアントの共通化

`packages/db` はモノレポ全体で共有するデータベース層のパッケージです。
Prismaスキーマの単一管理と、各アプリへのクライアント共有を担います。

### 構成

```text
packages/db/
├── schema.prisma       # 唯一の真実（Single Source of Truth）
└── migrations/         # マイグレーション履歴
```

### 役割

- **スキーマの一元管理**: `apps/web`・`apps/worker` が同一の `schema.prisma` を参照するため、スキーマの二重管理が発生しない
- **型の共有**: `prisma generate` によって生成された型定義（`@prisma/client`）をモノレポ内の全アプリが参照する
- **マイグレーション管理**: `packages/db/migrations/` でマイグレーションを一元管理し、各アプリが個別に持つ必要がない

### 各アプリからの参照

`apps/web` と `apps/worker` の `package.json` でワークスペース参照を設定します。

```json
{
  "dependencies": {
    "@repo/db": "*"
  }
}
```

Prismaクライアントの初期化は各アプリ内の `lib/prisma.ts` で行い、接続プーリング設定をアプリごとに調整できます。

```typescript
// apps/web/src/lib/prisma.ts
import { PrismaClient } from "@repo/db";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query"] : [],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```

### マイグレーション運用

```bash
# スキーマ変更後のマイグレーション作成
cd worker
npx prisma migrate dev --name <migration_name>
# composeから作成
npx dotenv -e apps/worker/.env -- npx prisma migrate dev --name add_image --schema=../../packages/db/schema.prisma

# 既存のマイグレーションを DB に適用する（開発用のDBへ反映する場合。staging・productionはWebの起動時に自動で適用される）
npx prisma migrate deploy

# 型の再生成（スキーマ変更後に各アプリで実行）
npx prisma generate
# composeから生成
npx dotenv -e apps/worker/.env -- npx prisma generate --schema=../../packages/db/schema.prisma
# compose webから生成する場合
docker compose exec web npm run generate --workspace=@repo/db
```

### クライアント共通化と DB 接続情報は別レイヤー

**重要**: `@repo/db` はPrismaクライアントと型の生成を一元管理するが、**DB 接続情報（`DATABASE_URL`）は各アプリの env から個別に読み込む。**

「クライアントを共通化すれば接続情報も共有される」は誤り。PrismaClient はインスタンス生成時に実行環境の `DATABASE_URL` を読みに行く設計のため、各アプリに `DATABASE_URL` の設定が必要。

| アプリ        | 必要な env ファイル            |
| ------------- | ------------------------------ |
| `apps/web`    | `.env.local` に `DATABASE_URL` |
| `apps/worker` | `.env` に `DATABASE_URL`       |

**テスト実行時も同様。** Codespaces のターミナルで直接 `npm run test` を実行する場合、Docker の environment は効かないため `dotenv-cli` で明示的に読み込む必要がある。

```json
// apps/worker/package.json
"test": "dotenv -e .env vitest run",
"test:watch": "dotenv -e .env vitest"
```

Docker 経由（`docker compose exec worker npm run test`）で実行する場合は `docker-compose.yml` の `environment` から自動で読み込まれるため不要。

---

## Outbox パターン

### なぜ after()/runAfterResponse() を使わないのか

Next.js の `after()` は **background job queue ではなく**、レスポンス返却後に処理を試みるための API。
durable execution（実行保証）は持たず、process crash・deploy切り替え・runtime shutdown で処理が消える可能性がある。

**判断基準はホスティングサービスではなく処理の性質。**

| 処理の性質                                        | 採用する仕組み           |
| ------------------------------------------------- | ------------------------ |
| 冪等性・整合性・信頼性が必要                      | Outbox + Worker + QStash |
| 消えても影響ない処理（best effort logs・metrics） | `after()`                |

このプロジェクトでは、vector同期・FastAPI連携・analyticsを**分析基盤の正確性に関わる重要イベント**として扱うため、`after()` ではなく Outbox パターンを採用している。

---

### 概要と目的

Next.js（メインDB）と FastAPI（分析DB）が別々のデータストアを持つ分散システムにおいて、**メインDBへの書き込みと FastAPI への通知を必ずセットで成功させる**ためのパターンです。

2フェーズコミットを使わずにデータ整合性を担保します。

```
[Client]
    │
    ▼
[Next.js Route Handler]
    │
    ├─① Prismaトランザクション（原子的に両方を書く）
    │     ├─ メインテーブル（todos 等）への書き込み
    │     └─ outbox_events テーブルへの書き込み
    │
    └─② トランザクション完了後、Worker が非同期に処理
```

トランザクション内で outbox レコードを同時に書くため、**メインデータが保存されれば通知も必ず残る**という保証が得られます。

### outbox_events スキーマ

```prisma
model outbox_events {
  id              String       @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  aggregate_id    String       @db.VarChar(128)   // 対象リソースのID（例: todo.id）
  event_type      String       @db.VarChar(64)    // イベント種別（例: "todo.created"）
  event_version   Int          @default(1)         // スキーマバージョン管理用
  payload         Json                             // FastAPI に渡すデータ本体
  status          OutboxStatus @default(pending)   // pending / processing / done / failed
  retry_count     Int          @default(0)
  last_error      String?      @db.Text
  idempotency_key String       @unique             // 重複処理防止キー

  locked_at       DateTime?    @db.Timestamptz    // Worker がロック中の時刻
  next_retry_at   DateTime     @default(now()) @db.Timestamptz
  created_at      DateTime     @default(now()) @db.Timestamptz
  processed_at    DateTime?    @db.Timestamptz

  @@index([status, locked_at, next_retry_at, created_at])
}
```

**ステータス遷移**

```
pending → processing → sent
         ↓
       retrying → processing → sent
         ↓（MAX_RETRIES超過 or PermanentError）
       failed
```

### processed_events スキーマ（冪等性チェック用）

```prisma
model processed_events {
  id              Int      @id @default(autoincrement())
  handler_name    String                              // 処理ハンドラの識別子
  idempotency_key String                              // outbox_events と同一キー
  processed_at    DateTime @default(now()) @db.Timestamptz

  @@unique([handler_name, idempotency_key])
  @@index([processed_at])
}
```

FastAPI 側で処理完了時にこのテーブルへレコードを INSERT します。
`@@unique([handler_name, idempotency_key])` の一意制約により、同一イベントの二重処理が防止されます。

### Next.js 側の書き込み例

```typescript
// apps/web/src/features/todos/services/todoService.ts

await prisma.$transaction(async (tx) => {
  // ① メインデータの書き込み
  const todo = await tx.todos.create({ data: { ... } });

  // ② outbox への書き込み（同一トランザクション内）
  await tx.outbox_events.create({
    data: {
      aggregate_id:    todo.id,
      event_type:      "todo.created",
      payload:         { id: todo.id, title: todo.title, userId: todo.userId },
      idempotency_key: `todo.created:${todo.id}`,
    },
  });

  return todo;
});
```

---

## Transaction + External I/O Pattern（設計原則）

DB Transactionと外部I/O（B2・QStash等）を組み合わせる処理は、以下の順序を必ず守る。

1. DB Transaction開始
2. Transaction内でドメインロジックを実行
3. Commit
4. Commit後に外部I/O（B2削除等）を実行
5. 外部I/Oが失敗してもDBはロールバックしない
6. 失敗はlogger.error + Sentryで記録するのみ
7. 補償・GCは別途スケジュールされた仕組みに委譲する

**理由**

外部I/O（特にネットワーク越しの操作）はDB Transaction内に含めない。Transaction内で
外部I/Oを呼ぶと、外部サービスの遅延・障害がDBのロック保持時間に直結し、Transaction
全体の信頼性を外部サービスの可用性に引きずられる形にしてしまう。

そのため「DBの整合性を確定させてから、外部I/Oを試みる」という順序を固定する。
外部I/Oの失敗はDBの整合性とは切り離して扱い、ロールバックの対象にしない
（ロールバックすると、既にCommit済みの状態と矛盾する）。

**適用例**

| 処理                          | Transaction内                                                              | Commit後                                                                                                                               |
| ----------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Outboxパターン（QStash配送）  | メインデータ + outbox_events書き込み                                       | Worker がQStash送信                                                                                                                    |
| Outboxパターン（Storage削除） | Image削除 + outbox_events書き込み（image.storage_delete_requested）        | Worker がB2 DeleteObjectを直接実行（QStash非経由）                                                                                     |
| Todo画像更新                  | syncTodoImages（TodoImageの同期のみ）                                      | 外部I/Oなし（B2削除は行わない）             |
| Image単体削除                 | deleteImageInTransaction（所有権検証 + Image削除 + outbox_events書き込み） | Worker が非同期にB2 DeleteObjectを実行（Outbox化。詳細は「Image削除フローのOutbox化」参照）                                            |
| Album削除                     | Album配下Image全件をdeleteImageInTransaction + Album削除                   | 同上（Image単位でOutboxイベントが積まれる）                                                                                            |
| Todo削除                      | todoService.deleteTodo（Todo削除、TodoImageはCascade）                     | 外部I/Oなし（B2削除は行わない）                                              |

**Todo画像更新とAlbum操作の責務分離**

以前はTodo保存時に、添付する全ImageへAlbumを一括適用する処理を`syncTodoImages`
（旧`applyImageChange`）が兼ねていた。現在はこの責務を分離し、以下のように整理している。

```
Todo保存（syncTodoImages）
  └─ TodoImageの同期（追加・削除・並び替え）のみ
Album操作（albumService）
  └─ Image.albumIdの変更
```

Todo保存はTodoとImageの利用関係（TodoImage）のみを扱い、Imageの分類（Album所属）には
関与しない。Album所属を変更したい場合はAlbum画面から明示的に行う。これによりTodo保存と
Album操作が互いに独立し、Todo保存トランザクションの責務が単純化される。

**外部I/O失敗時に補償・GCを別責務にする理由**

Commit後の外部I/O失敗（例: B2の`DeleteObject`失敗）は、DB上は既に削除済みという
正の状態が確定している。ここでDB側を巻き戻すと「DBには存在しないがB2には残っている」
状態と「DBには存在するがB2からは消えている」状態のどちらつかずの不整合を新たに
作り出しかねない。そのため、外部I/Oの失敗ではDBを巻き戻さず、再試行や回収は別の仕組みに
委譲する。なお、B2のLifecycle Ruleが担うのは、`DeleteObject`でHidden化されたファイルの
物理削除のみであり、削除に失敗したファイルは対象にならない（「画像添付」セクション参照）。

---

## トランザクション設計と並行性制御

### Ownership Check（所有権確認）

Route Handler では認証済みユーザーのIDをサービス層に渡し、操作対象リソースの所有権をDBレベルで確認する。
これにより他ユーザーのリソースへの不正な更新・削除を防ぐ。

```typescript
// apps/web/src/features/todos/services/todoService.ts

updateTodo: async (data: UpdateTodoInput, userId: string) => {
  // FOR UPDATEによるrow lockで厳密なTOCTOU対策も可能だが、
  // PrismaではFOR UPDATEに$queryRawが必要となり型安全性が失われるため採用しない。
  // ownership checkの競合頻度が低く、トランザクション内の整合性で十分と判断。
  return await prisma.$transaction(async (tx) => {
    // updateManyで1クエリ化も可能だが、更新後のレコードが返らず
    // Outboxイベントのpayload構築に必要な中身が取れないため別クエリにする
    const existing = await tx.todo.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw new NotFoundError("Todo not found or unauthorized");
    }

    const todo = await tx.todo.update({ where: { id }, data: body });
    // ... outbox_events.create
  });
},
```

所有権確認に失敗した場合は `NotFoundError`（`errors/not-found-error.ts`）を throw し、Route Handler 側で 404 レスポンスを返す。
存在有無を秘匿することでセキュリティ上の情報漏洩を防ぐ。

### TOCTOU（Time Of Check To Time Of Use）について

`findFirst`（check）と `update`/`delete`（use）の間に別トランザクションが割り込む理論上の race condition。

**Outboxパターンとの関係**

Outboxパターンを使っている時点で、トランザクション内に必ず複数クエリが存在する。

```
findFirst（ownership check）
↓
update / delete
↓
outbox_events.create
```

これは構造上 TOCTOU を内包しており、`updateMany` で1クエリ化しても Outbox の `create` がある以上、完全には回避できない。

**FOR UPDATE を採用しない理由**

PostgreSQL の `SELECT ... FOR UPDATE` で row lock を取れば TOCTOU をほぼ防げるが、Prisma では `FOR UPDATE` に `$queryRaw` が必要になり型安全性が失われる。このプロジェクトは `any` 型禁止・TypeScript 型を最大限活用する方針のため採用しない。

**実務上の判断**

PostgreSQL のデフォルト分離レベル（`READ COMMITTED`）のトランザクション内では整合性は十分に保たれる。ownership check の競合頻度も低いため、現状の `findFirst → update/delete` で実務上十分と判断している。

### Worker の並行性制御との違い

Worker は複数インスタンスが同じ outbox レコードを二重処理する危険があるため、`FOR UPDATE SKIP LOCKED` による row lock が必要。

| 対象          | 手法                      | 理由                                   |
| ------------- | ------------------------- | -------------------------------------- |
| Todo service  | `findFirst` + transaction | 人間操作・低競合・型安全性優先         |
| Outbox Worker | `FOR UPDATE SKIP LOCKED`  | 複数 consumer・高頻度・queue semantics |

### idempotency_key の設計

Outbox イベントの `idempotency_key` は deterministic な値を使用する。

```typescript
// 良い例（deterministic）
idempotency_key: `todo.created:${todo.id}`;
idempotency_key: `todo.updated:${todo.id}:${vectorEventId}`; // vectorEventIdはoutbox_events.id（アプリ側で事前生成し、イベント固有の不変識別子として利用）
idempotency_key: `todo.deleted:${todo.id}`;
idempotency_key: `user.registered:${user.id}`;

// 避けるべき例
idempotency_key: crypto.randomUUID(); // 再送・replay時に別イベント扱いになる
```

**deterministic key の用途**

| 用途                              | 値 / 方式                                                                                     |
| --------------------------------- | --------------------------------------------------------------------------------------------- |
| FastAPI の二重処理防止            | payload の `idempotency_key` と `processed_events` テーブルとの照合                           |
| Worker の QStash enqueue 重複防止 | `outbox_events.id` を `Upstash-Deduplication-Id` ヘッダーに指定（QStash の重複排除窓は10分）   |
| CI smoke test の識別              | `payload.todo_title` の prefix（idempotency_key とは別責務）                                  |

`randomUUID()` は correlation_id や trace_id には適しているが、「同じ処理か」を判定する idempotency_key には不適切。ただし、randomUUID() をOutboxイベントの永続的な識別子として生成し、その生成値を保存した上で idempotency_key の構成要素として再利用する方式はこれに該当しない。

### User 登録の初回判定（syncUser）

Auth0 ログイン時のユーザー同期では `upsert` ではなく `create → P2002 catch` パターンを採用する。

```typescript
// apps/web/src/features/auth/services/userService.ts

return await prisma.$transaction(async (tx) => {
  let isNewUser = false;
  let user;

  try {
    user = await tx.user.create({ data: { auth0Id: sub, email, name } });
    isNewUser = true; // create 成功時のみ true
  } catch (error: unknown) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      user = await tx.user.update({
        where: { auth0Id: sub },
        data: { email, name },
      });
      // isNewUser は false のまま
    } else {
      throw error;
    }
  }

  if (isNewUser) {
    await tx.outbox_events.create({
      /* user.registered イベント */
    });
  }

  return user;
});
```

**upsert を使わない理由**

`upsert` の結果だけでは「create されたか update されたか」が判定できない。welcome メールのような「初回登録時のみ発火」が必要な Outbox イベントには `create → catch` パターンの方が race condition に強く、意図が明確。

同時アクセス時の race condition 例：

```
Request A → create 成功 → isNewUser = true → outbox 発行
Request B → P2002 → update のみ → outbox 発行しない
```

`upsert` + 事前チェックだと両方が outbox を発行する可能性がある。

---

## Worker による Outbox 監視

### 役割

`apps/worker` は Node.js プロセスとして常駐し、outbox テーブルをポーリングして未処理イベントを QStash 経由で FastAPI に送信します。

```
[Worker]
    │
    ├─ポーリング: outbox_events（status=pending かつ next_retry_at<=now）
    │
    ├─ロック取得: locked_at を更新し、他 Worker との競合を防ぐ
    │
    ├─QStash へ publish（FastAPI の Webhook エンドポイント宛て）
    │
    └─ステータス更新: done / failed / retry_count++
```

### Worker の構成

```text
apps/worker/
├── src/
│   ├── index.ts       # 起動時スイープ（未処理イベントの一括回収）
│   ├── worker.ts      # ポーリングループ
│   ├── processor.ts   # QStash / FastAPI への送信ロジック
│   ├── db.ts          # Prisma 初期化
│   └── utils/
│       └── logger.ts
├── scripts/
│   └── requeueFailedEvent.ts  # 手動リキュー用管理スクリプト
└── config.ts
```

### ポーリングとロック（worker.ts）

実装は `apps/worker/src/worker.ts` が正である。挙動の要点は次のとおり。

- 取得の対象は `status` が `pending` / `retrying` のイベントのみ。1 回のポーリングで最大 10 件を claim し、`status = 'processing'`、`locked_at`（ミリ秒精度）に更新する。`RETURNING` の行の順序は保証されないため、claim の後に `created_at` の昇順へ並べ直す
- claim したイベントは、直列に処理する。各イベントの処理の直前に `locked_at` を更新し、claim 時の値との一致で所有権を確認する（0 件なら、回収または再 claim 済みなので処理しない）。以後の更新（`sent` / `retrying` / `failed`）も、この値との一致を条件にする。不一致の場合は、警告のログを出し、状態を上書きしない
- `processing` のイベントは、ポーリングでは再取得しない。ループの先頭で、約 60 秒ごとに、`locked_at` が 2 分より前の `processing` を `pending` / `retrying` に戻す（`retry_count` は変更しない）。起動時の回収と同じ条件である
- シャットダウンを受けると、処理中のイベントは完了まで待つ。まだ処理を始めていない claim 済みのイベントは、元の状態に戻す
- QStash への送信と、B2 の削除は、それぞれ 10 秒で打ち切る。打ち切りは `TransientError` として再試行される
- リトライは最大 8 回、指数バックオフ（5 秒〜10 分、ジッターあり）。`PermanentError` は即座に `failed` になる

### QStash への送信（processor.ts）

実装は `apps/worker/src/processor.ts`（送信）と `apps/worker/src/worker.ts`（ステータスの更新）が正である。挙動の要点は次のとおり。

- `processEvent()` は、`event_type` で処理を分ける。QStash 配送対象のイベントは QStash 経由で FastAPI の Webhook に送り、Storage 系のイベントは Worker が直接処理する（「Image削除フローのOutbox化」参照）
- QStash への送信には、永続的なイベント識別子である `outbox_events.id` を `Upstash-Deduplication-Id` ヘッダーとして付ける（同じ ID の publish は10分間重複排除される）
- FastAPI 側の重複処理防止には、従来どおり payload の `idempotency_key` を使用し、`processed_events` で照合する。QStash の publish 重複排除とは別の責務である
- 送信に成功したイベントは、`locked_at` を NULL に戻して完了状態にする
- 失敗したイベントは、`locked_at` を NULL に戻し、一時的なエラーなら `retrying` にして次回の実行時刻（`next_retry_at`）を指数バックオフで設定する。最大 8 回の再試行を超える、または `PermanentError` の場合は `failed` になる

### 起動時スイープ（index.ts）

実装は `apps/worker/src/index.ts` と `apps/worker/src/recovery.ts` が正である。

Worker は、起動時に `recoverStaleEvents()` を 1 回だけ実行する。`status = 'processing'` かつ `locked_at` が 2 分より前のイベントを、`retry_count > 0` なら `retrying`、0 なら `pending` に戻す（`retry_count` は増やさない）。稼働中は、`worker.ts` が同じ条件で、約 60 秒ごとに回収する（上記）。回収の限界は、「デプロイ運用方針」の「Worker の回復挙動（確認状況）」を参照。

### 手動リキュー（運用スクリプト）

`failed` になったイベントを個別または一括で再キューに戻す管理スクリプトです。

```bash
# 特定イベントを再キュー
npx tsx scripts/requeueFailedEvent.ts --id <event_id>

# 全 failed イベントを再キュー
npx tsx scripts/requeueFailedEvent.ts --all
```

### FastAPI 側の冪等性チェック

QStash から Webhook を受け取った FastAPI では、イベントの種類に応じて冪等性チェックの方法を使い分けます。

- **Vector indexing**: `is_new_event()` で処理開始前にマーカーを登録する
- **Welcome email**: `has_processed_event()` で処理済みか確認し、メール送信成功後に `mark_event_processed()` でマーカーを登録する

冪等性の判定とマーカーの登録は、ルーターではなくサービス層で行います。

#### Vector indexing

Vector indexing は、従来どおり `is_new_event()` を使用します。

```python
# apps/api/infrastructure/idempotency.py（概略）

def is_new_event(idempotency_key: str, handler_name: str) -> bool:
    """
    processed_events に INSERT し、初回なら True、既に記録済みなら False を返す。
    INSERT ... ON CONFLICT (handler_name, idempotency_key) DO NOTHING RETURNING id を使い、
    同時に 2 件来ても、片方だけが True になる。
    """
```

```python
# apps/api/routers/webhooks.py（概略）
@router.post("/webhooks/vector-indexing", status_code=202)
async def handle_vector_indexing_webhook(
    envelope: VectorIndexingEnvelope,
    background_tasks: BackgroundTasks,
):
    # idempotency_key は、リクエスト本文（Worker が送るエンベロープ）に含まれる
    background_tasks.add_task(
        TodoWebhookService.handle_vector_indexing,
        idempotency_key=envelope.idempotency_key,
        payload=envelope.data,
        correlation_id=envelope.correlation_id,
    )
    return {"status": "accepted", "message": "Vector indexing queued"}
```

```python
# apps/api/services/todo_webhook_service.py（概略）
def handle_vector_indexing(idempotency_key, payload, correlation_id=None) -> None:
    if not is_new_event(idempotency_key, "vector_indexing"):
        return  # 重複 → スキップ
    ...  # 業務処理
```

#### **Welcome email**

Welcome email は、メール送信の失敗を QStash に通知して再試行させるため、BackgroundTasks ではなくリクエスト内で同期的に処理します。

処理順序は次のとおりです。

1. `has_processed_event()` で `processed_events` を参照し、処理済みか確認する
2. 処理済みであれば、メール送信をスキップして正常終了する
3. 未処理であれば、Resend にメール送信を要求する
4. Resend への要求には、Outbox の `idempotency_key` を冪等性キーとして渡す
5. メール送信成功後に `mark_event_processed()` で処理済みマーカーを登録する

メール送信に失敗した場合は `EmailDeliveryError` を発生させ、HTTP 503 を返します。処理済みマーカーは登録しないため、QStash による再試行が可能です。

メール送信成功後、処理済みマーカーの登録に失敗した場合も、リクエストはサーバーエラーになります。再試行時には同じ `idempotency_key` が使用されます。

**冪等性の保証範囲**

- `processed_events` のマーカーは、メール送信成功後に登録する
- Resend の冪等性キーによる重複排除の保持期間は24時間である
- 24時間を超えた後の再試行では、Resend による重複排除を保証できない
- したがって、メール送信について厳密な Exactly-once は保証しない

#### **保証の範囲**

Webhook の種類によって、処理失敗時の挙動が異なります。

- **Vector indexing**: マーカーを INSERT して commit した後に業務処理を実行する。ルーターは `BackgroundTasks` で処理を登録して先に HTTP 202 を返すため、QStash はバックグラウンド処理の失敗を認識せず、再送しない。再配送された場合も、既存のマーカーによりスキップされる。したがって、マーカー記録後にバックグラウンドの業務処理が失敗した場合、この仕組みでは自動回復しない。代わりに、次の方針で対応する
  - 検知: インデックス処理（`/webhooks/vector-indexing`）と再構築（`/internal/rebuild-vector-index`）の失敗を、Sentry Alert Rule で1件から通知する
  - upsert の失敗: ユーザー単位の再構築（Runbook §5）で復旧する。再構築は非同期で、完了は `bulk_vector_indexing_completed` のログと UI のセマンティック検索で確認する
  - delete の失敗: 再構築は既存ベクトルを削除しないため、Upstash Vector から対象 ID を手動で削除する（Runbook §6-1）。存在しない Vector ID の削除は、Upstash の API 仕様上 no-op とされる。ただし、削除結果は API の応答だけで判断せず、Fetch で対象 ID が存在しないことを確認する。API エラーが発生した場合は削除済みと判断せず、Fetch で状態を確認する。対象 ID が残っている場合は原因を調査してから再試行する
- **Welcome email**: メール送信をリクエスト内で同期的に実行し、失敗時は HTTP 503 を返す。QStash による再試行が可能だが、Resend の冪等性キーによる重複排除は24時間の保持期間内に限られる
- **対象外**: FastAPI を経由しないイベント（`image.storage_delete_requested` など）には、`processed_events` による重複排除は適用されない。B2 の DeleteObject は、存在しないキーでも成功することを実機で確認済み

Analytics イベントは、ベストエフォートで収集する方針（Runbook §9）である。

---

## データフロー全体図

```
[Client]
    │  CRUD操作
    ▼
[Next.js Route Handler]
    │
    ├─ Prisma トランザクション
    │     ├─ todos テーブル書き込み
    │     └─ outbox_events テーブル書き込み（status: pending）
    │
    ▼
[Worker] ポーリング（5秒ごと）
    │  ロック取得 → status: processing
    │
    ▼
[QStash] メッセージキュー
    │  Webhook 配信（リトライ付き）
    │
    ▼
[FastAPI]
    │  冪等性チェック（processed_events）
    │
    ├─ 処理済み → スキップ（200）
    └─ 未処理   → 埋め込み生成 / 分析DB保存 → processed_events に記録

[Worker]
    └─ 完了確認 → status: done
```

### MotherDuckへの書き込み経路

MotherDuckへのデータ書き込みは**2つの経路**がある。混同しないこと。

| 経路                              | 対象データ                | 方式                               |
| --------------------------------- | ------------------------- | ---------------------------------- |
| analyticsイベント（リアルタイム） | auth_events / todo_events | FastAPIがWebhook受信後に直接INSERT |
| dlt同期（バッチ）                 | User / Todo テーブル      | PostgreSQL → dlt → MotherDuck      |

analyticsイベントはdltの同期対象ではない。`SYNC_TABLES = ["User", "Todo"]` のみ。

## ローカル開発環境のセットアップ

### Docker 環境のセットアップ

### 初回起動

```bash
# Compose単独の場合のみ（Codespacesは postCreateCommand で実行済み）
docker compose run --rm -w /workspace web npm ci
docker compose up -d
docker compose exec web npx prisma generate
docker compose exec web npx prisma db push
```

web・worker は起動時に `npm install` を実行しない。`package.json` / `package-lock.json` を
変更したとき（Dependabot の PR を取り込んだ後を含む）は、`npm ci` を明示的に実行してから
コンテナを再起動する。

### Prisma のバイナリターゲット設定

Docker 環境では `schema.prisma` に `binaryTargets` の追加が必要。
Codespaces（debian-openssl-3.0.x）でビルドしたクライアントが Docker コンテナ内（debian-openssl-1.1.x）で動かないため、両方を指定する。

```prisma
generator client {
  provider      = "prisma-client-js"
  binaryTargets = ["native", "debian-openssl-1.1.x", "debian-openssl-3.0.x"]
}
```

変更後はコンテナ内で再生成が必要。

```bash
docker compose exec web npx prisma generate
```

### Prisma Studio の起動

Prisma Studio でテーブルを確認する場合は以下を使う。
`packages/db/.env` に `DATABASE_URL` を置くと Worker と競合するため、
Worker の `.env` を明示的に渡して起動する。
composeなどコンテナからは開けないのでローカルで開く。

```bash
cd apps/worker
npx dotenv -e apps/worker/.env -- npx prisma studio --schema=../../packages/db/schema.prisma
```

### packages/db/.env の注意点

`packages/db/.env` に `DATABASE_URL` を定義すると
`apps/worker/.env` と競合してWorkerが起動できなくなる。

```text
Error: There is a conflict between env var in .env and ../../packages/db/.env
```

`DATABASE_URL` は `apps/worker/.env` のみで管理し、
`packages/db/.env` には定義しないこと。

### Codespacesでの注意事項

- FastAPIへのQStash Webhook用に `FASTAPI_PUBLIC_URL` にCodespacesの公開URLを設定する
- 新しいCodespaceを作成した場合はURLが変わるため `.env.local` の更新が必要
- E2EテストはCodespacesドメインではなく `localhost` を使用すること
  \```
  APP_BASE_URL=http://localhost:3000
  \```

#### pyarrow のバージョンについて

pyarrow は 23.0.1 を使用している。19 以降で、Codespaces の一部 CPU 環境で
SIGBUS が発生する問題があったが、23.0.1 では ローカル(Codespaces)で import と
Arrow IPC の読み書きが成功することを確認した。
更新する場合は、dlt パイプラインを含めて動作確認すること。

### Pythonパスの設定

FastAPIは `PYTHONPATH=/workspace/apps` を設定し `api.main:app` として起動する。
`uvicorn main:app` では相対インポートが解決できないため注意。

```yaml
# docker-compose.yml
services:
  api:
    working_dir: /workspace/apps/api
    environment:
      - PYTHONPATH=/workspace/apps
    command: >
      sh -c "uv run uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload --reload-dir /workspace/apps/api"
```

`Dockerfile` の CMD も合わせる。

```dockerfile
CMD ["uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

### ⚠️ Monorepo + Docker の注意点

本プロジェクトは npm workspaces を使用しているため、
依存関係は以下の2種類の形で存在する：

- hoisted dependencies: /node_modules
- workspace dependencies: /packages/\* → symlink経由

Docker build において builder の node_modules をそのまま runner にコピーすると、
workspace symlink が壊れ、以下のエラーが発生する：

- Cannot find module '@repo/\*'
- Cannot find module '@sentry/node'

#### 原因

npm workspace の依存は以下のように構築される：

node_modules/@repo/db -> ../../packages/db

しかし runner に packages/db をコピーしないと symlink が壊れる

#### 対策

以下を満たすこと。

1. **runner に workspace パッケージ本体をコピーする**
   - `COPY --from=builder /app/packages/db ./packages/db`
   - workspace パッケージへの symlink が参照先を失わないよう、対応するパッケージ本体をコピーする。

2. **実行時に必要な workspace の依存関係をコピーする**
   - `COPY --from=builder /app/apps/worker/node_modules ./apps/worker/node_modules`
   - Web の Docker イメージでは、次も必要になる。
     - `COPY --from=builder /app/apps/web/node_modules ./apps/web/node_modules`

   npm workspaces では、依存パッケージがルートの `node_modules` に hoist される場合と、各 workspace の `node_modules` に配置される場合がある。
   
   そのため、ルートの `node_modules` だけをコピーしても、実行時に必要な workspace 依存関係が不足する場合がある。各 Dockerfile の workspace 構成と、final ステージにコピーされるディレクトリを確認すること。

3. **node_modules のコピーだけでは workspace 構造を完全には再現できないことを理解する**

   workspace の symlink は参照先のパッケージ本体が存在しなければ機能しない。`node_modules` のコピーだけで workspace 構造が再現できるとは考えないこと。

#### Docker build context の除外

リポジトリルートの `.dockerignore` で、ローカル依存関係や生成物を Docker build context から除外する。

```dockerignore
**/node_modules
**/.next
**/.venv
**/__pycache__
**/.pytest_cache
**/*.pyc
**/playwright-results
**/coverage
.git
```

これらは Docker イメージ内で必要な依存関係や成果物まで削除する指定ではない。Dockerfile 内でインストール・生成したファイルは、build stage から final stage へ必要に応じてコピーする。

`.dockerignore` の対象を変更する場合は、各 Dockerfile が build context 内のファイルを参照していないか確認すること。

### .graphqlファイルのコピー

Next.jsビルド成果物（.next）には静的ファイル（.graphqlなど）が含まれない。
readFileSync で実行時に読み込むファイルはfinalステージに明示的にコピーする必要がある。

COPY --from=builder /app/apps/web/src/graphql ./apps/web/src/graphql

これがないと以下のエラーが発生する：
ENOENT: no such file or directory, open '/app/apps/web/src/graphql/modules/todos/schema.graphql'

---

## 環境変数の使い分け

`BACKEND_API_URL`と`FASTAPI_PUBLIC_URL`は役割が異なる。

| 変数名               | 値の例                            | 用途                                               |
| -------------------- | --------------------------------- | -------------------------------------------------- |
| `BACKEND_API_URL`    | `http://api:8000`                 | Next.js Route Handler → FastAPI（Docker 内部通信） |
| `FASTAPI_PUBLIC_URL` | `https://xxx-8000.app.github.dev` | QStash → FastAPI（外部からの Webhook 配信）        |

Next.jsのサーバーサイドからFastAPIを直接呼ぶ場合（セマンティック検索等）は `BACKEND_API_URL` を使う。
QStashはUpstashの外部サーバーから配信するためDocker内部アドレスには到達できず、`FASTAPI_PUBLIC_URL` が必要。

---

## Next.js API Routeのデータフロー

### 読み取り（GET）

Server Component (page.tsx)
→ prefetchQuery → todoService → Prisma → DB ※サーバー側でprefetch
→ HydrationBoundary でクライアントに渡す
→ Client Component → useTodo フック（キャッシュから即座に表示）

### 書き込み（POST / PATCH / DELETE）

Client Component
→ useCreateTodo / useUpdateTodo / useDeleteTodo フック（楽観的更新）
→ fetch("/api/todos")
→ Route Handler（認証チェック・userIdの解決）
→ todoService（PrismaでDB操作）
→ invalidateQueries でサーバーと同期

### 認証の流れ

すべてのRoute Handlerで:
auth0.getSession() → getUserBySub() → Prisma User.id → todoService に渡す

### 統計・進捗統計

Client Component → useTodoStats / useProgressStats フック
→ fetch("/api/todos/stats") / fetch("/api/todos/progress-stats")
→ Route Handler → todoService → Prisma → DB

## auth0の認証後リダイレクト設定

auth0でログインした後のリダイレクト設定は初期値としては/のルートになっている。
指定したページへのリダイレクトを設定するには幾つかの方法があります。
優先順位に並べると、

1. <a href="/auth/login?returnTo=/dashboard">ログイン</a>のようにクエリパラメータで指定
2. Auth0ClientでsignInReturnToPath: '/dashboard'として初期値を設定
3. onCallbackでcontext.returnToを取得し分岐する

このようになっており、リンクごとにリダイレクト先を変えたい場合はクエリパラメータ、一括指定はsignInReturnToPathという使い分けが好ましい。

このプロジェクトでは `signInReturnToPath` でデフォルトを `/dashboard` に設定している。
ナビゲーションバーのログインリンクに `returnTo` を付けていない場合は常に `/dashboard` へ遷移し、
リンクごとに飛び先を変えたい場合は `?returnTo=/todo` のようにクエリパラメータで上書きできる。

---

## auth0のcallbackをe2eのcodespacesで受ける場合

auth0で認証しcallbackをe2eなどをcodespaces上で受け取る場合、githubログイン画面やpublic設定にしていると承認画面になる。
その場合、codespacesの転送アドレスではなくlocalhostにしてauth0のcallback許可もlocalhostに向けると警告・エラーはでなくなる。

---

## e2eテストでのnextのハイドレーション

クライアントコンポーネントの置き方によってはハイドレーションに時間がかかり、表示はされているものの見つからないエラーが多発する。
部分的なクライアントコンポーネントに分離し、適切にサスペンスをすることである程度は防げる

---

## nextjsでのテスト構成

以前のdjango-reactプロジェクトなどはフロントエンドとバックエンドが明確に分かれていたが、nextjsは両方を兼ねているのでmswのようなハンドラーは基本的にそこまで必要性はない。開発用にDBを用意してそれを使用する。

E2E テストで行わないこと：新規登録・アカウント削除。Auth0 のレート制限リスクと管理コストのため、固定のテストアカウントでログイン状態のみを作り出してCRUDをテストする。

django-reactではplaywright-mswを使用していたが、今回はテスト用にローカルもしくはneon/supabaseなどのDBでテストを行っている。

---

## next.jsのキャッシュとtanstackのキャッシュの二重管理

next15以降はnextのサーバー側でデータのキャッシュが行われる。tanstack queryなどキャッシュ機能をもったライブラリを使用すると二重管理となってしまう。この場合、楽観的更新などをtanstackで行ってもnextのキャッシュによって直ぐに戻ってしまったり挙動がおかしくなる。
その場合、route handlerでcookies()やforce-dynamicを使用する事でnextは動的データと認識しキャッシュすることはなくなる。
next.configのstaleTimes dynamic:0なども同様の効果となります。

Route Handler に `export const dynamic = "force-dynamic"` を宣言することでキャッシュを明示的に無効化できる。
`auth0.getSession()` が内部で `cookies()` を呼ぶため暗黙的にも無効化されるが、意図を明示するために宣言することを推奨する。

同様にserver actionsも楽観的更新が複雑化することと、フック・サービス層を分離している設計において有効性が殆どない為に使用していません。

---

## エラー構造

基本的にdjango-reactで設計したエラー構造を流用できる

### next.js route handlerでのエラー

- throw すると500になる
- error boundaryはServer ComponentやClient Componentのエラーを拾うものでRoute Handlerには効かない
- Route Handlerは必ず自分でレスポンスを返す責任がある

### sentry実装

バックエンドではdjangoと同様にerror_reportingで一元管理できる。

### next16でのsentry実装

spaとは異なりSSRではフロントエンド側とバックエンド側に設置する必要がある。
error-boundaryをクライアントコンポーネントとしてsentry側に送信することになる。
error.tsを作成している場合はasyncBoundaryコンポーネントと競合しないように注意する

バックエンド側ではsentry-loggerを作成し、ログ送信したい部分に設置する。

フロントエンドでの初期化はinstrumentation-clientで行う

### loadingとsuspence

error-boundaryとsuspenceを統合した共通フックuseSuspenseQueryを使用するため基本的にloading.tsは使用しない

---

## セマンティック検索

### 概要

ユーザーのクエリをベクトル化し、Upstash Vector で類似 Todo を検索する機能。
検索フォームに 2 文字以上入力すると 300ms の debounce を経てリアルタイムでリストが切り替わる。

### データフロー

```
ブラウザ（TodoSearchForm・300ms debounce）
  ↓ Zustand（useTodoSearchState）で searchQuery を共有
TodoList がsearchQuery を検知してレンダリングを切り替え
  ↓ useTodoSearch（TanStack Query）
Next.js /api/todos/search（Route Handler）
  ↓ 直接 FastAPI を呼ぶ（QStash 不使用・同期処理）
FastAPI /search/similar-todos
  ↓ Gemini API（クエリをベクトル化）
  ↓ Upstash Vector（類似ベクトル検索）
  ↓ 結果を返す
Next.js /api/todos/search（Route Handler）
  ↓ レスポンスを検証し、PostgreSQL と照合して、ログインユーザーが所有する実在の Todo だけを残す
TodoList が検索結果を類似度スコア順で表示
```

QStash を使わない理由は、検索は即座に結果が必要な同期処理であるため。

### 検索結果の整合性

Upstash Vector は、Outbox・Worker・QStash を経由した非同期の同期先であるため、
Todo の削除から Vector の削除が完了するまでの間や、Vector の削除に失敗して残った
孤立ベクトルが、検索結果に含まれることがある。そのため、Route Handler が検索結果の
ID を PostgreSQL と照合し、存在しない Todo を除外する。FastAPI は DB を持たない
設計のため、照合は Next.js 側で行う。

- 照合に失敗した場合は、未照合の結果を返さず 500 を返す
- FastAPI のレスポンスが契約外（JSON として読めない・スキーマ不一致・件数が要求した `top_k` を超える）の場合は 502 を返す
- 除外は正常時にも起こるため、ログや Sentry には出さない
- この照合は、孤立ベクトルを削除するものではない。孤立ベクトルは、検索結果の上位件数の枠を使い、表示件数が減ることがある

### UI の動作

`TodoList` が `searchQuery` の長さで通常モードと検索モードを切り替える。検索モードでは通常の Todo リストの代わりに検索結果を表示し、各アイテムに類似度スコア（% Match）を表示する。検索結果は編集・削除などの操作を無効にし、表示専用となる。

`TodoItemContainer` は通常の `Todo`（DB由来）と `SimilarTodoItem`（検索結果）の両方を受け取れるよう型ガードで吸収している。

### 内部 API の認証

FastAPI の検索エンドポイントは共有シークレット（`X-Internal-Token` ヘッダー）で保護する。
Next.js と FastAPI の両方の `.env` に同じ値を設定する。

```bash
# openssl rand -hex 32 で生成
INTERNAL_API_SECRET=xxxxxxxxxxxxxxxx
```

QStash 経由の Webhook エンドポイントには QStash 署名検証を使用し、このトークンは使用しない。

### ADR: API サービスのリージョン
 
**背景**: API を Singapore リージョンで稼働していたとき、Gemini の embedding が次のエラーで失敗した。
 
```text
400 FAILED_PRECONDITION. User location is not supported for the API use.
```
 
Todo の作成・表示は動くが、作成・更新した Todo が Vector に登録されず、検索に反映されなかった。
 
**判断**: 送信元 IP による利用地域の判定が原因と推定した(確定はしていない)。API サービスは Oregon リージョンに置く。staging では、Oregon への移行後に embedding、Vector への登録、検索が成功することを確認した。production では、切り替え後にセマンティック検索と Vector 関連エンドポイントの動作を確認した。
 
**制約**: Render は既存サービスのリージョンを変更できないため、新しいサービスを作成して接続先を切り替える。URL が変わる。
 
**対象外**: Web・Worker のリージョン(Gemini を呼ぶのは API のみ)。embedding のモデル・提供元の変更(モデルを変えると、全件の再構築が必要になる)。
 
**今後の変更**: リージョンを変える場合は、切り替える前に、新しいサービスで embedding の成功まで確認する。手順は `doc/runbook.md`「33. API サービスのリージョン・ホストの付け替え」を参照。
 
### A-2. 「terraform apply後の手動作業」の QStash の末尾に追加
 
API の URL を変更した場合は、上の 2 つの Schedule の URL も変更する(`doc/runbook.md`「33. API サービスのリージョン・ホストの付け替え」参照)。

---

## 画像添付（Image Attachment）

### 概要

Todo に画像を1枚添付できる機能。オブジェクトストレージ（Backblaze B2）と
メインDB（Prisma / PostgreSQL）の整合性をどう担保するかが設計の核心。

Imageテーブルは永続URLを保持しない。

保持するのは storageKey のみであり、
取得時にPresigned URLを生成する。

### データフロー

**Image作成フロー（アップロード時・独立トランザクション）**

クライアント（Presigned URL取得）
↓
B2へ直接PUT
↓
POST /api/images（Prismaトランザクション）
↓
Imageテーブルへ書き込み・imageId返却

**Todo保存フロー（別トランザクション）**

Todo保存
↓
syncTodoImages
↓
TodoImageの同期のみ

Image作成はTodo保存より前に完了する独立したトランザクションであり、
Todo保存では新規Imageの作成・削除は行わず、TodoImageの関連同期のみを行う。

**DBが唯一の正（source of truth）。B2はストレージでしかない。**

Image作成は `POST /api/images`（B2 PUT → Image作成）でTodo保存より前に完了する。
そのため、Todo保存トランザクションが失敗してもImageは単に未所属のまま残るだけであり、
Todo保存の成否とImage作成は互いに補償し合う関係にない。残存する孤立Imageの回収は
将来のGC（ガベージコレクション）機構が担う設計とする。

Todo保存トランザクション内では `syncTodoImages()` がTodoImageの同期（追加・削除・並び替え）のみを行い、
削除されたTodoImageに対応するImage本体・B2オブジェクトの削除は行わない
（Todoからdetachしても画像自体は未所属として残る設計）。

Todo保存・Image単体削除いずれも「DB Transaction → Commit → 外部I/O（B2）」という
Transaction + External I/O Patternに従う。外部I/O失敗はDBのロールバック対象にせず、
記録のみに留め、残存する孤立オブジェクトの回収は将来のGC（ガベージコレクション）機構、
または運用対応に委ねる。

### Presigned Upload の特性（孤立オブジェクトについて）

Presigned URL 方式では「B2へのPUT」と「Image作成（`POST /api/images`）」が別の処理になる。
そのため、B2にだけファイルが残る「孤立オブジェクト」が発生しうる。

| 発生ケース | `StorageCleanupTask`への登録 | 回収 |
| --- | --- | --- |
| `POST /api/images`のImage DB作成が失敗する（storageKeyの重複を除く） | する（`image_create_failed`） | WorkerがGCとして回収する |
| B2へのPUT後、`POST /api/images`がサーバーに届かない（ブラウザを閉じる・キャンセル・通信切断など） | しない | 自動では回収されない |

後者は、アプリケーションが検知する契機を持たないため、`StorageCleanupTask`に記録されない。
また、現行のB2 Lifecycle Rule（`days_from_hiding_to_deleting`）が削除するのはHidden化された
ファイルのみであるため、Hiddenになっていない孤立オブジェクトは残り続ける。
回収する仕組みと手順は、現時点では整備していない。
B2全件走査は採用しないため（「B2全件走査を採用しない理由」参照）、対応する場合は別の検知方法を設計する。

なお、`POST /api/images`が成功した後にTodo保存を行わなかった場合は、孤立オブジェクトではない。
Imageは未所属の画像としてDBに残る。

### useImageUpload の責務

- アップロード済みメタデータ（`storageKey` 等）のみを呼び出し元へ返す。Image作成（`POST /api/images`）自体は
  呼び出し元（`LibraryImageUploader`）の責務とし、フック自体は行わない
- Todo 固有の知識を持たない（Album 等でも再利用可能な汎用フックとして実装）
- 状態管理は `useImageUpload` フックに内包し、親はそれを意識しない

`ImageGallery` / `useImageList` を利用するTodo側の複数画像添付フローでは、
`imageUploadService` がアップロードからImage作成までを担当する。
詳細な責務分担と重複に関する設計上の判断は `imageUploadService.ts` のNOTEを参照。

### ImageListInput の設計

Todo保存API（`createTodo` / `updateTodo`）が受け取る`ImageListInput`
（`features/images/schemas`）は「保存後の最終状態」をそのまま表すスナップショット型である。

| 値                        | 意味                                                                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `undefined`               | 画像に関する変更なし（更新時のみ意味を持つ。作成時は常に配列を渡す想定）                                                             |
| `imageId[]`（空配列含む） | 保存後の最終状態そのもの。配列に含まれない既存Imageの関連は解除される（Image本体・B2は削除されない）。空配列は全関連の解除を意味する |

配列内の各idの所有権はクライアントの申告を信用せず、サーバー側（`syncTodoImages`）で
`Image.userId`を直接検証する。

### B2（Backblaze）の削除仕様

B2 では `DeleteObject` は論理削除（Hidden）であり、物理削除は Lifecycle Rule へ委譲する。
DeleteObject
↓
Hidden
↓
Lifecycle Rule
↓
Physical Delete

即時に物理削除されない設計であることを前提にコードを書くこと（詳細な確認手順は runbook を参照）。

### Image削除フローのOutbox化（image.storage_delete_requested）

Image単体削除（`imageService.deleteImage`）およびAlbum削除経由のImage削除
（`albumService.deleteAlbum`）は、B2 DeleteObjectの実行主体をRoute Handlerの
同期処理からWorkerの非同期処理へ移管している。

Image DB削除
↓ 同一トランザクション
outbox_events書き込み（image.storage_delete_requested）
↓ Commit
Worker がポーリングで取得
↓
B2 DeleteObjectを直接実行（QStash / FastAPIは経由しない）

**イベント設計**

| 項目            | 値                                          |
| --------------- | ------------------------------------------- |
| event_type      | `image.storage_delete_requested`            |
| aggregate_id    | `imageId`                                   |
| idempotency_key | `image.storage_delete_requested:${imageId}` |
| payload         | `{ storage_key, correlation_id }`           |

`operation` / `todo_title`（FastAPIのVectorIndexingPayload向けの必須フィールド、
「Outbox payloadの必須フィールド」参照）は、本イベントがFastAPIへ配送されない
ため含めない。

**Worker側の実行経路**

`processEvent()`はevent_typeで分岐し、QStash配送対象のイベント（`processQStashEvent`）
と、Storage系イベント（`processStorageDeleteEvent`）を完全に分離して処理する。
`worker.ts`（ポーリング・ロック・retry/backoff/failed遷移）と
`monitorOutboxService.ts`（stale監視等）はevent_typeに依存しない汎用実装のため、
このイベント追加にあたって変更していない。B2削除の失敗は既存Outbox基盤の
retry/backoff/failed（DLQ）にそのまま乗る。

**B2 DeleteObjectの冪等性（実測確認済み）**

Backblaze B2のS3互換APIでは、存在しないKeyへのDeleteObjectも例外を投げず
成功（204）することを実機確認済み。そのため404相当を明示的に「成功扱い」へ
正規化するコードは持たない。

**StorageCleanupTaskとの関係**

Outbox化された`imageService.deleteImage` / `albumService.deleteAlbum`のB2削除は、
失敗してもStorageCleanupTaskへは登録しない。Outbox化された削除の失敗はOutbox自身の
retry/failedとして扱い、StorageCleanupTaskへは二重登録しない。
StorageCleanupTaskは「Outbox経路から漏れた孤立オブジェクトの回収」という
独立した責務のレーンとして、Image作成失敗（`image_create_failed`）の検知・
回収を引き続き担う（詳細は「GC（孤立B2オブジェクトの検知・回収）」参照）。

**対象外（Todo削除・Todo画像更新）**

`todoService.deleteTodo`・`todoService.updateTodo`は本対応の対象外である。
`updateTodo`はTodoImageの同期（`syncTodoImages()`）のみを行い、Image本体・
B2オブジェクトの削除は行わない。`deleteTodo`も同様にB2への外部I/Oを一切行わず、
TodoImageの解除（Prismaスキーマの`onDelete: Cascade`）のみを行う。
Image本体・B2オブジェクトのいずれも削除しないため、Todo削除後、
対象Imageは未所属またはAlbum所属のまま残る（Image Ownership Principle参照）。
`syncTodoImages()`で将来B2削除を行う変更を検討する場合は、
Image Ownership Principleとの整合性を確認する必要がある。

### エラーロギングの責務分離

Client Error
↓
errors/sentry-logger.ts
Server Error（Service / Route Handler）
↓
lib/server-logger.ts
Worker
↓
monitor.ts（Sentry連携込み）

クライアント・サーバー・Workerで実行コンテキストが異なるため、Sentry送信経路も分離している。
新規コードでは、どのレイヤーで発生したエラーかに応じてロガーを使い分けること。

### Imageドメイン設計

ImageはTodoにもAlbumにも従属しない独立したドメインであり、所有権は
Image.userId が直接持つ。

User
└── Image（所有権: Image.userId）
├── albumId（分類。NULL許容 = 未所属）
└── TodoImage（利用関係）
└── Todo

- Imageはユーザーの資産（ファイル実体・所有権）を管理する
- 所有権は Image.userId が単独で持つ。Album や Todo を経由した所有権判定は行わない
- Albumは画像を分類・整理するためのグルーピングであり、所有権は持たない
- albumId は nullable。未所属（albumId = null）は正常な状態であり、
  「まだ分類していない画像」を表す
- TodoはImageを所有せず、TodoImageを介して利用するだけ
- Todo固有の属性（表示順・Alt Text・Description等）はTodoImageが保持する
- Todoから画像を解除してもImageは削除されず、未所属またはAlbum所属のまま残る
- Albumを移動しても所有者（userId）は変わらない（`UPDATE Image SET albumId = ?` のみで完結する）

#### Image Ownership Principle（設計原則）

> Image はユーザーの資産であり、所有権は `Image.userId` が持つ。
> Album は画像を分類・整理するためのグルーピングであり、所有権は持たない。
> Todo は TodoImage を介して Image を利用するだけであり、Image を所有しない。

この原則により、以下が Image.userId のみで判定可能になる。

| 用途                         | クエリ                                                   |
| ---------------------------- | -------------------------------------------------------- |
| ライブラリ一覧（全画像）     | `WHERE userId = :currentUser`                            |
| 未所属一覧                   | `WHERE userId = :currentUser AND albumId IS NULL`        |
| 所有権チェック（削除・更新） | `Image.userId == currentUser`（Album・Todoを経由しない） |

**旧設計との違い**

以前は「Image ownership flows exclusively through `Album → userId`」（Album経由での所有権判定、Todoへのフォールバックなし）としていたが、
Album必須という前提が「未所属画像」というドメイン上自然な状態を表現できなかったため、
Image.userId を直接の所有権源泉とする設計に変更した（詳細は下記ADR参照）。

#### ADR: Image所有権モデルの変更

**背景**: 旧設計では Album が Image の所有権を保持し、`Image.albumId → Album.userId` を辿って所有権チェックを行っていた。この設計は「Imageは必ずAlbumに属する」ことを前提としていた。

**問題**: Todo添付時の画像アップロードを「Album未所属（albumId = null）」で開始できるようにする要件が生まれたが、Album経由の所有権チェックでは未所属画像の所有者を判定できなかった。

**決定**: `Image.userId` を追加し、所有権判定の唯一の情報源とする。Album は分類（グルーピング）のみの責務に限定し、`albumId` は nullable とする。

**代替案として検討したが不採用**: `UserImage` 中間テーブル（多対多の共有を見据えた設計）。現時点では「一画像＝一所有者」の要件しかなく、中間テーブルは複雑さのみが増えるため不採用。共有機能（他ユーザーへの画像共有・チームAlbum等）の要件が出た時点で再検討する。

**影響**: `deleteImageInTransaction` 等の所有権チェックロジックは Album を経由せず `Image.userId` を直接参照する形に変更する。移行はマイグレーションで `Image.userId` を追加し、既存データは `Image.albumId → Album.userId` からBackfillする。

#### ADR: storageKey命名規則の変更とGC基盤の導入

**背景**: 旧storageKeyは`uploads/YYYY/MM/DD/{Auth0 sub}/{uuid}.ext`という形式で、Auth0の`sub`をB2オブジェクトキーに含めていた。この設計は、Type A（B2 PUT成功後のImage作成失敗）を調査する際、SentryのデータスクラビングによりstorageKeyが`[Filtered]`としてマスキングされ、障害調査ができないという問題を引き起こした。

**問題**: 調査の結果、storageKeyの日付ディレクトリ・Auth0 sub部分をパースして利用しているコードはアプリケーション内に一切存在しないことが判明した。Image所有権は`Image.userId`のみを情報源とする設計（Image Ownership Principleのadrを参照）が既に確立していたため、storageKey自体に所有権情報を持たせる必要性がそもそもなかった。

**関連**: これとは別に、Sentryの`safe_context`キー名に`storage_key`という**フィールド名**を
使っていたことでも同様のマスキング（`[Filtered]`）が発生している（`key`を含む文字列への
データスクラビング反応）。こちらはキー名を`b2_object_path`に変更して対応済み。詳細は
runbook.md「16. B2削除失敗時の確認」を参照。

また、Presigned Upload方式・Transaction + External I/O Patternという現在の設計上、以下2種類の孤立B2オブジェクトが発生しうることが分かっていたが、従来はSentryへのログ記録のみで、回収は「Sentryを見た人間がB2ダッシュボードから手動確認・削除する」という運用に依存していた。

| 種別   | 発生条件                                                                                  |
| ------ | ----------------------------------------------------------------------------------------- |
| Type A | B2 PUT成功後、Image DB作成が失敗し、B2にオブジェクトが存在するがDBにImageが存在しない     |
| Type B | Image DELETE成功後、B2 DeleteObjectが失敗し、DBには存在しないがB2にオブジェクトが残存する |

**決定**:

1. storageKeyを`uploads/{uuid}.{extension}`という、所有権・分類情報を一切含まないopaqueな識別子に変更した。日付ディレクトリも、GC設計でB2側のprefix走査を使わない方針としたため廃止した。
2. Type A/Bを検知・記録・回収する共通基盤として`StorageCleanupTask`テーブルを新設した。`reason`で発生原因（`image_create_failed`/`b2_delete_failed`）のみを区別し、回収ロジックは共通化した。
3. 回収はWorker（`apps/worker`）による定期ポーリングを正規経路とし、既存Outbox Worker（`outbox_events`）と同じ`FOR UPDATE SKIP LOCKED`による原子的claimパターンを採用した。ただしリトライ方針はOutboxより簡略化し、PermanentError/TransientErrorの区分やDLQ相当の仕組みは導入していない。

**代替案として検討したが不採用**:

- **B2側の`ListObjects`による全件走査とImage全件の突合** — B2オブジェクト数の増加に伴うコスト・複雑性の観点から不採用。storageKeyに日付ディレクトリを持たせてprefix走査を効率化する設計も、この不採用判断と合わせて見送った。
- **StorageCleanupの検知・回収をOutbox（`outbox_events`）に統合する設計** — Outboxは「これから実行すべき業務イベントの確実な配送」を担う仕組みであり、StorageCleanupは「既にCommit済みの状態に対する事後の外部I/O補償」であるため、責務が異なると判断した。
- **B2アクセス層の共通パッケージ化（`packages/storage`等）** — `apps/worker/src/lib/b2.ts`は`apps/web/src/lib/b2.ts`とは別に、削除専用の最小実装として新設し、重複を許容した。Image Storage Lifecycle全体（PUT/DELETEの実行主体）をWorkerへ移管する設計変更が別途必要になった際に、その中で改めて共通化を判断する（Future Work参照）。

**影響**: `apps/web/src/lib/b2.ts`の`buildStorageKey()`のシグネチャ変更（`userId`引数の削除）、Type A/B双方の検知箇所（`POST /api/images`・`cleanupDeletedStorageKeys()`）への`registerStorageCleanupTask()`呼び出し追加、Worker側への`StorageCleanupTask`回収ロジック（`storageCleanupWorkerService.ts`）の新設。

移行のため、dev/staging環境のImage DB・B2 `uploads/`配下を一括リセットした（`resetImageDomain.ts`）。旧フォーマットのオブジェクトはHidden化のみ行い、物理削除はB2 Lifecycle Ruleに委譲した。手順の詳細はrunbook.mdを参照。

#### ADR: Album内画像の表示順管理

**背景**: Album詳細画面の画像一覧はcreatedAt ascを並び順の暫定基準としていたが、
DnDによる並び替えを実現するには恒久的な順序管理の仕組みが必要だった。

**決定**: `Image.albumDisplayOrder`（nullable Int）を追加し、`albumId`と
非null性を連動させる不変条件で管理する。`AlbumImage`のような中間テーブルは
新設しない。Image-Album間は元々1対多（nullable FK）であり、TodoImageのような
多対多の中間テーブルを必要とする構造ではないため。

albumId移動時の採番はcreateAlbumのdisplayOrder採番と同じ、対象Album内の
max(albumDisplayOrder)+1を採用する。同一Albumへの再指定（null→nullを含む）は
no-opとし、既存の表示順を保持する。

**競合制御**: `albumDisplayOrder` の採番は `max + 1` とする。
同時実行時の一意性をDB制約や行ロックで保証する仕組みは現時点では導入しない。
既存の `Album.displayOrder` と同じ採番方式を採用する。

**既存データの移行**: マイグレーション時、Album所属Imageに対してAlbumごとに
createdAt ASC（tie-breakerとしてid ASC）で0始まりの連番をbackfillした。

#### Why

この構造により

- 画像の再利用
- Album管理
- 将来的なNote/Profileなどへの共有
- GraphQLの統一
- GCの責務分離

を実現する。

### storageKey命名規則

Image作成時に発行するB2オブジェクトキーの命名規則は、GC設計に合わせて再設計した。

**旧フォーマット**

uploads/YYYY/MM/DD/{Auth0 sub}/{uuid}.ext

**新フォーマット**

uploads/{uuid}.{extension}

storageKeyから所有者情報・日付階層を除去し、opaqueな識別子に変更した。Image所有権は`Image.userId`のみが情報源であり（Image Ownership Principle参照）、storageKey自体に所有権情報を持たせる設計上の必然性がなかったこと、またAuth0 subがstorageKeyに含まれることでSentryのデータスクラビングによりB2オブジェクトパスが追跡できなくなっていたことが理由（詳細はADR参照）。

`buildStorageKey()`（`apps/web/src/lib/b2.ts`）の1箇所のみが生成箇所であり、storageKeyを解釈・パースする既存コードが存在しなかったため、影響範囲を生成ロジックの変更のみに限定できた。

### storageKey検証（API境界）

`POST /api/images` は `storageKey` をクライアントからの入力として受け取るため、
`createImageInputSchema` で `buildStorageKey()` が生成する形式
（`uploads/{uuid}.{jpg|png|gif|webp}`）への一致を`.regex()`で強制している。これにより、
クライアントが任意のB2オブジェクトキーを指定してImageとして登録する経路をAPI境界で塞ぐ。

さらに、`storageKey`の拡張子と`mimeType`の整合性を`.refine()`で検証している
（`MIME_TYPE_TO_EXTENSION`による1:1対応表）。`originalFileName`は表示用
メタデータであり、この整合性検証の対象には含めない。

検証は上記の形式・整合性チェックまでであり、以下は引き続き対象外（意図的なスコープ限定）:

- B2上のオブジェクト実在確認

これらは所有権判定（`Image.userId`）やGC（`StorageCleanupTask`）など他の仕組みで
別途担保される領域であり、この検証の責務ではない。
B2実在確認は同期外部I/Oを伴うため、別Issueとして扱う。

なお、DB上の`storageKey`重複については、`Image.storageKey`に一意制約を追加し、
違反時（Prismaの一意制約違反エラー）はConflictErrorへ変換して409を返すようにした。
この際、既存の正常なImageが参照しているstorageKeyである可能性があるため、
B2オブジェクト孤立のGC登録（`registerStorageCleanupTask`）は行わない
（GC対象はあくまで「Imageが存在しないstorageKey」であるため）。

### REST /api/todos のImage情報公開範囲（修正記録）

GraphQL移行作業時に、`GET /api/todos`が`TodoWithImages`（Prisma Imageモデル
全フィールド、storageKey込み）をそのままJSONレスポンスに含めていたことが判明した。
GraphQL側は`TodoImageType`として最初から安全な部分集合（id/originalFileName/mimeType/
fileSize/order）のみを公開する設計になっていたが、REST側は未対応のまま残っていた。

`features/todos/lib/todoImageMapper.ts`の`toTodoWithImageSummaries()`でRoute Handler
側の出力時に絞り込む形で修正した。Service層（`todoService.getTodos`）自体は内部DTO
（`TodoWithImages`）を返したまま変更していない。

`PATCH /api/todos/[id]`・`POST /api/todos`のレスポンスは元々`images`フィールド自体を
含まない`Todo`型のため対象外。

**設計原則（公開DTOの設計原則）**

この教訓を踏まえ、PrismaモデルをそのままGraphQL/RESTの公開型として使わない方針とした。
`Image & { order: number }`のような、モデル全体をspreadで拡張する型は、UIが実際に
必要とするフィールドより広くなりがちで、`storageKey`等の非公開フィールドが意図せず
レスポンスに含まれる原因になる。公開DTOはUI/API契約が実際に必要とするフィールドのみで
構成し、Prismaモデルのフィールドが増えても公開DTOには自動反映されない設計とする。
公開範囲の拡大は都度明示的な型定義の変更を要求することで、漏洩を「気づかないまま
起きる」ことを防ぐ。

### Album/Todoにおける公開DTOの適用

Prismaモデルをそのまま公開型として使わないという方針は、当初Imageドメインの
storageKey漏洩を教訓に確立されたが、Album・Todoにはそのような具体的な非公開
フィールドが存在しなかったため、この方針が及んでいなかった。

調査の結果、`features/albums/types`の`Album`がPrisma生成型の単純再export、
`features/todos/types`の`Todo`がPrisma生成型の単純aliasであり、対応する
Route HandlerがPrismaの生の結果をそのままレスポンスとして返していたことが
判明した（`GET /api/albums`・`POST /api/albums`・`PATCH /api/albums/[id]`・
`POST /api/todos`・`PATCH /api/todos/[id]`）。これによりuserId・displayOrder・
createdAt・updatedAtが実際にクライアントへ送信されていた。

**是正した境界**
Prisma
↓
Service（内部型のまま。GraphQL Resolverはここを直接利用、変更なし）
↓
REST Route Handlerでのみ明示的mapperを適用
↓
公開DTO（Album / Todo）

Service層はGraphQL Resolverから直接呼ばれる構造（本README「GraphQL ハイブリッド
構成」参照）のため、Service層の戻り値自体を公開DTOへ狭めると、GraphQL側の実装・
schemaまで巻き込んでしまう。そのため、公開境界の是正はREST Route Handler境界
（mapper）に限定し、Service層は引き続きPrisma内部型（`PrismaAlbum`・`PrismaTodo`）
を返す。

**命名方針**

Prisma生成型とfeature側の公開型で名前が衝突し意味が曖昧になる場合のみ、
Prisma側を別名にする（`Album as PrismaAlbum`・`Todo as PrismaTodo`）。
「Prisma型だから機械的に別名にする」という一律のルールは採用しない
（衝突しない場合は既存の公開型名をそのまま維持する）。

**除外したフィールドと理由**

| 型    | 除外フィールド                             | 理由                                                                |
| ----- | ------------------------------------------ | ------------------------------------------------------------------- |
| Album | userId, displayOrder, createdAt, updatedAt | UIのどのコンポーネントも参照していない。所有権確認はService層の責務 |
| Todo  | userId, createdAt                          | 同上。一覧のソートはサーバー側orderByで完結している                 |

将来的にこれらのフィールドが必要になった場合（例: Album並び替えUI導入時の
displayOrder）は、都度公開DTOの型定義を明示的に変更すること。「将来使うかも
しれないから残す」という判断はしない。

**GraphQL側は対象外**

GraphQL SDL（`schema.graphql`）・Resolver（`resolvers.ts`）・GraphQL Service層
（`*ServiceGraphQL.ts`）は、依然としてuserId・displayOrder等をレスポンスに
含めている。RESTと同じ公開範囲整理をGraphQL側にも適用するかどうかは、既存の
GraphQLクライアントへの破壊的変更になりうるため、別途設計検討が必要な事項として
切り分けている。

REST側是正に伴い、GraphQL Service層（`albumServiceGraphQL.ts`・
`todoServiceGraphQL.ts`）およびResolver内の型参照はPrisma内部型
（`PrismaAlbum`・`PrismaTodo`・`AlbumDetailInternal`）に置き換えたが、
これは型名の整合のみでありGraphQLの動作・レスポンス内容に変更はない。

**TodoImageDtoの整理**

Todo側では、画像1件分の内部データ型`TodoImageDto`も同様にPrisma `Image`型
への依存を解消した。旧実装は`TodoImageDto = Image & { order: number }`という
Prisma型ベースの合成型であり、`todoService.getTodos`が`{ ...ti.image, order }`
という形でPrismaの`image`オブジェクトを丸ごとスプレッドしていた。

是正後は`TodoImageDto`を`{ id, originalFileName, mimeType, fileSize, order }`
という明示的interfaceとし、`todoService.getTodos`もこの5フィールドを明示列挙
してマッピングする形に変更した。これにより、REST公開DTOとGraphQL両方が要求する
フィールドが既に絞り込み済みとなり、旧TodoImageSummary（REST/GraphQL向けの
追加の軽量型）は同一形状の重複型となったため廃止した。

---

### GC（孤立B2オブジェクトの検知・回収）

`apps/worker`が`StorageCleanupTask`を定期的にポーリングし、B2オブジェクトの削除を再試行する。既存のOutbox Worker（`outbox_events`）と同じ`FOR UPDATE SKIP LOCKED`による原子的claimパターンを踏襲し、複数Workerインスタンス間の二重処理を防ぐ。

StorageCleanupTask (status=pending かつ nextRetryAt<=now、または status=processing かつ lockedAt が期限切れ)
↓ claim（$queryRawによるUPDATE ... FOR UPDATE SKIP LOCKED）
status=processing
↓
同じstorageKeyのImageを確認
├─ Imageあり → B2削除せず status=resolved
├─ 確認に失敗 → B2削除せず processing のまま（ロック期限後に再claim）
└─ Imageなし ↓
B2 DeleteObject再試行
├─ 成功 → status=resolved
└─ 失敗
├─ retryCount < MAX → status=pending, nextRetryAt更新（指数バックオフ）
└─ retryCount >= MAX → status=failed + Sentry通知

リトライ方針はOutboxより簡略化している。B2 DeleteObjectは単純な外部I/Oであり、PermanentError/TransientErrorの区分やDLQ相当の仕組みは導入していない。`STORAGE_CLEANUP_MAX_RETRIES`（デフォルト8）に達した`StorageCleanupTask`は`failed`となり、Sentryで通知した上で手動調査・手動再実行の対象とする。実行間隔は`STORAGE_CLEANUP_INTERVAL_MINUTES`（デフォルト1分）。

**`processing`のまま残ったタスクの回収**

Workerの停止やDB更新の失敗で`processing`のまま残ったタスクは、`lockedAt`が130秒より前になると、次の定期実行のclaimで再取得する。起動時専用の回収処理は設けていない。

- 期限の130秒は、1回のclaim件数（10件）× B2削除のタイムアウト（10秒）＋余裕（30秒）。claimしたタスクは直列に処理し、`lockedAt`は更新しないため、バッチの最後のタスクまで含めた時間から決めている
- 回収では`retryCount`を増やさない。回収したタスクは、警告ログ`storage_cleanup_stale_processing_reclaimed`（`storage_cleanup_task_id`）で追跡する。同じIDが繰り返し出る場合は、そのタスクの処理中にプロセスが停止している可能性がある
- `lockedAt`がNULLの`processing`は回収しない
- B2の`DeleteObject`は存在しないキーでも成功するため、再実行しても安全である
- B2削除の成功後にDB更新が失敗した場合は、B2削除の失敗とは区別し、`retryCount`を増やさずに`storage_cleanup_resolve_update_failed`を出す。タスクは`processing`のまま残り、期限後に回収される
- 1件で例外が起きても、claim済みの後続タスクは処理を続ける。バッチの終了後に例外をまとめて送出し、Sentry Cron Monitorに失敗として記録する
- claim後の状態更新（`resolved` / `pending` / `failed`）は、`id`・`status = 'processing'`・claim時の`lockedAt`の一致を条件にする。再claimまたは同じ`storageKey`の再登録によって状態・ロックトークンが変わっていた場合、古いWorkerの更新は0件となり、`storage_cleanup_state_update_skipped`を警告ログに出して状態を変更しない。`failed`のSentry通知も、状態更新に成功した場合だけ行う
- 処理中に再登録されて`pending`に戻った行は`lockedAt`が残るため、その時刻から130秒を過ぎた後の定期実行で再claimされる

**削除前のImage存在確認**

- Imageがある場合は、B2削除せずに`resolved`にする。通常の回収と区別するため、警告ログ`storage_cleanup_skipped_image_exists`を出す。Sentryには通知しない
- 確認に失敗した場合は、B2削除しない。Workerは`retryCount`を増やさず`processing`のまま残し、ロック期限後に再claimする

**残る制約**

この確認は排他制御ではないため、次の2つは防げない。
- 存在確認からB2削除までの間にImageが作成された場合、そのImageが参照するオブジェクトを削除する
- 削除が完了した後に同じ`storageKey`が再送された場合、実体のないImageが作成される

**Taskの発生源**

`StorageCleanupTask`は以下の経路から登録される。B2上のstorageKeyが孤立している可能性があるという状態を表すため、単一テーブルに集約している。

| reason                          | 発生条件                                                         |
| ------------------------------- | ---------------------------------------------------------------- |
| `image_create_failed` | B2 PUT成功後、Image DB作成（`POST /api/images`）が失敗し、B2オブジェクトが孤立 |

**注記**: Image単体削除・Album削除経由のB2削除は「Image削除フローのOutbox化」
により、Outbox自身のretry/failedとして処理される。Todo画像更新経路も含め、
`StorageCleanupTask`への登録が必要になる呼び出し元が存在しなくなったため、
`cleanupDeletedStorageKeys()`関数および`StorageCleanupReason`の
`b2_delete_failed`は削除した。現在`StorageCleanupTask`は
`image_create_failed`のみを扱う。

`registerStorageCleanupTask()`を通じてこのテーブルへUPSERTされる。回収アクションは「Imageが存在しないstorageKeyをB2から削除する」処理である。登録後にImageが作成されている場合があるため（同じ`storageKey`の再送、DBのコミットは成功したがエラーが返った場合など）、Workerと`storageCleanup.ts --run`は、削除の直前に`Image.storageKey`を確認する。

**image_create_failedの対象外となるケース（storageKey重複エラー）**: 
`POST /api/images`のImage DB作成失敗のうち、
storageKeyの一意制約違反（既存の自分または他人のstorageKeyを申告したケース）は、
image_create_failedには含めない。
このケースはB2オブジェクトが孤立しているのではなく、そのstorageKeyに対応するImageが既にDBに存在する
（＝「Imageが存在しないstorageKey」というimage_create_failedの前提を満たさない）ため、GC登録は行わずConflictError（409）としてクライアントへ返す。詳細はstorageKey検証（API境界）セクションを参照。

**主なフィールド**（`packages/db/schema.prisma`が正）

`StorageCleanupTask`: `storageKey`, `reason`, `status`（pending/processing/resolved/failed）, `retryCount`, `nextRetryAt`, `lockedAt`, `lastError`, `resolvedAt`

**Sentryとの役割分担**

Sentryは監視・調査用途に限定し、GCの一次データソースとしては使わない。GCの回収処理は`StorageCleanupTask`テーブルのみを参照する。

**B2全件走査を採用しない理由**

`ListObjects`によるB2全件 ⇔ Image全件の突合は、オブジェクト数増加に伴うコスト・複雑性の観点から不採用とした。storageKeyの日付ディレクトリを廃止したのも、この方針と整合する。

**手動運用スクリプト**

Worker統合前の暫定運用として、`apps/web/scripts/storageCleanup.ts`（`--dry-run` / `--run`）を用意している。Worker稼働後、`--run`は緊急時専用（Worker停止が前提）。`--dry-run`は`pending`と`processing`を、`lockedAt`と経過秒数を付けて表示する。`--run`の対象は`pending`のみ。詳細な運用手順はrunbook.md「StorageCleanupTask 手動運用」を参照。`--run`もWorkerと同じく削除前にImageを確認し、Imageがあるタスクは削除せず`resolved`にする。確認に失敗したタスクは削除せず、変更しない。

---

## djangoと異なるポイント

バリデーションはスキーマで行う
urlsではなくroutersを作成しルーティングを行っている
構成にもよるが今回はビュー層はなくしサービス層のみ実装している
構成にもよるが今回はCRUDなどDBはnextで行うため、redisはdlt_pipelineとratelimitで使用している

---

## next16のキャッシュ機能

next.jsには15からキャッシュ機能がありますが、今プロジェクトではtanstack Queryを使用しておりキャッシュもそちらで管理している。二重管理となるのでnext側のキャッシュはforce-dynamicやno-storeとして無効にしている。

同様にserver actionsも楽観的更新が複雑化することと、フック・サービス層を分離している設計において有効性が殆どない為にしようしていません。

---

## openapiの使用について

djangoでdjango-spectacularによる型生成は、今プロジェクトにおけるnext.jsとfastapiの役割分担から考えて必要なく、prismaから型生成を行っている。fastapi自体は自動でswagger生成などの機能が便利では有りますが今回のようなメインDB管理をnext側にある場合は使用しない。

---

## graphqlのハイブリッド構成

graphql-yoga をサーバーとして使用した
REST / GraphQL ハイブリッド構成を実装した。

Django + React SPA 時代は、
GraphQL が frontend/backend 間の正式な API 境界として機能しており、

- 型統一
- schema-driven development
- Relay / codegen
- frontend/backend 分離

の恩恵が大きかった。

しかし Next.js App Router では frontend 内に backend が存在するため、
GraphQL が architectural boundary として機能しにくい。

結果として、service 単位での REST / GraphQL 切り替えは
SPA 時代より恩恵が小さいことが分かった。

現在の構成では：

- schema 手書き
- resolver 手書き
- codegen なし
- サーバー内 HTTP 再入（REST → GraphQL → resolver）

など、GraphQL 維持コストの方が目立ちやすい。

一方で layered architecture（UI → hook → service → Prisma）の効果は大きく、
transport layer を service 層へ閉じ込めたことで、
低コストで REST / GraphQL の比較検証が可能だった。

また `features/*/services/index.ts` のスイッチング層に
GraphQL を閉じ込めたことで、撤退可能性も高く保てている。

将来的に GraphQL-only 構成へ移行する場合は、
hook から `/api/graphql` を直接利用する構成にし、
REST Route Handler を経由しない形へ簡略化できる。

### 切り替えスイッチ

`features/todos/services/index.ts` にあるフラグで、メソッドごとに REST と GraphQL を切り替え可能。フック層・コンポーネント層はどちらの通信方式を使っているかを意識しない。`services/index.ts` はサーバー側（REST Route Handler の内部）で参照される切り替え層であり、Hook から直接importして呼ぶものではない。

### Query設計方針：関連データは親から辿る

新しいドメインをGraphQL化する際、「一覧を返すQueryをドメインごとに機械的に作る」のではなく、
RESTの実際のエンドポイント構成に合わせて設計する。

例（Images移行時の判断）：REST側に「全Image一覧」というエンドポイントは存在せず、
以下の構成になっていた。

- Album所属画像 → `albumService.getAlbumDetail()` の一部
- Album未所属画像 → `GET /api/images/unassigned`
- Todo画像 → Todo取得APIに含まれる

この場合、GraphQL側も`images`という独立Queryを新設せず、`Album.images` / `Todo.images`
（親から辿る）+ `unassignedImages`（未所属専用）という、RESTの責務分担をそのまま踏襲する
設計にした。

これはGraphQLらしい設計（`album(id) { images { ... } }`のように関連を親から辿る）とも
一致し、「GraphQLはRESTが既に決定した型をそのまま転写する薄いtransport層である」という
方針とも整合する。RESTに存在しない機能をGraphQL化のタイミングで新設しない。

### データフロー（GraphQL 経路の二度手間）

REST 経路と GraphQL 経路では Next.js 内部の通信ホップ数が異なる。
Hook は常に REST API（`/api/todos`）を叩くだけであり、REST/GraphQL の切り替えは
Route Handler 内部（`services/index.ts`）で行われる。

【REST 経路】
Client Component
→ useTodo（フック）
→ todoApi.ts（fetch関数。/api/todos を叩くだけ）
→ REST Route Handler
→ services/index.ts（useGraphQL: false）
→ todoService（Prisma 直接）
→ DB

【GraphQL 経路】（二度手間）
Client Component
→ useTodo（フック）
→ todoApi.ts（fetch関数。/api/todos を叩くだけ。REST経路と共通、Hook側の変更はない）
→ REST Route Handler
→ services/index.ts（useGraphQL: true）
→ todoServiceGraphQL（サーバー内部から /api/graphql へHTTP）
→ graphql-request（Cookie 付きヘッダーを付与） ← ① 内部 Yoga エンドポイントへの追加ホップ
→ POST /api/graphql
→ Resolver → todoService（Prisma 直接。REST経路と同一のService関数を再利用）
→ DB

「二度手間」とは、REST Route Handler からさらに内部で `/api/graphql` へ HTTP リクエストする
追加ホップを指す。Hook 側の通信回数・経路（`/api/todos` のみ）は REST/GraphQL いずれの場合も変わらない。

スイッチングのための設計であり、GraphQL のみに移行した場合は REST Route Handler を経由せず
`/api/graphql` エンドポイントに直接接続する形にするとシンプルになる。

### サーバーサイドでのCookie伝播

graphql-request はサーバーサイドで実行される際、自動的に Cookie を引き継がない。
`next/headers` から Cookie を取得して明示的にヘッダーに付与する必要がある。

throw new GraphQLError("認証が必要です", {
extensions: {
\_\_typename: "AuthenticationError",
code: "authentication_error",
category: "AUTHENTICATION",
},
});

### GraphQL移行時に発見した設計漏れ（2026年8月・Todo/Album）

Todo・AlbumをGraphQL化する過程で、Service層がRoute HandlerのValidationError catchを
前提にしていながら、実際には一度もValidationErrorを投げていないことが判明した
（Route Handler側のコードは「Serviceが投げる想定」で書かれていたが、Service側の実装が
未完成だった）。

GraphQL Resolverは元々Route Handlerのバリデーションを経由しないため、この漏れがGraphQL
経路で顕在化した。原因はGraphQL実装そのものではなく、Service層がバリデーションの
最終防衛線になっていなかったという既存設計の不備であり、Todo・Album両方のService層に
遡って修正した。

この経験から、新しいドメインをGraphQL化する際は、着手前にService層が対応するドメイン
例外（NotFoundError / ConflictError / ValidationError）を実際に投げているか一次ソースで
確認することを標準の事前チェック項目とする。

**注意**: 以下は将来GraphQL単独構成へ移行する場合の変更点であり、現在の
設計ではない。現在は「GraphQLはUI/Hookから選択する通信方式ではなく、
Route Handler内部（`services/index.ts`）で選択されるDBアクセス経路の
一つである」という原則が適用されている。

### GraphQL 単独移行時の対応事項

現在の構成は REST Route Handler を維持した hybrid 構成であり、
GraphQL は内部 transport layer として利用している。

将来的に GraphQL 単独構成へ移行する場合、以下の変更が必要になる。

#### アーキテクチャ変更

- hook から `/api/graphql` に直接接続する形にする
- REST Route Handler (`/api/todos`) を経由しない構成に変更する
- `features/todos/services/index.ts` の REST / GraphQL スイッチング層は不要になる

#### Semantic Search resolver の変更

現在 `searchTodos` resolver は REST endpoint (`/api/todos/search`) を内部 fetch している。
これは hybrid 構成との整合性を優先した実装である。

GraphQL 単独化後は REST endpoint を介さず、
`BACKEND_API_URL` を用いて FastAPI を直接呼び出す構成へ変更する。

#### resolver の thin 化

現在は hybrid 構成のため、

- resolver が union error object を return
- graphql-client が `isErrorResult()` で ApiError に変換

という二重構成になっている。

GraphQL 単独構成へ移行する場合は、

- resolver では `throw GraphQLError`
- client 側で GraphQL error を統一処理

という構成へ寄せる。

### 現在の hybrid 構成における注意点

現在の hybrid 構成では、

```text
hook
 ↓
todoApi.ts（fetch関数）
 ↓
REST Route Handler
 ↓
services/index.ts（useGraphQL: true）
 ↓
todoServiceGraphQL
 ↓
/api/graphql
```

という二重 hop 構成になっている。

そのため `todoServiceGraphQL` が throw した `ApiError` は、
REST Route Handler 側で catch しない限り Next.js により
500 Internal Server Error として処理される。

GraphQL Serviceが`ApiError`をthrowした場合、switch layer（`services/index.ts`）を経由するREST Route Handler側で`ApiError.status`をHTTP Responseのstatusへそのまま引き継ぐ。

switch layerを経由するRoute Handlerは、既存のドメイン例外catchに加えて`ApiError`のcatchを持つことで、GraphQL経路選択時でもHTTP status semanticを損なわない。

```ts
} catch (error) {
  if (error instanceof NotFoundError) { /* 既存のドメイン例外catch */ }
  if (error instanceof ValidationError) { /* 同上 */ }

  if (error instanceof ApiError) {
    return NextResponse.json(
      { message: error.message },
      { status: error.status }
    );
  }

  throw error;
}
```

switch layer（`services/index.ts`）を経由するRoute Handlerは、
上記のドメイン例外catchに加えて`ApiError`のcatchを持つことで、
GraphQL経路選択時でもHTTP status semanticを損なわない。

#### GraphQLError extensions の注意

`throw GraphQLError()` を使用する場合は、
`extensions.__typename` を必ず設定する。

`graphql-client.ts` の `convertToApiError()` は
`extensions.__typename` を元に HTTP status を決定しているため、
未設定の場合は 500 扱いになる。（Next.js の Route Handler レイヤでは 500 response になる）

```ts
throw new GraphQLError("認証が必要です", {
  extensions: {
    __typename: "AuthenticationError",
    code: "authentication_error",
    category: "AUTHENTICATION",
  },
});
```

### Service契約とTransport変換

`services/index.ts`が切り替えるREST版・GraphQL版のServiceは、同一のTypeScript
戻り値契約（型・構造）を維持する。GraphQL固有のレスポンス形式（例:
`ProgressStatsType`のような個別フィールド構造）への変換は、`*ServiceGraphQL.ts`
内部で既存Serviceの戻り値契約に合わせて行う。

例（progressStats）：

GraphQL Schema: { range020, range2140, ... }（個別フィールド）
↓ todoServiceGraphQL内で変換
Service契約: Array<{ range: string; count: number }>（todoServiceと同一）

Service実装ごとに同名メソッドの戻り値型を変えない。変えると`services/index.ts`の
switch時に型が合わなくなる、またはUI側の呼び出しコードをtransportごとに
書き分ける必要が生じる。

### Service戻り値契約の設計原則

Serviceの戻り値契約はPrismaのDBモデルそのものではなく、REST/GraphQL双方の下流で必要となる最小限のフィールドで定義する。DBモデルに存在していても公開DTOや下流処理で不要なフィールドは、Service契約およびGraphQL公開契約に含めない。

### GraphQL移行状況

| Domain       | GraphQL | REST | 備考                                                         |
| ------------ | ------- | ---- | ------------------------------------------------------------ |
| Todo         | ✅      | ✅   | Query / Mutation 全操作                                      |
| Album        | ✅      | ✅   | Query / Mutation 全操作                                     |
| Image        | 一部    | ✅   | `unassignedImages` / `deleteImage` / `updateImageAlbum` のみ |
| Image Upload | ❌      | ✅   | Presigned URL方式を維持（インフラ層のためGraphQL対象外）     |
| Image View   | ❌      | ✅   | `/api/images/[id]/view`                                      |

「GraphQL移行完了」は「REST APIの廃止」を意味しない。Presigned URL・
Image作成・view系はREST専用のまま維持する設計判断（Images GraphQL移行の
スコープ確認時に確定）。

---

## QStash署名検証（FastAPI）

Codespacesやリバースプロキシ環境では `request.url` が
`localhost` になるため署名検証が失敗する。
`x-forwarded-host` と `x-forwarded-proto` ヘッダーから
正しいURLを構築して検証すること。

```python
forwarded_proto = request.headers.get("x-forwarded-proto", "https")
forwarded_host = request.headers.get("x-forwarded-host", request.headers.get("host"))
path = request.url.path
actual_url = f"{forwarded_proto}://{forwarded_host}{path}"

receiver.verify(
    signature=signature,
    body=decoded_body,
    url=actual_url,
)
```

TS用のコード・ドキュメントでは `isValid` による分岐が書かれているが、Pythonの`receiver.verify()`は成功時に`None`を返し、失敗時に例外を投げる。戻り値のboolチェックをすると常に`False`扱いになるので混同しないこと。

---

### QStash Endpoint Timeout

`/webhooks/dlt-pipeline` は dlt による同期処理（数分かかる可能性あり）を
同期実行するため、Upstash QStash ダッシュボード側で
endpoint timeout を 5〜10 分に設定すること。

デフォルト（30秒）のままだと、
QStash が timeout と判断して retry を繰り返し、
pipeline が重複実行される可能性がある。

---

## MotherDuckスキーマ設計の注意点

PrismaのIDはcuid（文字列）のため、MotherDuckテーブルの
`user_id` と `todo_id` カラムは `INTEGER` ではなく `VARCHAR` で定義すること。
`INTEGER` にするとDuckDBの型変換エラーが発生する。

---

## Upstash Vectorの設定

無料プランの上限は1536次元。
`gemini-embedding-001` はデフォルト3072次元のため
`output_dimensionality=1536` を明示的に指定すること。

なお`text-embedding-004`は廃止済み。使用しないこと。

---

## ratelimitの設定

バックエンドでレート制限を設定しサーバー負荷を軽減しています。
セマンティック検索に関してはnext router handler側とfastapi側の両方で行っています。

### Next.js 側

`@upstash/ratelimit` の sliding window アルゴリズムをユーザー ID 単位で適用している。
用途ごとに limiter を分けて `lib/ratelimit.ts` で管理する。

| limiter                  | 制限       | 対象エンドポイント                                                                    |
| ------------------------ | -------- | ---------------------------------------------------------------------------- |
| `todoRatelimit`          | 30 回 / 分 | Todo CRUD・Album CRUD・Album画像並び替え（POST・PATCH・DELETE）・Image更新/削除（PATCH・DELETE） |
| `imageMutationRatelimit` | 30 回 / 分 | `/api/images`（POST）                                                          |
| `searchRatelimit`        | 10 回 / 分 | `/api/todos/search`（Gemini API 呼び出しコスト考慮）                                    |

Route Handler では `requireAuth()` の直後に `checkRateLimit()` ヘルパーを呼び出す。
制限超過時は 429 を返し、`X-RateLimit-Limit` / `X-RateLimit-Remaining` / `Retry-After` ヘッダーも付与する。

```typescript
const { user, response } = await requireAuth();
if (!user) return response;

const rateLimitResponse = await checkRateLimit(todoRatelimit, user.id);
if (rateLimitResponse) return rateLimitResponse;
```

### FastAPI 側

セマンティック検索エンドポイント（`/search/similar-todos`）に対して同様のレート制限を設けている。
`infrastructure/ratelimit.py` で `search_ratelimit` を定義し、ルーター内の `check_ratelimit()` で呼び出す。
制限超過時は 429 と `X-RateLimit-Limit` / `X-RateLimit-Remaining` / `Retry-After` ヘッダーを返す。

Next.js 側でも同じユーザー ID に対してレート制限をかけているが、FastAPI 側でも二重防衛として適用している。
Next.js 側と同一の Upstash Redis インスタンスを共有するためカウンターが統一される。

---

## インフラ構成（Terraform）

基本的な構成はdjango-reactから流用できるが、プロジェクト名やアプリ側の修正・変更点を反映させる

### Terraform構成（django-reactからの変更点）

#### モジュール構成

| module       | 対応       | 内容                                                                                              |
| ------------ | ---------- | ------------------------------------------------------------------------------------------------- |
| `neon`       | 流用・改名 | DBそのまま                                                                                        |
| `backblaze`  | 流用・改名 | ストレージそのまま                                                                                |
| `render`     | 改修       | web(Next.js) + api(FastAPI) + worker(Node.js、Web Service) の3サービス                          |
| `upstash`    | 流用・改名 | Redis/Vector/QStashそのまま。vector次元数を768→1536に修正（無料枠上限・gemini-embedding-001対応） |
| `github`     | 改修       | 変数の追加・削除                                                                                  |
| `auth0`      | 新規       | アプリ作成・コールバックURL設定                                                                   |
| `cloudflare` | 削除       | Renderに統一（将来的にOpenNext + Cloudflare Workersへの移行を検討）                               |

### ディレクトリ構造

```text

terraform/
├── modules/
│   ├── neon/
│   │   ├── main.tf
│   │   ├── variables.tf
│   │   └── outputs.tf
│   ├── backblaze/    # 同様
│   ├── render/       # 同様
│   ├── upstash/      # 同様
│   ├── github/       # 同様
│   └── auth0/        # 新規
└── envs/
    ├── staging/
    │   ├── main.tf       # terraform backend + module呼び出し + random_password
    │   ├── providers.tf  # provider設定
    │   ├── locals.tf
    │   ├── variables.tf
    │   └── outputs.tf
    └── production/       # 同様
```

### django-reactからの変数変更

**削除**

- SECRET_KEY（Django用）
- DEBUG（Django用）
- VITE_STORAGE_URL / VITE_BASE_API_URL（Vite/React用）
- cloudflare_account_id

**追加**

- DATABASE_URL（Prisma用、sslmode=require付き）
- AUTH0_SECRET / AUTH0_ISSUER_BASE_URL / AUTH0_CLIENT_ID / AUTH0_CLIENT_SECRET
- INTERNAL_API_SECRET（Next.js ↔ FastAPI セマンティック検索用）
- QSTASH_CURRENT_SIGNING_KEY / QSTASH_NEXT_SIGNING_KEY（FastAPI webhook署名検証用）
- MOTHERDUCK_TOKEN（MotherDuck / DuckDB用）

### locals.tf の変更点

| 項目              | django-react                                            | nextjs-fastapi-app                                       |
| ----------------- | ------------------------------------------------------- | -------------------------------------------------------- |
| `render_app_name` | {project}-backend-{env}                                 | {project}-{env}（-web/-api/-workerをサフィックスで管理） |
| `削除`            | cloudflare_pages_name / debug_mode / storage_public_url | —                                                        |

### Render 3サービス構成

```text
{project}-{env}-web      # Next.js (Web Service)
{project}-{env}-api      # FastAPI (Web Service)
{project}-{env}-worker   # Node.js Worker (Web Service)
```

#### apply前の注意事項

**QStash signing keyについて**
qstash_current_signing_key / qstash_next_signing_key はUpstashプロバイダーのschemaによっては取得できない場合がある。その場合はTerraform Cloud Variablesに手動設定する。

**Auth0プロバイダーの認証**
通常のAuth0アプリのClient ID/Secretとは別に、Management API用のクレデンシャルが必要。Terraform Cloud VariablesにEnv Varとして設定する。

```text
AUTH0_DOMAIN        = your-tenant.auth0.com
AUTH0_CLIENT_ID     = (Management API application の Client ID)
AUTH0_CLIENT_SECRET = (Management API application の Client Secret)
```

**storage_public_urlについて**
django-reactではVITE_STORAGE_URLとしてReactフロントに渡していたが、Next.jsではサーバーサイドでファイルアクセスを行うため削除。クライアントコンポーネントからBackblaze URLを直接参照する設計が生じた場合は再追加する。

### Neon Provider注意事項

#### Branch

Neon Project作成時に main branch は自動生成される。

Terraformで別途作成しない。

#### Endpoint

Neon Project作成時に read_write endpoint は自動生成される。

Terraformで追加作成すると以下エラーになる。

ENDPOINTS_LIMIT_EXCEEDED
read_write endpoint already exists

#### Provider Lock File

`terraform/envs/staging/.terraform.lock.hcl` および `terraform/envs/production/.terraform.lock.hcl` はGit管理する。Terraform Providerのバージョン選択を再現し、環境移行や新規環境構築時の意図しないProvider変更を防ぐためである。
:::

### Render Provider既知不具合

render provider は build_filter.ignored_paths で
state不整合を起こす場合がある。

エラー例

Provider produced inconsistent result after apply

対策

ignored_paths = []

を設定しない。

#### Free Planサービスの更新制限

Free Planのサービスに対してterraform applyで更新をかけると
以下のエラーが発生する。

maintenance mode can only be configured for non-free tier services

Renderのfree tierではin-placeのupdate操作自体がProviderに
サポートされていないため。

対策
環境変数や設定変更を反映する場合は -replace で強制再作成する。

\```bash
terraform apply -replace="module.render.render_web_service.api"
terraform apply -replace="module.render.render_web_service.web"
terraform apply -replace="module.render.render_web_service.worker"
\```

通常のterraform applyではNo changesと表示されても
Render側に反映されていない場合があるため、
設定変更時は必ず -replace を使うこと。

### Render start_command とDockerfile CMDの優先順位

Render では start_command を設定すると Dockerfile の CMD が完全に上書きされる。

そのため：

- Dockerfile CMD は無視される
- Terraform / Render の設定が最優先になる

結果として：

- CMDで動くと思った処理が動かない
- 予期しない start sequence になる

migrate は以下で実行する：

- ビルド時 ❌（NG：DB接続不可の可能性）
- Docker CMD or start_command ⭕
- CI/CD or deploy step ⭕

推奨：
Docker runtime 起動時に実行する

---

## CI/CD 変更点まとめ

### プロジェクト構成の変更

| 項目           | django-react                                  | nextjs-fastapi-app      |
| -------------- | --------------------------------------------- | ----------------------- |
| サービス数     | 2（Backend / Frontend）                       | 3（Web / API / Worker） |
| デプロイ先     | Backend → Render、Frontend → Cloudflare Pages | すべて Render 統一      |
| フロントエンド | Vite/React SPA                                | Next.js                 |
| バックエンド   | Django                                        | FastAPI                 |

### ワークフロー一覧

| ファイル                     | 対応     | 変更内容                                              |
| ---------------------------- | -------- | ----------------------------------------------------- |
| `web-staging.yml`            | 新規     | frontend-staging.yml を Next.js / Render 向けに再設計 |
| `web-production.yml`         | 新規     | 同上（production）                                    |
| `api-staging.yml`            | 新規     | backend-staging.yml を FastAPI / Render 向けに再設計  |
| `api-production.yml`         | 新規     | 同上（production）                                    |
| `worker-staging.yml`         | 新規     | Worker サービス用（django-react に相当なし）          |
| `worker-production.yml`      | 新規     | 同上（production）                                    |
| `reusable-web-test.yml`      | 新規     | Next.js テスト用 reusable ワークフロー                |
| `reusable-api-test.yml`      | 新規     | FastAPI pytest 用 reusable ワークフロー               |
| `reusable-worker-test.yml`   | 新規     | Worker Vitest 用 reusable ワークフロー                |
| `pr-quality-check.yml`       | ほぼ流用 | .venv 除外パスのみ修正                                |
| `terraform-fmt.yml`          | 完全流用 | 変更なし                                              |
| `terraform-plan.yml`         | 一部修正 | paths・フィルター・ワークスペース名を修正             |
| `terraform-plan-manual.yml`  | 新規     | 手動のplan。成果物を保存し、`terraform-apply.yml` が適用する |
| `terraform-apply.yml`        | 一部修正 | サービス名・URL変数を修正。保存したplanを適用する方式に変更。アプリのデプロイは起動しない |
| `smoke-tests-staging.yml`    | 一部修正 | パス・URL変数・ヘルスチェックURLを修正                |
| `smoke-tests-production.yml` | 一部修正 | 同上                                                  |

### 各ワークフローの主な変更点

#### アプリ系（web / api / worker）

**パストリガー**

- backend/** → apps/api/**
- frontend/** → apps/web/**
- packages/db/\*\* 追加（web・worker の両ワークフローをトリガー、Prismaスキーマ変更の影響範囲に合わせるため）
- apps/api/\*\* は FastAPI が Prisma を使わないためトリガーから除外

**テスト方針**

- MSW を使用しない（Next.js はフロントとバックを兼ねるため不要）
- E2E はローカル DB で実行、APP_BASE_URL=http://localhost:3000 固定
- 新規登録・アカウント削除は E2E に含めない（Auth0 レート制限リスク回避）
- Worker はテストスイート 1 ファイルのみのため reusable 内で完結

**デプロイ**

- Cloudflare wrangler-action を削除
- CI workflow からはデプロイしない。デプロイはRenderの自動デプロイ（`auto_deploy_trigger = "checksPass"`）で行う

**カバレッジ閾値**

- staging：60%（strict-mode: false、警告のみ）
- production：80%（strict-mode: true、未達成で CI 失敗）

**FastAPI 固有**

- PYTHONPATH=${{ github.workspace }}/apps を設定（api.main:app の相対インポート解決）
- uv sync --frozen で依存関係インストール

**terraform-plan.yml**

- paths トリガーに packages/db/\*\* を追加
- backend-config フィルターの監視対象を変更
  - requirements.txt → pyproject.toml
  - apps/api/config/settings.py → apps/api/config.py
- PRコメント内のファイル名表記を更新
- ワークスペース名を django-react-staging/production → nextjs-fastapi-staging/production に変更

**terraform-apply.yml**

- 保存した plan（`terraform-plan-manual.yml` の成果物）を適用する方式に変更
- アプリケーションのデプロイ（parallel / sequential の dispatch 起動）は削除した。デプロイは Render の自動デプロイで行う

**smoke-tests-staging/production.yml**

- working-directory を frontend → apps/web に変更
- URL 変数を変更
  - FRONTEND_URL → WEB_URL
  - VITE_BASE_API_URL → FASTAPI_PUBLIC_URL
- ヘルスチェックURL を /api/v1/health/ → /health に変更
- Summary・コメント内のラベルを Frontend / Backend → Web / API に変更

### 環境変数・シークレット対応表

| 変数名                     | django-react | nextjs-fastapi | 種別    |
| -------------------------- | ------------ | -------------- | ------- |
| `VITE_BASE_API_URL`        | ✅ 使用      | ❌ 削除        | vars    |
| `FRONTEND_URL`             | ✅ 使用      | ❌ 削除        | vars    |
| `FASTAPI_PUBLIC_URL`       | ❌ なし      | ✅ 追加        | vars    |
| `WEB_URL`                  | ❌ なし      | ✅ 追加        | vars    |
| `AUTH0_SECRET`他 Auth0 系  | ❌ なし      | ✅ 追加        | secrets |
| `INTERNAL_API_SECRET`      | ❌ なし      | ✅ 追加        | secrets |
| `CLOUDFLARE_API_TOKEN`     | ✅ 使用      | ❌ 削除        | secrets |
| `CLOUDFLARE_ACCOUNT_ID`    | ✅ 使用      | ❌ 削除        | vars    |

### reusable workflow への secret の渡し方

`reusable-{api,web,worker}-test.yml` は、`secrets: inherit` を使わない。参照する secret だけを `on.workflow_call.secrets` に宣言し、呼び出し側（staging と production の各 workflow）が名前を指定して渡す。

- **理由**: 呼び出し先が使わない secret を渡さないため。reusable が必要とする secret が、宣言を見れば分かるため。
- **登録**: secret は Terraform（`terraform/modules/github`）が、環境ごとの Environment secret として登録する。名前は全環境で共通で、値だけが異なる。reusable の job が `environment: ${{ inputs.environment }}` を持つため、Environment secret が参照される。
- **宣言**: すべて `required: true` とする。呼び出し側の書き漏れが、実行時のエラーになる。
- **限界**: `required: true` は、渡されているかだけを検査し、値が空かどうかは検査しない。その環境に secret が登録されていない場合は、エラーにならず空文字になる。

追加手順は [Runbook 34.4](doc/runbook.md#34-github-actions-の式の扱いと-lint) を参照。

---

### CI / CD 責務分離（push = CI、Render 自動デプロイ = CD、Terraform Apply = インフラ適用）

アプリケーション（web / api / worker）のデプロイは、Render の自動デプロイ（`auto_deploy_trigger = "checksPass"`）に一本化している。
GitHub Actions はテストと検証を行い、アプリケーションのデプロイは起動しない。

| トリガー | 役割 | 対象 |
| --- | --- | --- |
| push / pull_request | テスト・カバレッジ・E2E のみ | api/web/worker CI |
| 対象ブランチへの push（CI 通過後） | アプリケーションのデプロイ | Render の自動デプロイ（`staging` ブランチ → staging、`main` ブランチ → production） |
| terraform plan → apply（手動） | plan の作成・確認 → 確認済み plan の適用（インフラのみ） | terraform-plan-manual.yml → terraform-apply.yml |

**経緯**

以前は、Terraform Apply から `repository_dispatch` で各 CI workflow の `deploy-from-terraform` ジョブを起動し、Render の Deploy API を呼ぶ構成だった。
このジョブに必要な `RENDER_API_KEY` と `RENDER_*_SERVICE_ID` が GitHub に未設定で、HTTP 400 で失敗しており、実際にデプロイしていたのは Render の自動デプロイだけだった。
二重の経路を持つ理由もないため、dispatch 経路を削除した。

**deploy フロー**

```
feature → staging（PR、squash merge）
↓ CI（該当する api / web / worker の workflow）
↓ すべての check が成功
Render の自動デプロイ（build_filter に一致したサービスのみ）
```

production は、`staging → main` のリリース PR のマージ後に、同じ流れで自動デプロイされる。
デプロイの順序は保証されない。互換性は、変更の分け方で担保する（「デプロイ運用方針」参照）。

Terraform の plan / apply の手順と失敗条件は、`doc/runbook.md`「25. Terraform の plan / apply（手動運用）」を参照。
Terraform Apply は、アプリケーションをデプロイしない。

---

### terraform-plan.yml の追加変更点

django-react からの移行差分に加え、以下の変更を行っている。

**追加修正**

| 変更箇所                        | 内容                                                                       |
| ------------------------------- | -------------------------------------------------------------------------- |
| `worker-config` フィルター追加  | `apps/worker/**` の変更を config-only change として検知                    |
| `continue-on-error: true` 削除  | plan 失敗を明示的に CI 失敗として扱う（失敗を見逃さない）                  |
| `terraform fmt` step 削除       | `terraform-fmt.yml` に責務を集約（plan workflow では validate/plan のみ）  |
| sticky PR comment 化            | push・force push・retry でコメントが増殖しないよう既存コメントを上書き更新 |
| `plan.txt` existence check 追加 | plan 失敗時に comment step が壊れないよう existence check を実装           |

**ワークフロー責務の分離**

| ワークフロー          | 責務                                |
| --------------------- | ----------------------------------- |
| `terraform-fmt.yml`   | フォーマットチェックのみ            |
| `terraform-plan.yml`  | validate + plan + PR コメント       |
| `terraform-apply.yml` | 保存した plan の適用のみ（アプリのデプロイは起動しない） |

---

### Web E2E の設計変更

**artifact 廃止**

当初 `reusable-web-test.yml` 内でビルドして artifact を upload し、E2E job でダウンロードする設計だったが、GitHub Actions の reusable workflow 間では artifact が共有されないため E2E job 内で直接 `npm run build` を実行する構成に変更した。

```
変更前: reusable-web-test（build + upload） → e2e（download + start）
変更後: reusable-web-test（test のみ）      → e2e（build + playwright。サーバーは webServer が next start で起動）
```

これにより `reusable-web-test.yml` の責務が test + coverage のみに絞られ、E2E は独立した責務として完結している。

**E2E の安定化**

| 変更            | 内容                                                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 起動方式 | CI の E2E は、同じジョブでビルドした成果物を、Playwright の `webServer` が `npm run start`（`next start`）で起動して実行する（`apps/web/playwright.config.mts`）。ローカルは `npm run dev` で起動する。`APP_BASE_URL` が localhost 以外（smoke test 等）の場合は、サーバーを起動しない |
| Playwright 成果物 | `apps/web/playwright-results/` 配下の `playwright-report/`（HTML レポート）と `test-results/`（失敗時のスクリーンショット等）を artifact としてアップロードする（保持 7 日）。trace は通常 `off`。認証状態（`.auth/user.json`）と、ログイン用 `setup` のテスト結果は含めない。詳細はrunbook.27を参照 |

## デプロイ運用方針

### 通常のコード変更

Render の `auto_deploy_trigger = "checksPass"` により、GitHub Actions の CI が
すべてパスした場合のみ自動デプロイされる。これがアプリケーションの正式なデプロイ経路である。
デプロイされるのは、`build_filter` に一致する変更があったサービスのみ。

| サービス | build_filter                    |
| -------- | ------------------------------- |
| web      | `apps/web/**`、`packages/**`    |
| api      | `apps/api/**`                   |
| worker   | `apps/worker/**`、`packages/**` |

web / api / worker は、互いに独立してデプロイされる。デプロイの順序と完了時刻は保証されない。

### 互換性の原則

デプロイ順序を保証できないため、どの順序でデプロイされても動くように、変更を互換性のある単位に分ける。

- スキーマ変更は expand / contract に従う
  - Expand: 後方互換な追加（列・テーブルの追加、NULL 許容、デフォルト値あり）。旧版のアプリが動いたまま適用できる
  - Contract: 破壊的な変更（列・テーブルの削除、型の変更、NOT NULL の追加など）。Expand と、それを使う新版アプリが本番に反映された後の、別リリースで行う
- Worker の新しい `event_type` は、2 リリースに分ける。Worker の対応を先に（1 つ目）、送信側（API / Web）の変更を後に（2 つ目）出す
  - 旧 Worker が未知の `event_type` を受け取ると、永続エラーとして即座に `failed` になり、手動の再投入が必要になる
- outbox payload の構造変更も同様に、受け側（Worker）が新旧両方を処理できるリリースを先に出す

具体的な手順は、`doc/runbook.md`「Render Auto Deploy 設定について」を参照。

### migration の実行方式（現時点の判断）

migration は Web の起動時に実行する（`apps/web/Dockerfile` の `CMD` で `npm run db:migrate:deploy` を実行した後に起動）。API と Worker は migration を実行しない。

現時点では、この方式を変更しない。理由は次のとおり。

- Render の pre-deploy command は有料プランのみで、有料プランへ変更する予定がない
- 互換性の原則（expand / contract）により、migration の適用とアプリのデプロイの順序に依存しない変更だけをリリースに入れる

見直しの条件と候補は、別の design 記録（GitHub Issue）で管理する。

### Worker の回復挙動（確認状況）

確認の根拠が異なるため、5 つに分けて記録する。

#### コード上の確認結果（`apps/worker`）

- 起動時に `recoverStaleEvents()` を 1 回だけ実行する（`index.ts`。ダミー HTTP サーバーの listen より前）。失敗すると `Worker failed to start` を出力し、`exit(1)` で終了する
- 回収の対象は、`status = 'processing'` かつ `locked_at` が 2 分より前のイベントのみ。`retry_count > 0` なら `retrying`、0 なら `pending` に戻す。`retry_count` は増やさない。`locked_at` が NULL のイベントは対象外。処理したプロセスが生きているかは確認しない
- 稼働中のポーリングが取得するのは `pending` / `retrying` のみ。`processing` のイベントは再取得しない。ループの先頭で、約 60 秒ごとに、起動時と同じ条件の `processing` を回収する
- SIGTERM / SIGINT を受けると、ポーリングの停止を通知し、ダミーサーバーを閉じ、実行中のループの終了を待って `exit(0)` する。ループは、処理中のイベントの完了を待ち、処理を始めていない claim 済みのイベントは、元の状態へ戻してから終了する
- `GET /` は、HTTP サーバーが応答できる限り常に 200 を返す。ポーリング処理が停止していても、ヘルスチェックでは検出できない。イベントループ自体が応答不能になった場合の挙動は、別に扱う

#### Render 公式仕様

- アプリが予期せず終了すると、`Instance Failed` イベントが記録される
- Free の Web Service は、15 分間リクエストがないとスピンダウンする
- デプロイ時は、新インスタンスの起動後、旧インスタンスに SIGTERM が送られる（トラフィック切り替えの約 60 秒後）

#### 実機で観測した事項（staging、2026-10-25）

staging の Worker に、使い捨てブランチの検証用コード（起動の 5 分後に `exit(1)`）を置いて観測した。検証用コードは、マージしていない。時刻は JST。

- **異常終了後の再起動**: `exit(1)` のあと、Render が自動で再起動した。2 回とも、同じインスタンス（`9h479`）の中で、Events に `Instance failed`（`Exited with status 1`）、続いて `Service recovered` が記録された（19:36、19:41）
- **再起動の間隔**: 終了ログから次の `Starting outbox worker...` まで、約 8 秒と約 24 秒。プロセスの起動時間と DB 接続を含むため、Render 側の待ち時間より長く見えている。観測は 2 回のみで、再起動の規則（間隔の変化）と回数の上限は確認していない
- **スピンダウン**: SIGTERM による `Shutting down worker...` が、次の時刻に出た
  - デプロイ開始（18:26:43）の 15 分 21 秒後（検証用コードなし）
  - デプロイ開始（19:30:50）の 15 分 21 秒後（間に異常終了と再起動が 2 回あっても、停止時刻は変わらなかった）
  - 起動（20:52:10）の 15 分 4 秒後
  Render はスピンダウンを記録しないため、スピンダウンによる終了と推定した（19:46 の分は、Events にデプロイなどの記録は見当たらなかった）
- **停止後の再開**: 停止後は、外部からのリクエストがない間、起動ログは出なかった。Worker の URL に `GET /` を 1 回送ると、新しいインスタンス（`8phkh`）で起動した

**Render の仕様と、staging での観測の関係**: Render の仕様では、Free の Web Service は、15 分間リクエストがないとスピンダウンし、次のリクエストで再開する。15 分の基準は、起動時刻ではなく、最後のリクエストからの時間である。上記の観測は、この仕様と矛盾しない。ただし、停止の原因を示す記録は Render にないため、スピンダウンによる終了は推定である。

停止中に溜まったイベントは、DB に残り、再開後に処理される（「Reliability / Operational Resilience」の「検証済み事項」）。これはローカルでの確認であり、今回の staging の観測では、再開後のイベントの処理は確認していない。

#### 実機で観測した事項（起動時の回収、2026-10-29）
※ 稼働中の回収を追加する前の挙動での観測である。「稼働中の Worker は回収せず、ログのみ」の結果は、現在は成り立たない。現在の挙動の観測は、次節を参照。

ローカル（docker compose の Worker と Neon の開発 DB）と staging（Render の Worker と staging の DB）で、同じテスト条件と確認項目を用いて検証し、同じ結果を得た。

手順: `outbox_events` に、次のテスト行を 2 件、SQL で直接挿入した。

- `status = processing`、`locked_at` は 5 分前、`next_retry_at` は 1 時間後（回収後に Worker が取得して処理しないようにするため）
- `event_type = recovery.test`、`retry_count` は 0 と 1 の 2 件

観測した結果:

- **稼働中の Worker**: `Detected stale locked events`（`count: 2`）のログが出た。行は `processing` のまま残り、回収されなかった
- **再起動後の Worker**: `Recovered 2 stale events.` が出た。`retry_count = 0` の行は `pending`、`retry_count = 1` の行は `retrying` に戻った。`locked_at` は NULL になった。`retry_count` と `next_retry_at` は変わらず、`updated_at` は回収した時刻になった
- **再起動の方法**: ローカルは `docker compose restart worker`。staging は Render ダッシュボードの Manual Deploy → Restart service

確認できたのは、回収の UPDATE の動作のみである。テスト行は `locked_at` を人為的に過去にしたもので、実際の障害で残った行ではない。回収の対象が、旧インスタンスの処理中のイベントだった場合の挙動は、確認していない。テスト行は確認後に削除した。

#### 実機で観測した事項（起動時と稼働中の回収、2026-11-18）

稼働中の回収を追加した後の挙動を、同じ形式のテスト行（`processing`、`locked_at` は 5 分前、`next_retry_at` は 1 時間後、`retry_count` は 0 と 1）で確認した。

- **稼働中の回収（staging）**: Worker を稼働させたまま挿入し、約 14 秒後に `Recovered stale locked events during polling`（`count: 2`）が出た。`retry_count = 0` の行は `pending`、`retry_count = 1` の行は `retrying` に戻り、`locked_at` は NULL、`retry_count` と `next_retry_at` は変わらず、`updated_at` は回収時刻になった。手順中に Worker は再起動していない
- **起動時の回収（ローカル）**: Worker を停止してから挿入し、起動した。`Recovered 2 stale events.` が出て、2 行とも同じ結果になった
- **シャットダウン**: ローカルで `docker compose restart worker` により、`Shutting down worker...` に続いて `Worker loop exited gracefully.` が出た。staging では、スピンダウン（起動の約 15 分後）の SIGTERM で、同じ 2 つのログが出た
- **B2 のタイムアウト**: 応答しないサーバーに向けて削除を実行し、約 10.2 秒で `AbortError` になった

確認できたのは、テスト行の回収と、終了ログの出力、タイムアウトの時間である。実際に処理中だったイベントが別のインスタンスに回収される場面と、シャットダウン時の未着手の claim 分の解放は、実機では確認していない。

#### 実機で未確認の事項

- 再起動の規則（間隔の変化、回数の上限）。production での試験はしていない
- スピンダウンの原因の直接の記録（Render に記録がないため、推定のまま）
- シャットダウン時の、未着手の claim 分の解放（統合テストのみ）
- 実際に Worker が処理中だったイベントが、別のインスタンスに回収される場面（旧インスタンスの処理と重なった場合の二重処理を含む）
- production での回収の確認

プロセスの再起動と、処理中イベントの回収は別の確認事項である。再起動と、テスト行の回収は確認したが、実際に処理中だったイベントが回収される場面は未確認のため、「再起動すれば処理中のイベントも安全に回収される」ことを前提にした運用手順は書かない。

#### 現在の回復の経路

Worker の Outbox イベントに対する回復経路は、次の 3 つである。

- **起動時の回収**: Worker 起動時に `recoverStaleEvents()` を実行する。`status = 'processing'` かつ `locked_at` が 2 分より前のイベントを回収し、`retry_count > 0` なら `retrying`、0 なら `pending` に戻す
- **稼働中の回収**: Worker のポーリングループの開始時に、約 60 秒間隔で stale なイベントを確認して回収する。前のバッチ処理が長引いた場合は、その終了後まで確認が遅れる。対象イベントの `locked_at` が 2 分より前であれば、起動時と同じ規則で `pending` または `retrying` に戻す
- **SIGTERM / SIGINT による正常終了時の解放**: Worker が claim 済みのイベントのうち、まだ処理を開始していないものを解放する。`retry_count > 0` なら `retrying`、0 なら `pending` に戻し、`locked_at` を NULL にする。処理中のイベントはキャンセルせず、処理の完了またはエラーを待つ

稼働中の回収は、前のバッチ処理が終わってから次のポーリングループで実行される。そのため、「stale になってから必ず 1 分以内に回収される」という保証ではない。

また、各イベントの処理開始直前に `locked_at` を更新する。これにより、バッチ内で後から処理されるイベントについても、claim 時刻ではなく個々の処理開始に近い時刻を基準に stale 判定する。

回収時は `retry_count` を増やさず、`next_retry_at` も変更しない。DB の状態更新は lock token を使った条件付き更新で行い、古い Worker による更新が新しい所有者の状態を上書きしないようにする。

#### 確認の根拠

**コード上の確認**

- 起動時の回収、稼働中の定期回収、正常終了時の未処理 claim の解放を実装している
- 回収対象は `status = 'processing'` かつ `locked_at` が 2 分より前のイベント
- 回収後は `retry_count` に応じて `pending` または `retrying` に戻し、`locked_at` を NULL にする
- 回収では `retry_count` と `next_retry_at` を変更しない

**ローカル・staging での確認（2026-11-18）**

起動時の回収と稼働中の回収について、実際の業務イベントではなく、`outbox_events` に挿入したテスト行を使って確認した。

- **起動時の回収**: ローカルと staging で、`processing` かつ `locked_at` が 5 分前のテスト行を 2 件挿入して Worker を起動した。`Recovered 2 stale events.` が出力され、`retry_count = 0` の行は `pending`、`retry_count = 1` の行は `retrying` に戻った
- **稼働中の回収**: staging で Worker を稼働させたまま、同じ条件のテスト行を 2 件挿入した。約 14 秒後に `Recovered stale locked events during polling`（count: 2）が出力され、2 件とも `pending` / `retrying` に戻った。この間、Worker の再起動は行っていない
- **回収後の値**: どちらの確認でも `locked_at` は NULL になり、`retry_count` と `next_retry_at` は変わらず、`updated_at` が更新された
- **正常終了時のログ**: staging では SIGTERM による `Shutting down worker...` と `Worker loop exited gracefully.` を確認した。ただし、これは Free プランのスピンダウン時の観測であり、デプロイ時の旧・新インスタンスの重複期間における観測ではない

テスト行による確認は、回収処理による DB 更新を確認したものである。実際に業務処理を実行中だったイベントが回収対象になった場合の挙動を再現したものではない。

#### 残るリスクと未確認事項

- **旧インスタンスで処理中のイベントとの競合**: 旧インスタンスが外部サービスへの副作用を実行中に、新インスタンスが同じイベントを回収する状況は、実機で確認していない。DB の状態更新は lock token によって保護するが、外部サービスへの副作用まで二重実行を防止できることを意味しない
- **異常終了時の未処理イベント**: SIGTERM / SIGINT による正常終了では未処理 claim を解放する。一方、プロセスが強制終了・クラッシュした場合は解放処理が実行されない可能性があり、その場合は起動時または稼働中の stale 回収が必要になる
- **デプロイ時の旧・新インスタンスの重複期間**: Render の仕様では、新インスタンスが起動してトラフィックを受けた後、旧インスタンスに SIGTERM が送られる。旧インスタンスの処理と新インスタンスの回収が重なる場合の挙動は未確認
- **production での確認**: production 環境での回収テストは実施していない

したがって、起動時・稼働中の回収処理は、コードとテスト行によって確認している。正常終了時の未処理 claim の解放は、コードと統合テストで確認しているが、実機では未確認である。一方、実際の処理中イベントと新旧 Worker の処理が重なった場合に、外部サービスへの副作用を含めて安全に一度だけ処理できることは保証していない。

### E2E（Playwright）の実行方針

Playwright E2E は pull_request 時のみ実行する（push では実行しない）。

理由:

- PR段階で品質保証を行うため
- 本番環境は定期 smoke test により継続監視するため
- CI時間短縮のため

**実行するプロジェクト**

staging・production の web workflow の E2E は、認証つきテスト（`auth_chromium`）とゲスト向けテスト（`guest_chromium`）を実行する。production は `main` 宛ての PR（リリース PR）で実行される。

**認証情報の扱い**

- ログイン用の `setup` は、通常の E2E テストと分けて実行する（`--reporter=list`）。これにより、ログイン操作が HTML レポートに含まれない
- trace は通常 `off` とする。CI でのみ起きる原因不明の失敗を調べるときだけ、調査対象のプロジェクトで一時的に有効化する（`setup` では有効化しない）。調査後は設定を戻し、該当のアーティファクトも削除する
- パスワードは、HTML レポート・`test-results/` に出力されないことを確認済み
- 認証つきテストの失敗時は、`error-context.md` にテスト専用アカウントのメールアドレスが含まれる場合がある。private リポジトリでチーム内のみが閲覧する前提で、ID（メールアドレス）の露出は許容する。パスワードは出力しない
- E2E の認証情報（専用の一般アカウント）は staging・production で共通。漏えいが疑われる場合の対応は runbook を参照する

設計判断・運用手順の詳細は `doc/runbook.md`「27. E2E の実行方針とアーティファクト・テスト専用アカウントの運用」を参照。

## シークレットスキャン（secret-scan）

`pr-check.yml` の `secret-scan` ジョブで、PRに含まれるコミットをGitleaksで検査する。
ジョブID・名前（`secret-scan` / `Scan for Secrets`）と、`pr-summary` への結果表示は維持している。

### 方式

- Gitleaks CLIを直接実行する（公式Actionは使わない）。バージョン（`GITLEAKS_VERSION`）と
  配布アーカイブのSHA256（`GITLEAKS_SHA256`）をワークフロー内で固定し、取得したバイナリの
  SHA256を検証してから実行する。`latest` は使わない
- 検査範囲は、PRイベントの `base.sha` から `head.sha` までのコミット（`BASE_SHA..HEAD_SHA`）。
  ブランチ名ではなくSHAを使い、実行中にブランチ先端が動いても範囲が変わらないようにする。
  両方のSHAがローカルに存在しない場合は、範囲を狭めずにエラー終了する
- 最終ツリーではなくコミット差分を検査するため、PR内で追加され、別のコミットで削除された
  シークレットも検出する
- 設定ファイル（`.gitleaks.toml`）は置かず、標準ルールを使う。旧スキャンにあった除外
  （`test` / `example` / `.md` / `.yml` / `.tf` / `README`）は引き継がない。一律の除外は
  本物のシークレットまで検査対象から外すため。誤検知が実際に出た場合のみ、個別に除外する
  （手順は `doc/runbook.md`「28. Gitleaks（secret-scan）の運用」）

### 検査の範囲と限界

- 導入時に、ローカルで取得済みのGit参照を対象とした全履歴スキャンを一度実施した
- マージコミットにのみ存在する変更（競合解決の差分）は、通常のコミット差分の検査では
  対象にならない。`feature → staging` は Squash merge、`staging → main` は Merge commit
  の運用で、featureブランチに上流ブランチをマージしないため、追加の検査は設けていない
- 現在のGitHubプランでは、privateリポジトリのブランチ保護（Required Checks）を利用できないため、
  検出されてもマージは止まらない。失敗は警告として扱い、PRの確認時に見る

### ログ出力の判断

実行時は `--redact --verbose --no-banner` を指定する。

- `--redact` は、検出された**シークレットの値**をマスクする（`REDACTED`）
- `--verbose` により、`RuleID` / `File` / `Line` / `Commit` に加え、`Author` / `Email` /
  `Date` / `Link` / `Fingerprint` もログに出る。`--redact` はこれらをマスクしない
- Author・Emailは、コミットに記録されたメタデータであり、認証情報ではない。現在のprivateリポジトリでは、
  Git履歴とActionsログの閲覧権限が同等の範囲にあることを前提に、調査に必要な情報として
  ログへの出力を許容する
- 次の場合は再評価する: リポジトリを公開する、チーム開発になってActionsログの閲覧範囲が
  Git履歴より広がる。再評価の選択肢は、出力項目を絞る（JSONレポートと `jq` で
  `RuleID` / `File` / `Line` / `Commit` のみ表示）、コミットのメールアドレスをGitHubの
  noreplyに変更する、など
- E2Eのアーティファクトでテスト専用アカウントのIDを許容している判断
  （`doc/runbook.md`「27. E2E の実行方針…」）と同じ考え方に基づく。ただしテスト専用アカウントの
  IDは認証情報の一部であり、Gitのメタデータとは性質が異なる

## workflow の静的検査（Workflow Lint）

`.github/` を変更する PR で、actionlint（構文・式・ShellCheck）と zizmor（セキュリティ）を実行する。
バージョン、実行コマンド、設定、更新手順は [Runbook 34.3](doc/runbook.md#34-github-actions-の式の扱いと-lint) を参照。

- **方式**: Docker イメージをタグと digest で固定する（`latest` は使わない）。ローカルと CI で同じ版を再現するためで、secret-scan が Gitleaks のバイナリを版と SHA256 で固定するのと同じ考え方。
- **権限**: `contents: read` のみ。secret は使わず、zizmor は `--offline` で実行する。
- **出力**: ログ出力のみ（SARIF は使わない）。private リポジトリで Code Scanning に送るには GitHub Code Security が必要なため。
- **zizmor の persona**: CI は `regular`（既定）。`auditor` は棚卸しにだけ使う。
- **既存の指摘**: 導入時点の指摘は、コードを直さず設定ファイルで許容している。そのファイルでは、将来同じ種類の指摘が出ても検出されない。新しい指摘は原則コードで直す。
- **マージの扱い**: 現在のプランでは Required Checks を利用できないため、失敗してもマージは止まらない。

## 依存関係の脆弱性対応（Dependabot）
 
`.github/dependabot.yml` とGitHubの設定で、依存関係の脆弱性を検知し、修正PRを受け取る。
PRへの対応手順は `doc/runbook.md`「29. Dependabot Security updatesのPRへの対応」を参照。
 
### 方針
 
| 項目 | 内容 |
| ---- | ---- |
| Dependabot alerts / Security updates | 有効 |
| Version updates | 有効にしない。各ecosystemに `open-pull-requests-limit: 0` を設定している（Security updatesのPRには影響しない）。PR量を見て、必要になれば再検討する |
| 対象 | npm（ルートのworkspace）、uv（`apps/api`）。依存グラフ上では、`uv.lock` は `pip` として表示される |
| PR先 | Security updatesのPRは、デフォルトブランチ（`main`）にのみ作成される |
| PRのタイトル・コミットメッセージ | `commit-message.prefix: "chore"` と `include: "scope"` で `chore(deps): ...` 形式（開発依存の更新は `chore(deps-dev): ...`）にする。`pr-check.yml` のコミットメッセージ検査（Conventional Commits）に通すため |

### 設計判断
 
- **`target-branch` は指定しない。** 指定すると、そのecosystemの設定がVersion updatesにのみ適用され、Security updatesには適用されない（`commit-message` も効かなくなる）。Security updatesを `staging` に向けることはできない
- **Security updatesのPRは、通常の `feature → staging → main` フローを経由しない例外として扱う。** `main` 向けに作成されたPRで、Production CIの結果と失敗原因を確認し、内容を確認してからマージする。Renderの自動デプロイは、変更が対象サービスの `build_filter` に一致する場合にのみ起動する。ルートの `package-lock.json` だけの更新は一致しないため、手動でデプロイする（runbookの29.6）
- **CIの結果は、人が確認する。** 現在のGitHubプラン（private）ではRequired Checksを利用できないため、CIが失敗してもマージは止まらない
- **Dependabot secretsに、Auth0・E2Eの認証情報を登録しない。** Dependabotが起動したworkflowでは、通常のActions Secretsは参照できない（Dependabot secretsのみ）。Environment secretsも、Dependabot PRのWeb E2Eで参照できなかった。stagingとproductionで同じE2Eテストユーザーを共用しているため、登録すると、productionのログインに使える認証情報の参照範囲が広がる
- **Web E2Eは、Dependabot起動のPRではスキップする。** Secretsが空でログインできず、テスト本体まで到達しないため。依存更新によるE2Eへの影響は、このCIでは確認できないので、必要な更新は、手元でE2Eを実行して確認する
- **Web・WorkerのCIの `paths` に、ルートの `package.json` と `package-lock.json` を含める。** npm workspaceのlockfileはルートに1つで、推移的依存だけの更新では、ルートの `package-lock.json` のみが変更される。含めないと、この場合にCIが起動しない。APIは `apps/api/**` が `uv.lock` を含むため、追加は不要

## リリース運用方針

リリースは `main`（production）への変更反映後に、GitHub Release を手動で作成する。

- release branch は使用しない
- `feature/* → staging` は Squash merge を使用する
- `staging → main` は Merge commit を使用する
- `main`（production）へのPRがCI成功状態でマージされたことを確認する
- production の `Terraform Plan (Manual)` が `No changes` であることを確認してから GitHub Release を作成する（`doc/runbook.md`「22. リリース手順（GitHub Release）」「25. Terraform の plan / apply（手動運用）」参照）
- GitHub Release のタグは `vX.Y.Z` 形式とする

スキーマ変更・互換性に関わる変更を含む場合は、「デプロイ運用方針」の互換性の原則（expand / contract、`event_type` の2リリース）に従って変更を分ける。Render で変更のあったサービスがすべて最新コミットで live になったことを確認してから GitHub Release を作成する。

### リリースPRの作成

`staging → main` のPR本文は、GitHub Release作成前に準備する必要があるため、mainへのマージ前に作成・確認する。

stagingに含まれる変更が多い場合は、コミット履歴をもとに変更内容を整理した草案を作成し、PR本文としてレビューする方法を利用できる。

### GitHub Releaseのリリースノート

GitHub Release作成時には `Generate release notes` を利用できる。ただし、生成内容はリポジトリのRelease / Tagの状態やmainへマージされたPRの構成に依存するため、生成結果を必ずそのまま使用するものとはしない。

### リポジトリ移転時のRelease / Tag

手動でのリポジトリ移転では、過去のRelease / Tagが新リポジトリへ引き継がれなかった。

リポジトリを移転する場合は、基本的にGitHubのTransfer機能による移転を使用し、Release / Tag等のGitHub上の履歴が意図した状態で引き継がれていることを確認する。

## GitHubリポジトリ移行手順

GitHubアカウントまたはリポジトリを移行した場合の手順。

### 症状

- `terraform apply` で `repository not found` エラー
- Render UIに新リポジトリが表示されない
- GitHub側にはRender Appがインストール済みにもかかわらず選択できない

### 原因

Renderの Deployment Credential が旧GitHubアカウントに紐づいたままのため、
新リポジトリにアクセスできない。

### 手順

1. 新リポジトリを作成し、コードをpush
2. GitHub Fine-grained tokenを新リポジトリ用に発行し、以下のパーミッションを設定

   | パーミッション                                                                             | アクセス     |
   | :----------------------------------------------------------------------------------------- | :----------- |
   | code, metadata                                                                             | Read         |
   | actions, actions variables, administration, code quality, environments, secrets, workflows | Read & Write |

3. Terraform変数を更新（`repo_url`・`github_token`等）
4. Renderダッシュボード → Account Settings → GitHub → 旧Credentialを **Disconnect**
5. 新GitHubアカウントで再連携
6. `terraform apply`

### 注意

Disconnectしても既存サービスは即停止しない。
ただしGit連携・Auto Deploy・Previewが一時的に無効になる。
Terraform管理下であれば `terraform apply` で再デプロイ可能。

---

## Outbox チェーン統合 Smoke テスト

### 概要

このプロジェクトの中核は Outbox パターンによる非同期 event-driven アーキテクチャである。
そのため、UI の動作確認だけでは「分散チェーン全体が正しく機能しているか」を保証できない。

```
UI操作（Playwright）
  ↓
Next.js Route Handler → outbox_events 書き込み
  ↓
Worker ポーリング → QStash 送信（status: sent）
  ↓
FastAPI Webhook → BackgroundTasks 処理 → processed_events 書き込み
```

Smoke テストはこのチェーン全体の最終整合性を staging/production 環境で確認する。

### テストの構成

| ファイル                                       | 役割                                           |
| ---------------------------------------------- | ---------------------------------------------- |
| `apps/web/tests/e2e/todo.auth.spec.ts`         | Playwright による UI 操作（`@smoke` タグ付き） |
| `apps/worker/scripts/check-outbox.ts`          | Outbox チェーンの整合性確認スクリプト          |
| `.github/workflows/e2e-smoke-test-staging.yml`    | staging smoke ワークフロー                     |
| `.github/workflows/e2e-smoke-test-production.yml` | production smoke ワークフロー（6時間ごと監視） |

### 実行の流れ

```
① Playwright で @smoke テストを実行（Todo の create / update / delete）
  ↓
② check-outbox.ts が Neon DB に直接接続して以下を確認:
  - outbox_events が全て sent になっているか
  - processed_events に対応するレコードが存在するか（FastAPI 到達確認）
```

Playwright と check-outbox.ts は同一の `SMOKE_PREFIX`（`smoke-<run_id>-`）を共有する。
これにより「今回の smoke test が生成したイベントのみ」を確認対象にできる。

### SMOKE_PREFIX による isolation

`SMOKE_PREFIX` は `smoke-${github.run_id}-` 形式で、ワークフロー実行単位で生成される。

- Playwright 側：Todo タイトルをこの prefix で始める（例: `smoke-123456-test-todo-1748000000000`）
- check-outbox.ts 側：`payload.todo_title` が prefix で始まるイベントのみを対象にする

これにより他ユーザーの操作・cron・前回実行の残骸・並行実行との衝突を防ぐ。

### check-outbox.ts の確認内容

**① outbox_events チェック（即 fail）**

直近 5 分以内に作成された `todo.*` イベントのうち、以下が存在すれば即 fail:

- `failed` が残っている（QStash 送信が MaxRetry を超えた）
- `pending` が残っている（Worker がまだ取得していない）
- `retrying` が残っている（リトライ中）
- `processing` かつ `locked_at = null`（Worker クラッシュによる整合性異常）
- `processing` かつ `locked_at` が閾値以上経過（Worker hang / deadlock）

**② processed_events polling チェック**

`sent` になった `outbox_events` の `idempotency_key` が `processed_events` に存在するかを polling で確認する。
FastAPI は `BackgroundTasks` で非同期処理するため即時確認では flaky になる。
polling 間隔 5 秒・最大 60 秒（staging）/ 90 秒（production）待機する。

### todoService.ts の delete payload 設計

`todo.deleted` イベントの payload には `todo_title` を含める。

```typescript
payload: {
  todo_id: todo.id,
  todo_title: todo.todo_title, // 削除後はDBから参照不可のためpayloadに含める
  user_id: userId,
}
```

削除後は DB からレコードが参照できないため、event payload に情報を積んでおくのが
event-driven 設計の原則である。これにより audit log・DLQ 調査・observability が向上する。
また `check-outbox.ts` の `payload.todo_title` フィルターが create / update / delete
全イベントに対して統一して機能する。

### 環境変数

| 変数名                 | 説明                                    | デフォルト                                 |
| ---------------------- | --------------------------------------- | ------------------------------------------ |
| `DATABASE_URL`         | Neon PostgreSQL 接続文字列              | —                                          |
| `SMOKE_PREFIX`         | smoke テスト識別 prefix                 | `smoke-`                                   |
| `CHECK_WINDOW_MINUTES` | 確認対象の時間幅（分）                  | `5`                                        |
| `POLLING_INTERVAL_MS`  | polling 間隔（ms）                      | `5000`                                     |
| `POLLING_TIMEOUT_MS`   | polling タイムアウト（ms）              | `60000`（staging）/ `90000`（production）  |
| `STALE_PROCESSING_MS`  | processing を異常とみなす経過時間（ms） | `60000`（staging）/ `120000`（production） |

### ローカルで手動実行する場合

```bash
# apps/worker ディレクトリから実行
cd apps/worker
DATABASE_URL=<your-neon-url> npx tsx scripts/check-outbox.ts
```

staging/production の Neon DB に接続するため、事前に Playwright で Todo を作成してから実行すること。
イベントが 0 件の場合は fail になる（smoke テストが実行されていないと判断するため）。

### 注意事項

- `check-outbox.ts` は `payload.todo_title` で絞り込むため、`todoService.ts` の
  create / update / delete 全イベントの payload に `todo_title` が含まれている必要がある
- `SMOKE_PREFIX` は Playwright（`todo.auth.spec.ts`）と check-outbox.ts の両方に同じ値を渡すこと
- production smoke は 6 時間ごとの schedule 実行のため、`concurrency: cancel-in-progress: false` で
  進行中の監視を途中キャンセルしない設定にしている

---

## TanStack Query Query Key の配置ルール

### 背景

TanStack Query の Query Key は、Client Component / Hook だけで使用するとは限らない。

Next.js App Router では、Server Component で `prefetchQuery` を実行し、`dehydrate()` した状態を `HydrationBoundary` で Client Component に渡す構成を使用する場合がある。

このとき、Query Key を `"use client"` が付いた Hook モジュールから export し、Server Component がその値を import すると、Server 側で Query Key が期待する配列ではなく `Function` として解決される問題が発生した。

#### 発生した問題

例えば、以下のように Query Key を `"use client"` モジュール内に定義していた。

```typescript
// ❌ useAlbums.ts
"use client";

export const ALBUM_QUERY_KEY = ["albums"] as const;
```

Server Component からこの値を import して `prefetchQuery` に渡すと、実行時には次のようになった。

```text
ALBUM_QUERY_KEY: [Function (anonymous)]
ALBUM_QUERY_KEY_TYPE: "function"
ALBUM_QUERY_KEY_IS_ARRAY: false
```

その結果、TanStack Query で以下の警告が発生した。

```text
As of v4, queryKey needs to be an Array.
```

さらに QueryCache では、

```text
queryKey: [Function (anonymous)]
queryHash: undefined
```

となり、`dehydrate()` / `HydrationBoundary` を利用した SSR → Client Hydration のキャッシュが正しく構築されなかった。

この問題は、`ALBUM_QUERY_KEY` と `UNASSIGNED_IMAGES_QUERY_KEY` の両方で発生した。

一方、Server Component で Query Key を直接配列として指定すると問題は発生せず、警告も `queryHash: undefined` も消えた。

### 解決策

Query Key は `"use client"` の Hook モジュールから分離し、各 Feature の `lib/queryKeys.ts` に配置する。

```text
features/
├── albums/
│   ├── hooks/
│   │   └── useAlbums.ts
│   └── lib/
│       └── queryKeys.ts
│
├── images/
│   ├── hooks/
│   │   └── useUnassignedImages.ts
│   └── lib/
│       └── queryKeys.ts
│
└── todos/
    ├── hooks/
    │   └── useTodo.ts
    └── lib/
        └── queryKeys.ts
```

Query Key の定義は `lib/queryKeys.ts` に置く。

```typescript
// features/albums/lib/queryKeys.ts
export const ALBUM_QUERY_KEY = ["albums"] as const;
```

```typescript
// features/images/lib/queryKeys.ts
export const UNASSIGNED_IMAGES_QUERY_KEY = ["images", "unassigned"] as const;
```

```typescript
// features/todos/lib/queryKeys.ts
export const TODO_QUERY_KEY = ["todos"] as const;
```

Hook 側では `lib/queryKeys.ts` から import する。

```typescript
// features/albums/hooks/useAlbums.ts
"use client";

import { ALBUM_QUERY_KEY } from "../lib/queryKeys";
```

Server Component 側でも、同じ `lib/queryKeys.ts` から直接 import する。

```typescript
// app/(auth)/albums/page.tsx
import { ALBUM_QUERY_KEY } from "@/features/albums/lib/queryKeys";
import { UNASSIGNED_IMAGES_QUERY_KEY } from "@/features/images/lib/queryKeys";
```

これにより、Query Key の共有経路は以下となる。

```text
features/*/lib/queryKeys.ts
        │
        ├── Client Hook
        │
        └── Server Component
```

`lib/queryKeys.ts` は `"use client"` を持たない純粋な共有モジュールとし、Server / Client 境界を跨いで安全に Query Key を共有できるようにする。

### 一覧取得条件とQuery Key

一覧取得結果がfilters等の取得条件によって異なる場合は、取得条件をQuery Keyに含め、
条件ごとにキャッシュを分離する。

例:

```typescript
export const TODO_QUERY_KEY = ["todos"] as const;

export const todoQueryKey = (filters: TodoListFilters) =>
  [...TODO_QUERY_KEY, filters] as const;
```

一覧に対する楽観的更新を行う場合は、現在表示中のQuery Keyのみを直接更新し、
他の条件のキャッシュは直接書き換えず、invalidateによる再取得で整合させる。

### 運用ルール

- Query Key は `features/<domain>/lib/queryKeys.ts` に定義する。
- `"use client"` の Hook モジュールに Query Key を定義しない。
- Server Component から `"use client"` モジュールの Query Key を import しない。
- Client Hook、Mutation Hook、Server Component のすべてで同一の `lib/queryKeys.ts` を参照する。
- `prefetchQuery` と Client 側の `useQuery` / `useSuspenseQuery` では、同一の Query Key を使用する。
- Query Key を変更する場合は、`prefetchQuery`、Hook、`invalidateQueries`、`getQueryData`、`setQueryData` など、同一キャッシュを参照するすべての箇所を確認する。

### 検証

今回の修正後、以下をすべて確認済み。

- `type-check` — OK
- `Vitest` — OK
- Docker Compose 開発環境での UI 確認 — OK
- Server 側 `prefetchQuery` の Query Key が配列として解決されることを確認
- TanStack Query の `queryKey needs to be an Array` 警告が発生しないことを確認
- QueryCache の `queryHash` が正常に生成されることを確認
- `dehydrate()` / `HydrationBoundary` による SSR → Client Hydration が正常に動作することを確認

### 重要な教訓

Next.js App Router で Server Component と Client Component の間で TanStack Query のキャッシュを共有する場合、Query Key は Client Hook の実装詳細ではなく、Server / Client の双方から参照される共有契約として扱う。

そのため、Query Key は `"use client"` モジュールから分離し、Feature 単位の `lib/queryKeys.ts` に配置する。

---

## 遭遇したAuth0とNext.js 15/16によるバグ

### Rolling Session Race Condition（Issue #2335）

**該当バージョン**: `@auth0/nextjs-auth0` v4.9.0〜v4.16.0（2025年10月時点で未修正）

#### 現象

ログアウトボタンを押してもセッションが残り、リロードするとログイン状態に戻る。
ブラウザのCookieを確認すると `__session` が消えたり復活したりする不安定な挙動。

#### 原因

`auth0.middleware()` を全リクエストに適用している場合、ログアウト処理中に
静的ファイル（フォント・画像等）のリクエストがまだ飛んでいると race condition が発生する。

1. ログアウトボタンを押す
2. `/auth/logout` が `__session` Cookieを削除する
3. **しかし `_next/static` 等のリクエストがまだ in-flight の状態**
4. そのレスポンスで `auth0.middleware()` がセッションを**再生成**してしまう
5. 結果として `__session` Cookieが復活しログイン状態に戻る

#### 誤った対処（効果なし）

- `SameSite` / `Secure` Cookie属性の変更
- `.next` キャッシュの削除
- `Auth0Provider` / `UserProvider` の追加・削除
- `next.config.ts` のキャッシュ設定変更
- SDKのバージョンアップ

#### 解決策（Workaround）

`proxy.ts`（middleware）で `auth0.middleware()` の適用を `/auth/*` パスのみに限定する。

```ts
// proxy.ts
import { auth0 } from "./lib/auth0";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // auth0.middleware() は /auth/* のみに限定する
  // 全リクエストに適用するとログアウト時にrace conditionが発生する
  if (pathname.startsWith("/auth/")) {
    return await auth0.middleware(request);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};
```

#### トレードオフ

Rolling Session（操作のたびにセッションを自動延長する機能）が無効になる。
セッションの有効期限はAuth0ダッシュボードの設定値に固定される。

#### セッション期限へのUX対応

Rolling Sessionを再有効化せず、固定セッションを維持する。
固定セッションによる入力中データ損失を抑制するため、認証済み画面全体で
セッション有効期限を監視し、期限30分前から警告を表示する。

セッション期限はAuth0セッションの `exp` を基準とする。
クライアントではセッション状態を5分間隔で再取得し、現在時刻を1分間隔で
再評価する。

セッション状態取得で401となった場合はセッション切れとして警告を終了し、
自動監視を停止する。再ログイン後はページの再構築により監視を再開する。

ドラフト保存・復元は本設計には含めない。

#### 参考

- [Rolling session race condition #2335](https://github.com/auth0/nextjs-auth0/issues/2335)

---

## Reliability / Operational Resilience（信頼性・障害耐性）

このプロジェクトは Outbox + Worker + QStash + FastAPI による分散アーキテクチャを採用している。
「設計が正しい」だけでなく「壊れても戻せる」ことを重視し、以下の信頼性戦略を実装・検証済みである。

### 設計方針

| 関心事         | 対策                                                |
| -------------- | --------------------------------------------------- |
| メッセージ消失 | Outbox パターン（DB commit と同一トランザクション） |
| Webhook の重複受信 | idempotency_key + processed_events による重複排除（同一キーの Webhook を 2 回送っても、`processed_events` が 1 件であることを確認済み）。Worker の claim・回収が重なって起きる二重処理は別の確認事項（「Worker の回復挙動（確認状況）」参照） |
| 障害追跡       | correlation_id による分散トレース                   |
| Worker 停止・異常終了 | 起動時と稼働中（約 60 秒ごと）の回収 + 指数バックオフリトライ |
| Vector 破損    | 全件再構築スクリプト                                |
| 手動回復       | failed イベントの requeue スクリプト                |

### 検証済み事項

以下は実際に障害を発生させて動作を確認済み。

**Worker停止 → 再起動後のreplay**
Worker停止中に蓄積されたoutbox_eventsが、再起動後に全件正常処理されることを確認。

**duplicate webhook の冪等性**
同一 `idempotency_key` で2回Webhookを送信した場合、`processed_events` への記録が1件のみであることを確認。

**failedイベントの手動requeue**
`requeueFailedEvent.ts` により failed → pending に戻し、正常処理されることを確認。

**Upstash Vector 全件再構築**
`rebuildVectorIndex.ts` により PostgreSQL から全件再構築できることを確認。

### Outbox Monitor

`apps/worker/src/monitor.ts` と `monitorOutboxService.ts` で実装。
Worker起動時に `startOutboxMonitoring()` が呼ばれ、5分ごとに監視を実行する。

監視項目:

- failed閾値
- stale processing
- retrying増加
- stale retrying

Sentry Cron Monitor（`monitor-outbox-job`）によって監視ジョブ自体も監視する。

`testMonitor*.ts` によりローカル環境で動作検証済み。
Sentry Issue生成・Alert Rule経由のメール通知到達まで確認済み（本番Cron Monitor通知は実環境で実証済み）。

### 運用スクリプト

```bash
# failed イベントを全件 requeue
docker compose exec worker npx tsx scripts/requeueFailedEvent.ts --all

# 特定イベントを requeue
docker compose exec worker npx tsx scripts/requeueFailedEvent.ts <event_id>

# Vector インデックス全件再構築（全ユーザー）
docker compose exec worker npx tsx scripts/rebuildVectorIndex.ts

# Vector インデックス再構築（特定ユーザー）
docker compose exec worker npx tsx scripts/rebuildVectorIndex.ts <userId>
```

詳細な演習手順は `doc/runbook.md` を参照。

- [doc/runbook.md](doc/runbook.md)

### correlation_id による分散トレース

Outbox payload に `correlation_id` を含め、Worker・FastAPI・Sentry に伝播させることで
非同期境界を跨いだ障害追跡を可能にしている。

```
Route Handler（correlation_id発行）
↓ outbox payload に保存
Worker（Sentry Contextsに追加）
↓ QStash経由
FastAPI（Sentry Contextsに追加）
↓
DB（outbox_events）・ログ（structlog / logger.ts）で correlation_id 検索 → 全チェーンを追跡可能
（Sentry Contextsは個々のIssue確認用として扱う。今回の実機検証ではSentry上での
横断検索は確認できなかった）
```

## Structured Logging（structlog）

### 設計方針

FastAPI側のログはstructlogで構造化する。Workerはlogger.tsでJSON形式に統一済み。

| サービス | ログ実装   | フォーマット                  |
| -------- | ---------- | ----------------------------- |
| FastAPI  | structlog  | JSON（本番）/ Console（開発） |
| Worker   | logger.ts  | JSON（常時）                  |
| Web      | Sentry中心 | Sentry経由                    |

### ログの基本形

```json
{
  "level": "info",
  "event": "webhook_started",
  "service": "api",
  "component": "todo-webhook",
  "correlation_id": "...",
  "timestamp": "2026-01-01T00:00:00Z"
}
```

### イベント名の命名規則

固定のsnake_caseイベント名 + fieldsの形式を使う。f文字列でメッセージを作らない。

```python
# 良い例
logger.info("webhook_started", webhook="todo.created", client_host="...")
logger.error("webhook_failed", webhook="todo.created")

# 悪い例（f文字列）
logger.info(f"Webhook START: {webhook_name}")
```

### correlation_idの伝播

middlewareでリクエストごとにbindし、BackgroundTask内では再bindする。

```python
# middleware（自動）
bind_contextvars(service="api", correlation_id=correlation_id, ...)

# BackgroundTask内（手動再bind）
bind_contextvars(correlation_id=correlation_id, component="todo-webhook")
```

### structlog化の状況

middleware・decorator・handler・reporting層、service層・infrastructure層、
uvicorn access logのJSON化まで、全コードのstructlog化が完了している。

全コードで`structlog.get_logger(__name__)`を使用する。`logging.getLogger`は新規コードに使用しない。

### 例外ログの出力

`api.` で始まるロガーは、例外情報を構造化ログ（`exception`）に含める。標準 logging のハンドラーが追記するプレーンな Traceback は、`AppLogFormatter` が LogRecord のコピーから `exc_info` / `exc_text` を除いて抑止する。元の LogRecord は変更しないため、Sentry は例外情報を利用できる。

アプリの例外ハンドラーで記録した例外は、Uvicorn の `Exception in ASGI application` に出力しない（`UvicornLoggedExceptionFilter`）。ログは `api.error_handlers` の `unhandled_exception` を参照する。例外ハンドラー自体が失敗した場合などは、Uvicorn の Traceback が出力される。

想定外の例外のスタックは api.error_handlers にだけ出力する。api.error_decorators のログは component / operation などの情報を持ち、スタックを持たない（Webhook の BaseAppError / HTTPException は除く）。

---

## エラー設計（BaseAppError 4層管理）

### 情報の4層

| フィールド      | 用途                     | 送信先             |
| --------------- | ------------------------ | ------------------ |
| `message`       | ユーザー向けメッセージ   | フロントエンド表示 |
| `data`          | 修正可能な開発ヒント     | フロントエンド表示 |
| `safe_context`  | Sentry送信可能な内部情報 | Sentryのみ         |
| `internal_info` | 完全内部情報（例外オブジェクトに保持するのみ） | ログ・Sentryには生値を出力しない（`has_internal_info: bool` のみ） |

**ログ・Sentryに残すもの／残さないもの**

- 残す: 例外の型、発生箇所（frames）、`correlation_id`、route、`component` / `operation`、失敗の種類、システム内部の識別子
- 残さない: 認証情報、ユーザーデータ、`internal_info` の生値
- 障害調査は `component` / `operation` / スタックトレースで行い、`internal_info` の生値のログ出力には依存しない
- 外部ライブラリの例外メッセージ（`exc_value`）は、アプリ側で内容を制御できない。機密情報が含まれる可能性は認識したうえで、調査性を優先して現状の出力を許容している。これは安全であることを意味せず、新しい外部サービス（認証情報をURLやDSNに含むもの）を追加した時、またはSentryの閲覧範囲が広がった時に再評価する

### safe_contextの使い方

```python
raise ExternalServiceError(
    service_name="resend",
    internal_details="...",
    safe_context={"provider": "resend", "status_code": 429},
)
```

**`safe_context`に含めてはいけないもの**: APIトークン・SQLクエリ・JWT・メールアドレス・リクエストボディ

### ログレベルの分類

```python
# 4xx → warning、5xx → error
log_method = logger.error if exc.status_code >= 500 else logger.warning
```

---

## フロントエンドの例外処理アーキテクチャ

UXを変更せず、内部の責務整理のみを目的とする。

### 責務分担

| コンポーネント                        | 責務                                                                                          | やらないこと                                           |
| ------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `AsyncBoundary`                       | Suspense fallback と ErrorBoundary の橋渡し                                                   | ログ送信・UIのフォールバック実装そのもの               |
| `ErrorBoundary`（error-boundary.tsx） | render中例外の捕捉・フォールバックUI表示・`errorHandler`呼び出し・`sentry-logger`への送信委譲 | Sentry送信の実装自体（`sentry-logger.ts`が実装を持つ） |
| `sentry-logger.ts`                    | Reactツリー内例外のSentry送信（componentStack前提）                                           | サーバーサイドの例外送信（`server-logger.ts`が担当）   |
| `server-logger.ts`                    | Route Handler / Service層 / GraphQL resolver の例外のSentry送信                               | UI表示・トースト表示                                   |
| `error-handler.ts`                    | Error型の判別とトースト表示                                                                   | ログ送信（Sentry送信は行わない）                       |

### ログ送信経路

Client Render Error
│
▼
ErrorBoundary
│
▼
sentry-logger.ts
────────────────────────
Server Error
（Route Handler / Service / GraphQL Resolver）
│
▼
server-logger.ts

### エラーの流れ（全体）

Server側
Route Handler / Service / Resolver
│
▼
server-logger.ts（logServiceError）
│
▼
throw / return error object
──────────────────────────────
Client側
TanStack Query（useApiSuspenseQuery / useApiMutation）
│
├─ Suspense例外 → AsyncBoundary → ErrorBoundary
│ │
│ ├─ sentry-logger.ts（componentStack付きSentry送信）
│ └─ error-handler.ts（トースト表示）
│
└─ mutation例外 → error-handler.ts（トースト表示のみ、Sentry送信なし）

### 注意事項

- 本セクションの整理ではトースト表示の挙動を変更していない。ErrorBoundaryがrender中例外でトーストも出す設計は意図的な既存仕様として維持する。
- mutationのonErrorをカスタムで渡す場合、呼び出し側で独自にtoastを出すと`errorHandler`のtoastと二重表示になる。カスタムonErrorはUI更新用途に留め、通知はerrorHandlerに任せること。
- pageName/componentNameはSentryのextraとして送られるが、tagには含めない（pageName/componentNameは値の種類が多くcardinalityが高いため）。correlation_idはtagsではなくSentry Contextsの`correlation`（`{ correlation_id }`）に格納する統一方針であり（「Sentryタグ・Contextsの統一」参照）、tags / context（extra）/ Contextsは別々のSentry機能である点に注意すること。
- FastAPI呼び出し（`todos/search`等）で相手が4xxを返した場合はログ不要（業務上想定される応答）。5xxのみ`logServiceError`で記録する。ログレベル（warning/error等の使い分け）自体の設計は今回の整理の対象外とする。
- `imageUploadService.ts`はクライアント側実装のため`server-logger.ts`の対象外。`errorHandler`によるトースト表示で完結する。
- `todoServiceGraphQL.ts`のthrow ApiErrorがREST Route Handler側でcatchされず500になる点は、現状のhybrid構成における既知の制約であり、本整理では対応しない（詳細は「現在のhybrid構成における注意点」セクション参照）。

---

## observability設計

### Sentryタグ・Contextsの統一

| 種類     | 項目          | 値の例                                                             | 用途                                                     |
| -------- | ------------- | ------------------------------------------------------------------ | -------------------------------------------------------- |
| Tag      | `service`     | `api` / `worker` / `web`                                           | サービス識別                                             |
| Tag      | `component`   | TodoWebhookService / VectorSearchService / webhook / outbox-worker | コンポーネント識別                                       |
| Tag      | `event_type`  | `todo.created`                                                     | Workerのイベント種別                                     |
| Contexts | `correlation` | `{ correlation_id: UUID }`                                         | Sentry Issue個別調査用（横断検索には非対応。下記注参照） |

**注意**: `correlation_id`はUUIDのためcardinalityが高く、tagsには入れない。API・Worker・Webの
いずれも Sentry Contexts の `correlation`（`{ correlation_id }`）に格納する（tags・
context（extra）とは別のSentry機能）。Sentry Contextsの`correlation_id`は個々のIssue確認用
として扱う。今回の実機検証では、Contextの項目を指定した検索・フィルタおよび複数サービスを
跨いだ横断検索は確認できなかったため、横断追跡はDB・ログ側の検索を基本とする。

### correlation_idによる横断追跡

Next.js（correlation_id発行）
↓ outbox payloadに保存
Worker（Sentry Contextsに追加・ログにbind）
↓ QStash経由
FastAPI middleware（ヘッダーから取得・contextvarsにbind）
↓
全サービスのログ（structlog / logger.ts）をcorrelation_idで横断検索可能。
Sentry Contextsのcorrelation_idは個々のIssue確認用として扱う。今回の実機検証では
Sentry上でのcorrelation_id横断検索は確認できなかった（詳細は「Sentryタグ・Contextsの統一」参照）。

### ログに含めてはいけないもの

- `str(request.url)` → `request.scope.get("path")` を使う
- `internal_info` の生値 → Sentryにも送らない。`has_internal_info: bool` のみ
- APIトークン・JWT・パスワード・メールアドレス・リクエストボディ
- embedding対象テキスト・検索クエリ（PII混入率が高い）→ `text_length=len(text)` のみ記録

### メールアドレスの折衷案（障害調査と個人情報保護のバランス）

email_domain=email.split("@")[-1] # ドメインのみ記録（個人を特定しない）

### API Sentryタグの自動付与

`ErrorMonitor.log_error()` は `service=api` を自動付与する（`setdefault` による）。
呼び出し側は `component` のみ設定すればよい。

- `service_error_handler` 経由: `component=クラス名`（例: `TodoWebhookService`）
- `log_webhook_call` 経由: `component=webhook`

## 監視ポリシー（Monitoring Policy）

### 監視の分類

このプロジェクトの監視は3つに分離して管理する。

| 分類       | 対象                          | 手段                          |
| ---------- | ----------------------------- | ----------------------------- |
| Sentry監視 | structlogイベント（アプリ層） | Sentry Alert Rule             |
| DB監視     | outbox_eventsステータス       | monitor-outbox.ts（定期実行） |
| Smoke Test | チェーン全体の疎通確認        | check-outbox.ts（CI/CD）      |

### Sentry Alert Rule

| Severity | イベント名 | 条件 |
| -------- | ---------- | ---- |
| Warning  | `embedding_failed` | 5件以上 / 5分 |
| Warning  | `vector_upsert_failed` | 5件以上 / 5分 |
| Warning  | `Vector indexing / rebuild failure` | `transaction` タグに `vector-index` を含み、`logger` タグが `api.error_handlers` のイベントが1件以上 / 5分 |
| Warning  | `motherduck_insert_failed` | 5件以上 / 5分 |
| Warning  | `dlt_pipeline_failed` | 連続2回失敗 |

通知先：Slack（staging: `#dev-alerts` / production: `#prod-alerts`）

Vector の Alert Rule は、`/webhooks/vector-indexing` と `/internal/rebuild-vector-index` の BackgroundTask の失敗を対象とする。BackgroundTask で送出された例外は、レスポンスの送信後でも `api.error_handlers` に届き、`logger` タグが `api.error_handlers` のイベントになる。このイベントを監視対象とする。例外の型は原因によって異なる。`BaseAppError`（`VectorError` など）は `RuntimeError: Caught handled exception, but response already started.` になり、専用のハンドラーがない例外（`ValueError` など）は元の型のまま届く。

同じ失敗で届く別のイベント（`vector_delete_failed` の `UpstashError`、embedding の `ClientError` など）は、`logger` タグが異なるため、この Rule の対象にならない。通知は失敗1回につき1回になる。

`route`・`error_type`・`unhandled` は、Sentry のタグとしては付かない（`route` は Message の中に出るだけである）。Alert Rule の条件には、`transaction` タグと `logger` タグを使う。両方のルートで、`RuntimeError` の形のイベントが届くことを、staging で確認済み（2026-12-02）。

`unsupported_event_type`はAnalyticsEventTypeによる入力制約によりサービス層では発生しないため、監視対象外とした。

### DB監視（Outbox）

| Severity | 対象                            | 条件                                          | 実装              |
| -------- | ------------------------------- | --------------------------------------------- | ----------------- |
| Critical | `outbox_events.status = failed` | 5件以上 / 5分                                 | monitor-outbox.ts |
| Warning  | processing滞留                  | `status=processing` かつ60秒超が5件以上       | monitor-outbox.ts |
| Warning  | retrying増加                    | `status=retrying` が10件以上                  | monitor-outbox.ts |
| Warning  | retrying滞留                    | 同一イベントが15分以上 `status=retrying` 継続 | monitor-outbox.ts |

監視スクリプト：

- `apps/worker/src/monitor.ts` / `monitorOutboxService.ts` で実装。
- Worker起動時に `startOutboxMonitoring()` が呼ばれ、5分間隔でポーリング監視する。
- Sentry Cron Monitor（`monitor-outbox-job`）でこの監視ジョブ自体の死活も二重監視している。
- ローカル環境での動作確認は `testMonitorFailed.ts` 等のテストスクリプトで実施済み

### Smoke Test（check-outbox.ts）

CI/CDパイプラインのsmoke test専用。全ユーザーイベントではなく
`SMOKE_PREFIX`で識別されたテスト用イベントのみを確認対象とする。
運用監視とは責務が異なるため混在させない。

### staging / production の差分

| 項目         | staging       | production     |
| ------------ | ------------- | -------------- |
| Warning閾値  | 10分で10件    | 5分で5件       |
| Critical閾値 | 10分で5件     | 5分で5件       |
| 通知先       | `#dev-alerts` | `#prod-alerts` |

### 運用スクリプト

```bash
# failed イベントを全件 requeue
docker compose exec worker npx tsx scripts/requeueFailedEvent.ts --all

# 特定イベントを requeue
docker compose exec worker npx tsx scripts/requeueFailedEvent.ts <event_id>

# Vector インデックス全件再構築（全ユーザー）
docker compose exec worker npx tsx scripts/rebuildVectorIndex.ts

# Vector インデックス再構築（特定ユーザー）
docker compose exec worker npx tsx scripts/rebuildVectorIndex.ts <userId>

# monitor-outbox 異常系テスト（開発環境のみ）
docker compose exec worker npx tsx scripts/testMonitorFailed.ts
docker compose exec worker npx tsx scripts/testMonitorRetrying.ts
docker compose exec worker npx tsx scripts/testMonitorStaleRetrying.ts

# テストデータ削除
docker compose exec worker npx tsx scripts/cleanupMonitorTestEvents.ts
```

### Sentry Cron Monitor

monitor-outbox-job は Worker 起動時に自動作成される。
Sentry ダッシュボード → Crons で確認可能。

| 項目            | 値                   |
| --------------- | -------------------- |
| Monitor slug    | `monitor-outbox-job` |
| Schedule        | Every 5 minutes      |
| Check-in margin | 2 minutes            |
| Max runtime     | 2 minutes            |

Workerコンテナが停止すると Check-in が途絶え Slack通知が飛ぶ（二重監視）。

### monitor-outbox テスト時の注意

- `testMonitor*.ts` は開発環境専用
- `event_type = "monitor.test"` のテストレコードを作成する
- テスト後は必ず `cleanupMonitorTestEvents.ts` を実行すること
- `testMonitorStaleRetrying.ts` は `updated_at` を過去時刻でINSERTして stale retrying を再現する

---

## ⚠️ 外部SaaSのTerraform管理方針（設計判断 / ADR）

このプロジェクトでは、一部の外部SaaSサービスを**意図的にTerraform管理から外し、UI管理（Workspace Variables経由のパススルー）**を採用しています。

### 対象サービスと理由

| サービス   | Terraform管理 | 理由                                                                                                                                |
| :--------- | :------------ | :---------------------------------------------------------------------------------------------------------------------------------- |
| **Auth0**  | ❌ UI管理     | Providerの認証自体がManagement API（手動作成済みアプリ）に依存。`client_secret`のstate保存はセキュリティリスク                      |
| **Sentry** | ❌ UI管理     | alert系リソースが過渡期（Deprecated/Beta）。Personal Token必須で組織管理に不向き。詳細は「Sentry Alert Rule管理方針」セクション参照 |
| **QStash** | ❌ UI管理     | アカウント単位のリソースでプロジェクト単位での作成が不要。signing keyはProviderから取得不可                                         |

### 共通パターン

これら3サービスに共通する問題は、Terraform Providerが存在していても**サービス全体のライフサイクル管理をTerraformへ集約できない**点である。

- Provider認証自体が手動作成済みリソースに依存
- 初期セットアップがUI依存
- 運用上重要な設定の多くがUI依存
- Terraformで管理できる範囲が限定的

結果として、Provider維持コスト（state管理・認証情報管理・Provider追従）に対して得られるメリットが小さいため、本プロジェクトではUI管理を採用する。

なお、`var.auth0_domain` や `var.sentry_dsn_*` 等の変数が存在するのは、これらの値をTerraform CloudのWorkspace Variables経由でRenderやGitHubへパススルーするためであり、対応するProviderリソースが存在しないのは上記の理由による意図的な設計である。

### Workspace Variablesに手動登録が必要な変数

| 変数名                       | サービス | 取得元                                                                   |
| :--------------------------- | :------- | :----------------------------------------------------------------------- |
| `auth0_domain`               | Auth0    | ダッシュボード → Settings → General → Domain                             |
| `auth0_client_id`            | Auth0    | ダッシュボード → Applications → 該当アプリ → Client ID                   |
| `auth0_client_secret`        | Auth0    | ダッシュボード → Applications → 該当アプリ → Client Secret               |
| `qstash_token`               | QStash   | Upstashダッシュボード → QStash → Settings → `QSTASH_TOKEN`               |
| `qstash_current_signing_key` | QStash   | Upstashダッシュボード → QStash → Settings → `QSTASH_CURRENT_SIGNING_KEY` |
| `qstash_next_signing_key`    | QStash   | Upstashダッシュボード → QStash → Settings → `QSTASH_NEXT_SIGNING_KEY`    |
| `sentry_dsn_web`             | Sentry   | ダッシュボード → webプロジェクト → Settings → Client Keys                |
| `sentry_dsn_api`             | Sentry   | ダッシュボード → apiプロジェクト → Settings → Client Keys                |
| `sentry_dsn_worker`          | Sentry   | ダッシュボード → workerプロジェクト → Settings → Client Keys             |

## Upstash環境分離方針

### 構成

staging・production それぞれ別のUpstashアカウントを使用し、
Redis・Vector Index を環境ごとに作成する。

### 理由

- Upstash Free Plan は Redis / Vector ともに作成数制限がある
- terraform_remote_state による state 共有は環境間依存が発生する
- 手動で URL / Token をコピーする運用は Terraform 管理外となる
- staging / production を完全に独立させた方が障害影響範囲を限定できる
- 将来的に有料プランへ移行しても Terraform 構成を変更する必要がない

### Neon と Upstash の分離方針の違い

Neon は同一アカウント内で Project 単位に環境分離できるため、
staging / production を別 Project として管理する。

Upstash Free Plan はリソース数制限があるため、
環境ごとに別アカウントを使用して分離する。

### 採用しなかった案

- terraform_remote_state による staging → production 共有
- Redis / Vector の環境共用
- URL / Token の手動コピー運用

いずれも環境間依存または Terraform 管理外の設定が増えるため採用しない。

---

## terraform apply後の手動作業

`terraform apply`完了後、以下の作業が別途必要です。

### Auth0（ダッシュボードで確認）

以下の設定になっていることを確認する。

| 設定項目              | 期待値                                                    |
| :-------------------- | :-------------------------------------------------------- |
| Allowed Callback URLs | `https://<app_name>-<env>-web.onrender.com/auth/callback` |
| Allowed Logout URLs   | `https://<app_name>-<env>-web.onrender.com`               |
| Allowed Web Origins   | `https://<app_name>-<env>-web.onrender.com`               |

### QStash（Upstashダッシュボードで設定）

**processed_eventsクリーンアップのSchedule**

| 項目 | 値                                                               |
| :--- | :--------------------------------------------------------------- |
| URL  | `https://<FASTAPI_PUBLIC_URL>/internal/cleanup/processed-events` |
| Cron | `0 18 * * *`（JST 03:00）                                        |

**dlt-pipeline のSchedule**

| 項目 | 値 |
| :--- | :--- |
| URL | `https://<FASTAPI_PUBLIC_URL>/webhooks/dlt-pipeline` |
| Method | POST |
| Cron | `0 * * * *`(毎時0分) |
| Timeout | 10分 |
| Retries | 3 |

`/webhooks/dlt-pipeline` は同期処理(数分かかる可能性あり)のため、Timeout は 5〜10 分にすること。
デフォルト(30秒)のままだと、QStash がタイムアウトと判断して retry を繰り返し、パイプラインが重複実行される。
Schedule は Terraform 管理外のため、Upstash のアカウントやプロジェクトを作り直した場合は再作成が必要。

### Sentry（UIでAlert Rule設定）

詳細は「Sentry Alert Rule管理方針」セクションを参照。

### Prismaマイグレーション（初回デプロイ時）

```bash
npx prisma migrate deploy
```

---

## Render Worker運用方針

### 構成

- Web Service（web）
- Web Service（api）
- Web Service（worker）

Render Free PlanではBackground Workerが利用できない。
Worker は、staging・production とも Render の Web Service としてデプロイする。

### 理由

Render Free Plan では Background Worker を使えず、有料プランへ変更する予定もないため。
Terraform には Background Worker の定義を置かない。

本プロジェクトの目的はユーザー運用ではなくアーキテクチャ検証である。

Worker停止時もOutboxイベントはDBへ保存されるため、保存済みのイベントが失われることはない。

Worker起動時に recoverStaleEvents() が実行される。稼働中も、約 60 秒ごとの確認で、同じ条件（`locked_at` が 2 分より前の `processing`）のイベントを `pending` / `retrying` に戻す。異常終了したプロセスを Render が自動で再起動することは、staging で観測した。起動時の回収と稼働中の回収について、テスト行が期待どおりの状態に戻ることを実機で確認した。実際に処理中だったイベントが回収される場面（二重処理を含む）は、未確認である（「Worker の回復挙動（確認状況）」を参照）。

Free プランの Web Service は、15 分間リクエストがないとスピンダウンする（Render の仕様）。Worker も Web Service のため、この対象である。staging では、約 15 分後の終了と、外部リクエストによる再開を観測した（「Worker の回復挙動（確認状況）」を参照）。停止中のイベントは DB に残り、再開後に処理される。

staging・production の Worker は、ともに Free プランの Web Service である。現在、Worker に定期的にリクエストを送る仕組みはない。15 分間リクエストを受けないとスピンダウンする仕様の影響を受けうる（実際の発生は未確認。「デプロイ運用方針」の「未確認事項」を参照）。

### Workerエントリーポイント

エントリーポイントは `index.ts` に一本化されている。
Render Web Service として動かすため、Worker本体に加えて、ヘルスチェック用のダミーHTTPサーバーを起動している
（`GET /` は常に 200 を返し、ポーリングの状態は反映しない）。

---

## ⚠️ Sentry Alert Rule 管理方針（設計判断 / ADR）

本プロジェクトでは、Sentry の Project・DSN・Team などの「インフラ基盤」のみを Terraform でコード管理し、Issue Alert や Slack 通知ルールなどの「アラート運用設定」は **Sentry UI（管理画面）で直接管理する方針**を採用しています。

### 1. 責任の切り分け（Terraform vs UI）

| 管理レイヤー       | 管理対象リソース                                                                                                  | 変更頻度と性質                                                                              |
| :----------------- | :---------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------ |
| **Terraform 管理** | ・Sentry Organization<br>・Sentry Team<br>・Sentry Project<br>・Sentry DSN (`sentry_key`) の環境変数連携          | **極めて低い**<br>認証や疎通の土台であり、Infrastructure as Code (IaC) の恩恵が大きいもの。 |
| **Sentry UI 管理** | ・Issue Alert (アラートルール)<br>・Slack 通知設定<br>・Alert Threshold (検知閾値)<br>・Alert Routing / Frequency | **中〜高**<br>システムのノイズ量や運用ポリシーに応じて、現場で柔軟に微調整すべきもの。      |

---

### 2. この方針を採用した理由（Architecture Decision）

#### ① Provider の過渡期による保守コストの回避

現在、`terraform-provider-sentry` において、従来の `sentry_issue_alert` リソースが **Deprecated（非推奨）** となり、その後継となる `sentry_alert` リソースが **Beta（ベータ版）** という、大規模なアーキテクチャの移行過渡期にあります。
現段階でアラートルールを無理に Terraform 管理に組み込むと、Provider 更新時の仕様変更に振り回され、不要なリファクタリングや CI/CD の停止リスクが生じます。現在のルール規模であれば、UI で管理する方が圧倒的に安全で保守コストが低くなります。

#### ② 運用調整の柔軟性確保

アラートの閾値や通知先チャンネルは、実際のシステム運用開始後に頻繁なチューニング（オオカミ少年化の防止など）が発生します。これらを設定変更するたびに、インフラコードの修正・Pull Request・レビュー・`terraform apply` を経由させるのは運用の硬直化を招きます。Sentry UI から即座に変更できる方が運用効率が高くなります。

#### ③ アラートは「運用ポリシー」であり「インフラ」ではない

Sentry の「プロジェクトが存在すること」はインフラ（土台）ですが、「どのエラーを、どの頻度で、誰に通知するか」はアプリケーションの運用ポリシー（設定）です。これらを明確に分離することで、インフラコードの肥大化と汚染を防ぎます。
また、現在のアラートルール数（数個規模）では、Terraform管理による恩恵よりも運用コストの方が大きい。

---

### 3. Sentry UI での設定手順（概要）

各プロジェクトの **Alerts** > `Create Alert` > `Issue Alert` から手動で設定を行います。

- **フィルター（Filter）条件の指定**:
  イベントのタグを利用して条件を指定します。
  - `event_type` による既存ルールの設定例: `The issue's tags.event_type equals [対象のイベント名]`
  - Vector の失敗を検知する設定例（2つを両方満たす）: `tags.transaction contains vector-index`、`tags.logger equals api.error_handlers`
  - Vector の対象ルートは `/webhooks/vector-indexing` と `/internal/rebuild-vector-index`
  - Vector の設定で使う `transaction` と `logger` は、アプリケーションが付けるタグではなく、Sentry が自動で付けるタグである
- **アクション（Action）および環境ごとの差分（閾値・通知先チャンネル）**:
  検知対象、環境（staging / production）ごとの閾値、および通知先 Slack チャンネル等の詳細は、後述の「監視ポリシー」セクションを参照してください。

Alert Rule は Sentry UI で別途作成・更新する必要があります。README の更新だけでは、Sentry の設定は反映されません。

---

### 4. 将来の見直し条件

本管理方針は、以下の条件が満たされた段階で **Terraform 管理への移行を再検討** します。

1. `terraform-provider-sentry` の新しいアラート系リソース（`sentry_alert` 等）が正式リリース（GA）され、スキーマ仕様が完全に安定したとき。
2. アプリケーションの成長に伴い、管理すべきアラートルールが大幅に増加し、UI 管理による保守が限界を迎えたとき。

---

### 環境変数の一覧と依存リソース

各アプリケーション配下にある `.env.example` を参考に、実際の `.env` ファイルを作成してください。
※重要: `packages/db/.env` は定義しないでください（apps/worker の設定と競合するため）。

#### 1. apps/api (FastAPI)

主に分析DB（MotherDuck）、ベクトル検索（Upstash Vector / Gemini）、QStash 署名検証、および外部連携に使用します。

| 変数名                                            | 必須/任意 | 用途・依存サービス                            | 備考 / 設定値の例                                      |
| :------------------------------------------------ | :-------- | :-------------------------------------------- | :----------------------------------------------------- |
| `SECRET_KEY`                                      | 必須      | FastAPI 内部セキュリティ用                    | 任意のランダム文字列                                   |
| `DATABASE_URL`                                    | 必須      | メインDB (Neon/PostgreSQL) 接続用             | 読み取り・冪等性チェック等で使用                       |
| `PIPELINE_DATABASE_URL`                           | 必須      | dlt パイプライン用 DB 接続文字列              | 通常は `DATABASE_URL` と同一                           |
| `QSTASH_URL` / `TOKEN`                            | 必須      | 非同期処理 (Upstash QStash)                   | Webhook 配信元検証用                                   |
| `QSTASH_CURRENT_SIGNING_KEY` / `NEXT_SIGNING_KEY` | 必須      | QStash 署名検証用キー                         | 受信した Webhook の正当性検証に必須                    |
| `UPSTASH_VECTOR_REST_URL` / `TOKEN`               | 必須      | セマンティック検索 (Upstash Vector)           | ベクトルインデックスの操作用                           |
| `UPSTASH_REDIS_REST_URL` / `TOKEN`                | 必須      | レートリミット / dlt ロック用 (Upstash Redis) | 分散ロック・Ratelimit で使用                           |
| `GEMINI_API_KEY`                                  | 必須      | 埋め込み生成 (Google Gemini API)              | `gemini-embedding-001` で使用                          |
| `RESEND_API_KEY`                                  | 必須      | メール送信 (Resend)                           | ユーザー登録時等の通知用                               |
| `MOTHERDUCK_TOKEN`                                | 必須      | 分析データウェアハウス (MotherDuck)           | DuckDB への接続認証                                    |
| `DLT_DATASET_NAME` / `DLT_PIPELINE_NAME`          | 必須      | dlt パイプライン設定                          | 同期データの格納先・識別用                             |
| `DLT_LOCK_KEY` / `DLT_LOCK_TIMEOUT`               | 任意      | dlt 実行時の並行性制御ロック                  | デフォルト値は `.env.example` 参照                     |
| `INTERNAL_API_SECRET`                             | 必須      | Next.js からの同期通信認証トークン            | `openssl rand -hex 32` で生成（apps/web と一致させる） |
| `SENTRY_DSN`                                      | 任意      | エラー監視 (Sentry)                           | ローカル開発時は空でも可                               |

#### 2. apps/web (Next.js)

主にユーザー認証（Auth0）、Prisma経由のアプリケーションAPI、レートリミット、およびフロントエンドのエラー監視に使用します。

| 変数名                                                                         | 必須/任意 | 用途・依存サービス                    | 備考 / 設定値の例                                                        |
| :----------------------------------------------------------------------------- | :-------- | :------------------------------------ | :----------------------------------------------------------------------- |
| `APP_BASE_URL`                                                                 | 必須      | Web アプリケーションのベース URL      | ローカル開発およびPlaywright E2Eでは`http://localhost:3000` を使用する。 |
| `BACKEND_API_URL`                                                              | 必須      | Docker 内部の FastAPI への通信用      | ローカル: `http://api:8000`                                              |
| `AUTH0_DOMAIN` / `CLIENT_ID` / `CLIENT_SECRET`                                 | 必須      | ユーザー認証 (@auth0/nextjs-auth0)    | Auth0 ダッシュボードから取得                                             |
| `AUTH0_ISSUER_BASE_URL` / `AUTH0_SECRET`                                       | 必須      | Auth0 セッション暗号化など            | `AUTH0_SECRET` は `openssl rand -hex 32`                                 |
| `AUTH0_COOKIE_SAME_SITE` / `SECURE`                                            | 任意      | クッキーのセキュリティ設定            | ローカル: `lax` / `false`、https環境であるならデフォルでOK               |
| `UPSTASH_REDIS_REST_URL` / `TOKEN`                                             | 必須      | レートリミット (Upstash Ratelimit)    | Route Handler での制限用                                                 |
| `INTERNAL_API_SECRET`                                                          | 必須      | 内部API認証用共有シークレット         | `openssl rand -hex 32` で生成（apps/api と一致させる）                   |
| `E2E_TEST_EMAIL` / `PASSWORD`                                                  | 任意      | Playwright E2E 認証つきテスト用固定アカウント | 認証つきE2E・smokeでは必須                                          |
| `SENTRY_DSN` / `ORG` / `PROJECT`                                               | 任意      | フロント/バックエンドのエラー監視     | ローカル開発時は空でも可                                                 |
| `B2_ENDPOINT` / `B2_REGION` / `B2_KEY_ID` / `B2_APPLICATION_KEY` / `B2_BUCKET` | 必須      | リージョン・バケット名は任意値        |

#### 3. apps/worker (Node.js Worker)

Outbox テーブルを監視し、QStash 経由で FastAPI にイベントを中継します。

| 変数名                 | 必須/任意 | 用途・依存サービス                    | 備考 / 設定値の例                                                                                        |
| :--------------------- | :-------- | :------------------------------------ | :------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`         | 必須      | メインDB (Neon/PostgreSQL) 接続用     | Prisma クライアントが使用（※必須）                                                                       |
| `FASTAPI_PUBLIC_URL`   | 必須      | QStash から FastAPI へ送信する際のURL | Codespaces時は転送URL、`APP_BASE_URL` には使用しない。本番はパブリックURL、ローカルのlocalhostは使用不可 |
| `QSTASH_URL` / `TOKEN` | 必須      | 非同期メッセージング (Upstash QStash) | Worker からのイベント Enqueue 用                                                                         |
| `SENTRY_DSN`           | 任意      | Worker のエラー監視 (Sentry)          | ローカル開発時は空でも可                                                                                 |
| `INTERNAL_API_SECRET`  | 必須      | 内部API認証用共有シークレット         | Worker からのrebuildVectorIndex用                                                                        |

### Environment Variable Source of Truth

| 環境           | 値の供給元                 |
| -------------- | -------------------------- |
| Local          | .env                       |
| Docker Compose | .env                       |
| GitHub Actions | GitHub Secrets / Variables |
| Render         | Terraform が注入           |

### Local Development

開発時は Docker Compose を使用する。

APP_BASE_URL=http://localhost:3000

を使用する。

Codespaces の転送 URL は
FASTAPI_PUBLIC_URL 用であり、
APP_BASE_URL には使用しない。

## 見出し階層の設計原則（h1/h2/h3）

ページの最上位見出しはh1とし、ページ内の主要セクションはh2、その配下のサブセクションはh3とする。
ページ構成上不要な階層は無理に追加せず、見出しレベルを飛ばさない（例: h1の次にh3を置かない）。
