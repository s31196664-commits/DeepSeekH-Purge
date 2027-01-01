# DeepSeek Harness Purge 人格维护版

本版为 DeepSeek Harness `0.4.0-rc.2` 维护自定义人格和提示词。每次准备普通对话提示词时，插件读取 `$DSH_HOME/prompt-inject.md`。已应用的工作区 `AGENTS.md` 优先决定人格、语气和语言。文件只包含空白、文件缺失、已有相同内容、诊断组装和完整预设时，插件略过补充。

桌面 DSH 通过官方 profile 插件机制安装，保留 DSH 提示词、工具审批和沙箱。更改 `prompt-inject.md` 后，下一次对话会重新读取。
