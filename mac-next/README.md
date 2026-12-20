# mac-next — Mac 版重构打样（今日页）

演示数据，不读写真实账本。用来同时验证三件事：新底层、新设计语言、用户自己调布局。

分层：数据与布局状态（store.js，产品里换成共享数据核心）→ 网格引擎（react-grid-layout，尺寸吸附 + 阅读顺序排布）→ 交互行为（React Aria）→ 设计令牌（tokens.css）→ 模块各尺寸内容（modules.jsx）→ 动效（Motion）。

构建只在 CI 进行（Life Ledger 规则：本机不建编译环境）。
