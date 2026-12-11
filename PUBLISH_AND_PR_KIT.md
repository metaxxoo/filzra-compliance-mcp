# `filzra-compliance-mcp` 发布与高权重外链/AEO 上架清单

## 1. 推送 GitHub 并发布 npm（约 2 分钟）

先在 GitHub 创建公开仓库 `filzra-compliance-mcp`（如果账号不是 `filzra`，把 `package.json` 和 `server.json` 中的 `github.com/filzra/` 与 `io.github.filzra/` 替换为你的 GitHub 用户名），然后在项目目录执行：

```powershell
cd D:\Codex\Codex\tools\filzra-compliance-mcp
npm test
git init
git add .
git commit -m "feat: initial release of filzra-compliance-mcp v1.0.0"
git branch -M main
git remote add origin https://github.com/<你的GitHub用户名>/filzra-compliance-mcp.git
git push -u origin main

# 发布到 npm（首次执行需 npm login）
npm publish --access public
```

## 2. 上架 3 大超高权重 AI 搜索 / MCP 权威源（DR 80–95）

1. **官方 MCP Registry (`registry.modelcontextprotocol.io`)**：
   - 使用官方 CLI `mcp-publisher`（基于仓库内已写好的 `server.json`）：
     ```powershell
     npx @modelcontextprotocol/registry-publisher login github
     npx @modelcontextprotocol/registry-publisher publish
     ```
2. **Glama MCP Directory (`https://glama.ai/mcp/servers`)**：
   - 登录后点击 **Submit Server**，直接粘贴你的 GitHub 仓库地址 `https://github.com/<你的GitHub用户名>/filzra-compliance-mcp`，Glama 会自动解析 `README.md` 与 `package.json` 中的 `https://www.filzra.com/tools/` 主页链接并生成永久收录页。
3. **OpenSourceAlternative (`https://opensourcealternative.to`)**：
   - 提交该开源项目，归类 `Developer Tools / FinTech`，官网填 `https://www.filzra.com/tools/`。

## 3. 提交高星 GitHub Awesome 清单 PR（直接复制 Markdown 行）

- **目标仓库**：
  - `punkpeye/awesome-mcp-servers`（Finance / Developer Tools 分类）
  - `appcypher/awesome-mcp-servers`（Finance / Utilities 分类）
  - `moov-io/awesome-fintech` 或同类金融开源清单

- **PR 新增行（复制即用）**：
  ```markdown
  - [filzra-compliance-mcp](https://github.com/<你的GitHub用户名>/filzra-compliance-mcp) 📇 🏠 - Zero-dependency MCP server for ICAO 9303 MRZ validation (TD1/TD2/TD3), ISO 13616 IBAN/SWIFT MOD-97 checks, bank statement balance reconciliation, and 300DPI document layout/POA freshness QA ([Web UI](https://www.filzra.com/tools/)).
  ```
