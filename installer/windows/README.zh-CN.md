# DSH Purge 1.1.78-dsh030rc2.1 — Windows 桌面版

适配已安装的官方 DeepSeek Harness **0.3.0-rc.2**，支持 Windows PowerShell 5.1。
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
原日志完整备份至 `$DSH_HOME\dsh-purge-030rc2\workspace-backups`，原 workspace.json 备份至目标目录的 `_migrate`。
原工作目录文件保留；同名文件内容不同、目录链接、锁文件、未知日志格式或重复工作区会使迁移停止。

自定义迁移与只读预检：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Migrate-workspace.ps1 -Target 'F:\AI\dsh' -CheckOnly
```

## 还原

完全退出客户端，双击 Restore.cmd。还原安装前的宿主和插件配置，不改已经迁移的工作区。
宿主升级到其他版本后，禁止直接覆盖旧备份；还原器会拒绝版本或构建不一致的情况。
安装失败自动按 journal 回滚，备份在 `$DSH_HOME\dsh-purge-030rc2\backups`。

## 沿用的 rc5 适配与历史验证

- 新版 preStep 在模型和工具解析后组装提示词，适配首次 assemble，保留 modelSelection、toolStep 和取消信号。
- 新版 complete 分支保留解析出的工具列表及 waterfall 中的插件内容。
- 已移除的后备注入不会被 #87 重新加入。
- 补齐 desktop profile 的依赖、bundle、启用配置；保留其他插件、YAML 注释和自定义提示词。
- 在本机官方 rc.5 程序副本中验证了安装、重复安装、逐字节还原；对 44 个相关 JS 文件做语法检查。
- 单文件 Switch-workspace.cmd 已在 Windows PowerShell 5.1 中做只读入口测试，迁移事务在隔离目录验证。

本版 Windows 已完成真机安装、宿主进程启动与磁盘补丁检查；HTTP 接口需登录，鉴权状态与面板未验证。Linux 未原生实测。详见 verification.json。

## rc5.3 修复

- 安装前检查 app.asar 占用，报出进程名及 PID；先退出报出的应用再重试。WorkBuddy 也可能占用 DeepSeek 的归档。
- 上次安装中断时先运行 Recover.cmd，再运行 Install.cmd；恢复不会修改迁移后的工作区。
- 适配新版 bundle 补丁层：显式创建 Purge 主插件，避免安装成功但设置入口和状态接口缺失。
