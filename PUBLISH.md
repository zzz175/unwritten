# 把《未竟之页》发布到 GitHub Pages

- 仓库：<https://github.com/zzz175/unwritten>
- 发布后的在线试玩地址：<https://zzz175.github.io/unwritten/>

## 现在的状态

本地仓库已经准备好了：

- `main` 分支的首次提交已完成；
- `origin` 已指向 `https://github.com/zzz175/unwritten.git`；
- 已包含 GitHub Pages 自动部署工作流 `.github/workflows/pages.yml`；
- 已为这个仓库配置本机代理 `127.0.0.1:7897`，以便 Git 通过代理连接 GitHub；
- 当前环境里没有保存 GitHub 登录凭据，所以**还需要你在自己的 PowerShell 窗口里执行最后一步推送并登录**。

## 最后一步：推送并上线

### 1. 执行推送

打开普通的 PowerShell 窗口（不要用受限终端），执行：

```powershell
cd D:\Users\zby\Documents\deepseek-harness\default-workspace\unwritten
git push -u origin main
```

第一次推送会弹出 GitHub 登录 / 授权：

- 用仓库所有者 `zzz175` 的账号登录；
- 如果是浏览器授权页面，点击授权；如果弹出 Git Credential Manager 窗口，选择 **Sign in with your browser** 并用 `zzz175` 登录；
- 推送成功后终端最后会出现 `branch 'main' -> 'main'`。

如果终端报 “could not read Username” 或 “terminal prompts disabled”：说明当前终端不是交互式窗口，换一个普通的 PowerShell 窗口重试上面的命令即可。

如果连接 GitHub 超时：确认你的本地代理正在运行（当前端口 `127.0.0.1:7897`）；如果代理换过端口，可用 `git config --get http.proxy` 查看，重新设置成正确端口即可。

### 2. 开启 GitHub Pages

打开仓库 **Settings → Pages → Build and deployment**：

1. 把 **Source** 选择为 **GitHub Actions**；
2. 点击仓库顶部的 **Actions**，等待 `Deploy static game to Pages` 变成绿色勾；
3. 约一两分钟后访问：

```text
https://zzz175.github.io/unwritten/
```

> 以后更新游戏：修改 `src/` 后先运行 `node build.mjs`，再执行 `git add .`、`git commit -m "..."`、`git push`，Pages 会自动重新发布。

## 如果不用命令行

如果 `git push` 始终无法登录，可以走网页上传，不需要装任何工具：

1. 打开 <https://github.com/zzz175/unwritten>；
2. 在空仓库页面点击 **uploading an existing file**；
3. 打开本机 `unwritten` 文件夹，选中 `index.html`、`README.md`、`src`、`PUBLISH.md` 等所有项目，一起拖进上传区域并 **Commit changes**；
4. 进入 **Settings → Pages**，**Source** 选 **Deploy from a branch**，Branch 选 `main`、目录选 `/(root)`，点击 **Save**；
5. 等一两分钟后访问 <https://zzz175.github.io/unwritten/>。

只上传 `index.html` 也可以直接运行游戏；上传整个项目方便以后修改。`.github/workflows/pages.yml` 是自动部署用的，如果通过网页上传时没有一并上传它，就按上面的第 4 步用分支部署即可。

## 发布前的小提醒

- GitHub Pages 是公开静态托管，免费账号需要公开仓库。
- 游戏是纯前端静态文件，不需要数据库或服务器，没有外部依赖。
- 存档保存在浏览器的 `localStorage` 中，按网址区分；之前本机 `file://` 打开的存档不会自动带到新网址。
