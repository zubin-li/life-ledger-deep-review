// Only what Money's two donut charts use (official ECharts tree-shaking setup). Replaces the full 1 MB build.
import * as echarts from "echarts/core";
import { PieChart } from "echarts/charts";
import { TooltipComponent, GraphicComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([PieChart, TooltipComponent, GraphicComponent, CanvasRenderer]);
globalThis.echarts = echarts;
