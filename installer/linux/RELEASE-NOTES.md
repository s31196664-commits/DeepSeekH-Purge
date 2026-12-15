# 1.1.78-dsh030rc2.1 · 2026-12-15

面向官方 DeepSeek Harness 0.3.0-rc.2（构建 7196f87），基于上游 dsh-purge 1.1.78 和本仓库 rc5.3。

- 适配新版 complete presentation 分支，保留 waterfall 中的 Purge 注入及处理后的完整段。
- 保留宿主原有 modelSelection、toolStep、signal 和系统更新回调；已移除的旧目标标为不适用。
- 使用独立的 030rc2 备份目录，安装器限制目标宿主版本，保留占用检测、失败回滚和 Recover 入口。
- 提供 Windows ZIP、Linux tar.gz、插件 tgz 及 SHA256 校验。

Windows 真机安装、桌面宿主进程和插件市场启动日志已确认；已安装文件检查为 66 项就绪、0 项待应用。26 个原会话日志逐字节一致。complete 分支 4 个场景、39 个宿主 JS 语法检查及 7 个插件兼容声明检查通过。

新版 HTTP 接口要求登录，直接请求返回 401；未验证鉴权后的 Purge 状态或桌面面板。Linux 未原生实测，未发送模型请求或测试破甲成功率。详见 verification/030rc2.json。

旧版 rc5.3 的隔离安装、还原、占用恢复和 Linux 模拟布局记录保留在原验证文件及 Git 历史中。
