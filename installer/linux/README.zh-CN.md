# DSH Purge 1.1.78-dsh030rc5.1 — Linux Web/CLI

适配已安装的官方 **@deepseek-ai/dsh 0.3.0-rc.5**，需要运行 DSH 的 **Node.js 24+**。
本包用于 `dsh web`，不处理 AppImage 或 Linux 桌面客户端。
基于 [YuJunZhiXue/dsh-purge](https://github.com/YuJunZhiXue/dsh-purge) 1.1.78 修改，非上游官方发布。
版权和许可证见 LICENSE、LICENSE-COMMERCIAL.md、NOTICE。

## 安装与还原

先安装官方 DSH 并运行过一次 `dsh web`，随后退出手动启动的 DSH。
解压发布包，在解压后的目录执行：

```sh
sh Check.sh --dsh /path/to/dsh
sh Install.sh --dsh /path/to/dsh
sh Restore.sh --dsh /path/to/dsh
```

PATH 中已有 dsh 时可省略 `--dsh`。如果 Node.js 不在 PATH：

```sh
DSH_NODE=/path/to/node sh Install.sh --dsh /path/to/dsh
```

默认配置目录为 `$DSH_HOME` 或 `~/.dsh`，默认 profile 为 web。
可使用 `--home /path/to/.dsh --profile web` 选择对应配置。
不会自动下载安装 DSH 或 Node.js，也不会修改 Linux 工作区路径。

## 启动和用户服务

默认检测 `dsh-web.service` 用户服务，匹配所选安装才会停止、安装并重启；也可显式选择：

```sh
sh Install.sh --service my-dsh.service
```

没有对应服务时，安装器会启动仅绑定本机回环的 Web 进程，等待插件 HTTP 状态验证。
不匹配的手动进程或其他 profile 不会被结束，安装会提示先退出它们。

仅安装到磁盘、稍后自行启动：

```sh
sh Install.sh --service none --no-start
dsh web
```

`--no-start` 仍检查已安装文件及补丁状态，但不做 HTTP 启动验证。
如果与已运行的用户服务一起使用，会先停止该服务并保持停止状态；需要自行启动。
安装器只管理 systemd **用户服务**，不管理 root 系统服务。请使用 DSH 所属用户运行。

安装前备份与日志放在 `$DSH_HOME/dsh-purge-030rc5-linux`，失败自动回滚宿主和原配置。
重复安装复用原备份；版本改变时拒绝直接覆盖旧备份还原。

## 本版验证范围

针对官方 0.3.0-rc.5 文件副本：64 项已应用、2 项跳过、0 项待应用、0 项未匹配，保留原来的 66 项显示分组。
48 个相关 JS 文件通过语法检查，重复应用不改写已完成的补丁；提示词当前值、换行去重与回溯行为检查通过。
两项跳过分别是未安装的 Liangshen 组件，以及无需恢复旧改动的 minimal 工具集。
Windows 实机结果以本包 verification.json 为准。**Linux 未实测**，不代表原生 Linux、systemd 或 Web 生命周期验证通过。
