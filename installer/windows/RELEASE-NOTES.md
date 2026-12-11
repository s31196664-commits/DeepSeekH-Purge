# 本地适配发布 1.1.78-rc5.3

目标宿主：DeepSeek Harness 0.2.2-rc.5。
来源：[YuJunZhiXue/dsh-purge](https://github.com/YuJunZhiXue/dsh-purge)，基于本机 1.1.78 源码及此前离线安装器。

- 新版 assemble 调用和 complete 分支适配，保留模型选择和解析后的工具集合。
- 防止已移除的后备提示词注入再次写回。
- Windows 完整 ZIP、自检入口及独立的工作目录切换 CMD。
- Linux Web/CLI tar.gz，支持现有用户服务以及 --no-start 离线安装。
- 保留许可证、署名、备份及还原入口；两个平台使用同一份带 SHA256 校验的插件 tgz。

Windows 测试使用程序副本，Linux 测试使用文件布局模拟；Linux 服务和 Web 实机启动未验证。
发布包不包含用户账号、凭据、对话日志或客户端程序。

rc5.3 新增：Windows 占用进程预检、Recover 恢复入口、保留未改变归档的回滚，以及新版配置层中显式创建 Purge 主插件。
