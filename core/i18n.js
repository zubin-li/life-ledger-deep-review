// Interface text in every language plus the language rules. Data only, no DOM: shared by React components
// (ui/) and the old page scripts (through LifeLedgerCore.i18n).
export const i18n = {
  zh: {
    locale: "zh-CN",
    title: "Life Ledger · 深度复盘",
    metaDescription: "一套会随着你成长的私人习惯与深度复盘系统。",
    brand: "Life Ledger",
    brandSmall: "深度复盘",
    nav: { today: "今日", week: "本周", timeline: "时间轴", insights: "洞见", review: "复盘", ledger: "记账", habits: "习惯设置" ,
"longrange": "长期"
},
    sidebarQuote: { text: "不积跬步，\n无以至千里。", source: "《荀子·劝学》" },
    profileName: "个人复盘空间",
    exportTitle: "导入与导出",
    pwa: { install: "安装为应用", ready: "可安装", manual: "请使用浏览器菜单中的“添加到主屏幕”或“安装应用”。", installed: "Life Ledger 已安装" },
    theme: { label: "外观", system: "跟随系统", light: "浅色模式", dark: "深色模式" },
    toolbar: { open: "展开工具", close: "收起工具", short: "工具" },
    yearSuffix: "年",
    monthSuffix: "月",
    todayButton: "回到今天",
    save: {
      localPreview: "已保存在本机",
      connecting: "正在连接",
      syncing: "正在同步",
      cloudSaved: "云端已保存",
      networkRetry: "网络异常 · 自动重试",
      cloudTooLarge: "云端存储已满 · 同步已暂停，请联系维护",
      conflictStorageFailed: "无法保存冲突副本 · 同步已暂停",
      localFailed: "本机保存失败 · 刚才的改动可能没存上",
      conflictPendingResolution: "冲突副本已保存 · 等待拉取较新的云端副本",
      authExpired: "云同步需要登录 · 点击继续",
      profileCloud: "云端同步",
      profileCloudBase: "CloudBase 云同步",
      profileSyncing: "正在连接云端",
      profileAuth: "云同步尚未连接",
      profilePending: "云端连接待恢复",
      profileLocal: "本机保存 · 可导出备份",
      authTitle: "点击登录或配置 Cloudflare Access",
    },
    cloudbase: {
      account: "云同步账户", kicker: "私有同步", title: "连接腾讯云同步", intro: "使用邮箱验证码登录。会话有效期间无需重复验证，数据只写入你自己的 CloudBase 环境。",
      email: "邮箱", code: "验证码", codePlaceholder: "6位验证码", send: "发送验证码", sending: "正在发送…", sent: "验证码已发送，请查看邮箱。",
      note: "首次部署者需要在 CloudBase 控制台开启“邮箱验证码 → 邮件代发”。这是一次性免费设置。", later: "稍后", confirm: "登录并同步", signingIn: "正在登录…", connected: "已连接 CloudBase。", signOut: "退出登录", signedOut: "已退出云同步。", close: "关闭腾讯云登录", error: "无法连接 CloudBase，请检查邮箱验证码和部署设置。",
    },
    viewTitles: {
      today: "今日",
      week: "本周",
      timeline: "时间轴",
      review: "月度复盘",
      habits: "习惯",
      ledger: "记账",

"longrange": "长期", "insights": "洞见"
},
    hero: {
      quote: "不积小流，\n无以成江海。",
      source: "《荀子·劝学》",
      progress: "今日完成",
      selectedProgress: "当日完成",
      progressText: "{done} / {total} 项完成",
    },
    mood: {
      kicker: "心情",
      title: "今天整体感觉如何？",
      selectedTitle: "这一天整体感觉如何？",
      values: { 低落: "低落", 平静: "平静", 很好: "很好" },
      note: "人有悲欢离合，月有阴晴圆缺。",
      source: "苏轼《水调歌头》",
      moodSpendReview: "复盘里看心情与支出 →",
    },
    moodReason: { kicker: "心情札记", title: "为什么今天感觉{mood}？", help: "这完全是可选的。留下一句话，未来回看时会更容易理解这一天。", label: "今天为什么会有这样的感受？", placeholder: "例如：完成了一件拖了很久的事情……", skip: "暂不记录", save: "保存原因", close: "关闭心情原因", summary: "原因 · {reason}" },
    timeline: { kicker: "记忆时间轴", title: "时间轴", description: "沿着心情与照片，重新看见走过的日子。", previous: "上个月", next: "下个月", loading: "正在整理这段记忆……", summary: "{days} 个留下记录的日子 · {photos} 张照片", summaryOnePhoto: "{days} 个留下记录的日子 · 1 张照片", emptyTitle: "这个月还没有留下记忆", emptyHelp: "心情、原因或照片会沿着时间轴出现在这里。", noMood: "一日记忆" ,
"habitsHeading": "已完成习惯"
,
"noNote": "这一天没有笔记。"
,
"selectDay": "选择一天查看详情"
,
"habitsCompleted": "{done} / {total} 个习惯"
},
    sidebarLongTerm: { title: "长期待办", open: "查看全部长期待办", empty: "还没有进行中的长期事项。" },
    todayGoals: {
      kicker: "日历", title: "每日日程", desc: "查看所选日期的日历安排。", previous: "前一天", next: "后一天",
    },
    dayPlan: {
      schedule: "日程安排", open: "展开一天", close: "关闭完整日程", events: "{count} 项", noEvents: "这一天没有临时日程。", routinesHidden: "{count} 项固定日程已收起", routinesShown: "收起固定日程", routine: "固定", allDay: "全天", preview: "日历连接后的展示预览",
    },
    calendarSync: {
      kicker: "日历连接", title: "Google 日历", trigger: "连接日历", connectedTrigger: "日历已连接", intro: "只读连接。Life Ledger 仅保留复盘所需的日程标题与时间。",
      connectTitle: "让真实日程自然进入每一天。", connectHelp: "选择你想读取的日历。Life Ledger 永远不会修改或删除 Google 日历事件。", connect: "连接 Google 日历", connecting: "正在前往 Google…",
      connected: "已连接 {count} 个 Google 账号", lastSync: "上次更新：{time}", neverSynced: "尚未读取日程", refresh: "刷新", refreshing: "正在读取日程…", choose: "选择要纳入的日历", addAccount: "＋ 添加另一个 Google 账号", accountCalendars: "此账号的日历", accountLimit: "最多连接两个 Google 账号", scopeMissing: "授权时没有允许读取日程，请重新连接并勾选全部权限", revokeFailed: "已在本机断开；Google 那边的授权没能撤销，可在 Google 账号的“第三方访问”里手动移除", disconnectAccount: "断开此账号", accountNeedsReconnect: "此账号需要重新连接",
      hideRecurring: "默认收起重复日程", hideRecurringHelp: "固定日程仍会被记录，但不会占满每日计划。", save: "保存选择", saving: "正在保存…", close: "关闭", disconnect: "断开连接", disconnectConfirm: "断开后将删除 Life Ledger 中缓存的日历内容。Google 日历本身不会受到影响。",
      saved: "日历选择已保存", disconnected: "Google 日历已断开", stale: "暂时无法连接 Google，正在显示最近一次日程。", error: "日历暂时无法读取，请稍后重试。", authExpired: "Google 授权已失效，请重新连接。", noCalendars: "没有找到可读取的日历。", calendarEvents: "日程",
    },
    journal: { kicker: "日记与事件", title: "每日复盘", desc: "记下发生了什么、推进了什么，以及值得记住的事。", placeholder: "今天发生了什么？推进了什么？有什么值得记住？", futureLocked: "复盘会在这一天到来后开放。", autosaved: "● 自动保存", tabReflection: "复盘", tabFocus: "专注", switchAria: "切换每日复盘与专注计时", showReflection: "显示每日复盘", showFocus: "显示专注计时" },
    tomorrowGoals: {
      kicker: "TOMORROW'S PLAN", title: "明日目标", desc: "提前为明天留下一条清晰、从容的起点。", placeholder: "添加明天要完成的事情…", addLabel: "添加明日目标",
      empty: "明天还没有安排具体目标。<br />提前写下一件最重要的事。", added: "已加入明日目标",
    },
    reminder: {
      kicker: "每日节律", title: "每日复盘提醒", enable: "每天提醒我", enableHelp: "在一天结束时，安静地提醒你回来复盘。", time: "提醒时间",
      off: "通知尚未开启", offHelp: "保存后才会请求浏览器通知权限。", ready: "提醒已开启", readyHelp: "本应用打开时会在 {time} 检查并发送提醒。",
      denied: "通知权限已被阻止", deniedHelp: "请在浏览器或系统设置中允许 Life Ledger 发送通知。", unsupported: "当前浏览器不支持通知", unsupportedHelp: "可以继续使用复盘功能，但无法发送系统通知。",
      caveat: "本地预览仅能在应用打开时提醒。要在完全关闭后稳定提醒，需要安装 PWA 并接入云端 Push 服务。", test: "发送测试", cancel: "取消", save: "保存提醒", saved: "提醒设置已保存",
      body: "花几分钟完成今天的打卡、心情与复盘。", testBody: "通知工作正常。今晚也记得回来看看自己的脚步。", close: "关闭每日提醒设置", short: "提醒", cardOn: "已开启 · {time}", cardOff: "尚未开启",
    },
    focus: {
      kicker: "专注", overviewTitle: "专注时间", overviewHint: "只选一件事，把注意力完整地交给它。", open: "开始专注", openActive: "查看计时", settings: "设置", presetSummary: "{focus} 分钟专注 · {break} 分钟休息", readyShort: "准备开始",
      todayMinutes: "今日分钟", sessions: "次专注", weekMinutes: "本周分钟", weekChart: "本周专注时间", dialogKicker: "专注计时", dialogTitle: "把这一段时间，用在重要的事上。",
      phaseFocus: "专注", phaseBreak: "休息", ready: "准备好就开始", chooseGoal: "选择一个每日目标", goalLabel: "专注于", customLabel: "默认专注主题", customPlaceholder: "例如：数据分析、写作…",
      custom: "自定义", focusMinutes: "专注分钟", breakMinutes: "休息分钟", sound: "声音", notify: "通知", wakeLock: "保持屏幕常亮", start: "开始专注", pause: "暂停", resume: "继续", startBreak: "开始休息", finish: "提前完成", interrupt: "结束本次", skipBreak: "跳过休息", close: "关闭专注计时",
      caveat: "切换到后台后计时仍会按真实时间校准；专注时长会进入你的复盘。", goalAction: "专注此目标", untitled: "自由专注", completed: "专注完成", interrupted: "已记录本次专注", breakReady: "专注完成，休息一下吧。", breakDone: "休息结束，可以重新出发了。", notificationBody: "{label} · 已完成 {minutes} 分钟", confirmEnd: "现在结束这次专注吗？已投入的时间仍会记录。", todaySummary: "今日专注 {minutes} 分钟", reviewKicker: "专注复盘", reviewTitle: "专注时长", reviewScope: "选择专注复盘周期", scopeWeek: "周", scopeMonth: "月", reviewWeek: "选择一周", reviewMonth: "选择月份", reviewUnit: "分钟", reviewChart: "每日专注分钟", noFocus: "这个周期还没有专注记录。", moreThanPrevious: "比前一周多 {minutes} 分钟", lessThanPrevious: "比前一周少 {minutes} 分钟", sameAsPrevious: "与前一周相同", moreThanPreviousMonth: "比上个月多 {minutes} 分钟", lessThanPreviousMonth: "比上个月少 {minutes} 分钟", sameAsPreviousMonth: "与上个月相同", monthTotal: "{month} · 共 {minutes} 分钟", monthActivity: "{days} 天有专注记录 · 日均 {average} 分钟",
    },
    foundations: { kicker: "FOUNDATIONS", title: "今日基础目标", selectedTitle: "当日基础目标", adjust: "调整目标", periodNote: "周期目标 · 不计入今日完成度", carousel: "今日习惯分组", previousPage: "上一组习惯", nextPage: "下一组习惯", page: "第 {page} 组，共 {total} 组", habitSpendReview: "复盘里看支出关联 →" },
    calendar: {
      kicker: "本月",
      title: "{year}年 {month}月",
      desc: "点开任意一天，完成打卡或补上一段记录。",
      prev: "上个月",
      next: "下个月",
      weekdays: ["一", "二", "三", "四", "五", "六", "日"],
      monthCompletion: "本月完成度",
      viewMode: "日历显示方式",
      viewMood: "心情",
      viewHeatmap: "热力图",
      moodLow: "低落",
      moodCalm: "平静",
      moodGood: "很好",
      heatNone: "未完成",
      heatLow: "较少",
      heatMedium: "过半",
      heatHigh: "接近完成",
      complete: "全部完成",
      partial: "部分完成",
      empty: "尚未记录",
      dayTitle: "{month}月{day}日",
      dayPercent: "{day}日 · {percent}%",

"monthInView": "月历概览"
,
"nextMonth": "下个月"
,
"prevMonth": "上个月"
,
"todayButton": "回到今天"
},
    week: {
      kicker: "THIS WEEK",
      title: "本周计划",
      source: "陶渊明《杂诗》",
      previous: "上一周",
      next: "下一周",
      currentTitle: "当前正在编辑本周",
      returnCurrent: "点击回到本周",
      relativeCurrent: "本周",
      relativeNext: "下周",
      relativePrevious: "上周",
      relativeFuture: "{n} 周后",
      relativePast: "{n} 周前",
      range: "{range}",
      rangeDate: "{year}年{m1}月{d1}日 — {m2}月{d2}日",
      checklist: "CHECKLIST",
      goalsTitle: "本周目标",
      goalPlaceholder: "添加这一周必须完成的事情…",
      emptyGoals: "这一周还没有写下必须完成的事情。<br />先放一件真正重要的进来。",
      imageCaption: "THE DISCIPLINE OF A WEEK",
      outputKicker: "WEEKLY OUTPUT",
      outputTitle: "本周输出与感想",
      outputQuote: "盛年不重来，一日难再晨。",
      autosave: "● 自动保存",
      weekNumber: "{range}",
      outputPlaceholder: "这一周，我输出了什么？\n\n完成的作品、推进的项目、一次重要表达，或者一段真正想清楚的思考……",
      outputEmpty: "尚未开始",
      outputStatus: "{count} 字 · 持续编辑中",
      savedToWeek: "文字会持续保存在当前周",
      added: "已加入本周目标",

"openDay": "打开今日"
,
"agendaLabel": "本周日程"
,
"noEntry": "无记录"
,
"focusTime": "专注时长"
,
"streak": "活跃连续"
,
"bestDay": "最佳一天"
,
"completionRate": "完成率"
,
"spending": "本周支出"
,
"openMoney": "打开记账，查看本周所在月份"
,
"spendingSamePeriod": "与上周同期相近"
,
"spendingMorePeriod": "较上周同期 +{pct}%"
,
"spendingMorePeriodAmount": "较上周同期多 {amount}"
,
"spendingLessPeriod": "较上周同期 −{pct}%"
,
"spendingNewPeriod": "较上周同期有新增支出"
,
"journalDaysOne": "1 天写了日记或事件"
,
"journalDaysMany": "{n} 天写了日记或事件"
,
"journalSamePeriod": "与上周同期相同"
,
"journalMorePeriod": "较上周同期 +{n} 天"
,
"journalLessPeriod": "较上周同期 −{n} 天"
,
"completionSamePeriod": "与上周同期相同"
,
"completionMorePeriod": "较上周同期 +{n} 个百分点"
,
"completionLessPeriod": "较上周同期 −{n} 个百分点"
,
"habitsProgress": "{done}/{total} 个习惯"
,
"goalsTitleProgress": "本周目标 · {done} / {total}"
},
    longTerm: {
      tabWeek: "本周目标", tabLong: "长期目标", kicker: "长期", title: "长期目标", description: "保留方向，不必强塞进这一周。", activeCount: "{count} 个活跃", empty: "还没有长期目标。<br />写下一个值得持续推进的方向。", add: "添加长期目标", dialogKicker: "长期目标", addTitle: "添加一个方向", editTitle: "编辑长期目标", name: "目标", next: "下一步", review: "回顾日期", status: "状态", active: "活跃", paused: "暂停", completed: "完成", noNext: "还没有写下一步", noReview: "暂未设置回顾日期", reviewOn: "{date} 回顾", delete: "删除", cancel: "取消", save: "保存", added: "长期目标已添加", updated: "长期目标已更新", removed: "长期目标已删除",
    },
    review: {
      kicker: "MONTHLY REVIEW",
      title: "{year}年{month}月",
      quote: "君子博学而日参省乎己。",
      source: "《荀子·劝学》",
      generate: "开始引导复盘",
      rhythm: "每日完成节奏",
      byDate: "按日期",
      periodTargets: "周期目标达标",
      byPeriod: "按周 / 按月",
      reflection: "月度感想",
      placeholder: "这个月发生了什么变化？哪些值得延续，下个月又需要改变什么？",
      archive: "本月各周",
      selectWeek: "选择复盘周",
      tasks: "目标完成情况",
      output: "本周输出",
      weekLabel: "第 {week} 周",
      noWeekGoals: "这一周没有设定目标。",
      noWeekOutput: "这一周还没有留下输出。",
      noPeriodic: "暂时没有按周或按月统计的目标。",
      totalDays: "本月共 {days} 天",
      times: "次",
      monthlyRow: "{month}月",
      generated: "引导提纲已生成",
      weeksTitle: "每周记录",
      goalsTitle: "本周目标",
      notesTitle: "输出与感想",
      targetLabel: "目标",
      countView: "次数",
      rateView: "达标率",
      addTarget: "＋ 添加目标",
      totalChecks: "本月完成",
      periodsMet: "周期达标",
      bestPeriod: "最佳周期",
      noPeriodicHelp: "添加一个按周或按月计算的目标后，这里会显示趋势。",
      chartCount: "完成次数",
      chartRate: "目标完成率",
      chartMetric: "图表指标",
      analyticsTitle: "习惯趋势对比",
      analyticsKicker: "指标趋势",
      selectMetrics: "最多选择 2 项",
      lineView: "折线",
      barView: "柱状",
      addMetric: "＋ 添加指标",
      monthlyAverage: "月内平均",
      totalCheckins: "完成记录",
      weeklyAdherence: "周达成率",
      chartType: "图表类型",
      weekSelectLabel: "选择周",
      periodSummary: "{met}/{periods} 个周期达标",
      noDataYet: "这个月份还没有可比较的数据。",
      draft: {
        title: "# {year}年{month}月复盘",
        foundations: "## 基础目标",
        line: "- {habit}：完成 {count} 次，月度覆盖率 {rate}%。",
        status: "## 状态与经历",
        mood: "本月记录最多的情绪是“{mood}”（{days}天）。共留下 {notes} 篇日记或事件记录。",
        noNotes: "- 本月还没有留下文字记录。",
        understanding: "## 我的理解\n这个月哪些做法值得保留？哪些目标需要调整？",
        next: "## 下个月的一个关键改变",
      },

"focusByTopic": "按主题专注"
,
"trendTitle": "每日完成度"
,
"trendEmpty": "暂无趋势数据"
,
"focusMonth": "本月专注 {minutes} 分钟"
,
"habitColRate": "完成率"
,
"autosaved": "已自动保存"
,
"narrativeTitle": "月度感想"
,
"systemLanguage": "跟随系统"
,
"datePopoverToday": "今天"
,
"datePopoverLabel": "选择日期"
,
"trendSummary": "{start} 至 {end}，完成 {completed}/{eligible}。"
,
"insufficient": "这个区间还没有可计入的完成记录。"
,
"focusWindow": "本区间专注 {minutes} 分钟"
,
"valuesSummary": "数值表"
,
"heatmapTitle": "一致性"
,
"habitCompare": "各习惯"
,
"weekdayTitle": "星期规律"
,
"bestStreakLabel": "最长连续"
,
"streakLabel": "当前连续"
,
"samePrevious": "与上一区间相同"
,
"vsPreviousDown": "比上一区间 {delta}"
,
"vsPreviousUp": "比上一区间 +{delta}"
,
"viewTable": "表格"
,
"viewHabits": "习惯"
,
"viewCalendar": "日历"
,
"viewTrend": "趋势"
,
"perDay": "每天 {count} 次"
,
"forPeriod": "本区间"
,
"rangeTo": "至"
,
"rateLabel": "完成率"
,
"windowAria": "统计区间"
,
"window90": "90 天"
,
"window30": "30 天"
,
"window7": "7 天"
,
"timePlural": "次"
,
"timeSingular": "次"
,
"insightDeltaDown": "{delta} 点"
,
"insightDeltaUp": "+{delta} 点"
,
"insightDelta": "较上月 {delta}"
,
"insightFocus": "专注时长"
,
"insightBest": "最佳习惯"
,
"insightAvg": "平均完成度"
,
"insightsEmpty": "本月数据尚不足以生成摘要。"
,
"detailedSummary": "详细指标"
,
"spendingSameMonth": "与上月同期相近"
,
"spendingMoreMonth": "较上月同期 +{pct}%"
,
"spendingMoreMonthAmount": "较上月同期多 {amount}"
,
"spendingLessMonth": "较上月同期 −{pct}%"
,
"spendingNewMonth": "较上月同期有新增支出"
},
    habits: {
      kicker: "HABIT SYSTEM",
      title: "苟日新，日日新，又日新。",
      source: "《大学》",
      desc: "调整目标会创建新版本，并从指定日期开始生效；往日标准仍按当时版本计算。",
      add: "＋ 新增习惯",
      summary: "{count} 个生效习惯",
      versions: "{count} 个目标版本",
      currentStandard: "当前标准",
      inDaily: "计入今日",
      periodOnly: "仅周期统计",
      active: "生效中",
      inactive: "已停用",
      editLabel: "编辑{habit}",
      reorder: "拖动调整{habit}的顺序",
      moveUp: "上移{habit}",
      moveDown: "下移{habit}",
      moved: "习惯顺序已保存",
      daily: "每日",
      weekly: "每周 {target} 次",
      monthly: "每月 {target} 次",
      deleteConfirm: "确定删除“{habit}”吗？相关历史打卡也会一并移除。",
      updated: "目标版本已更新",
      added: "新习惯已添加",
      deleted: "已删除“{habit}”",

"colActive": "启用"
,
"colTarget": "目标"
,
"colSchedule": "周期"
,
"colName": "名称"
,
"weeklyHint": "每周"
,
"resumed": "已启用 {habit}"
,
"paused": "已停用 {habit}"
,
"emptyHelp": "从一个小而稳定的动作开始。"
,
"emptyTitle": "还没有习惯"
,
"summaryAll": "{count} 个习惯 · {active} 个生效"
},
    drawer: {
      close: "关闭",
      goalTitle: "习惯打卡",
      moodTitle: "今日心情",
      noteTitle: "日记与事件",
      markdown: "Markdown",
      notePlaceholder: "今天发生了什么？推进了什么？有什么值得记住？",
      saveIdle: "修改将自动保存",
      saved: "已自动保存",
      complete: "完成记录",
      completeToast: "今日记录已收好",
      periodWeekly: "仅计入周度目标",
      periodMonthly: "仅计入月度目标",
      markComplete: "标记完成",
      undoComplete: "取消完成",
      futureLocked: "未来日期只用于规划目标，习惯、心情与复盘将在当天开放。",
      memoryEdit: "照片与原因",
      photoCount: "{count} 张照片",

"photos": "照片记忆"
},
    dialog: {
      kicker: "习惯",
      addTitle: "新增习惯",
      editTitle: "调整 · {habit}",
      close: "取消并关闭",
      name: "习惯名称",
      namePlaceholder: "例如：阅读",
      note: "备注（可选）",
      notePlaceholder: "这项习惯具体意味着什么？",
      trackingMode: "打卡方式",
      trackingCheck: "简单打卡",
      trackingCheckHelp: "完成或未完成，不需要数值。",
      trackingMeasured: "带目标值",
      trackingMeasuredHelp: "显示目标数值与单位。",
      icon: "图标",
      color: "强调色",
      colors: { sage: "鼠尾草绿", amber: "琥珀黄", coral: "珊瑚红", blue: "雾霾蓝", violet: "紫罗兰", cyan: "天空蓝" },
      target: "目标值",
      unit: "单位",
      frequency: "统计周期",
      schedule: "具体时间（可选）",
      periodTarget: "周期内目标次数",
      dailyScore: "计入当天完成度",
      dailyScoreHelp: "关闭后仍可每天打卡，但只影响每周或每月的周期达标。",
      effectiveDate: "生效日期",
      hint: "修改将从所选日期生效。",
      preview: "即时预览",
      previewName: "新习惯",
      delete: "删除习惯",
      cancel: "取消",
      save: "保存",
    },
    toast: {
      saved: "已保存",
      habitOn: "完成一项约定",
      habitOff: "已取消打卡",
      mood: "心情已记录",
      moodReason: "心情原因已保存",
      exported: "备份已导出",
      restored: "备份已恢复",
      restoreUndone: "已撤销上一次恢复",
    },
    celebration: "今天计入完成度的目标全部完成了。",
    export: { title: "导入与导出", all: "全部历史", allHelp: "所有习惯、心情、记录、目标和复盘", month: "指定月份", monthHelp: "导出一个自然月", week: "指定一周", weekHelp: "输入该周中的任意日期", day: "指定一天", dayHelp: "仅导出当天内容", cancel: "完成", confirm: "导出备份" },
    backup: {
      kicker: "你的数据", short: "数据", tabsAria: "选择导入或导出", tabExport: "导出", tabImport: "导入", introTitle: "记录保存在这台设备", introHelp: "定期导出完整备份，即可在换设备或换浏览器后恢复。",
      exportTitle: "导出备份", exportHelp: "JSON 文件只在你选择的位置保存。", restoreTitle: "从备份恢复", restoreHelp: "支持新版备份和早期导出的 JSON。",
      chooseTitle: "选择备份文件", chooseHelp: "文件会先在本机检查，不会上传。", reselect: "重新选择", restore: "恢复此备份", undo: "撤销上一次恢复",
      safety: "恢复前会在本机保留一份安全副本。完整备份将替换当前记录，部分备份将合并到现有记录。",
      invalid: "无法读取这个备份。请选择 Life Ledger 导出的 JSON 文件。", tooLarge: "备份文件过大，无法安全导入。", confirmFull: "这会用备份替换当前记录。是否继续？", confirmPartial: "这会把备份内容合并到当前记录。是否继续？",
      cloudWarning: "恢复后的内容也会同步到你的云端空间。",
      sampleDropsLedger: "这个备份里没有记账记录：本设备上的记账会被删除，包括你自己添加的条目。如要保留，请取消并先导出备份。",
      sampleDropsPlanning: "这个备份里没有长期计划：本设备上的长期计划会被删除，包括你自己添加的内容。如要保留，请取消并先导出备份。",
      sampleDropsBoth: "这个备份里没有记账记录和长期计划：本设备上的这两部分会被删除，包括你自己添加的内容。如要保留，请取消并先导出备份。",
      mediaTitle: "包含照片", mediaHelp: "按月份生成一个可迁移的照片备份文件。", mediaOnlyMonth: "照片备份仅支持指定月份。", monthInvalid: "请按 2026-03 这样的格式填写月份。", mediaExporting: "正在整理照片备份……", mediaRestoring: "正在恢复照片……", mediaDayFull: "其余内容已恢复；有 {n} 张照片没有恢复，因为那一天已经有 3 张照片。", mediaInvalid: "无法读取这个照片备份。请选择 Life Ledger 导出的 .llmedia 文件。", diskFull: "磁盘空间不足，没有保存。", deviceFull: "本机空间不足，记录没有改动。",
      mediaBroken: "这个照片备份读不出来，或在你确认之后变过。记录没有改动。请重新选择文件。", mediaKept: "已经存进去的图片会保留，再试一次不会重复。", photosEmpty: "有 {n} 张照片在这台设备上已经没有内容，带不上。日期：{days}。如果要替换旧备份，里面可能还有它们。仍要导出其余内容吗？",
      summary: "{scope} · {habits} 个习惯 · {days} 天记录 · 导出于 {date}", scopeAll: "完整备份", scopePartial: "部分备份", legacy: "早期版本备份",
      conflictTitle: "同步冲突后已保留本机副本", conflictHelp: "同步冲突后保留了这台设备的副本；决定是否恢复前请先下载。", conflictDownload: "下载保留副本", conflictDismiss: "移除保留副本",
      conflictDismissConfirm: "移除后无法再从这里下载这份副本，当前记录不会改动。是否继续？", conflictDownloaded: "冲突副本已下载，记录仍保留在导入与导出里，直到你主动移除。",
    },
    defaultHabits: {
      wake: "早起",
      move: "每日基础运动量",
      protein: "蛋白质摄入",
      strength: "力量训练",
      exercise: "运动",
      reading: "阅读",
      sleep2330: "23:30 前睡",
      hydration: "饮水",
      meditation: "冥想",
      deepwork: "深度工作",
      language: "语言学习",
    },
    units: { "分钟": "分钟", "克": "克", min: "分钟", L: "升", "05:00–06:00": "05:00–06:00" },
    weekdayNames: ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"],
    dateChip: "{year}年{month}月{day}日 · {weekday}",

"modules": {
      editLayout: "编辑卡片",
      doneEditing: "完成",
      resetLayout: "重置布局",
      resetConfirm: "确定重置模块布局吗？",
      summary: "今日概览",
      habits: "习惯打卡",
      calendar: "月历概览",
      focus: "专注计时",
      photos: "照片记忆",
      reflection: "每日复盘",
      context: "7日节律",
      completed: "本周日程",
      insights: "本周洞察",
      goals: "本周目标",
      review: "深度复盘",
      names: {
        summary: "今日概览",
        mood: "心情", heatmap: "习惯热力图", wall: "照片墙", weather: "天气",
        habits: "习惯打卡",
        calendar: "月历概览",
        focus: "专注计时",
        photos: "照片记忆",
        reflection: "每日复盘",
        context: "7日节律", dayplan: "每日日程",
        completed: "本周日程",
        insights: "本周洞察",
        goals: "本周目标",
        review: "深度复盘",
      },
      startFocus: "开始专注",
      startFocusShort: "开始",
      undo: "撤销",
      undoAria: "撤销布局更改",
      undoTitle: "撤销布局（⌘Z）",
      sizeSmall: "小",
      sizeMedium: "中",
      sizeLarge: "大号 · 横向",
      sizeSquare: "大号 · 方形",
      sizeSelector: "卡片尺寸",
      sizeAria: "设置尺寸为 {size}",
      dragAria: "拖动移动 {name}",
      dragHint: "拖动或按方向键移动卡片",
      cancel: "取消",
      actionShow: "显示",
      actionHide: "隐藏",
      show: "显示 {name}",
      hide: "隐藏 {name}",
      timerSettings: "计时设置",
      timerShort: "计时",
      writeReview: "写复盘",
      collapse: "收起模块",
      expand: "展开模块",
      editHint: "拖动把手或按 Alt+上下箭头 调整顺序",
      up: "上移",
      down: "下移",
      movedDelta: "已向{direction}移动{step}位，当前第{pos}位（共{total}个）",
      moved: "已移至第{pos}位（共{total}个）",
      dragHandle: "{name} 拖拽手柄",
      dragHint: "按 Alt+上下箭头 或拖动调整顺序",
      moveUp: "上移模块",
      moveDown: "下移模块",
      show: "显示模块",
      hide: "隐藏模块",
      actionShow: "显示",
      actionHide: "隐藏",
      hidden: "已隐藏 {name}",
      visible: "已显示 {name}",
      hintTitle: "自定义你的看板",
      hintDesc: "拖动把手或使用 Alt+上下方向键调整模块顺序。点击右侧完成保存。",
      dismissHint: "知道了",
      editEnabled: "已进入模块编辑模式",
      editDisabled: "已退出模块编辑模式",
    }
,
"submit": {
      saved: "已保存",
      exported: "已导出",
      saving: "保存中",
      exporting: "导出中",
      error: "未能完成，请重试",
    }
,
"create": {
      label: "新建",
      habit: "新习惯",
      journal: "日志条目",
      weeklyGoal: "添加本周目标",
      focus: "开始专注",
    }
,
"settings": {
      title: "设置",
      general: "通用",
      data: "数据",
      cloud: "云端与同步",
      calendar: "日历",
      habits: "习惯",
      workspaceSwitch: "切换工作区",
      inspector: "检查器",
      motion: "动效",
      motionFull: "完整",
      motionReduced: "减少",
      motionOff: "关闭",
      saved: "已保存",
    }
,
"today": {
      summary: "{done} / {total} 项完成",
      completed: "已完成（{count}）",
      streak: "{count} 天连续",
      last7: "最近 7 天",
      notScheduled: "未排程",
      notToday: "非今日计分",
      noHabits: "今天没有需要完成的习惯",
      noSearch: "没有匹配的习惯",
      noSearchHelp: "换一个词，或清空搜索。",
      futureLocked: "未来的日子还不能勾选",
      morning: "早上好",
      evening: "晚上好",
      doneKicker: "今天完成了",
      allDone: "今天的习惯都完成了",
      allDoneHelp: "可以回顾今天，或为自己留一点空白。",
      open: "待完成",
      scheduled: "已排程",
      reflect: "回顾今天",
      tomorrow: "明天",
      tomorrowCount: "明天有 {count} 项",
      reflectionLabel: "回顾",
      habits: "习惯",
      reflection: "回顾",
      noReflection: "还没有回顾",
      showAllHabits: "查看全部 {count} 项",
      contextConsistency: "近 7 日完成率",
      eventsCount: "{count} 个日程",
      sidebarMore: "还有 {count} 项",
    }
,
"widgets": {
      a11y: {
        summary: "{date}：完成 {done}/{total}",
        habits: "已完成 {completed}，待完成 {open}",
      },
    }
,
"widget": {
      title: "桌面小组件",
      desc: "在 Mac 桌面上查看今日习惯与完成度，并可直接勾选完成——无需打开应用。小组件不会显示日记、心情原因等私密内容。添加方法：右键点击桌面，选择“编辑小组件”，搜索“Life Ledger”。",
      connected: "已连接 · 上次同步 {time}",
      idle: "尚未同步",
      error: "同步失败，将自动重试",
      justNow: "刚刚",
      minutesAgo: "{minutes} 分钟前",
    }
,
"desktop": { statusLocal: "本地 Mac", statusCloud: "已连接云端" }
},
  en: {
    locale: "en",
    title: "Life Ledger · Deep Review",
    metaDescription: "A private habit and deep-review system that grows with you.",
    brand: "Life Ledger",
    brandSmall: "DEEP REVIEW",
    nav: { today: "Today", week: "Week", timeline: "Timeline", insights: "Insights", review: "Review", ledger: "Money", habits: "Habits" ,
"longrange": "Horizon"
},
    sidebarQuote: { text: "Well done is\nbetter than well said.", source: "Benjamin Franklin, Poor Richard's Almanack" },
    profileName: "Personal Ledger",
    exportTitle: "Import & export",
    pwa: { install: "Install app", ready: "Ready to install", manual: "Use your browser menu and choose Add to Home Screen or Install app.", installed: "Life Ledger installed" },
    theme: { label: "Appearance", system: "Follow system", light: "Light mode", dark: "Dark mode" },
    toolbar: { open: "Show tools", close: "Hide tools", short: "Tools" },
    yearSuffix: "",
    monthSuffix: "",
    todayButton: "Today",
    save: {
      localPreview: "Saved on this device",
      connecting: "Connecting",
      syncing: "Syncing",
      cloudSaved: "Saved to cloud",
      networkRetry: "Network issue · retrying",
      cloudTooLarge: "Cloud storage full · sync paused, needs maintenance",
      conflictStorageFailed: "Could not save conflict copy · sync paused",
      localFailed: "Could not save on this device · recent changes may be lost",
      conflictPendingResolution: "Conflict copy saved · waiting to pull the newer cloud copy",
      authExpired: "Cloud sync needs sign-in · click to continue",
      profileCloud: "Cloud sync",
      profileCloudBase: "CloudBase sync",
      profileSyncing: "Connecting to cloud",
      profileAuth: "Cloud sync is not connected",
      profilePending: "Cloud pending",
      profileLocal: "Local storage · exportable",
      authTitle: "Click to sign in or configure Cloudflare Access",
    },
    cloudbase: {
      account: "Cloud sync account", kicker: "PRIVATE SYNC", title: "Connect Tencent CloudBase", intro: "Sign in with an email code. You stay signed in while the session remains valid, and data is written only to your own CloudBase environment.",
      email: "Email", code: "Verification code", codePlaceholder: "6-digit code", send: "Send code", sending: "Sending…", sent: "Code sent. Check your email.",
      note: "The deployer must enable Email verification → Built-in email service once in the CloudBase console. This setup is free.", later: "Later", confirm: "Sign in and sync", signingIn: "Signing in…", connected: "Connected to CloudBase.", signOut: "Sign out", signedOut: "Cloud sync signed out.", close: "Close CloudBase sign-in", error: "CloudBase could not connect. Check the email code and deployment setup.",
    },
    viewTitles: {
      today: "Today",
      week: "Week",
      timeline: "Timeline",
      review: "Monthly Review",
      habits: "Habits",
      ledger: "Money",

"longrange": "Horizon", "insights": "Insights"
},
    hero: {
      quote: "The secret of getting ahead\nis getting started.",
      source: "Mark Twain",
      progress: "Completed today",
      selectedProgress: "Completed that day",
      progressText: "{done} / {total} done",
    },
    mood: {
      kicker: "MOOD",
      title: "How do you feel today?",
      selectedTitle: "How did this day feel?",
      values: { 低落: "Low", 平静: "Calm", 很好: "Good" },
      note: "The mind is everything. What you think you become.",
      source: "Attributed to the Buddha",
      moodSpendReview: "See mood vs spending in Review →",
    },
    moodReason: { kicker: "MOOD NOTE", title: "What made today feel {mood}?", help: "This is completely optional. One sentence can make this day easier to understand when you look back.", label: "What shaped this feeling today?", placeholder: "For example: I finally finished something I had postponed…", skip: "Not now", save: "Save reason", close: "Close mood reason", summary: "Reason · {reason}" },
    timeline: { kicker: "MEMORY LINE", title: "Timeline", description: "Follow your moods and photos back through the days you lived.", previous: "Previous month", next: "Next month", loading: "Gathering this month’s memories…", summary: "{days} recorded days · {photos} photos", summaryOnePhoto: "{days} recorded days · 1 photo", emptyTitle: "No memories here yet", emptyHelp: "Moods, reasons, and photos will appear here as the month unfolds.", noMood: "Daily memory" ,
"habitsHeading": "Habits completed"
,
"noNote": "No note for this day."
,
"selectDay": "Select a day to view details"
,
"habitsCompleted": "{done} of {total} habits"
},
    sidebarLongTerm: { title: "Long-term list", open: "View all long-term items", empty: "No active long-term items yet." },
    todayGoals: {
      kicker: "CALENDAR", title: "Daily Calendar", desc: "Calendar events for the selected day.", previous: "Previous day", next: "Next day",
    },
    dayPlan: {
      schedule: "Schedule", open: "Open day", close: "Close full day", events: "{count} events", noEvents: "No one-off events for this day.", routinesHidden: "{count} routines hidden", routinesShown: "Hide routines", routine: "Routine", allDay: "All day", preview: "Preview of the connected calendar experience",
    },
    calendarSync: {
      kicker: "CALENDAR CONNECTION", title: "Google Calendar", trigger: "Connect calendar", connectedTrigger: "Calendar connected", intro: "Read-only access. Life Ledger only keeps the event title and time needed for your review.",
      connectTitle: "Bring your real schedule into each day.", connectHelp: "Choose the calendars you want to read. Life Ledger never edits or deletes Google Calendar events.", connect: "Connect Google Calendar", connecting: "Opening Google…",
      connected: "{count} Google accounts connected", lastSync: "Last updated: {time}", neverSynced: "No events loaded yet", refresh: "Refresh", refreshing: "Reading events…", choose: "Calendars to include", addAccount: "＋ Add another Google account", accountCalendars: "Calendars from this account", accountLimit: "You can connect up to two Google accounts", scopeMissing: "Reading events was not allowed. Connect again and allow every permission", revokeFailed: "Disconnected here; Google could not revoke the access. Remove it under third-party access in your Google account", disconnectAccount: "Disconnect this account", accountNeedsReconnect: "This account needs to reconnect",
      hideRecurring: "Collapse recurring routines", hideRecurringHelp: "Routine events remain available without taking over the day.", save: "Save selection", saving: "Saving…", close: "Close", disconnect: "Disconnect", disconnectConfirm: "Disconnecting removes cached calendar details from Life Ledger. Your Google Calendar will not be changed.",
      saved: "Calendar selection saved", disconnected: "Google Calendar disconnected", stale: "Google is unavailable, so the latest cached schedule is shown.", error: "Calendar could not be read. Please try again.", authExpired: "Google access expired. Please reconnect.", noCalendars: "No readable calendars were found.", calendarEvents: "Calendar events",
    },
    journal: { kicker: "JOURNAL & EVENTS", title: "Daily Reflection", desc: "Capture what happened, what moved, and what matters.", placeholder: "What happened today? What moved forward? What is worth remembering?", futureLocked: "Reflection opens when this day arrives.", autosaved: "● autosaved", tabReflection: "Reflection", tabFocus: "Focus", switchAria: "Switch between daily reflection and focus timer", showReflection: "Show daily reflection", showFocus: "Show focus timer" },
    tomorrowGoals: {
      kicker: "TOMORROW'S PLAN", title: "Tomorrow's Goals", desc: "Give tomorrow a clear and gentle starting point.", placeholder: "Add something for tomorrow…", addLabel: "Add tomorrow's goal",
      empty: "Nothing planned for tomorrow yet.<br />Give it one meaningful starting point.", added: "Added to tomorrow's goals",
    },
    reminder: {
      kicker: "DAILY RHYTHM", title: "Daily review reminder", enable: "Remind me every day", enableHelp: "A quiet prompt to close the day with intention.", time: "Reminder time",
      off: "Notifications are not enabled", offHelp: "Permission will only be requested after you save.", ready: "Reminder is enabled", readyHelp: "While the app is open, it will check for your {time} reminder.",
      denied: "Notifications are blocked", deniedHelp: "Allow notifications for Life Ledger in your browser or system settings.", unsupported: "Notifications are not supported", unsupportedHelp: "You can keep using reviews, but this browser cannot send system notifications.",
      caveat: "Local preview can remind you while the app is open. Reliable reminders after the app is closed require the installed PWA and a cloud push service.", test: "Send test", cancel: "Cancel", save: "Save reminder", saved: "Reminder settings saved",
      body: "Take a few minutes to complete today's habits, mood, and reflection.", testBody: "Notifications are working. Come back tonight and review the path you made.", close: "Close daily reminder settings", short: "Reminder", cardOn: "On · {time}", cardOff: "Not enabled",
    },
    focus: {
      kicker: "FOCUS", overviewTitle: "Focus Time", overviewHint: "Choose one thing. Give it your full attention.", open: "Start focus", openActive: "View timer", settings: "Settings", presetSummary: "{focus} min focus · {break} min break", readyShort: "Ready",
      todayMinutes: "min today", sessions: "sessions", weekMinutes: "min this week", weekChart: "Focus time this week", dialogKicker: "FOCUS TIMER", dialogTitle: "Make this time count.",
      phaseFocus: "Focus", phaseBreak: "Break", ready: "Ready when you are", chooseGoal: "Choose a daily goal", goalLabel: "Focus on", customLabel: "Default focus topic", customPlaceholder: "e.g. Data analysis, writing…",
      custom: "Custom", focusMinutes: "Focus minutes", breakMinutes: "Break minutes", sound: "Sound", notify: "Notification", wakeLock: "Keep screen awake", start: "Start focus", pause: "Pause", resume: "Resume", startBreak: "Start break", finish: "Finish now", interrupt: "End session", skipBreak: "Skip break", close: "Close focus timer",
      caveat: "The timer stays accurate in the background. Focused minutes become part of your review.", goalAction: "Focus on this goal", untitled: "Open focus", completed: "Focus complete", interrupted: "Focus time recorded", breakReady: "Focus complete. Take a quiet break.", breakDone: "Break complete. You are ready again.", notificationBody: "{label} · {minutes} focused minutes", confirmEnd: "End this focus now? The time you invested will still be recorded.", todaySummary: "{minutes} min focused today", reviewKicker: "FOCUS REVIEW", reviewTitle: "Focused time", reviewScope: "Choose focus review period", scopeWeek: "Week", scopeMonth: "Month", reviewWeek: "Choose week", reviewMonth: "Choose month", reviewUnit: "min", reviewChart: "Focused minutes by day", noFocus: "No focused time recorded in this period.", moreThanPrevious: "{minutes} min more than the previous week", lessThanPrevious: "{minutes} min less than the previous week", sameAsPrevious: "Same as the previous week", moreThanPreviousMonth: "{minutes} min more than last month", lessThanPreviousMonth: "{minutes} min less than last month", sameAsPreviousMonth: "Same as last month", monthTotal: "{month} · {minutes} min total", monthActivity: "{days} focused days · {average} min daily average",
    },
    foundations: { kicker: "FOUNDATIONS", title: "Daily Foundations", selectedTitle: "Foundations for This Day", adjust: "Adjust goals", periodNote: "Period target · excluded from daily score", carousel: "Today's habit groups", previousPage: "Previous habit group", nextPage: "Next habit group", page: "Group {page} of {total}", habitSpendReview: "See spending links in Review →" },
    calendar: {
      kicker: "MONTH IN VIEW",
      title: "{monthName} {year}",
      desc: "Open any day to check habits or leave a short note.",
      prev: "Previous month",
      next: "Next month",
      weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      monthCompletion: "month completion",
      viewMode: "Calendar display",
      viewMood: "Mood",
      viewHeatmap: "Heatmap",
      moodLow: "Low",
      moodCalm: "Calm",
      moodGood: "Good",
      heatNone: "None",
      heatLow: "A little",
      heatMedium: "More than half",
      heatHigh: "Nearly complete",
      complete: "All done",
      partial: "Partial",
      empty: "No record",
      dayTitle: "{monthName} {day}",
      dayPercent: "{month}/{day} · {percent}%",

"monthInView": "Month in view"
,
"nextMonth": "Next month"
,
"prevMonth": "Previous month"
,
"todayButton": "Today"
},
    week: {
      kicker: "THIS WEEK",
      title: "Weekly Plan",
      source: "Mahatma Gandhi",
      previous: "Previous week",
      next: "Next week",
      currentTitle: "Editing this week",
      returnCurrent: "Return to this week",
      relativeCurrent: "This week",
      relativeNext: "Next week",
      relativePrevious: "Last week",
      relativeFuture: "In {n} weeks",
      relativePast: "{n} weeks ago",
      range: "{range}",
      rangeDate: "{month1} {d1} — {month2} {d2}, {year}",
      checklist: "CHECKLIST",
      goalsTitle: "Weekly Goals",
      goalPlaceholder: "Add a must-finish task for these dates…",
      emptyGoals: "No must-finish tasks for this week yet.<br />Put one important thing here.",
      imageCaption: "THE DISCIPLINE OF A WEEK",
      outputKicker: "WEEKLY OUTPUT",
      outputTitle: "Weekly Output & Reflections",
      outputQuote: "Lost time is never found again.",
      autosave: "● autosaved",
      weekNumber: "{range}",
      outputPlaceholder: "What did I produce this week?\n\nA finished piece, a project moved forward, a meaningful conversation, or one thought I finally understood…",
      outputEmpty: "Not started",
      outputStatus: "{count} chars · editing",
      savedToWeek: "Text is saved to the selected week",
      added: "Added to weekly goals",

"openDay": "Open Today"
,
"agendaLabel": "Week agenda"
,
"noEntry": "No entry"
,
"focusTime": "Focus Time"
,
"streak": "Active Streak"
,
"bestDay": "Best Day"
,
"completionRate": "Completion Rate"
,
"spending": "Week spending"
,
"openMoney": "Open Money for this week’s month"
,
"spendingSamePeriod": "About the same as last week (same days)"
,
"spendingMorePeriod": "+{pct}% vs same days last week"
,
"spendingMorePeriodAmount": "+{amount} vs same days last week"
,
"spendingLessPeriod": "−{pct}% vs same days last week"
,
"spendingNewPeriod": "New spend vs same days last week"
,
"journalDaysOne": "1 day with journal or events"
,
"journalDaysMany": "{n} days with journal or events"
,
"journalSamePeriod": "Same as same days last week"
,
"journalMorePeriod": "+{n} days vs same days last week"
,
"journalLessPeriod": "−{n} days vs same days last week"
,
"completionSamePeriod": "Same as same days last week"
,
"completionMorePeriod": "+{n} pp vs same days last week"
,
"completionLessPeriod": "−{n} pp vs same days last week"
,
"habitsProgress": "{done}/{total} habits"
,
"goalsTitleProgress": "Weekly goals · {done} of {total}"
},
    longTerm: {
      tabWeek: "This week", tabLong: "Longer term", kicker: "HORIZON", title: "Long-term goals", description: "Keep the direction visible without forcing it into this week.", activeCount: "{count} active", empty: "No long-term goals yet.<br />Add one direction worth carrying forward.", add: "Add a long-term goal", dialogKicker: "LONG-TERM GOAL", addTitle: "Add direction", editTitle: "Edit long-term goal", name: "Goal", next: "Next step", review: "Review date", status: "Status", active: "Active", paused: "Paused", completed: "Completed", noNext: "No next step yet", noReview: "No review date", reviewOn: "Review {date}", delete: "Delete", cancel: "Cancel", save: "Save", added: "Long-term goal added", updated: "Long-term goal updated", removed: "Long-term goal deleted",
    },
    review: {
      kicker: "MONTHLY REVIEW",
      title: "{monthName} {year}",
      quote: "Life can only be understood backwards; but it must be lived forwards.",
      source: "Søren Kierkegaard, Journals",
      generate: "Start guided review",
      rhythm: "Daily rhythm",
      byDate: "by date",
      periodTargets: "Period targets",
      byPeriod: "weekly / monthly",
      reflection: "General Reflection",
      placeholder: "What changed this month? What deserves to continue, and what should change next month?",
      archive: "Weeks in this month",
      selectWeek: "Select review week",
      tasks: "Goal status",
      output: "Weekly output",
      weekLabel: "Week {week}",
      noWeekGoals: "No goals were set for this week.",
      noWeekOutput: "No output has been written for this week.",
      noPeriodic: "No weekly or monthly targets yet.",
      totalDays: "{days} days this month",
      times: "times",
      monthlyRow: "{monthName}",
      generated: "Guided outline generated",
      weeksTitle: "Weekly Notes",
      goalsTitle: "Weekly Goals",
      notesTitle: "Output & Reflection",
      targetLabel: "Target",
      countView: "Count",
      rateView: "Rate",
      addTarget: "＋ Add target",
      totalChecks: "This month",
      periodsMet: "Periods met",
      bestPeriod: "Best period",
      noPeriodicHelp: "Add a weekly or monthly target to see its trend here.",
      chartCount: "Completions",
      chartRate: "Target completion",
      chartMetric: "Chart metric",
      analyticsTitle: "Habit comparison",
      analyticsKicker: "METRIC TRENDS",
      selectMetrics: "Choose up to 2",
      lineView: "Line",
      barView: "Bars",
      addMetric: "＋ Add metric",
      monthlyAverage: "Monthly average",
      totalCheckins: "Check-ins",
      weeklyAdherence: "Weekly adherence",
      chartType: "Chart type",
      weekSelectLabel: "Choose week",
      periodSummary: "{met}/{periods} periods met",
      noDataYet: "There is no comparable data for this month yet.",
      draft: {
        title: "# {monthName} {year} Review",
        foundations: "## Foundations",
        line: "- {habit}: completed {count} times, monthly coverage {rate}%.",
        status: "## State & Events",
        mood: "The most recorded mood this month was “{mood}” ({days} days). You left {notes} journal/event notes.",
        noNotes: "- No written notes yet this month.",
        understanding: "## My Understanding\nWhat should I keep? Which goals need to evolve?",
        next: "## One key change for next month",
      },

"focusByTopic": "Focus by topic"
,
"trendTitle": "Daily completion"
,
"trendEmpty": "No trend data yet"
,
"focusMonth": "{minutes} min focused this month"
,
"habitColRate": "Rate"
,
"autosaved": "Autosaved"
,
"narrativeTitle": "Monthly reflection"
,
"systemLanguage": "System default"
,
"datePopoverToday": "Today"
,
"datePopoverLabel": "Choose date"
,
"trendSummary": "{start} to {end}, {completed}/{eligible} complete."
,
"insufficient": "This window has no eligible completions yet."
,
"focusWindow": "{minutes} focused minutes in this window"
,
"valuesSummary": "Values"
,
"heatmapTitle": "Consistency"
,
"habitCompare": "By habit"
,
"weekdayTitle": "Weekday pattern"
,
"bestStreakLabel": "Best streak"
,
"streakLabel": "Current streak"
,
"samePrevious": "Same as the previous window"
,
"vsPreviousDown": "{delta} vs previous"
,
"vsPreviousUp": "+{delta} vs previous"
,
"viewTable": "Table"
,
"viewHabits": "Habits"
,
"viewCalendar": "Calendar"
,
"viewTrend": "Trend"
,
"perDay": "{count} per day"
,
"forPeriod": "For this window"
,
"rangeTo": "to"
,
"rateLabel": "Completion"
,
"windowAria": "Statistics window"
,
"window90": "90 days"
,
"window30": "30 days"
,
"window7": "7 days"
,
"timePlural": "times"
,
"timeSingular": "time"
,
"insightDeltaDown": "{delta} pts"
,
"insightDeltaUp": "+{delta} pts"
,
"insightDelta": "{delta} vs previous month"
,
"insightFocus": "focused time"
,
"insightBest": "best habit"
,
"insightAvg": "average completion"
,
"insightsEmpty": "Not enough data yet for a summary."
,
"detailedSummary": "Detailed metrics"
,
"spendingSameMonth": "About the same vs last month (same days)"
,
"spendingMoreMonth": "+{pct}% vs same days last month"
,
"spendingMoreMonthAmount": "+{amount} vs same days last month"
,
"spendingLessMonth": "−{pct}% vs same days last month"
,
"spendingNewMonth": "New spending vs same days last month"
},
    habits: {
      kicker: "HABIT SYSTEM",
      title: "Excellence is an art won by training and habituation.",
      source: "Will Durant, The Story of Philosophy",
      desc: "Changing a goal creates a new version from the effective date; older records keep their original standard.",
      add: "＋ Add habit",
      summary: "{count} active habits",
      versions: "{count} versions",
      currentStandard: "current standard",
      inDaily: "in daily score",
      periodOnly: "period only",
      active: "Active",
      inactive: "Inactive",
      editLabel: "Edit {habit}",
      reorder: "Drag to reorder {habit}",
      moveUp: "Move {habit} up",
      moveDown: "Move {habit} down",
      moved: "Habit order saved",
      daily: "Daily",
      weekly: "{target}× / week",
      monthly: "{target}× / month",
      deleteConfirm: "Delete “{habit}”? Related historical check-ins will also be removed.",
      updated: "Goal version updated",
      added: "New habit added",
      deleted: "Deleted “{habit}”",

"colActive": "Active"
,
"colTarget": "Target"
,
"colSchedule": "Schedule"
,
"colName": "Name"
,
"weeklyHint": "weekly"
,
"resumed": "{habit} active"
,
"paused": "{habit} paused"
,
"emptyHelp": "Start with one small, steady action."
,
"emptyTitle": "No habits yet"
,
"summaryAll": "{count} habits · {active} active"
},
    drawer: {
      close: "Close",
      goalTitle: "Habit check-ins",
      moodTitle: "Mood",
      noteTitle: "Journal & events",
      markdown: "Markdown",
      notePlaceholder: "What happened today? What moved forward? What is worth remembering?",
      saveIdle: "Changes autosave",
      saved: "Autosaved",
      complete: "Done",
      completeToast: "Today's record is saved",
      periodWeekly: "Counts toward weekly target only",
      periodMonthly: "Counts toward monthly target only",
      markComplete: "Mark complete",
      undoComplete: "Undo completion",
      futureLocked: "Future dates are for planning only. Habits, mood and reflection open on the day.",
      memoryEdit: "Photos & reason",
      photoCount: "{count} photos",

"photos": "Photo memories"
},
    dialog: {
      kicker: "HABIT",
      addTitle: "Add habit",
      editTitle: "Adjust · {habit}",
      close: "Cancel and close",
      name: "Habit name",
      namePlaceholder: "e.g. Reading",
      note: "Note (optional)",
      notePlaceholder: "What does this habit mean in practice?",
      trackingMode: "Tracking style",
      trackingCheck: "Simple check-in",
      trackingCheckHelp: "Done or not done, with no number required.",
      trackingMeasured: "Measured target",
      trackingMeasuredHelp: "Show a target value and unit.",
      icon: "Icon",
      color: "Accent color",
      colors: { sage: "Sage", amber: "Amber", coral: "Coral", blue: "Blue grey", violet: "Violet", cyan: "Sky blue" },
      target: "Target",
      unit: "Unit",
      frequency: "Frequency",
      schedule: "Specific time (optional)",
      periodTarget: "Target count per period",
      dailyScore: "Count toward daily score",
      dailyScoreHelp: "If off, it can still be checked daily but only affects weekly or monthly targets.",
      effectiveDate: "Effective date",
      hint: "Changes apply from the selected date.",
      preview: "Live preview",
      previewName: "New habit",
      delete: "Delete habit",
      cancel: "Cancel",
      save: "Save",
    },
    toast: {
      saved: "Saved",
      habitOn: "One promise kept",
      habitOff: "Check-in removed",
      mood: "Mood recorded",
      moodReason: "Mood reason saved",
      exported: "Backup exported",
      restored: "Backup restored",
      restoreUndone: "Last restore undone",
    },
    celebration: "Every goal counted for today is complete.",
    export: { title: "Import & export", all: "All history", allHelp: "All habits, moods, notes, goals and reviews", month: "One month", monthHelp: "Export one calendar month", week: "One week", weekHelp: "Choose any date in that week", day: "One day", dayHelp: "Export that day only", cancel: "Done", confirm: "Export backup" },
    backup: {
      kicker: "YOUR DATA", short: "Data", tabsAria: "Choose import or export", tabExport: "Export", tabImport: "Import", introTitle: "Your records stay on this device", introHelp: "Export a complete backup occasionally, then restore it after changing devices or browsers.",
      exportTitle: "Export a backup", exportHelp: "The JSON file is saved only where you choose.", restoreTitle: "Restore from a backup", restoreHelp: "Supports current backups and earlier Life Ledger JSON exports.",
      chooseTitle: "Choose backup file", chooseHelp: "It is checked on this device and never uploaded.", reselect: "Choose another", restore: "Restore this backup", undo: "Undo last restore",
      safety: "A safety copy stays on this device before restoration. Complete backups replace current records; partial backups merge with them.",
      invalid: "This backup could not be read. Choose a JSON file exported by Life Ledger.", tooLarge: "This backup is too large to import safely.", confirmFull: "This will replace the records currently on this device. Continue?", confirmPartial: "This will merge the backup into the records on this device. Continue?",
      cloudWarning: "The restored records will also sync to your cloud space.",
      sampleDropsLedger: "This file has no Money records. The ones on this device will be removed, including entries you added yourself. To keep them, cancel and export a backup first.",
      sampleDropsPlanning: "This file has no Horizon plans. The ones on this device will be removed, including what you added yourself. To keep them, cancel and export a backup first.",
      sampleDropsBoth: "This file has no Money records and no Horizon plans. Both will be removed from this device, including what you added yourself. To keep them, cancel and export a backup first.",
      mediaTitle: "Include photos", mediaHelp: "Create one portable photo backup for the selected month.", mediaOnlyMonth: "Photo backups are available for one selected month at a time.", monthInvalid: "Enter the month like 2026-03.", mediaExporting: "Preparing photo backup…", mediaRestoring: "Restoring photos…", mediaDayFull: "Everything else was restored; {n} photo(s) were left out because that day already has three photos.", mediaInvalid: "This photo backup could not be read. Choose a .llmedia file exported by Life Ledger.", diskFull: "The disk is full. Nothing was saved.", deviceFull: "This device is out of space. Your records were not changed.",
      mediaBroken: "This photo backup could not be read, or it changed after you confirmed. Your records are unchanged. Choose the file again.", mediaKept: "Pictures already stored stay; trying again adds none twice.", photosEmpty: "{n} photo(s) no longer have any content on this device and cannot be included. Date: {days}. An older backup that you replace may still hold them. Export everything else?",
      summary: "{scope} · {habits} habits · {days} recorded days · exported {date}", scopeAll: "Complete backup", scopePartial: "Partial backup", legacy: "Earlier backup format",
      conflictTitle: "Device copy preserved after a sync conflict", conflictHelp: "A copy from this device was kept after a sync conflict. Download it before you decide whether to restore it.", conflictDownload: "Download preserved copy", conflictDismiss: "Dismiss saved copy",
      conflictDismissConfirm: "You will no longer be able to download this copy from here. Your current records will not change. Continue?", conflictDownloaded: "Conflict copy downloaded. It stays in Import & export until you dismiss it.",
    },
    defaultHabits: {
      wake: "Wake early",
      move: "Daily baseline movement",
      protein: "Protein intake",
      strength: "Strength training",
      exercise: "Exercise",
      reading: "Reading",
      sleep2330: "Sleep before 23:30",
      hydration: "Drink enough water",
      meditation: "Meditation",
      deepwork: "Deep work",
      language: "Language learning",
    },
    units: { "分钟": "min", "克": "g", min: " min", L: " L", "05:00–06:00": "05:00–06:00" },
    weekdayNames: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    dateChip: "{monthName} {day}, {year} · {weekday}",

"modules": {
      editLayout: "Edit cards",
      doneEditing: "Done",
      resetLayout: "Reset layout",
      resetConfirm: "Reset module layout for this view?",
      summary: "Summary",
      habits: "Daily Habits",
      calendar: "Month in View",
      focus: "Focus",
      photos: "Photos",
      reflection: "Reflection",
      context: "7-Day Rhythm",
      completed: "Completed Days",
      insights: "Weekly Insights",
      goals: "Weekly Goals",
      review: "Weekly Review",
      names: {
        summary: "Summary",
        mood: "Mood", heatmap: "Habit rhythm", wall: "Photo wall", weather: "Weather",
        habits: "Daily Habits",
        calendar: "Month in View",
        focus: "Focus",
        photos: "Photos",
        reflection: "Reflection",
        context: "7-Day Rhythm", dayplan: "Daily calendar",
        completed: "Completed Days",
        insights: "Weekly Insights",
        goals: "Weekly Goals",
        review: "Weekly Review",
      },
      startFocus: "Start focus",
      startFocusShort: "Start",
      undo: "Undo",
      undoAria: "Undo layout change",
      undoTitle: "Undo layout (⌘Z)",
      sizeSmall: "Small",
      sizeMedium: "Medium",
      sizeLarge: "Large · wide",
      sizeSquare: "Large square",
      sizeSelector: "Widget size",
      sizeAria: "Set size to {size}",
      dragAria: "Drag to move {name}",
      dragHint: "Drag or Arrow keys to move",
      cancel: "Cancel",
      actionShow: "Show",
      actionHide: "Hide",
      show: "Show {name}",
      hide: "Hide {name}",
      timerSettings: "Timer settings",
      timerShort: "Timer",
      writeReview: "Write review",
      collapse: "Collapse module",
      expand: "Expand module",
      editHint: "Drag handles or use Alt+Up/Down to reorder",
      up: "up",
      down: "down",
      movedDelta: "Moved {direction} by {step} to position {pos} of {total}",
      moved: "Moved to position {pos} of {total}",
      dragHandle: "{name} drag handle",
      dragHint: "Press Alt+Up/Down arrow or drag to reorder",
      moveUp: "Move module up",
      moveDown: "Move module down",
      show: "Show module",
      hide: "Hide module",
      actionShow: "Show",
      actionHide: "Hide",
      hidden: "Hidden {name}",
      visible: "Showing {name}",
      hintTitle: "Customise your board",
      hintDesc: "Drag handles or use Alt+Up/Down to reorder cards. Click Done when finished.",
      dismissHint: "Got it",
      editEnabled: "Layout edit mode enabled",
      editDisabled: "Layout edit mode finished",
    }
,
"submit": {
      saved: "Saved",
      exported: "Exported",
      saving: "Saving",
      exporting: "Exporting",
      error: "Could not finish. Try again.",
    }
,
"create": {
      label: "Create",
      habit: "New habit",
      journal: "Journal entry",
      weeklyGoal: "Add weekly goal",
      focus: "Start focus",
    }
,
"settings": {
      title: "Settings",
      general: "General",
      data: "Data",
      cloud: "Cloud & Sync",
      calendar: "Calendar",
      habits: "Habits",
      workspaceSwitch: "Switch workspace",
      inspector: "Inspector",
      motion: "Motion",
      motionFull: "Full",
      motionReduced: "Reduced",
      motionOff: "Off",
      saved: "Saved",
    }
,
"today": {
      summary: "{done} of {total} done",
      completed: "Completed ({count})",
      streak: "{count}-day streak",
      last7: "Last 7 days",
      notScheduled: "Not scheduled",
      notToday: "Not in today's score",
      noHabits: "No habits scheduled for today",
      noSearch: "No habits match this search",
      noSearchHelp: "Try another word, or clear the search.",
      futureLocked: "Future days cannot be checked yet",
      morning: "Good morning",
      evening: "Good evening",
      doneKicker: "Today is complete",
      allDone: "All of today's habits are done",
      allDoneHelp: "Reflect on the day or leave a little space.",
      open: "Open",
      scheduled: "Scheduled",
      reflect: "Reflect on today",
      tomorrow: "Tomorrow",
      tomorrowCount: "{count} habits tomorrow",
      reflectionLabel: "Reflection",
      habits: "Habits",
      reflection: "Reflection",
      noReflection: "No reflection yet",
      showAllHabits: "Show all {count}",
      contextConsistency: "7-day completion",
      eventsCount: "{count} events",
      sidebarMore: "+{count} more",
    }
,
"widgets": {
      a11y: {
        summary: "{date}: {done} of {total}",
        habits: "{completed} completed, {open} open",
      },
    }
,
"widget": {
      title: "Desktop widget",
      desc: "See today's habits and progress on your Mac desktop, and check one off directly — no need to open the app. The widget never shows journal notes or mood reasons. To add it: right-click your Desktop, choose “Edit Widgets”, and search for “Life Ledger”.",
      connected: "Connected · last synced {time}",
      idle: "Not synced yet",
      error: "Sync failed, retrying automatically",
      justNow: "just now",
      minutesAgo: "{minutes} min ago",
    }
,
"desktop": { statusLocal: "Local Mac", statusCloud: "Connected Cloud" }
},
  de: {
    locale: "de",
    title: "Life Ledger · Tiefe Reflexion",
    metaDescription: "Ein privates System für Gewohnheiten und tiefgehende Rückblicke, das mit dir wächst.",
    brand: "Life Ledger",
    brandSmall: "TIEFE REFLEXION",
    nav: { today: "Heute", week: "Woche", timeline: "Zeitleiste", insights: "Einblicke", review: "Rückblick", ledger: "Finanzen", habits: "Gewohnheiten" ,
"longrange": "Horizont"
},
    sidebarQuote: { text: "Auch aus Steinen,\ndie dir in den Weg gelegt werden,\nkannst du etwas Schönes bauen.", source: "Johann Wolfgang von Goethe" },
    profileName: "Persönliches Journal",
    exportTitle: "Import & Export",
    pwa: { install: "App installieren", ready: "Installationsbereit", manual: "Wähle im Browsermenü „Zum Home-Bildschirm“ oder „App installieren“.", installed: "Life Ledger wurde installiert" },
    theme: { label: "Darstellung", system: "Systemeinstellung", light: "Heller Modus", dark: "Dunkler Modus" },
    toolbar: { open: "Werkzeuge anzeigen", close: "Werkzeuge ausblenden", short: "Werkzeuge" },
    yearSuffix: "",
    monthSuffix: "",
    todayButton: "Heute",
    save: {
      localPreview: "Auf diesem Gerät gespeichert",
      connecting: "Verbinden",
      syncing: "Synchronisieren",
      cloudSaved: "In der Cloud gespeichert",
      networkRetry: "Netzwerkproblem · neuer Versuch",
      cloudTooLarge: "Cloud-Speicher voll · Sync pausiert, Wartung nötig",
      conflictStorageFailed: "Konfliktkopie konnte nicht gespeichert werden · Sync pausiert",
      localFailed: "Speichern auf diesem Gerät fehlgeschlagen · letzte Änderungen evtl. verloren",
      conflictPendingResolution: "Konfliktkopie gespeichert · neuere Cloud-Kopie wird abgerufen",
      authExpired: "Cloud-Sync benötigt Anmeldung · klicken",
      profileCloud: "Cloud-Sync",
      profileCloudBase: "CloudBase-Sync",
      profileSyncing: "Cloud wird verbunden",
      profileAuth: "Cloud-Sync ist nicht verbunden",
      profilePending: "Cloud wartet",
      profileLocal: "Lokal gespeichert · exportierbar",
      authTitle: "Anmelden oder Cloudflare Access einrichten",
    },
    cloudbase: {
      account: "Cloud-Sync-Konto", kicker: "PRIVATER SYNC", title: "Tencent CloudBase verbinden", intro: "Melde dich per E-Mail-Code an. Solange die Sitzung gültig ist, bleibt das Gerät angemeldet; Daten werden nur in deiner CloudBase-Umgebung gespeichert.",
      email: "E-Mail", code: "Bestätigungscode", codePlaceholder: "6-stelliger Code", send: "Code senden", sending: "Wird gesendet…", sent: "Code gesendet. Prüfe dein Postfach.",
      note: "Der Betreiber muss einmalig E-Mail-Bestätigung → integrierten Mailversand in CloudBase aktivieren. Diese Einrichtung ist kostenlos.", later: "Später", confirm: "Anmelden und synchronisieren", signingIn: "Anmeldung…", connected: "Mit CloudBase verbunden.", signOut: "Abmelden", signedOut: "Cloud-Sync abgemeldet.", close: "CloudBase-Anmeldung schließen", error: "CloudBase konnte nicht verbunden werden. Prüfe Code und Bereitstellung.",
    },
    viewTitles: {
      today: "Heute",
      week: "Woche",
      timeline: "Zeitleiste",
      review: "Monatsrückblick",
      habits: "Gewohnheiten",
      ledger: "Finanzen",

"longrange": "Horizont", "insights": "Einblicke"
},
    hero: {
      quote: "Es ist nicht genug zu wollen,\nman muss auch tun.",
      source: "Johann Wolfgang von Goethe, Wilhelm Meisters Wanderjahre",
      progress: "Heute erledigt",
      selectedProgress: "An diesem Tag erledigt",
      progressText: "{done} / {total} erledigt",
    },
    mood: {
      kicker: "STIMMUNG",
      title: "Wie fühlst du dich heute?",
      selectedTitle: "Wie hat sich dieser Tag angefühlt?",
      values: { 低落: "Schwer", 平静: "Ruhig", 很好: "Gut" },
      note: "Das Glück ist das einzige, das sich verdoppelt, wenn man es teilt.",
      source: "Albert Schweitzer",
      moodSpendReview: "Stimmung und Ausgaben im Rückblick →",
    },
    moodReason: { kicker: "STIMMUNGSNOTIZ", title: "Warum fühlte sich heute {mood} an?", help: "Das ist völlig freiwillig. Ein Satz kann helfen, diesen Tag später besser zu verstehen.", label: "Was hat dieses Gefühl heute geprägt?", placeholder: "Zum Beispiel: Ich habe endlich etwas lange Aufgeschobenes beendet…", skip: "Nicht jetzt", save: "Grund speichern", close: "Stimmungsgrund schließen", summary: "Grund · {reason}" },
    timeline: { kicker: "ERINNERUNGSLINIE", title: "Zeitleiste", description: "Folge deinen Stimmungen und Fotos zurück durch die gelebten Tage.", previous: "Vormonat", next: "Nächster Monat", loading: "Erinnerungen dieses Monats werden gesammelt …", summary: "{days} festgehaltene Tage · {photos} Fotos", summaryOnePhoto: "{days} festgehaltene Tage · 1 Foto", emptyTitle: "Noch keine Erinnerungen in diesem Monat", emptyHelp: "Stimmungen, Gründe und Fotos erscheinen hier im Lauf des Monats.", noMood: "Tageserinnerung" ,
"habitsHeading": "Erledigte Gewohnheiten"
,
"noNote": "Keine Notiz für diesen Tag."
,
"selectDay": "Wähle einen Tag für Details"
,
"habitsCompleted": "{done} von {total} Gewohnheiten"
},
    sidebarLongTerm: { title: "Langfristig", open: "Alle langfristigen Punkte anzeigen", empty: "Noch keine aktiven langfristigen Punkte." },
    todayGoals: {
      kicker: "KALENDER", title: "Tageskalender", desc: "Kalendertermine für den ausgewählten Tag.", previous: "Voriger Tag", next: "Nächster Tag",
    },
    dayPlan: {
      schedule: "Termine", open: "Tag öffnen", close: "Tagesansicht schließen", events: "{count} Termine", noEvents: "Keine einmaligen Termine an diesem Tag.", routinesHidden: "{count} Routinen ausgeblendet", routinesShown: "Routinen ausblenden", routine: "Routine", allDay: "Ganztägig", preview: "Vorschau der verbundenen Kalenderansicht",
    },
    calendarSync: {
      kicker: "KALENDERVERBINDUNG", title: "Google Kalender", trigger: "Kalender verbinden", connectedTrigger: "Kalender verbunden", intro: "Nur Lesezugriff. Life Ledger speichert nur Titel und Zeit, die für deine Rückschau nötig sind.",
      connectTitle: "Bringe deinen echten Tagesplan in jeden Tag.", connectHelp: "Wähle die Kalender, die du lesen möchtest. Life Ledger ändert oder löscht niemals Google-Kalendertermine.", connect: "Google Kalender verbinden", connecting: "Google wird geöffnet…",
      connected: "{count} Google-Konten verbunden", lastSync: "Zuletzt aktualisiert: {time}", neverSynced: "Noch keine Termine geladen", refresh: "Aktualisieren", refreshing: "Termine werden gelesen…", choose: "Einbezogene Kalender", addAccount: "＋ Weiteres Google-Konto hinzufügen", accountCalendars: "Kalender dieses Kontos", accountLimit: "Du kannst bis zu zwei Google-Konten verbinden", scopeMissing: "Das Lesen der Termine wurde nicht erlaubt. Verbinde erneut und erlaube alle Berechtigungen", revokeFailed: "Hier getrennt; Google konnte den Zugriff nicht widerrufen. Entferne ihn im Google-Konto unter Drittanbieter-Zugriff", disconnectAccount: "Dieses Konto trennen", accountNeedsReconnect: "Dieses Konto muss erneut verbunden werden",
      hideRecurring: "Wiederkehrende Routinen einklappen", hideRecurringHelp: "Routinen bleiben verfügbar, ohne den Tagesplan zu überladen.", save: "Auswahl speichern", saving: "Wird gespeichert…", close: "Schließen", disconnect: "Trennen", disconnectConfirm: "Beim Trennen werden zwischengespeicherte Kalenderdaten aus Life Ledger entfernt. Dein Google Kalender bleibt unverändert.",
      saved: "Kalenderauswahl gespeichert", disconnected: "Google Kalender getrennt", stale: "Google ist nicht erreichbar; der zuletzt geladene Tagesplan wird angezeigt.", error: "Der Kalender konnte nicht gelesen werden. Bitte versuche es erneut.", authExpired: "Der Google-Zugriff ist abgelaufen. Bitte erneut verbinden.", noCalendars: "Keine lesbaren Kalender gefunden.", calendarEvents: "Kalendertermine",
    },
    journal: { kicker: "TAGEBUCH & EREIGNISSE", title: "Tagesreflexion", desc: "Halte fest, was geschah, was voranging und was wichtig bleibt.", placeholder: "Was ist heute passiert? Was ging voran? Was ist erinnernswert?", futureLocked: "Die Reflexion öffnet sich, sobald dieser Tag erreicht ist.", autosaved: "● automatisch gespeichert", tabReflection: "Reflexion", tabFocus: "Fokus", switchAria: "Zwischen Tagesreflexion und Fokus-Timer wechseln", showReflection: "Tagesreflexion anzeigen", showFocus: "Fokus-Timer anzeigen" },
    tomorrowGoals: {
      kicker: "PLAN FÜR MORGEN", title: "Ziele für morgen", desc: "Gib dem morgigen Tag einen klaren und ruhigen Anfang.", placeholder: "Ein Ziel für morgen hinzufügen…", addLabel: "Ziel für morgen hinzufügen",
      empty: "Für morgen ist noch nichts geplant.<br />Setze einen sinnvollen Anfangspunkt.", added: "Zu den Zielen für morgen hinzugefügt",
    },
    reminder: {
      kicker: "TAGESRHYTHMUS", title: "Tägliche Reflexionserinnerung", enable: "Jeden Tag erinnern", enableHelp: "Ein ruhiger Hinweis, um den Tag bewusst abzuschließen.", time: "Uhrzeit",
      off: "Mitteilungen sind nicht aktiviert", offHelp: "Die Berechtigung wird erst beim Speichern angefragt.", ready: "Erinnerung ist aktiviert", readyHelp: "Solange die App geöffnet ist, prüft sie die Erinnerung um {time}.",
      denied: "Mitteilungen sind blockiert", deniedHelp: "Erlaube Life Ledger Mitteilungen in den Browser- oder Systemeinstellungen.", unsupported: "Mitteilungen werden nicht unterstützt", unsupportedHelp: "Reflexionen funktionieren weiterhin, aber dieser Browser kann keine Systemmitteilungen senden.",
      caveat: "Die lokale Vorschau erinnert nur bei geöffneter App. Zuverlässige Erinnerungen nach dem Schließen benötigen die installierte PWA und einen Cloud-Push-Dienst.", test: "Test senden", cancel: "Abbrechen", save: "Erinnerung speichern", saved: "Erinnerung gespeichert",
      body: "Nimm dir ein paar Minuten für Gewohnheiten, Stimmung und Tagesreflexion.", testBody: "Mitteilungen funktionieren. Kehre heute Abend zurück und betrachte deinen Weg.", close: "Einstellungen für tägliche Erinnerung schließen", short: "Erinnerung", cardOn: "Aktiv · {time}", cardOff: "Nicht aktiviert",
    },
    focus: {
      kicker: "FOKUS", overviewTitle: "Fokuszeit", overviewHint: "Wähle eine Sache und schenke ihr deine volle Aufmerksamkeit.", open: "Fokus starten", openActive: "Timer öffnen", settings: "Einstellungen", presetSummary: "{focus} Min. Fokus · {break} Min. Pause", readyShort: "Bereit",
      todayMinutes: "Min. heute", sessions: "Einheiten", weekMinutes: "Min. diese Woche", weekChart: "Fokuszeit dieser Woche", dialogKicker: "FOKUS-TIMER", dialogTitle: "Nutze diese Zeit für das Wesentliche.",
      phaseFocus: "Fokus", phaseBreak: "Pause", ready: "Bereit, wenn du es bist", chooseGoal: "Tagesziel wählen", goalLabel: "Fokus auf", customLabel: "Standard-Fokusthema", customPlaceholder: "z. B. Datenanalyse, Schreiben…",
      custom: "Eigene", focusMinutes: "Fokusminuten", breakMinutes: "Pausenminuten", sound: "Ton", notify: "Mitteilung", wakeLock: "Bildschirm aktiv halten", start: "Fokus starten", pause: "Pause", resume: "Fortsetzen", startBreak: "Pause starten", finish: "Jetzt abschließen", interrupt: "Einheit beenden", skipBreak: "Pause überspringen", close: "Fokus-Timer schließen",
      caveat: "Der Timer bleibt im Hintergrund zeitgenau. Fokusminuten fließen in deine Rückschau ein.", goalAction: "Dieses Ziel fokussieren", untitled: "Freier Fokus", completed: "Fokus abgeschlossen", interrupted: "Fokuszeit gespeichert", breakReady: "Fokus abgeschlossen. Zeit für eine ruhige Pause.", breakDone: "Pause beendet. Du kannst neu starten.", notificationBody: "{label} · {minutes} Fokusminuten", confirmEnd: "Diesen Fokus jetzt beenden? Die investierte Zeit wird trotzdem gespeichert.", todaySummary: "Heute {minutes} Fokusminuten", reviewKicker: "FOKUS-RÜCKBLICK", reviewTitle: "Fokuszeit", reviewScope: "Zeitraum für Fokusrückblick wählen", scopeWeek: "Woche", scopeMonth: "Monat", reviewWeek: "Woche wählen", reviewMonth: "Monat wählen", reviewUnit: "Min.", reviewChart: "Fokusminuten pro Tag", noFocus: "Für diesen Zeitraum gibt es noch keine Fokuszeit.", moreThanPrevious: "{minutes} Min. mehr als in der Vorwoche", lessThanPrevious: "{minutes} Min. weniger als in der Vorwoche", sameAsPrevious: "Wie in der Vorwoche", moreThanPreviousMonth: "{minutes} Min. mehr als im Vormonat", lessThanPreviousMonth: "{minutes} Min. weniger als im Vormonat", sameAsPreviousMonth: "Wie im Vormonat", monthTotal: "{month} · insgesamt {minutes} Min.", monthActivity: "{days} Fokustage · Ø {average} Min. pro Tag",
    },
    foundations: { kicker: "BASIS", title: "Tägliche Basisziele", selectedTitle: "Basisziele dieses Tages", adjust: "Ziele anpassen", periodNote: "Periodenziel · nicht im Tagesscore", carousel: "Heutige Gewohnheitsgruppen", previousPage: "Vorige Gewohnheitsgruppe", nextPage: "Nächste Gewohnheitsgruppe", page: "Gruppe {page} von {total}", habitSpendReview: "Ausgaben-Zusammenhänge im Rückblick →" },
    calendar: {
      kicker: "MONATSANSICHT",
      title: "{monthName} {year}",
      desc: "Öffne einen Tag, um Gewohnheiten abzuhaken oder eine kurze Notiz zu ergänzen.",
      prev: "Voriger Monat",
      next: "Nächster Monat",
      weekdays: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
      monthCompletion: "Monatsfortschritt",
      viewMode: "Kalenderdarstellung",
      viewMood: "Stimmung",
      viewHeatmap: "Heatmap",
      moodLow: "Schwer",
      moodCalm: "Ruhig",
      moodGood: "Gut",
      heatNone: "Nichts",
      heatLow: "Wenig",
      heatMedium: "Mehr als die Hälfte",
      heatHigh: "Fast vollständig",
      complete: "Alles erledigt",
      partial: "Teilweise",
      empty: "Kein Eintrag",
      dayTitle: "{day}. {monthName}",
      dayPercent: "{day}.{month}. · {percent}%",

"monthInView": "Monatsübersicht"
,
"nextMonth": "Nächster Monat"
,
"prevMonth": "Vorheriger Monat"
,
"todayButton": "Heute"
},
    week: {
      kicker: "DIESE WOCHE",
      title: "Wochenplan",
      source: "Johann Wolfgang von Goethe, Wilhelm Meisters Wanderjahre",
      previous: "Vorige Woche",
      next: "Nächste Woche",
      currentTitle: "Diese Woche bearbeiten",
      returnCurrent: "Zur aktuellen Woche",
      relativeCurrent: "Diese Woche",
      relativeNext: "Nächste Woche",
      relativePrevious: "Letzte Woche",
      relativeFuture: "In {n} Wochen",
      relativePast: "Vor {n} Wochen",
      range: "{range}",
      rangeDate: "{d1}. {month1} — {d2}. {month2} {year}",
      checklist: "CHECKLISTE",
      goalsTitle: "Wochenziele",
      goalPlaceholder: "Wichtiges Ziel für diesen Zeitraum hinzufügen…",
      emptyGoals: "Für diese Woche gibt es noch keine Pflichtziele.<br />Lege eine wirklich wichtige Sache hinein.",
      imageCaption: "DIE DISZIPLIN EINER WOCHE",
      outputKicker: "WOCHENOUTPUT",
      outputTitle: "Wochenoutput & Gedanken",
      outputQuote: "Verweile nicht in der Vergangenheit, träume nicht von der Zukunft.",
      autosave: "● automatisch gespeichert",
      weekNumber: "{range}",
      outputPlaceholder: "Was habe ich diese Woche hervorgebracht?\n\nEin fertiges Werk, ein vorangebrachtes Projekt, ein wichtiges Gespräch oder ein Gedanke, der endlich klar wurde…",
      outputEmpty: "Noch nicht begonnen",
      outputStatus: "{count} Zeichen · in Bearbeitung",
      savedToWeek: "Text wird in der ausgewählten Woche gespeichert",
      added: "Zum Wochenplan hinzugefügt",

"openDay": "Heute öffnen"
,
"agendaLabel": "Wochenagenda"
,
"noEntry": "Kein Eintrag"
,
"focusTime": "Fokuszeit"
,
"streak": "Aktive Serie"
,
"bestDay": "Bester Tag"
,
"completionRate": "Abschlussrate"
,
"spending": "Ausgaben diese Woche"
,
"openMoney": "Finanzen für den Monat dieser Woche öffnen"
,
"spendingSamePeriod": "Wie in der Vorwoche (gleicher Zeitraum)"
,
"spendingMorePeriod": "+{pct} % gg. Vorwoche (gleicher Zeitraum)"
,
"spendingMorePeriodAmount": "+{amount} gg. Vorwoche (gleicher Zeitraum)"
,
"spendingLessPeriod": "−{pct} % gg. Vorwoche (gleicher Zeitraum)"
,
"spendingNewPeriod": "Neue Ausgaben gg. Vorwoche (gleicher Zeitraum)"
,
"journalDaysOne": "1 Tag mit Tagebuch oder Ereignissen"
,
"journalDaysMany": "{n} Tage mit Tagebuch oder Ereignissen"
,
"journalSamePeriod": "Wie Vorwoche (gleicher Zeitraum)"
,
"journalMorePeriod": "+{n} Tage gg. Vorwoche (gleicher Zeitraum)"
,
"journalLessPeriod": "−{n} Tage gg. Vorwoche (gleicher Zeitraum)"
,
"completionSamePeriod": "Wie Vorwoche (gleicher Zeitraum)"
,
"completionMorePeriod": "+{n} Pp. gg. Vorwoche (gleicher Zeitraum)"
,
"completionLessPeriod": "−{n} Pp. gg. Vorwoche (gleicher Zeitraum)"
,
"habitsProgress": "{done}/{total} Gewohnheiten"
,
"goalsTitleProgress": "Wochenziele · {done} von {total}"
},
    longTerm: {
      tabWeek: "Diese Woche", tabLong: "Langfristig", kicker: "HORIZONT", title: "Langfristige Ziele", description: "Die Richtung bleibt sichtbar, ohne sie in diese Woche zu zwingen.", activeCount: "{count} aktiv", empty: "Noch keine langfristigen Ziele.<br />Lege eine Richtung fest, die du weiterverfolgen möchtest.", add: "Langfristiges Ziel hinzufügen", dialogKicker: "LANGFRISTIGES ZIEL", addTitle: "Richtung hinzufügen", editTitle: "Langfristiges Ziel bearbeiten", name: "Ziel", next: "Nächster Schritt", review: "Rückblick am", status: "Status", active: "Aktiv", paused: "Pausiert", completed: "Abgeschlossen", noNext: "Noch kein nächster Schritt", noReview: "Kein Rückblickdatum", reviewOn: "Rückblick am {date}", delete: "Löschen", cancel: "Abbrechen", save: "Speichern", added: "Langfristiges Ziel hinzugefügt", updated: "Langfristiges Ziel aktualisiert", removed: "Langfristiges Ziel gelöscht",
    },
    review: {
      kicker: "MONATSRÜCKBLICK",
      title: "{monthName} {year}",
      quote: "Wer sichere Schritte tun will, muss sie langsam tun.",
      source: "Johann Wolfgang von Goethe, Maximen und Reflexionen",
      generate: "Geführten Rückblick starten",
      rhythm: "Täglicher Rhythmus",
      byDate: "nach Datum",
      periodTargets: "Periodenziele",
      byPeriod: "wöchentlich / monatlich",
      reflection: "Allgemeine Reflexion",
      placeholder: "Was hat sich diesen Monat verändert? Was soll bleiben, und was soll sich nächsten Monat ändern?",
      archive: "Wochen dieses Monats",
      selectWeek: "Rückblickswoche auswählen",
      tasks: "Zielstatus",
      output: "Wochenoutput",
      weekLabel: "Woche {week}",
      noWeekGoals: "Für diese Woche wurden keine Ziele gesetzt.",
      noWeekOutput: "Für diese Woche wurde noch kein Output notiert.",
      noPeriodic: "Noch keine Wochen- oder Monatsziele.",
      totalDays: "{days} Tage in diesem Monat",
      times: "Mal",
      monthlyRow: "{monthName}",
      generated: "Leitfaden erstellt",
      weeksTitle: "Wochennotizen",
      goalsTitle: "Wochenziele",
      notesTitle: "Output & Reflexion",
      targetLabel: "Ziel",
      countView: "Anzahl",
      rateView: "Quote",
      addTarget: "＋ Ziel hinzufügen",
      totalChecks: "Diesen Monat",
      periodsMet: "Perioden erreicht",
      bestPeriod: "Beste Periode",
      noPeriodicHelp: "Füge ein Wochen- oder Monatsziel hinzu, um hier den Verlauf zu sehen.",
      chartCount: "Erledigungen",
      chartRate: "Zielerreichung",
      chartMetric: "Diagrammkennzahl",
      analyticsTitle: "Gewohnheiten vergleichen",
      analyticsKicker: "METRIK-TRENDS",
      selectMetrics: "Bis zu 2 auswählen",
      lineView: "Linie",
      barView: "Balken",
      addMetric: "＋ Metrik hinzufügen",
      monthlyAverage: "Monatsdurchschnitt",
      totalCheckins: "Einträge",
      weeklyAdherence: "Wöchentliche Erfüllung",
      chartType: "Diagrammtyp",
      weekSelectLabel: "Woche auswählen",
      periodSummary: "{met}/{periods} Perioden erreicht",
      noDataYet: "Für diesen Monat gibt es noch keine vergleichbaren Daten.",
      draft: {
        title: "# Rückblick {monthName} {year}",
        foundations: "## Basisziele",
        line: "- {habit}: {count} Mal erfüllt, Monatsabdeckung {rate}%.",
        status: "## Zustand & Ereignisse",
        mood: "Die häufigste notierte Stimmung war „{mood}“ ({days} Tage). Du hast {notes} Tagebuch-/Ereignisnotizen hinterlassen.",
        noNotes: "- In diesem Monat gibt es noch keine Textnotizen.",
        understanding: "## Meine Einordnung\nWas sollte bleiben? Welche Ziele dürfen wachsen?",
        next: "## Eine zentrale Veränderung für den nächsten Monat",
      },

"focusByTopic": "Fokus nach Thema"
,
"trendTitle": "Tägliche Erledigung"
,
"trendEmpty": "Noch keine Trenddaten"
,
"focusMonth": "{minutes} Fokusmin. diesen Monat"
,
"habitColRate": "Quote"
,
"autosaved": "Automatisch gespeichert"
,
"narrativeTitle": "Monatsreflexion"
,
"systemLanguage": "Systemstandard"
,
"datePopoverToday": "Heute"
,
"datePopoverLabel": "Datum wählen"
,
"trendSummary": "{start} bis {end}, {completed}/{eligible} erledigt."
,
"insufficient": "In diesem Zeitraum gibt es noch keine anrechenbaren Erledigungen."
,
"focusWindow": "{minutes} Fokusminuten in diesem Zeitraum"
,
"valuesSummary": "Werte"
,
"heatmapTitle": "Regelmäßigkeit"
,
"habitCompare": "Nach Gewohnheit"
,
"weekdayTitle": "Wochentage"
,
"bestStreakLabel": "Längste Serie"
,
"streakLabel": "Aktuelle Serie"
,
"samePrevious": "Wie im vorherigen Zeitraum"
,
"vsPreviousDown": "{delta} zum vorherigen Zeitraum"
,
"vsPreviousUp": "+{delta} zum vorherigen Zeitraum"
,
"viewTable": "Tabelle"
,
"viewHabits": "Gewohnheiten"
,
"viewCalendar": "Kalender"
,
"viewTrend": "Verlauf"
,
"perDay": "{count} pro Tag"
,
"forPeriod": "In diesem Zeitraum"
,
"rangeTo": "bis"
,
"rateLabel": "Erledigung"
,
"windowAria": "Statistikzeitraum"
,
"window90": "90 Tage"
,
"window30": "30 Tage"
,
"window7": "7 Tage"
,
"timePlural": "Mal"
,
"timeSingular": "Mal"
,
"insightDeltaDown": "{delta} Pkt."
,
"insightDeltaUp": "+{delta} Pkt."
,
"insightDelta": "{delta} vs. Vormonat"
,
"insightFocus": "Fokuszeit"
,
"insightBest": "beste Gewohnheit"
,
"insightAvg": "durchschnittliche Erledigung"
,
"insightsEmpty": "Noch nicht genug Daten für eine Zusammenfassung."
,
"detailedSummary": "Detaillierte Kennzahlen"
,
"spendingSameMonth": "Ungefähr wie im Vormonat (gleicher Zeitraum)"
,
"spendingMoreMonth": "+{pct} % gg. Vormonat (gleicher Zeitraum)"
,
"spendingMoreMonthAmount": "+{amount} gg. Vormonat (gleicher Zeitraum)"
,
"spendingLessMonth": "−{pct} % gg. Vormonat (gleicher Zeitraum)"
,
"spendingNewMonth": "Neue Ausgaben gg. Vormonat (gleicher Zeitraum)"
},
    habits: {
      kicker: "GEWOHNHEITSSYSTEM",
      title: "Es ist nicht genug zu wollen, man muss auch tun.",
      source: "Johann Wolfgang von Goethe",
      desc: "Eine Zieländerung erstellt ab dem Startdatum eine neue Version; alte Einträge behalten ihren damaligen Standard.",
      add: "＋ Gewohnheit hinzufügen",
      summary: "{count} aktive Gewohnheiten",
      versions: "{count} Versionen",
      currentStandard: "aktueller Standard",
      inDaily: "im Tagesscore",
      periodOnly: "nur Periode",
      active: "Aktiv",
      inactive: "Inaktiv",
      editLabel: "{habit} bearbeiten",
      reorder: "{habit} ziehen und neu anordnen",
      moveUp: "{habit} nach oben verschieben",
      moveDown: "{habit} nach unten verschieben",
      moved: "Reihenfolge gespeichert",
      daily: "Täglich",
      weekly: "{target}× / Woche",
      monthly: "{target}× / Monat",
      deleteConfirm: "„{habit}“ löschen? Zugehörige historische Check-ins werden ebenfalls entfernt.",
      updated: "Zielversion aktualisiert",
      added: "Neue Gewohnheit hinzugefügt",
      deleted: "„{habit}“ gelöscht",

"colActive": "Aktiv"
,
"colTarget": "Ziel"
,
"colSchedule": "Rhythmus"
,
"colName": "Name"
,
"weeklyHint": "wöchentlich"
,
"resumed": "{habit} aktiv"
,
"paused": "{habit} pausiert"
,
"emptyHelp": "Beginne mit einer kleinen, stabilen Gewohnheit."
,
"emptyTitle": "Noch keine Gewohnheiten"
,
"summaryAll": "{count} Gewohnheiten · {active} aktiv"
},
    drawer: {
      close: "Schließen",
      goalTitle: "Gewohnheiten",
      moodTitle: "Stimmung",
      noteTitle: "Tagebuch & Ereignisse",
      markdown: "Markdown",
      notePlaceholder: "Was ist heute passiert? Was ging voran? Was ist erinnernswert?",
      saveIdle: "Änderungen speichern automatisch",
      saved: "Automatisch gespeichert",
      complete: "Fertig",
      completeToast: "Tagesnotiz gespeichert",
      periodWeekly: "Zählt nur für das Wochenziel",
      periodMonthly: "Zählt nur für das Monatsziel",
      markComplete: "Als erledigt markieren",
      undoComplete: "Erledigung zurücknehmen",
      futureLocked: "Zukünftige Tage dienen nur der Planung. Gewohnheiten, Stimmung und Reflexion öffnen am jeweiligen Tag.",
      memoryEdit: "Fotos & Grund",
      photoCount: "{count} Fotos",

"photos": "Fotoerinnerungen"
},
    dialog: {
      kicker: "GEWOHNHEIT",
      addTitle: "Gewohnheit hinzufügen",
      editTitle: "Anpassen · {habit}",
      close: "Abbrechen und schließen",
      name: "Name der Gewohnheit",
      namePlaceholder: "z. B. Lesen",
      note: "Notiz (optional)",
      notePlaceholder: "Was bedeutet diese Gewohnheit konkret?",
      trackingMode: "Art der Erfassung",
      trackingCheck: "Einfach abhaken",
      trackingCheckHelp: "Erledigt oder nicht erledigt, ohne Zahlenwert.",
      trackingMeasured: "Messbares Ziel",
      trackingMeasuredHelp: "Zielwert und Einheit anzeigen.",
      icon: "Icon",
      color: "Akzentfarbe",
      colors: { sage: "Salbeigrün", amber: "Bernstein", coral: "Koralle", blue: "Blaugrau", violet: "Violett", cyan: "Himmelblau" },
      target: "Zielwert",
      unit: "Einheit",
      frequency: "Rhythmus",
      schedule: "Uhrzeit (optional)",
      periodTarget: "Zielanzahl je Periode",
      dailyScore: "In Tagesscore zählen",
      dailyScoreHelp: "Ausgeschaltet kann es täglich abgehakt werden, zählt aber nur für Wochen- oder Monatsziele.",
      effectiveDate: "Startdatum",
      hint: "Änderungen gelten ab dem gewählten Datum.",
      preview: "Live-Vorschau",
      previewName: "Neue Gewohnheit",
      delete: "Gewohnheit löschen",
      cancel: "Abbrechen",
      save: "Speichern",
    },
    toast: {
      saved: "Gespeichert",
      habitOn: "Ein Versprechen gehalten",
      habitOff: "Check-in entfernt",
      mood: "Stimmung gespeichert",
      moodReason: "Stimmungsgrund gespeichert",
      exported: "Sicherung exportiert",
      restored: "Sicherung wiederhergestellt",
      restoreUndone: "Letzte Wiederherstellung rückgängig gemacht",
    },
    celebration: "Alle Ziele, die heute zählen, sind erledigt.",
    export: { title: "Import & Export", all: "Gesamter Verlauf", allHelp: "Alle Gewohnheiten, Stimmungen, Notizen, Ziele und Rückblicke", month: "Ein Monat", monthHelp: "Einen Kalendermonat exportieren", week: "Eine Woche", weekHelp: "Ein beliebiges Datum dieser Woche wählen", day: "Ein Tag", dayHelp: "Nur diesen Tag exportieren", cancel: "Fertig", confirm: "Sicherung exportieren" },
    backup: {
      kicker: "DEINE DATEN", short: "Daten", tabsAria: "Import oder Export wählen", tabExport: "Export", tabImport: "Import", introTitle: "Deine Einträge bleiben auf diesem Gerät", introHelp: "Exportiere gelegentlich eine vollständige Sicherung und stelle sie nach einem Geräte- oder Browserwechsel wieder her.",
      exportTitle: "Sicherung exportieren", exportHelp: "Die JSON-Datei wird nur am gewählten Ort gespeichert.", restoreTitle: "Aus Sicherung wiederherstellen", restoreHelp: "Unterstützt aktuelle Sicherungen und frühere Life-Ledger-JSON-Exporte.",
      chooseTitle: "Sicherungsdatei wählen", chooseHelp: "Sie wird nur auf diesem Gerät geprüft und nicht hochgeladen.", reselect: "Andere wählen", restore: "Diese Sicherung wiederherstellen", undo: "Letzte Wiederherstellung rückgängig",
      safety: "Vorher bleibt eine Sicherheitskopie auf diesem Gerät. Vollständige Sicherungen ersetzen bestehende Einträge; Teilsicherungen werden zusammengeführt.",
      invalid: "Diese Sicherung konnte nicht gelesen werden. Wähle eine von Life Ledger exportierte JSON-Datei.", tooLarge: "Diese Sicherung ist zu groß für einen sicheren Import.", confirmFull: "Die aktuellen Einträge auf diesem Gerät werden ersetzt. Fortfahren?", confirmPartial: "Die Sicherung wird mit den Einträgen auf diesem Gerät zusammengeführt. Fortfahren?",
      cloudWarning: "Die wiederhergestellten Einträge werden auch mit deinem Cloud-Speicher synchronisiert.",
      sampleDropsLedger: "Diese Datei enthält keine Finanzen. Die auf diesem Gerät werden entfernt, auch selbst hinzugefügte Einträge. Um sie zu behalten, abbrechen und zuerst eine Sicherung exportieren.",
      sampleDropsPlanning: "Diese Datei enthält keine Horizont-Pläne. Die auf diesem Gerät werden entfernt, auch selbst Hinzugefügtes. Um sie zu behalten, abbrechen und zuerst eine Sicherung exportieren.",
      sampleDropsBoth: "Diese Datei enthält weder Finanzen noch Horizont-Pläne. Beides wird von diesem Gerät entfernt, auch selbst Hinzugefügtes. Um es zu behalten, abbrechen und zuerst eine Sicherung exportieren.",
      mediaTitle: "Fotos einschließen", mediaHelp: "Erstellt eine übertragbare Fotosicherung für den gewählten Monat.", mediaOnlyMonth: "Fotosicherungen sind jeweils für einen ausgewählten Monat verfügbar.", monthInvalid: "Gib den Monat im Format 2026-03 ein.", mediaExporting: "Fotosicherung wird vorbereitet …", mediaRestoring: "Fotos werden wiederhergestellt …", mediaDayFull: "Alles andere wurde wiederhergestellt; {n} Foto(s) fehlen, weil dieser Tag schon drei Fotos hat.", mediaInvalid: "Diese Fotosicherung konnte nicht gelesen werden. Wähle eine von Life Ledger exportierte .llmedia-Datei.", diskFull: "Nicht genug Speicherplatz auf dem Datenträger. Es wurde nichts gespeichert.", deviceFull: "Nicht genug Speicherplatz auf diesem Gerät. Deine Einträge wurden nicht geändert.",
      mediaBroken: "Diese Fotosicherung ist nicht lesbar oder wurde nach deiner Bestätigung geändert. Deine Einträge sind unverändert. Bitte die Datei erneut wählen.", mediaKept: "Bereits gespeicherte Bilder bleiben; ein neuer Versuch fügt keines doppelt hinzu.", photosEmpty: "{n} Foto(s) haben auf diesem Gerät keinen Inhalt mehr und können nicht mit. Datum: {days}. Eine ältere Sicherung, die du ersetzt, enthält sie vielleicht noch. Alles andere exportieren?",
      summary: "{scope} · {habits} Gewohnheiten · {days} Tage mit Einträgen · exportiert {date}", scopeAll: "Vollständige Sicherung", scopePartial: "Teilsicherung", legacy: "Früheres Sicherungsformat",
      conflictTitle: "Gerätekopie nach Sync-Konflikt aufbewahrt", conflictHelp: "Nach einem Sync-Konflikt wurde eine Kopie von diesem Gerät aufbewahrt. Lade sie herunter, bevor du entscheidest, ob du sie wiederherstellen willst.", conflictDownload: "Aufbewahrte Kopie herunterladen", conflictDismiss: "Aufbewahrte Kopie entfernen",
      conflictDismissConfirm: "Danach kannst du diese Kopie hier nicht mehr herunterladen. Deine aktuellen Einträge bleiben unverändert. Fortfahren?", conflictDownloaded: "Konfliktkopie heruntergeladen. Sie bleibt unter Import & Export, bis du sie entfernst.",
    },
    defaultHabits: {
      wake: "Früh aufstehen",
      move: "Tägliche Grundbewegung",
      protein: "Proteinzufuhr",
      strength: "Krafttraining",
      exercise: "Bewegung",
      reading: "Lesen",
      sleep2330: "Vor 23:30 Uhr schlafen",
      hydration: "Genug Wasser trinken",
      meditation: "Meditation",
      deepwork: "Deep Work",
      language: "Sprachen lernen",
    },
    units: { "分钟": "Min.", "克": "g", min: " Min.", L: " L", "05:00–06:00": "05:00–06:00" },
    weekdayNames: ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"],
    dateChip: "{day}. {monthName} {year} · {weekday}",

"modules": {
      editLayout: "Karten bearbeiten",
      doneEditing: "Fertig",
      resetLayout: "Layout zurücksetzen",
      resetConfirm: "Modullayout für diese Ansicht zurücksetzen?",
      summary: "Tagesübersicht",
      habits: "Gewohnheiten",
      calendar: "Monatsübersicht",
      focus: "Fokuszeit",
      photos: "Fotoerinnerungen",
      reflection: "Tagesreflexion",
      context: "7-Tage-Rhythmus",
      completed: "Erledigte Tage",
      insights: "Wochen-Einblicke",
      goals: "Wochenziele",
      review: "Wochenrückblick",
      names: {
        summary: "Tagesübersicht",
        mood: "Stimmung", heatmap: "Gewohnheitsrhythmus", wall: "Fotowand", weather: "Wetter",
        habits: "Gewohnheiten",
        calendar: "Monatsübersicht",
        focus: "Fokuszeit",
        photos: "Fotoerinnerungen",
        reflection: "Tagesreflexion",
        context: "7-Tage-Rhythmus", dayplan: "Tagesplan",
        completed: "Erledigte Tage",
        insights: "Wochen-Einblicke",
        goals: "Wochenziele",
        review: "Wochenrückblick",
      },
      startFocus: "Fokus starten",
      startFocusShort: "Start",
      undo: "Rückgängig",
      undoAria: "Layoutänderung rückgängig machen",
      undoTitle: "Layout rückgängig (⌘Z)",
      sizeSmall: "Klein",
      sizeMedium: "Mittel",
      sizeLarge: "Groß · breit",
      sizeSquare: "Groß · quadratisch",
      sizeSelector: "Modulgröße",
      sizeAria: "Größe auf {size} festlegen",
      dragAria: "{name} durch Ziehen verschieben",
      dragHint: "Ziehen oder Pfeiltasten zum Verschieben",
      cancel: "Abbrechen",
      actionShow: "Einblenden",
      actionHide: "Ausblenden",
      show: "{name} einblenden",
      hide: "{name} ausblenden",
      timerSettings: "Timer-Einstellungen",
      timerShort: "Timer",
      writeReview: "Rückblick schreiben",
      collapse: "Modul einklappen",
      expand: "Modul ausklappen",
      editHint: "Ziehgriffe ziehen oder Alt+Auf/Ab drücken",
      up: "oben",
      down: "unten",
      movedDelta: "Um {step} nach {direction} verschoben, jetzt Position {pos} von {total}",
      moved: "An Position {pos} von {total} verschoben",
      dragHandle: "Ziehgriff für {name}",
      dragHint: "Mit Alt+Auf/Ab oder Ziehen neu anordnen",
      moveUp: "Modul nach oben verschieben",
      moveDown: "Modul nach unten verschieben",
      show: "Modul einblenden",
      hide: "Modul ausblenden",
      actionShow: "Einblenden",
      actionHide: "Ausblenden",
      hidden: "{name} ausgeblendet",
      visible: "{name} eingeblendet",
      hintTitle: "Board anpassen",
      hintDesc: "Ziehgriffe ziehen oder Alt+Auf/Ab nutzen, um Karten neu anzuordnen. Fertig zum Speichern anklicken.",
      dismissHint: "Verstanden",
      editEnabled: "Layout-Bearbeitungsmodus aktiviert",
      editDisabled: "Layout-Bearbeitungsmodus beendet",
    }
,
"submit": {
      saved: "Gespeichert",
      exported: "Exportiert",
      saving: "Speichert",
      exporting: "Exportiert",
      error: "Konnte nicht abgeschlossen werden.",
    }
,
"create": {
      label: "Neu",
      habit: "Neue Gewohnheit",
      journal: "Journal-Eintrag",
      weeklyGoal: "Wochenziel hinzufügen",
      focus: "Fokus starten",
    }
,
"settings": {
      title: "Einstellungen",
      general: "Allgemein",
      data: "Daten",
      cloud: "Cloud & Sync",
      calendar: "Kalender",
      habits: "Gewohnheiten",
      workspaceSwitch: "Arbeitsbereich wechseln",
      inspector: "Inspektor",
      motion: "Bewegung",
      motionFull: "Voll",
      motionReduced: "Reduziert",
      motionOff: "Aus",
      saved: "Gespeichert",
    }
,
"today": {
      summary: "{done} von {total} erledigt",
      completed: "Erledigt ({count})",
      streak: "{count} Tage in Folge",
      notScheduled: "Nicht geplant",
      notToday: "Nicht im Tagesscore",
      noHabits: "Heute keine Gewohnheiten",
      noSearch: "Keine passende Gewohnheit",
      noSearchHelp: "Anderes Wort versuchen oder die Suche leeren.",
      futureLocked: "Künftige Tage lassen sich noch nicht abhaken",
      morning: "Guten Morgen",
      evening: "Guten Abend",
      doneKicker: "Heute ist erledigt",
      allDone: "Alle Gewohnheiten für heute erledigt",
      allDoneHelp: "Reflektiere den Tag oder lass etwas Raum.",
      last7: "Letzte 7 Tage",
      open: "Offen",
      scheduled: "Geplant",
      reflect: "Heute reflektieren",
      tomorrow: "Morgen",
      tomorrowCount: "{count} Gewohnheiten morgen",
      reflectionLabel: "Reflexion",
      habits: "Gewohnheiten",
      reflection: "Reflexion",
      noReflection: "Noch keine Reflexion",
      showAllHabits: "Alle {count} anzeigen",
      contextConsistency: "7-Tage-Erfüllung",
      eventsCount: "{count} Termine",
      sidebarMore: "+{count} weitere",
    }
,
"widgets": {
      a11y: {
        summary: "{date}: {done} von {total}",
        habits: "{completed} erledigt, {open} offen",
      },
    }
,
"widget": {
      title: "Desktop-Widget",
      desc: "Zeigt die heutigen Gewohnheiten und den Fortschritt auf dem Mac-Schreibtisch und lässt dich eine direkt abhaken – ganz ohne die App zu öffnen. Das Widget zeigt niemals Tagebuchnotizen oder Stimmungsgründe. Hinzufügen: Rechtsklick auf den Schreibtisch, „Widgets bearbeiten“ wählen und nach „Life Ledger“ suchen.",
      connected: "Verbunden · zuletzt synchronisiert {time}",
      idle: "Noch nicht synchronisiert",
      error: "Synchronisierung fehlgeschlagen, wird automatisch wiederholt",
      justNow: "gerade eben",
      minutesAgo: "vor {minutes} Min.",
    }
,
"desktop": { statusLocal: "Lokaler Mac", statusCloud: "Verbundene Cloud" }
},
};

export const dailyQuoteLibrary = {
  zh: [
    { text: "不积跬步，无以至千里。", source: "《荀子·劝学》" },
    { text: "千里之行，始于足下。", source: "《道德经》第六十四章" },
    { text: "吾日三省吾身。", source: "《论语·学而》" },
    { text: "行远自迩，登高自卑。", source: "《礼记·中庸》" },
    { text: "慎终如始，则无败事。", source: "《道德经》第六十四章" },
    { text: "及时当勉励，岁月不待人。", source: "陶渊明《杂诗》" },
    { text: "悟已往之不谏，知来者之可追。", source: "陶渊明《归去来兮辞》" },
  ],
  en: [
    { text: "Well done is better than well said.", source: "Benjamin Franklin, Poor Richard's Almanack" },
    { text: "Lost time is never found again.", source: "Benjamin Franklin, Poor Richard's Almanack" },
    { text: "No man is free who is not master of himself.", source: "Epictetus, Discourses" },
    { text: "Begin at once to live, and count each separate day as a separate life.", source: "Seneca, Letters to Lucilius" },
    { text: "The impediment to action advances action. What stands in the way becomes the way.", source: "Marcus Aurelius, Meditations 5.20" },
    { text: "Great things are done by a series of small things brought together.", source: "Vincent van Gogh, letter to Theo van Gogh" },
    { text: "Nothing is worth more than this day.", source: "Johann Wolfgang von Goethe, Maxims and Reflections" },
  ],
  de: [
    { text: "Es ist nicht genug zu wissen, man muss auch anwenden; es ist nicht genug zu wollen, man muss auch tun.", source: "Johann Wolfgang von Goethe, Wilhelm Meisters Wanderjahre" },
    { text: "Es irrt der Mensch, solang er strebt.", source: "Johann Wolfgang von Goethe, Faust I" },
    { text: "Habe Mut, dich deines eigenen Verstandes zu bedienen.", source: "Immanuel Kant, Beantwortung der Frage: Was ist Aufklärung?" },
    { text: "Was mich nicht umbringt, macht mich stärker.", source: "Friedrich Nietzsche, Götzen-Dämmerung" },
    { text: "Der Mensch ist nur da ganz Mensch, wo er spielt.", source: "Friedrich Schiller, Über die ästhetische Erziehung des Menschen" },
    { text: "Du musst dein Leben ändern.", source: "Rainer Maria Rilke, Archaischer Torso Apollos" },
    { text: "Man muss noch Chaos in sich haben, um einen tanzenden Stern gebären zu können.", source: "Friedrich Nietzsche, Also sprach Zarathustra" },
  ],
};

export const monthNames = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  de: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
};

export const supportedLanguages = ["en", "de", "zh"];

// Looks a dotted key up in the language, then Chinese, then returns the key; fills {name} placeholders.
export function translate(lang, path, vars = {}) {
  const lookup = table => path.split(".").reduce((node, key) => node?.[key], table);
  const value = lookup(i18n[lang]) ?? lookup(i18n.zh) ?? path;
  return typeof value === "string" ? value.replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? "") : value;
}

export function pick(lang, zh, en, de) { return lang === "zh" ? zh : lang === "de" ? de : en; }

// URL ?lang= wins, then the stored language unless the user turned the preference off, else English.
export function initialLanguage({ search = "", stored = null, explicit = null } = {}) {
  const requested = new URLSearchParams(search).get("lang");
  if (supportedLanguages.includes(requested)) return requested;
  return explicit !== "false" && supportedLanguages.includes(stored) ? stored : "en";
}
