# DSH Purge 1.1.78-dsh030rc5.1 — Windows 桌面版

适配已安装的官方 DeepSeek Harness **0.3.0-rc.5**，支持 Windows PowerShell 5.1。
基于 [YuJunZhiXue/dsh-purge](https://github.com/YuJunZhiXue/dsh-purge) 1.1.78 修改的本地适配包，非上游官方发布。
版权、来源与许可证见 LICENSE、LICENSE-COMMERCIAL.md 和 NOTICE。

## 安装

1. **解压整个 ZIP**，保留所有目录与文件。不要单独下载或移动 Install.cmd。
2. 完全退出 DeepSeek Harness。
3. 双击 **Install.cmd**，安装完成后重新打开 DeepSeek。

安装器自动寻找安装位置，使用 DeepSeek 自带的 Node.js 24，或可用的本机 Node.js。
不联网下载依赖，不携带 DeepSeek 客户端或账号信息。需先安装并打开过一次官方客户端。
原安装需具备写入权限。Check.cmd 可检查宿主版本、profile 和写入权限。

自定义安装位置或配置目录：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Install.ps1 -ExePath 'D:\DeepSeekH\DeepSeek Harness.exe' -DshHome "$env:USERPROFILE\.dsh"
```

## 将本机默认工作区迁至 F:\AI\dsh

- 只切换工作目录：完全退出 DeepSeek 后双击 **Switch-workspace.cmd**。此文件自带迁移程序，可单独运行。
- 同时安装插件并切换目录：解压完整发布包后双击 **Install-and-migrate.cmd**；适配后的插件源码也会复制到 `F:\AI\dsh\deepseek-purge`。
- 普通 Install.cmd 仅安装插件，保留其他用户原工作目录。

迁移保留工作区 ID、会话 ID 和历史事件；v4 JSONL/Zstandard 日志只改 cwd 头字段。
原日志完整备份至 `$DSH_HOME\dsh-purge-rc5\workspace-backups`，原 workspace.json 备份至目标目录的 `_migrate`。
原工作目录文件保留；同名文件内容不同、目录链接、锁文件、未知日志格式或重复工作区会使迁移停止。

自定义迁移与只读预检：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Migrate-workspace.ps1 -Target 'F:\AI\dsh' -CheckOnly
```

## 还原

完全退出客户端，双击 Restore.cmd。还原安装前的宿主和插件配置，不改已经迁移的工作区。
宿主升级到其他版本后，禁止直接覆盖旧备份；还原器会拒绝版本或构建不一致的情况。
安装失败自动按 journal 回滚，备份在 `$DSH_HOME\dsh-purge-030rc5\backups`。

## 本版验证范围

针对官方 0.3.0-rc.5 文件副本：64 项已应用、2 项跳过、0 项待应用、0 项未匹配，保留原来的 66 项显示分组。
48 个相关 JS 文件通过语法检查，重复应用不改写已完成的补丁；提示词当前值、换行去重与回溯行为检查通过。
两项跳过分别是未安装的 Liangshen 组件，以及无需恢复旧改动的 minimal 工具集。
Windows 实机结果以本包 verification.json 为准。**Linux 未实测**，不代表原生 Linux、systemd 或 Web 生命周期验证通过。
