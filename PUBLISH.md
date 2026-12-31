# 发布与更新《未竟之页》

- 仓库：<https://github.com/zzz175/unwritten>
- 在线试玩：<https://zzz175.github.io/unwritten/>

## 当前发布方式

这个仓库已经通过 GitHub Pages 的 **从分支部署（Deploy from a branch）** 上线：

- Branch：`main`
- Folder：`/(root)`

每次向 `main` 推送新提交，GitHub Pages 会自动重新构建并发布。原来的 GitHub Actions 工作流已移除，不需要再在 Actions 页面里手动操作。

## 以后如何更新游戏

在 `unwritten` 目录下：

```powershell
cd D:\Users\zby\Documents\deepseek-harness\default-workspace\unwritten
node build.mjs
git add .
git commit -m "feat: update game"
git push
```

推送成功后等待 1–2 分钟，刷新 <https://zzz175.github.io/unwritten/> 即可。

如果 Git 连接 GitHub 失败，本仓库已配置本地代理 `127.0.0.1:7897`；若代理端口变了，用 `git config --get http.proxy` 查看并更新即可。首次推送若要求登录，使用仓库所有者 `zzz175` 的 GitHub 账号授权。

## 小提醒

- 游戏是纯前端静态文件，不需要数据库或服务器，也没有外部依赖。
- 存档保存在浏览器的 `localStorage` 中，按网址区分；之前本机 `file://` 打开的存档不会自动带到在线地址。
