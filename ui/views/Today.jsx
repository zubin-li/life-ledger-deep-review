// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
import { T, L, Tx } from "../kit/T.jsx";
import { TodayHero, MoodCard, FoundationsHeading, DayPlanCard } from "./TodayTop.jsx";
import { DailyToolCard } from "./DailyToolCard.jsx";
import { TodayCalendarToolbarText, TodayCalendarCard, ViewSwitch, Legend, MonthButton } from "./MonthCalendar.jsx";
export function TodayView() {
  return (
    <section className="view active" id="todayView">
      <div className="hero-grid">
        <TodayHero />
        <MoodCard />
      </div>
      <FoundationsHeading />
      <Tx as="section" className="habit-carousel" id="todayHabitCarousel" aria-label="今日习惯" attrs={{ "aria-label": "foundations.carousel" }}>
        <Tx as="div" className="habit-carousel-viewport" id="todayHabitViewport" tabIndex="0" attrs={{ "aria-label": "foundations.carousel" }}>
          <div className="habit-carousel-track" id="todayHabits"></div>
        </Tx>
        <Tx as="nav" className="habit-carousel-nav" id="habitCarouselNav" aria-label="切换习惯组" hidden attrs={{ "aria-label": "foundations.carousel" }}>
          <Tx as="button" className="habit-carousel-arrow" id="previousHabitPage" type="button" aria-label="上一组习惯" attrs={{ "aria-label": "foundations.previousPage" }}>{"←"}</Tx>
          {" "}
          <div className="habit-carousel-pages" id="habitCarouselPages"></div>
          {" "}
          <span className="habit-carousel-status" id="habitCarouselStatus" aria-live="polite">{"1 / 1"}</span>
          {" "}
          <Tx as="button" className="habit-carousel-arrow" id="nextHabitPage" type="button" aria-label="下一组习惯" attrs={{ "aria-label": "foundations.nextPage" }}>{"→"}</Tx>
        </Tx>
      </Tx>
      <Tx as="section" className="daily-planning-grid" aria-label="Daily calendar and reflection" attrs={{ "aria-label": { zh: "今日日程与复盘", en: "Daily calendar and reflection", de: "Tagesplan und Reflexion" } }}>
        <DayPlanCard />
        <DailyToolCard />
      </Tx>
      <section className="calendar-embedded" aria-labelledby="calendarTitle">
        <div className="calendar-toolbar">
          <TodayCalendarToolbarText />
          <div className="calendar-controls">
            <ViewSwitch id="calendarViewSwitch" channel="calendar" />
            <div className="calendar-month-nav">
              <MonthButton id="prevMonth" step={-1} />
              {" "}
              <MonthButton id="nextMonth" step={1} />
            </div>
          </div>
        </div>
        <TodayCalendarCard />
        <Legend className="calendar-legend" channel="calendar" placeholder />
      </section>
    </section>
  );
}
