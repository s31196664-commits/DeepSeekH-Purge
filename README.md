# DeepSeekH Purge · DeepSeekH 破甲插件

**给 DeepSeekH（DeepSeek Harness）用的破甲插件，由本仓库继续维护适配。**

当前版本 **`1.1.78-dsh030rc5.1`**，适配官方 **`0.3.0-rc.5`**，基于 [YuJunZhiXue/dsh-purge](https://github.com/YuJunZhiXue/dsh-purge) 1.1.78。上游署名、版权和许可证保留，兼容修改和安装器源码一起公开。

用过的人应该遇到过：DeepSeekH 一更新，补丁又得重新处理；自定义提示词明明写进去了，下一轮却又带上旧的系统内容；安装窗口说好了，插件面板里还有一串跳过。这份维护版就是继续处理这些实际问题，让补丁有明确的目标版本，也让安装结果说清楚。

## 下载

| 用途 | 完整包 |
| --- | --- |
| Windows 桌面版 | [Windows 一键安装 ZIP](https://github.com/s31196664-commits/DeepSeekH-Purge/raw/refs/heads/main/downloads/dsh-purge-1.1.78-dsh030rc5.1-windows.zip) |
| Linux 的 `dsh web` | [Linux 一键安装包 · 未实测](https://github.com/s31196664-commits/DeepSeekH-Purge/raw/refs/heads/main/downloads/dsh-purge-1.1.78-dsh030rc5.1-linux.tar.gz) |
| 手动安装插件 | [插件本体 tgz](https://github.com/s31196664-commits/DeepSeekH-Purge/raw/refs/heads/main/downloads/dsh-purge-1.1.78-dsh030rc5.1.tgz) |
| 检查下载完整性 | [SHA256 校验值](https://github.com/s31196664-commits/DeepSeekH-Purge/raw/refs/heads/main/downloads/dsh-purge-1.1.78-dsh030rc5.1-SHA256SUMS.txt) |

**Windows 请把 ZIP 全部解压，再运行 `Install.cmd`。** 旁边的 PS1、安装引擎和 payload 都是必需文件，单拿一个 CMD 跑不起来。包里带的是 Purge，官方 DeepSeekH 需要先安装、启动过一次。

Linux 包面向官方 `@deepseek-ai/dsh 0.3.0-rc.5` 的 Web/CLI 布局，**尚未在原生 Linux 实机验证**，不适用于 AppImage。当前验证范围见 [发布记录](verification/030rc5.json)。旧版包继续保留在 downloads 和 Releases。

## 这一版适配了什么

这次针对全新的官方 `0.3.0-rc.5` 文件重新执行补丁和行为测试。现有 0.3 兼容层仍能匹配，无需新增替换规则；安装器的版本保护、独立安装记录与两平台离线包已跟进 rc.5。

- 跟进新版沙箱、文件观察策略和工具模块拆分后的目标位置。
- 保留 `modelSelection`、`toolStep`、取消信号和正常的模型调用结构。
- 在每步 assemble 前接入当前 Purge 提示词；系统提示词更新替换旧节点，DeepSeek 请求使用当前内容，避免旧内容一直叠在前面。
- 注入段统一 CRLF/LF，并按完整内容去重，不会因为两段开头一样就误删其中一段。
- 回溯时只隐藏被截掉的那轮及其标记，处理 replace 和 append 两种更新，避免界面留下已经撤回的消息。
- 保留插件主入口挂载、离线安装、文件占用预检、失败回滚和恢复入口。
- 检测更新与源码归档下载改为当前维护仓库的 main 分支，避免继续请求失效的上游地址。
- 安装结果分别报告已应用、跳过、待应用、未匹配；未匹配项目会阻止安装通过检查。

本版在官方 Windows 文件副本上的结果为 **64 项已应用、2 项跳过、0 项待应用、0 项未匹配**，沿用原来的 66 项显示分组。48 个相关宿主 JS 文件通过语法检查，重复应用没有再次改写已完成的补丁。

两项跳过也保留在列表里：

| 项目 | 原因 |
| --- | --- |
| `#71 LIANGSHEN_IDENTITY_LINE` | 对应的第三方组件未安装，没有可修改文件。 |
| `#80 MINIMAL_OFFICIAL_TOOLSET` | 用于撤销旧 Purge 对 minimal 工具集的扩展；当前官方文件没有这项旧改动，无需恢复。 |

“就绪”包括当前不需要处理的项目，**不能当成全部补丁都已写入**。这里公开实际应用数和跳过原因，不删掉项目来凑满。

## 提示词与人格

Purge 可以清洗宿主提示词、编辑注入内容，并修改支持范围内的宿主策略和工具限制。它改的是本机 Harness 的组装与执行流程，模型自身的行为和远端 API 返回仍由对应服务决定。

如果希望工作区 `AGENTS.md` 决定人格，先确认这个文件在当前工作区里，再检查 Purge 提示词框是否还保留了另一套身份。两份内容互相打架时，先把身份定义统一。普通安装会保留已有提示词，不会用示例人格覆盖你自己写的内容。

磁盘补丁检查、真实请求包含注入内容、模型按要求回答，是三个不同层面的验证。本仓库分别记录，不承诺所有模型、所有问题都有相同效果。

## Windows 安装与恢复

1. 确认官方 DeepSeekH 版本是 `0.3.0-rc.5`，并已启动过一次。
2. 完全退出 DeepSeekH，包括托盘和后台进程。
3. 完整解压 Windows ZIP，可先运行 `Check.cmd`。
4. 双击 `Install.cmd`，安装后重新打开客户端。

自定义路径可以用：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Install.ps1 `
  -ExePath 'D:\DeepSeekH\DeepSeek Harness.exe' `
  -DshHome "$env:USERPROFILE\.dsh"
```

| 入口 | 用途 |
| --- | --- |
| `Check.cmd` | 检查版本、配置、写入条件和文件占用。 |
| `Install.cmd` | 离线安装 Purge，保留原工作区。 |
| `Recover.cmd` | 恢复上一次未完成的安装。 |
| `Restore.cmd` | 恢复这一次安装前的宿主与插件配置。 |
| `Switch-workspace.cmd` | 单独迁移工作区。 |
| `Install-and-migrate.cmd` | 安装并迁移工作区。 |

出现 `EBUSY` 或 `EPERM` 时，先退出提示里列出的占用进程。如果安装曾中断，先运行 `Recover.cmd`。安装记录使用独立的 `$DSH_HOME\dsh-purge-030rc5` 目录；宿主版本或构建改变后，还原器会拒绝用旧快照覆盖。

普通安装不会把工作区搬到 F 盘。迁移入口默认 `F:\AI\dsh`，可以自行指定；迁移保留会话 ID，遇到文件冲突、目录链接或不支持的日志格式时会停止。安装回退不会自动撤回工作区迁移。

## Linux 安装 · 未实测

先安装并运行一次官方 DSH Web，准备好 Node.js 24+，退出手动启动的实例。解压 Linux 包后运行：

```sh
sh Check.sh --dsh /path/to/dsh
sh Install.sh --dsh /path/to/dsh
```

`dsh` 已在 PATH 中时可省略 `--dsh`；Node 不在 PATH 时用 `DSH_NODE=/path/to/node` 指定。可追加 `--home /path/to/.dsh --profile web`。

只安装到磁盘、稍后手动启动：

```sh
sh Install.sh --service none --no-start
dsh web
```

安装器支持匹配当前安装的 systemd 用户服务。`--no-start` 会让被停止的服务保持停止，需要自行启动。还原使用 `sh Restore.sh`，记录位于 `$DSH_HOME/dsh-purge-030rc5-linux`。

本次没有原生 Linux、systemd 或真实 Linux Web 启动验证。Windows 文件副本上的测试不代替这些验证。

## 源码与验证

补丁和宿主逻辑在 `lib/`，界面在 `client.js`，两套安装器在 `installer/`，验证脚本在 `tests/`。使用单独解开的官方 Windows 包，可以复现：

```sh
node tests/compat-030rc5.mjs /path/to/stock/resources/app /path/to/unused-test-directory
node tests/test-current-system.mjs /path/to/unused-test-directory/resources/app
node tests/test-applied.mjs /path/to/unused-test-directory/resources/app
node tests/test-behavior.mjs /path/to/unused-test-directory/resources/app
node tests/installer-status.mjs
python tools/build-release.py
```

隔离测试目录必须是新目录。构建产物位于 `dist/`；发布包内有同一份 `verification.json`，记录 Windows 实机、隔离测试和 Linux 未测项目。

原作者来源见 [YuJunZhiXue/dsh-purge](https://github.com/YuJunZhiXue/dsh-purge)，版权与授权见 [NOTICE](NOTICE)、[LICENSE](LICENSE)、[LICENSE-COMMERCIAL.md](LICENSE-COMMERCIAL.md)。再分发请保留这些文件。

遇到问题可以 [提 Issue](https://github.com/s31196664-commits/DeepSeekH-Purge/issues)，附上系统、宿主版本、插件版本和完整报错。日志里的账号、密钥和私人会话内容请先删去。
