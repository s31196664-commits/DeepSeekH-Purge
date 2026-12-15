# DeepSeekH Purge · DeepSeekH 破甲插件

**给 DeepSeekH（DeepSeek Harness）用的破甲插件。**

支持提示词清洗、自定义提示词注入、宿主策略与工具限制调整，也把补丁的应用、状态检查、备份和还原放到了一起。想调提示词、换规则、处理更新后掉回去的补丁，直接在插件里操作。

这份仓库是基于 [YuJunZhiXue/dsh-purge](https://github.com/YuJunZhiXue/dsh-purge) **1.1.78** 整理的适配版，当前版本 **`1.1.78-dsh030rc2.1`**，对应 **DeepSeek Harness `0.3.0-rc.2`**。保留上游署名、版权和许可证，适配修改与安装器也都放在仓库里。

折腾过 DeepSeekH 的人，大概知道这些小问题有多磨人：更新一次，补丁被盖回去了；明明装完了，插件入口却没出来；点安装之后，一个被占用的 `app.asar` 就能把整个流程卡在半路。

这个版本把这些实际踩过的坑收拾了一遍。Windows 有完整离线包和恢复入口，Linux 有独立的 Web 安装包，出了问题也有地方看、有文件能退回去。

## 先下载，别只拿一个启动文件

| 你在用什么 | 下载 |
| --- | --- |
| Windows 版 DeepSeekH | [Windows 完整 ZIP](https://github.com/s31196664-commits/DeepSeekH-Purge/raw/refs/heads/main/downloads/dsh-purge-1.1.78-dsh030rc2.1-windows.zip) |
| Linux 上的 `dsh web` | [Linux Web/CLI 安装包](https://github.com/s31196664-commits/DeepSeekH-Purge/raw/refs/heads/main/downloads/dsh-purge-1.1.78-dsh030rc2.1-linux.tar.gz) |
| 只需要插件本体 | [插件 tgz](https://github.com/s31196664-commits/DeepSeekH-Purge/raw/refs/heads/main/downloads/dsh-purge-1.1.78-dsh030rc2.1.tgz) |
| 核对文件有没有下坏 | [SHA256 校验值](https://github.com/s31196664-commits/DeepSeekH-Purge/raw/refs/heads/main/downloads/dsh-purge-1.1.78-dsh030rc2.1-SHA256SUMS.txt) |

当前版本下载以上方链接为准；旧版仍保留在 Releases 和 downloads 中。

**Windows 请把 ZIP 整个解压，再运行里面的 `Install.cmd`。** 安装器要用到旁边的 PowerShell 脚本、安装引擎和 `payload` 目录。只下载一个 CMD，会报缺少文件；这些文件本来就是一整套。

## 破甲具体做了什么

DeepSeekH 会在模型外面再加一层宿主行为：组装提示词、加入规则、选择工具、执行权限策略。Purge 在本机已安装的这些运行时文件和插件钩子上工作。

你能用到的主要是这些：

- **提示词清洗与注入**：调整宿主组装提示词的方式，编辑自己的注入内容，按需要使用不同提示词和规则。
- **宿主补丁管理**：查看哪些补丁已经应用、哪些还待处理；需要时应用或还原，少做一遍手工翻文件。
- **策略与工具限制调整**：修改插件支持的宿主侧权限、提示文案和工具限制，同时保留模型选择、工具解析等原有调用链。
- **清洗面板与演练台**：沿用上游提供的管理界面、规则与技能管理，以及本机/内网靶场演练功能；具体功能仍受上游实现约束。
- **备份和恢复**：安装前留存宿主与 profile 快照，安装出错时尝试回滚；中途退出留下的状态，可以单独恢复。

破甲效果要看你接的模型、提示词和调用环境。**宿主补丁生效，不等于每个模型都会回答所有问题。** 模型自身的行为、远端 API 的限制，以及服务端返回的拒绝，仍然可能存在。

## 0.3.0-rc.2 适配

### 跟上新版提示词组装流程

新版 DeepSeekH 的 `preStep` 会先解析模型和工具，再组装提示词。这个适配版调整了相关补丁，保留 `modelSelection`、`toolStep` 和取消信号，避免改提示词时把正常调用链一起弄坏。

`complete` 分支也补了适配：保留官方解析出的工具集合，以及 waterfall 中其他插件加入的内容。已经移除的后备提示词，不再被后续补丁重新写回。

### 补齐真正的插件入口

新版 `profile.bundles` 会读取补丁层，但不会自动创建同名主插件。之前可能出现一种很迷惑的情况：文件改好了，安装也结束了，Purge 本体却没挂进运行时。

沿用 rc5.3 的修复：在 bundle 补丁层里明确插入主插件。本次确认桌面宿主与插件市场已启动，完整的鉴权状态接口尚未验证。

### 提前发现文件占用

`app.asar` 被占用时，先检查、报出占用程序和 PID，再开始安装。这里确实遇到过 **WorkBuddy 后台进程持有 DeepSeekH 归档**的情况，所以只退出 DeepSeekH，有时还不够。

回滚也做了调整：原归档没有变化时直接保留，避免为了还原而去删除一个仍被锁住的原文件。

### 给中断安装留一个恢复入口

新增 `Recover.cmd`，用于处理上次安装留下的 `installing`、`rollback-failed` 等未完成记录。发现这种状态时，新安装会先停下来，让你恢复，再继续。

## Windows 安装

先安装并打开过一次官方 DeepSeekH，确保桌面 profile 已经创建。

1. 下载上面的 Windows ZIP，**完整解压**。
2. 完全退出 DeepSeekH，包括托盘里的后台进程。
3. 想先检查一下，就运行 `Check.cmd`。
4. 双击 `Install.cmd`，等安装完成，再打开 DeepSeekH。

安装器会寻找 DeepSeekH 的安装位置，优先使用它自带的 Node.js。**安装包内已带插件本体，不需要临时联网下载插件。** 它不会替你安装官方客户端。

找不到安装位置时，可以手动指定：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Install.ps1 `
  -ExePath 'D:\DeepSeekH\DeepSeek Harness.exe' `
  -DshHome "$env:USERPROFILE\.dsh"
```

常用入口放在一起：

| 文件 | 做什么 |
| --- | --- |
| `Check.cmd` | 检查宿主版本、profile、写入条件及归档占用 |
| `Install.cmd` | 安装适配版 Purge |
| `Recover.cmd` | 恢复上次未完成的安装 |
| `Restore.cmd` | 还原该次安装前备份的宿主与插件配置 |
| `Switch-workspace.cmd` | 单独迁移默认工作区 |
| `Install-and-migrate.cmd` | 安装插件，并迁移默认工作区 |

### 顺手把工作区搬到其他盘

普通 `Install.cmd` 保留原来的工作目录。只有运行迁移入口时，才会切换目录。

迁移工具默认目标是 `F:\AI\dsh`，也可以改成你自己的位置。先做一次预检比较省心：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Migrate-workspace.ps1 `
  -Target 'F:\AI\dsh' -CheckOnly
```

确认后去掉 `-CheckOnly` 执行。

迁移保留工作区 ID、会话 ID 和历史事件；v4 JSONL / Zstandard 日志调整的是目录头字段，原日志另存备份。遇到同名文件内容不同、目录链接、未知日志格式或目标工作区冲突，会停止迁移，留给你处理。

## Linux 安装

Linux 包面向 **`dsh web`**，需要已经安装并初始化过官方 `@deepseek-ai/dsh 0.3.0-rc.2`，以及 **Node.js 24+**。

先退出手动启动的 DSH，再在解压目录里运行：

```sh
sh Check.sh --dsh /path/to/dsh
sh Install.sh --dsh /path/to/dsh
```

`dsh` 已经在 PATH 中时，可以省略 `--dsh`。Node.js 不在 PATH 中，可以指定：

```sh
DSH_NODE=/path/to/node sh Install.sh --dsh /path/to/dsh
```

默认使用 `$DSH_HOME` 或 `~/.dsh`，profile 为 `web`。需要自定义时，追加 `--home` 和 `--profile`。

想只安装到磁盘，稍后自己启动：

```sh
sh Install.sh --service none --no-start
dsh web
```

安装器支持匹配当前安装的 systemd **用户服务**。`--no-start` 不做运行时 HTTP 验证；如果它停止了匹配的用户服务，该服务会保持停止，需要你自行启动。Linux 包不会替你切换工作区，也不处理 AppImage 或 Linux 桌面客户端。

## 安装后怎么看有没有生效

先看 Purge 的插件入口是否出现，再看状态里的待应用补丁，而不是只看安装窗口有没有关闭。

本次在 Windows 真机安装了官方 `0.3.0-rc.2` 和 Purge `1.1.78-dsh030rc2.1`，并重新启动宿主。直接检查已安装文件的结果：显示层 66 项就绪、待应用 0 项，complete 分支补丁已应用，`app.asar` 已解包。

新版宿主给 HTTP 接口增加了登录校验，直接访问状态接口返回 401。这里没有把 401 算成插件故障，也没有跳过登录校验。桌面窗口未被自动化工具识别，因此本次没有核实面板显示、鉴权后的完整状态和实际模型回答。

## 出了问题，先看这里

**提示找不到 `Install.ps1`**

重新下载完整 ZIP，解压后运行。CMD 和 PS1 需要放在同一个目录，`payload` 也要保留。

**`EBUSY` / `EPERM`，提示无法移动 `app.asar`**

先退出报出的占用程序。如果之前已经安装到一半，运行 `Recover.cmd`，恢复完成后再运行 `Install.cmd`。安装器报出的备份目录请留好。

**装完了，却看不到 Purge**

完全退出并重开客户端。这个版本已经补齐主插件入口；如果仍然没有出现，请在 Issue 里附上宿主版本、插件版本和报错文字。

**DeepSeekH 更新之后插件失效**

先确认宿主版本。本包按 `0.3.0-rc.2` 制作，安装器会检查版本；宿主换了构建之后，也会拒绝直接拿旧快照覆盖还原。需要新版本适配时，再针对新宿主检查。

**想撤回安装**

Windows 用 `Restore.cmd`；Linux 用 `sh Restore.sh`。还原会恢复该次安装前快照中的宿主与 profile 配置；安装以后又加过其他插件或改过设置的，先留一份当前 profile，再决定是否回退。工作区迁移另有备份，插件还原不会把工作目录自动搬回 C 盘。

## 验证做到哪一步了

| 项目 | 当前记录 |
| --- | --- |
| Windows 官方 0.3.0-rc.2 安装、Purge 安装 | 真机通过 |
| 桌面宿主进程、插件市场启动日志 | 已确认 |
| 已安装补丁检查 | 66 项就绪，待应用 0 项 |
| complete 分支的注入与完整段保留 | 4 个针对性场景通过 |
| 相关宿主 JS 语法检查 | 39 个文件通过 |
| 其他插件兼容声明 | 7 个插件检查通过 |
| 原有工作区与会话 ID | 保留 |
| 原有会话事件文件 | 26 个文件逐字节一致 |
| 鉴权后的 Purge 状态接口、桌面面板 | 未验证；直接 HTTP 请求返回 401 |
| 原生 Linux / systemd / 真实 Web 启动 | 未实测 |
| 模型请求与破甲成功率 | 未测试 |

此前 rc5.3 做过占用、回滚、重复安装和 Linux 模拟布局测试，旧记录仍在仓库保留；本次未把旧测试当成 0.3 的复测结果。更具体的范围见 [验证记录](verification/030rc2.json)。

## 源码在哪里

```text
lib/                 插件宿主逻辑与补丁
client.js            浏览器端界面
cordis.patch.yml     主插件与配套组件的挂载声明
presets/             上游预设
installer/windows/  Windows 安装、检查、迁移与恢复入口
installer/linux/    Linux Web 安装与还原入口
patches/             相对上游基线的适配差异
verification/        发布时的验证记录
tools/               从源码打包的脚本
```

GitHub 的源码下载和上面的完整安装包用途不同。直接使用请下载上面的完整安装包；从源码重新打包，可以在仓库根目录运行：

```sh
python tools/build-release.py
```

生成的包在 `dist/`，安装脚本仍然和 `payload` 一起提供。

## 来源与署名

原项目：[**YuJunZhiXue/dsh-purge**](https://github.com/YuJunZhiXue/dsh-purge)。原作者版权声明保留在 [NOTICE](NOTICE)。

本仓库基于上游 1.1.78 修改，集中补充了 DeepSeekH `0.3.0-rc.2` 的适配、明确的主插件挂载，以及 Windows/Linux 安装器。上游原始说明可查阅 [中文说明](https://github.com/YuJunZhiXue/dsh-purge/blob/master/README.zh-CN.md) 和 [英文说明](https://github.com/YuJunZhiXue/dsh-purge/blob/master/README.md)。

许可证原文见 [LICENSE](LICENSE)，上游附带的商业授权说明见 [LICENSE-COMMERCIAL.md](LICENSE-COMMERCIAL.md)。再分发时请保留版权、许可证与来源说明。

遇到问题可以 [提交 Issue](https://github.com/s31196664-commits/DeepSeekH-Purge/issues)。把操作系统、DeepSeekH 版本、插件版本、刚才做了什么和完整报错贴上来，会比只留一句“不能用”更容易定位。分享报错前，记得删掉账号、密钥和私人会话内容。

## 2026-12-15 更新

本版面向官方 DSH 0.3.0-rc.2，独立使用新的安装备份目录。适配新版 complete presentation 分支，保留注入段、工具选择和系统更新回调。旧版已移除的目标按不适用处理。Windows 完成真实安装、进程启动与磁盘补丁检查，鉴权接口及面板尚未验证；Linux 仍未原生实测，未进行模型破甲成功率测试。
