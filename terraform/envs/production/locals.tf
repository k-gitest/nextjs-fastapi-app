# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Production環境 - ローカル変数
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

locals {
  project_name = var.project_name
  environment  = var.environment

  # githubの仕様で先頭にオーナー名が付与される
  # nextjs-fastapi-app だけ取れる
  github_repository = regex(
    "github\\.com/[^/]+/([^/]+?)(?:\\.git)?$",
    var.github_repo_url
  )[0]

  # リソース命名規則: {project_name}-{component}-{environment}
  neon_project_name     = "${local.project_name}-db-${local.environment}"
  backblaze_bucket_name = "${local.project_name}-assets-${local.environment}"
  backblaze_region      = "us-west-004"
  # b2バケットのallowed origin用URL
  render_web_url = "https://${local.render_app_name}-web.onrender.com"
  # 以下2つ現状不使用（api側を許可する場合オレゴンURLへ変更する）
  render_api_url    = "https://${local.render_app_name}-api-oregon.onrender.com"
  render_worker_url = "https://${local.render_app_name}-worker.onrender.com"
  # Renderのapp_nameはサービス名のプレフィックス
  # 実際のサービス名は {render_app_name}-web / -api / -worker になる
  render_app_name = "${local.project_name}-${local.environment}"
}
