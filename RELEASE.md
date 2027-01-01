# Purge 1.1.78-dsh040rc2.1

这是给 DeepSeek Harness **0.4.0-rc.2** 的 Purge 人格维护版。升级 DSH 后，原来的自定义人格文件可以继续用，工作区的 `AGENTS.md` 仍优先决定人格、语气和语言。

- Purge 在准备对话提示词时读取 `$DSH_HOME/prompt-inject.md`。下一轮对话会读到修改后的内容。
- 缺少偏好文件、内容为空、已有相同文本，或当前会话使用完整预设时，Purge 会略过补充。
- 插件使用 DSH 的提示词组装接口，保留官方默认提示词、工具审批和工作区沙箱。

**实机验证**

Windows 桌面版的插件详情显示 Purge 为「运行中」。已用安装包内的 rc.2 提示词组装器验证文件热读、模板字面量、完整预设和 `AGENTS.md` 冲突处理规则。模型实际回复仍会随模型和会话而变化。

**下载与安装**

下载 `dsh-purge-1.1.78-dsh040rc2.1.tgz`。在 Windows PowerShell 中，将路径替换为包所在位置，再用 DSH 的插件命令安装。

```powershell
dsh plugin --profile desktop add "file:C:/你的下载目录/dsh-purge-1.1.78-dsh040rc2.1.tgz"
```

SHA-256 为 `f0e5b402863932bdcc43029c30c92eee8fff851601651a3eeb26a36fc956a633`。
