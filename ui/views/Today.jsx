// Converted 1:1 from the static markup of public/index.html (2026-12-23). Below the fixed top row (quote + mood)
// every section is a card of the Today grid (TodayCards.jsx), rendered in the owner's saved order and size.
import { Tx } from "../kit/T.jsx";
import { TodayHero, MoodCard, FoundationsHeading, DayPlanCard } from "./TodayTop.jsx";
import { DailyToolCard } from "./DailyToolCard.jsx";
import { TodayCalendarToolbarText, TodayCalendarCard, ViewSwitch, Legend, MonthButton } from "./MonthCalendar.jsx";
import { TodayGrid } from "./TodayCards.jsx";
import { EXTRA_CARDS, extraCard } from "./TodayWidgetShells.jsx";
import { HEALTH_CARDS } from "./TodayHealthCards.jsx";
import { RhythmCard, HeatmapCard, HeatmapSettings, FreqCard } from "./TodayHabitCards.jsx";
import { PhotosCard, FocusCard, SpendingCard } from "./TodayToolCards.jsx";
import { WeatherCard, WeatherSettings } from "./TodayWeatherCard.jsx";
import { WALL_CARDS, WALL_PANELS } from "./TodayWallCard.jsx";

const CONVERTED = { ...HEALTH_CARDS, rhythm: RhythmCard, heatmap: HeatmapCard, freq: FreqCard, photos: PhotosCard, focus: FocusCard, spending: SpendingCard, weather: WeatherCard, ...WALL_CARDS };
const PANELS = { heatmap: HeatmapSettings, weather: WeatherSettings, ...WALL_PANELS };

const CARDS = {
  habits: (props, controls) => (
    <div {...props} className="tc-card">
      {controls}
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
    </div>
  ),
  dayplan: (props, controls) => (
    <Tx as="section" {...props} className="daily-planning-grid tc-card" aria-label="Daily calendar and reflection" attrs={{ "aria-label": { zh: "今日日程与复盘", en: "Daily calendar and reflection", de: "Tagesplan und Reflexion" } }}>
      {controls}
      <DayPlanCard />
    </Tx>
  ),
  tools: (props, controls) => <div {...props} className="tc-card">{controls}<DailyToolCard /></div>,
  // Month title + arrows sit inside the card like every other card's title.
  calendar: (props, controls) => (
    <section {...props} className="calendar-embedded tc-card" aria-labelledby="calendarTitle">
      {controls}
      <TodayCalendarCard toolbar={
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
      } />
      <Legend className="calendar-legend" channel="calendar" placeholder />
    </section>
  ),
  ...Object.fromEntries(EXTRA_CARDS.map(id => [id, extraCard(id, CONVERTED[id])])),
};

export function TodayView() {
  return (
    <section className="view active tc-grid" id="todayView">
      <div className="hero-grid tc-top">
        <TodayHero />
        <MoodCard />
      </div>
      <TodayGrid cards={CARDS} panels={PANELS} />
    </section>
  );
}
