// Review → Health: what each measure means, the reference range, a verdict for this window and how to improve.
// Wording only; the numbers come from core/health-guide.js.
import React from "react";
import * as S from "../../core/health-stats.js";
import { num, text } from "../health-charts.js";

const LEVEL = {
  good: () => text("良好", "Good", "Gut"),
  ok: () => text("一般", "Fair", "Mittel"),
  low: () => text("需改善", "Needs work", "Ausbaufähig"),
  alert: () => text("建议就医确认", "Check with a doctor", "Ärztlich abklären"),
};
const Badge = ({ level }) => level ? <span className="health-level" data-level={level}>{LEVEL[level]()}</span> : null;

// One block per measure: verdict line, then meaning / range / how to improve.
function Guide({ level, verdict, meaning, range, improve, source }) {
  return (
    <aside className="health-guide">
      <p className="health-verdict"><Badge level={level} /> {verdict}</p>
      <dl>
        <div><dt>{text("代表什么", "What it is", "Was es ist")}</dt><dd>{meaning}</dd></div>
        <div><dt>{text("参考范围", "Reference", "Referenz")}</dt><dd>{range}</dd></div>
        <div><dt>{text("怎么提高", "How to improve", "Verbessern")}</dt><dd>{improve}</dd></div>
      </dl>
      <p className="health-source">{text("来源", "Source", "Quelle")}: {source}</p>
    </aside>
  );
}

const noData = () => text("这段时间数据不够，暂不评价。", "Not enough data in this window to judge.", "Zu wenige Daten in diesem Zeitraum für eine Bewertung.");

export function StepsGuide({ a }) {
  const { steps: s, exercise: e, years } = a, senior = years >= 60;
  return (
    <>
      <Guide level={s.level}
        verdict={!s.level ? noData() : s.level === "good"
          ? text(`日均 ${num(s.value)} 步，已在多数研究认为收益明显的区间。`, `${num(s.value)} steps a day: in the range where studies see most of the benefit.`, `${num(s.value)} Schritte am Tag: im Bereich, in dem Studien den größten Nutzen sehen.`)
          : s.level === "ok"
            ? text(`日均 ${num(s.value)} 步，比久坐好，但还没到 ${senior ? "6,000" : "7,000"} 步这个更明显获益的线。`, `${num(s.value)} steps a day: better than sedentary, still short of the ${senior ? "6,000" : "7,000"} mark where benefits are clearer.`, `${num(s.value)} Schritte am Tag: besser als sitzend, aber unter der ${senior ? "6.000" : "7.000"}-Marke mit klarerem Nutzen.`)
            : text(`日均 ${num(s.value)} 步，低于 5,000 步，通常被视为久坐水平。`, `${num(s.value)} steps a day: below 5,000, usually counted as sedentary.`, `${num(s.value)} Schritte am Tag: unter 5.000, gilt meist als sitzende Lebensweise.`)}
        meaning={text("一天走了多少步，反映日常活动量（不含骑车、游泳等不计步的运动）。", "How much you move in daily life (cycling or swimming don't add steps).", "Wie viel du dich im Alltag bewegst (Radfahren oder Schwimmen zählen keine Schritte).")}
        range={text("WHO 没有给步数标准。研究：少于 5,000 步算久坐；约 7,000 步起死亡风险明显下降，60 岁以下到 8,000–10,000 步后收益趋平（60 岁以上约 6,000–8,000）。", "WHO sets no step target. Studies: under 5,000 is sedentary; from about 7,000 a day mortality risk drops clearly, levelling off at 8,000–10,000 under 60 (6,000–8,000 from 60).", "Die WHO nennt kein Schrittziel. Studien: unter 5.000 gilt als sitzend; ab etwa 7.000 sinkt das Sterberisiko deutlich, unter 60 flacht der Nutzen bei 8.000–10.000 ab (ab 60 bei 6.000–8.000).")}
        improve={text("把步行塞进固定时段：通勤提前一站下车、饭后走 10–15 分钟、打电话时走动。每周比上周多 500–1,000 步，比一次猛加更容易坚持。", "Build walking into fixed slots: get off a stop early, walk 10–15 min after meals, walk while on the phone. Add 500–1,000 a day per week rather than one big jump.", "Gehen fest einplanen: eine Station früher aussteigen, 10–15 Min. nach dem Essen, beim Telefonieren gehen. Pro Woche 500–1.000 Schritte mehr statt eines großen Sprungs.")}
        source="Paluch et al., Lancet Public Health 2022; Ding et al., Lancet Public Health 2025" />
      <Guide level={e?.level}
        verdict={!e ? text("没有导入“锻炼分钟”（需要 Apple Watch），暂不判断是否达到 WHO 标准。", "No exercise minutes imported (needs Apple Watch), so WHO compliance can't be judged.", "Keine Trainingsminuten importiert (braucht Apple Watch); WHO-Ziel nicht bewertbar.")
          : e.level === "good"
            ? text(`平均每周 ${num(e.weekly)} 分钟锻炼，达到 WHO 每周 150 分钟中等强度的标准。`, `${num(e.weekly)} exercise minutes a week: meets WHO's 150 minutes of moderate activity.`, `${num(e.weekly)} Trainingsminuten pro Woche: erfüllt das WHO-Ziel von 150 Minuten.`)
            : text(`平均每周 ${num(e.weekly)} 分钟锻炼，未达到 WHO 每周 150 分钟的标准（还差约 ${num(150 - e.weekly)} 分钟）。`, `${num(e.weekly)} exercise minutes a week: below WHO's 150 (about ${num(150 - e.weekly)} short).`, `${num(e.weekly)} Trainingsminuten pro Woche: unter dem WHO-Ziel von 150 (es fehlen etwa ${num(150 - e.weekly)}).`)}
        meaning={text("Apple Watch 的“锻炼”圆环：心率达到快走或以上强度的分钟数，最接近 WHO 说的中高强度活动。", "Apple Watch's Exercise ring: minutes at brisk-walk intensity or harder, the closest match to WHO's moderate-to-vigorous activity.", "Der Trainingsring der Apple Watch: Minuten ab zügigem Gehen, am nächsten an der moderaten bis intensiven Aktivität der WHO.")}
        range={text("WHO 2020：成人每周 150–300 分钟中等强度（或 75–150 分钟高强度），外加每周至少 2 天力量训练。", "WHO 2020: adults 150–300 min moderate (or 75–150 min vigorous) a week, plus strength training on 2+ days.", "WHO 2020: Erwachsene 150–300 Min. moderat (oder 75–150 Min. intensiv) pro Woche, plus Krafttraining an 2+ Tagen.")}
        improve={text("每天约 22 分钟就够 150：快走、骑车上班都算。再加每周两次力量训练（深蹲、俯卧撑、器械均可），这一项手表不记录，需要自己留意。", "About 22 minutes a day reaches 150: brisk walking or cycling to work count. Add strength training twice a week (squats, push-ups, machines); the watch doesn't track that part.", "Etwa 22 Minuten am Tag ergeben 150: zügiges Gehen oder Radpendeln zählen. Dazu zweimal pro Woche Krafttraining; das erfasst die Uhr nicht.")}
        source="WHO Guidelines on Physical Activity and Sedentary Behaviour, 2020" />
    </>
  );
}

export function SleepGuide({ a }) {
  const { sleep: s, years } = a, top = years >= 65 ? 8 : 9, h = S.duration(s.value);
  const reg = s.regularity == null ? "" : s.regularity === "good"
    ? text(" 入睡时间很规律。", " Bedtimes are steady.", " Schlafenszeiten sind regelmäßig.")
    : text(` 入睡时间波动约 ${S.duration(s.bedSd)}（标准差），${s.regularity === "low" ? "偏大" : "尚可"}。`, ` Bedtime varies by about ${S.duration(s.bedSd)} (SD), ${s.regularity === "low" ? "on the high side" : "acceptable"}.`, ` Schlafenszeit schwankt um etwa ${S.duration(s.bedSd)} (SD), ${s.regularity === "low" ? "eher viel" : "noch in Ordnung"}.`);
  return (
    <Guide level={s.level}
      verdict={!s.level ? noData() : (s.level === "good"
        ? text(`平均睡 ${h}，在推荐的 7–${top} 小时内。`, `${h} a night on average, within the recommended 7–${top} hours.`, `Im Schnitt ${h} pro Nacht, im empfohlenen Bereich von 7–${top} Stunden.`)
        : s.value < 7 * 60
          ? text(`平均睡 ${h}，少于推荐的 7 小时。`, `${h} a night on average, under the recommended 7 hours.`, `Im Schnitt ${h} pro Nacht, unter den empfohlenen 7 Stunden.`)
          : text(`平均睡 ${h}，长于推荐的 ${top} 小时；长期偏长也值得留意。`, `${h} a night on average, longer than the recommended ${top} hours; persistently long sleep is worth a look too.`, `Im Schnitt ${h} pro Nacht, länger als die empfohlenen ${top} Stunden; dauerhaft langer Schlaf ist auch beachtenswert.`)) + reg}
      meaning={text("手表记录的实际睡着时间（不含躺床醒着），以及入睡、起床时间是否稳定。深睡帮助身体恢复，REM 与记忆和情绪有关；手表的分期是估算，看趋势比看单晚可靠。", "Time actually asleep as the watch records it (not time awake in bed), and how steady bed and wake times are. Deep sleep restores the body, REM relates to memory and mood; watch staging is an estimate, so trends beat single nights.", "Tatsächliche Schlafzeit laut Uhr (ohne wach im Bett) und wie regelmäßig Schlafens- und Aufwachzeiten sind. Tiefschlaf erholt den Körper, REM hängt mit Gedächtnis und Stimmung zusammen; die Phasen der Uhr sind Schätzungen, Trends sind verlässlicher als einzelne Nächte.")}
      range={text(`成人每晚 7–9 小时（65 岁以上 7–8 小时）。深睡一般占 13–23%，REM 约 20–25%。入睡时间每天波动在 30 分钟内较好，周末和工作日相差最好不超过 1 小时。`, `Adults 7–9 hours a night (7–8 from 65). Deep sleep is usually 13–23%, REM about 20–25%. Bedtime within about 30 minutes day to day is good; weekend vs weekday ideally under 1 hour apart.`, `Erwachsene 7–9 Stunden (ab 65: 7–8). Tiefschlaf meist 13–23 %, REM etwa 20–25 %. Schlafenszeit möglichst innerhalb von 30 Minuten; Wochenende und Werktag höchstens 1 Stunde auseinander.`)}
      improve={text("先固定起床时间（周末也一样），入睡时间会跟着稳定；睡前 1 小时调暗灯光、放下手机；下午 2 点后少喝咖啡；晚上避免大量饮酒，它会挤掉深睡和 REM。", "Fix your wake time first (weekends too); bedtime follows. Dim lights and put the phone away an hour before bed; skip coffee after 2 pm; avoid heavy drinking at night, it cuts deep sleep and REM.", "Zuerst die Aufstehzeit festlegen (auch am Wochenende), die Schlafenszeit folgt. Eine Stunde vorher Licht dimmen und Handy weg; nach 14 Uhr kein Kaffee; abends wenig Alkohol, er verdrängt Tief- und REM-Schlaf.")}
      source="AASM/SRS (Watson et al., Sleep 2015); National Sleep Foundation (Hirshkowitz et al., Sleep Health 2015)" />
  );
}

export function RhrGuide({ a }) {
  const r = a.rhr;
  return (
    <Guide level={r.level}
      verdict={!r.level ? noData() : r.level === "alert"
        ? text(`平均 ${num(r.value)} bpm，超出常见范围（40–100）。若非长期耐力训练所致，建议找医生确认。`, `${num(r.value)} bpm on average, outside the usual 40–100. Unless it comes from endurance training, have a doctor check it.`, `Im Schnitt ${num(r.value)} bpm, außerhalb von 40–100. Wenn nicht durch Ausdauertraining erklärt, ärztlich abklären.`)
        : r.level === "good" ? text(`平均 ${num(r.value)} bpm，处在健康、偏好的范围。`, `${num(r.value)} bpm on average: a healthy, favourable range.`, `Im Schnitt ${num(r.value)} bpm: gesunder, günstiger Bereich.`)
          : r.level === "ok" ? text(`平均 ${num(r.value)} bpm，正常但偏高一点，有下降空间。`, `${num(r.value)} bpm on average: normal but a little high, with room to come down.`, `Im Schnitt ${num(r.value)} bpm: normal, aber etwas hoch, mit Luft nach unten.`)
            : text(`平均 ${num(r.value)} bpm，仍在正常范围，但 80 以上与更高心血管风险相关，值得改善。`, `${num(r.value)} bpm on average: still normal, but above 80 is linked to higher cardiovascular risk.`, `Im Schnitt ${num(r.value)} bpm: noch normal, aber über 80 geht mit höherem Herz-Kreislauf-Risiko einher.`)}
      meaning={text("安静时每分钟心跳次数。心脏越“有力”，静息时跳得越少；压力、睡眠不足、生病、喝酒都会让它暂时升高。", "Heartbeats per minute at rest. A fitter heart beats less at rest; stress, short sleep, illness or alcohol push it up for a while.", "Herzschläge pro Minute in Ruhe. Ein trainiertes Herz schlägt in Ruhe seltener; Stress, Schlafmangel, Krankheit oder Alkohol erhöhen ihn vorübergehend.")}
      range={text("成人正常 60–100 bpm；经常运动的人 50–60 甚至更低也正常。研究显示静息心率每高 10 bpm，全因死亡风险约升高 9%。", "Adults 60–100 bpm is normal; regular exercisers often sit at 50–60 or lower. Each extra 10 bpm is linked to about 9% higher all-cause mortality.", "Normal sind 60–100 bpm; Trainierte liegen oft bei 50–60 oder darunter. Je 10 bpm mehr steigt das Sterberisiko um etwa 9 %.")}
      improve={text("规律有氧运动（快走、慢跑、骑车）几周到几个月就会让它下降；睡够、少喝酒、控制咖啡因和压力也有帮助。突然比平时高 5 bpm 以上，常提示没恢复好或快生病了。", "Regular aerobic exercise (brisk walking, jogging, cycling) lowers it within weeks to months; enough sleep, less alcohol, less caffeine and stress help too. A sudden rise of 5+ bpm often signals poor recovery or oncoming illness.", "Regelmäßiges Ausdauertraining senkt ihn in Wochen bis Monaten; genug Schlaf, weniger Alkohol, Koffein und Stress helfen auch. Ein plötzliches Plus von 5+ bpm deutet oft auf schlechte Erholung oder beginnende Krankheit.")}
      source="American Heart Association; Zhang et al., CMAJ 2016" />
  );
}

export function HrvGuide({ a }) {
  const v = a.hrv;
  return (
    <Guide level={v.level}
      verdict={!v.level ? (v.value ? text(`平均 ${num(v.value)} ms。还需要约 3 周数据才能和你自己的常态比较。`, `${num(v.value)} ms on average. About 3 weeks of data are needed to compare with your own normal.`, `Im Schnitt ${num(v.value)} ms. Für den Vergleich mit deinem Normalbereich braucht es etwa 3 Wochen Daten.`) : noData())
        : v.level === "good"
          ? text(`近 7 天平均 ${num(v.recent)} ms，在你自己的常态范围内（${num(v.baseline - v.sd)}–${num(v.baseline + v.sd)} ms），恢复正常。`, `Last 7 days ${num(v.recent)} ms, inside your own normal (${num(v.baseline - v.sd)}–${num(v.baseline + v.sd)} ms): recovery looks fine.`, `Letzte 7 Tage ${num(v.recent)} ms, im eigenen Normalbereich (${num(v.baseline - v.sd)}–${num(v.baseline + v.sd)} ms): Erholung unauffällig.`)
          : text(`近 7 天平均 ${num(v.recent)} ms，低于你自己的常态（${num(v.baseline - v.sd)}–${num(v.baseline + v.sd)} ms），身体可能疲劳、压力大或没睡好。`, `Last 7 days ${num(v.recent)} ms, below your own normal (${num(v.baseline - v.sd)}–${num(v.baseline + v.sd)} ms): possibly fatigue, stress or poor sleep.`, `Letzte 7 Tage ${num(v.recent)} ms, unter deinem Normalbereich (${num(v.baseline - v.sd)}–${num(v.baseline + v.sd)} ms): evtl. Ermüdung, Stress oder schlechter Schlaf.`)}
      meaning={text("心率变异性：相邻两次心跳间隔的波动（Apple 用 SDNN，单位毫秒）。数值越高通常说明身体越放松、恢复越好；个体差异很大，和自己比最有意义。", "Heart rate variability: how much the gap between beats varies (Apple uses SDNN, in ms). Higher usually means more relaxed and better recovered; it differs a lot between people, so compare with yourself.", "Herzratenvariabilität: wie stark der Abstand zwischen Herzschlägen schwankt (Apple nutzt SDNN, in ms). Höher heißt meist entspannter und besser erholt; sehr individuell, daher mit dir selbst vergleichen.")}
      range={text("短时测量的健康成人常见 32–93 ms（中位约 50），随年龄下降。比起绝对值，更看它是否稳定在你自己 60 天的常态带（图中阴影）里。", "Healthy adults in short recordings: typically 32–93 ms (median about 50), falling with age. More telling than the number is whether it stays inside your own 60-day band (shaded in the chart).", "Gesunde Erwachsene bei Kurzzeitmessung: meist 32–93 ms (Median etwa 50), sinkt mit dem Alter. Aussagekräftiger ist, ob er in deinem 60-Tage-Band (schattiert) bleibt.")}
      improve={text("睡眠规律且充足、规律有氧运动、少喝酒、晚上不要吃太晚太多；冥想或慢呼吸（每分钟约 6 次）也有帮助。连续几天明显偏低时，减少高强度训练、优先休息。", "Regular, sufficient sleep, steady aerobic exercise, less alcohol, no big late meals; meditation or slow breathing (about 6 breaths a minute) helps too. When it stays clearly low for days, ease off hard training and rest.", "Regelmäßiger, ausreichender Schlaf, Ausdauertraining, wenig Alkohol, keine späten großen Mahlzeiten; Meditation oder langsames Atmen (etwa 6 Atemzüge pro Minute) hilft. Bleibt er tagelang niedrig, hartes Training reduzieren und erholen.")}
      source="Nunan et al., Pacing Clin Electrophysiol 2010" />
  );
}

export function Vo2Guide({ a }) {
  const { vo2: v, years, sex } = a, p = v.percentile;
  const who = sex === "male" ? text("同龄男性", "men your age", "Männern deines Alters") : text("同龄女性", "women your age", "Frauen deines Alters");
  return (
    <Guide level={v.level}
      verdict={!v.value ? noData() : !p
        ? text(`最近一次 ${v.value} ml/kg/min。导出里没有年龄或性别，无法与同龄人比较。`, `Latest ${v.value} ml/kg/min. The export has no age or sex, so no peer comparison.`, `Zuletzt ${v.value} ml/kg/min. Ohne Alter oder Geschlecht im Export kein Vergleich mit Gleichaltrigen.`)
        : text(`最近一次 ${v.value} ml/kg/min（${v.day}），约处于${who}的第 ${p.low}–${p.high} 百分位（中位数 ${p.median}）。`, `Latest ${v.value} ml/kg/min (${v.day}): around the ${p.low}–${p.high}th percentile of ${who} (median ${p.median}).`, `Zuletzt ${v.value} ml/kg/min (${v.day}): etwa ${p.low}.–${p.high}. Perzentil bei ${who} (Median ${p.median}).`)}
      meaning={text("最大摄氧量：身体在最大运动时每公斤体重每分钟能用多少氧气，是心肺耐力的核心指标，也是寿命最强的预测因素之一。Apple Watch 根据户外走路、跑步时的心率估算，研究中误差约 10–15%，看长期趋势更可靠。", "VO2 max: how much oxygen your body can use per kg per minute at full effort. It is the core measure of cardio fitness and one of the strongest predictors of longevity. Apple Watch estimates it from heart rate on outdoor walks and runs; studies put the error at about 10–15%, so trust the trend.", "VO2max: wie viel Sauerstoff der Körper bei voller Belastung pro kg und Minute nutzen kann; Kernmaß der Ausdauer und einer der stärksten Prädiktoren für Lebenserwartung. Die Apple Watch schätzt ihn aus der Herzfrequenz beim Gehen und Laufen im Freien; Studien zeigen etwa 10–15 % Abweichung, der Trend ist verlässlicher.")}
      range={years != null && sex
        ? text(`${who}（${Math.floor(years / 10) * 10}–${Math.floor(years / 10) * 10 + 9} 岁）的中位数约 ${p?.median ?? "—"}；低于第 30 百分位偏低，30–60 中等，60 以上良好。`, `For ${who} (${Math.floor(years / 10) * 10}–${Math.floor(years / 10) * 10 + 9}) the median is about ${p?.median ?? "—"}; below the 30th percentile is low, 30–60 average, above 60 good.`, `Bei ${who} (${Math.floor(years / 10) * 10}–${Math.floor(years / 10) * 10 + 9}) liegt der Median bei etwa ${p?.median ?? "—"}; unter dem 30. Perzentil niedrig, 30–60 mittel, über 60 gut.`)
        : text("按年龄和性别比较；年龄越大，正常值越低。", "Compared by age and sex; normal values fall with age.", "Vergleich nach Alter und Geschlecht; Normalwerte sinken mit dem Alter.")}
      improve={text("每周 2–3 次让心率明显升高的有氧（跑步、骑车、游泳、爬坡快走），其中一次做间歇，比如 4 组 × 4 分钟高强度、中间 3 分钟慢走。通常 8–12 周可提升约 5–10%。减脂也会让这个数值上升。", "2–3 aerobic sessions a week that clearly raise your heart rate (running, cycling, swimming, uphill walking), one of them intervals, e.g. 4 × 4 min hard with 3 min easy between. Expect roughly 5–10% in 8–12 weeks. Losing fat raises it too.", "2–3 Ausdauereinheiten pro Woche mit deutlich erhöhtem Puls (Laufen, Rad, Schwimmen, zügig bergauf), davon eine mit Intervallen, z. B. 4 × 4 Min. hart, 3 Min. locker dazwischen. In 8–12 Wochen etwa 5–10 % mehr. Fettabbau erhöht den Wert ebenfalls.")}
      source="FRIEND reference standards (Kaminsky et al., Mayo Clin Proc 2022)" />
  );
}

// Overall verdict at the top of the health section.
// Overall verdict: one line per measure with its key number and level. This is also all that shows while the
// health block is collapsed, so the number matters as much as the badge.
export function HealthSummary({ a }) {
  const rows = [
    [text("步数", "Steps", "Schritte"), a.steps.level, `${num(a.steps.value)} ${text("步/天", "/day", "/Tag")}`],
    [text("锻炼（WHO 每周 150 分钟）", "Exercise (WHO 150 min/week)", "Training (WHO 150 Min./Woche)"), a.exercise?.level, a.exercise ? `${num(a.exercise.weekly)} ${text("分钟/周", "min/week", "Min./Woche")}` : ""],
    [text("睡眠时长", "Sleep duration", "Schlafdauer"), a.sleep.level, a.sleep.value ? S.duration(a.sleep.value) : ""],
    [text("作息规律", "Sleep regularity", "Schlafrhythmus"), a.sleep.regularity, a.sleep.regularity ? `±${S.duration(a.sleep.bedSd)}` : ""],
    [text("静息心率", "Resting HR", "Ruhepuls"), a.rhr.level, a.rhr.value ? `${num(a.rhr.value)} bpm` : ""],
    ["HRV", a.hrv.level, a.hrv.value ? `${num(a.hrv.value)} ms` : ""],
    ["VO2 max", a.vo2.level, a.vo2.value ? String(a.vo2.value) : ""],
  ].filter(([, level]) => level);
  if (!rows.length) return null;
  const weak = rows.filter(([, l]) => l === "low" || l === "alert").map(([n]) => n);
  return (
    <div className="health-summary">
      <h3>{text("总评", "Overall", "Gesamtbild")}</h3>
      <ul>{rows.map(([name, level, value]) => <li key={name}><span>{name}</span><b className="health-summary-value">{value}</b><Badge level={level} /></li>)}</ul>
      <p>{weak.length
        ? text(`优先改善：${weak.join("、")}。各项下面有说明和建议。`, `Focus first on: ${weak.join(", ")}. Each section below explains why and how.`, `Zuerst angehen: ${weak.join(", ")}. Erklärung und Tipps stehen jeweils unten.`)
        : text("各项都在合理范围，保持现在的习惯即可。", "Everything is in a reasonable range; keep your current habits.", "Alles im vernünftigen Bereich; Gewohnheiten beibehalten.")}
        {" "}{text("仅供参考，不能代替医生诊断。", "For information only, not a medical diagnosis.", "Nur zur Information, keine ärztliche Diagnose.")}</p>
    </div>
  );
}
