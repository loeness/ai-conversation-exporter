(function attachGptExporterDataCharts(root) {
  'use strict';
  const t = (key, ...args) => globalThis.GptExporter?.i18n?.t(key, ...args) ?? key.replace(/\{(\d+)\}/g, (match, index) => index < args.length ? String(args[index]) : match);

  const api = root.GptExporter || (root.GptExporter = {});
  const ATTRIBUTE = 'data-ge-data-chart';
  const UNAVAILABLE = "图表不可用。";
  const MAX_PAYLOAD = 65536;
  const MAX_POINTS = 60;
  const MAX_SERIES = 4;
  const MAX_SLICES = 12;
  const WIDTH = 760;
  const HEIGHT = 390;
  const COLORS = ['#135da3', '#176c48', '#793b97', '#a54719'];
  const DASHES = [[], [10, 5], [3, 4], [12, 4, 3, 4]];
  const PIE_COLORS = [...COLORS, '#087e8b', '#ba5790', '#847500', '#534083',
    '#65748c', '#c46449', '#31814c', '#986d4e'];
  const TITLES = { line: "折线图", bar: "柱状图", pie: "饼图", scatter: "散点图" };

  function parseJson(value) {
    if (typeof value !== 'string' || value.length > MAX_PAYLOAD) return null;
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }

  function validLabel(value) {
    return typeof value === 'string' && value.length <= 80 && value.trim().length > 0 &&
      !/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(value);
  }

  function validNumber(value) {
    return Number.isFinite(value) && Math.abs(value) <= 1e15;
  }

  function validList(value, limit) {
    return Array.isArray(value) && value.length > 0 && value.length <= limit;
  }

  function validateSpec(spec) {
    const type = spec?.type ?? 'line';
    if (!Object.hasOwn(TITLES, type) || !validLabel(spec?.xLabel) ||
        (spec.yLabel !== undefined && !validLabel(spec.yLabel)) ||
        (spec.title !== undefined && !validLabel(spec.title)) ||
        !validList(spec.labels, type === 'pie' ? 1 : MAX_SERIES) || !spec.labels.every(validLabel) ||
        !validList(spec.points, type === 'pie' ? MAX_SLICES : MAX_POINTS) ||
        !spec.points.every((row) => Array.isArray(row) && row.length === spec.labels.length + 1 &&
          (type === 'scatter' ? validNumber(row[0]) : validLabel(row[0])) && row.slice(1).every(validNumber)) ||
        !validBounds(spec.min, spec.max) || !validBounds(spec.xMin, spec.xMax)) return null;
    if (type === 'pie' && (spec.points.some((row) => row[1] < 0) || !spec.points.some((row) => row[1] > 0))) return null;
    const { xLabel, yLabel, title, labels, points, min, max, xMin, xMax } = spec;
    return { type, xLabel, yLabel, title, labels, points, min, max, xMin, xMax };
  }

  function validBounds(min, max) {
    return (min === undefined || validNumber(min)) && (max === undefined || validNumber(max)) &&
      (min === undefined || max === undefined || min < max);
  }

  function field(value, key) {
    return value && typeof value === 'object' && Object.hasOwn(value, key) ? value[key] : undefined;
  }

  function axisLabel(label, unit) {
    return validLabel(label) && validLabel(unit) && label !== unit ? label + ' (' + unit + ')' : label ?? unit;
  }

  function normalizePayload(payload) {
    const outer = typeof payload === 'string' ? parseJson(payload) : payload;
    const widget = field(outer, 'charts_widget_v2') ?? field(outer, 'chars_widget_v2');
    const chart = widget ? field(widget, 'content') ?? widget : outer;
    const type = chart?.chartType ?? chart?.type;
    if (typeof type !== 'string' || !Object.hasOwn(TITLES, type)) return null;
    if (chart.points !== undefined) return validateSpec({ ...chart, type });

    const xKey = chart.xKey ?? chart.nameKey ?? chart.categoryKey ?? (type === 'scatter' ? 'x' : 'name');
    const yKey = chart.yKey ?? chart.valueKey ?? chart.dataKey ?? (type === 'scatter' ? 'y' : 'value');
    const series = chart.series ?? [{ dataKey: yKey, label: chart.yLabel ?? yKey }];
    if (!validLabel(xKey) || !validList(series, MAX_SERIES) ||
        !series.every((item) => validLabel(item?.dataKey ?? item?.key) && validLabel(item.label ?? item.name ?? item.dataKey ?? item.key)) ||
        !validList(chart.data, MAX_POINTS)) return null;

    const keys = series.map((item) => item.dataKey ?? item.key);
    if (new Set(keys).size !== keys.length) return null;
    return validateSpec({
      type,
      title: chart.title,
      xLabel: axisLabel(chart.xAxisLabel ?? chart.xAxis?.label ?? chart.xLabel ?? xKey, chart.xAxisUnit ?? chart.xAxis?.unit ?? chart.xUnit),
      yLabel: axisLabel(chart.yAxisLabel ?? chart.yAxis?.label ?? chart.yLabel, chart.yAxisUnit ?? chart.yAxis?.unit ?? chart.yUnit ?? chart.unit),
      labels: series.map((item) => axisLabel(item.label ?? item.name ?? item.dataKey ?? item.key, item.unit)),
      points: chart.data.map((row) => {
        const category = Array.isArray(row) ? row[0] : field(row, xKey);
        const x = type !== 'scatter' && validNumber(category) ? String(category) : category;
        return [x, ...(Array.isArray(row) ? row.slice(1) : keys.map((key) => field(row, key)))];
      }),
      min: chart.yAxisMin ?? chart.yAxis?.min,
      max: chart.yAxisMax ?? chart.yAxis?.max,
      xMin: chart.xAxisMin ?? chart.xAxis?.min,
      xMax: chart.xAxisMax ?? chart.xAxis?.max
    });
  }

  function escapeAttribute(value) {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function dataChartPlaceholder(payload) {
    const spec = normalizePayload(payload);
    return spec
      ? '<span class="ge-data-chart-source" ' + ATTRIBUTE + '="' + escapeAttribute(JSON.stringify(spec)) + '">' + t(UNAVAILABLE) + '</span>'
      : '<span class="ge-data-chart-unavailable">' + t(UNAVAILABLE) + '</span>';
  }

  function domain(values, lower, upper, includeZero = false) {
    if (includeZero) values.push(0);
    let min = lower ?? Math.min(...values);
    let max = upper ?? Math.max(...values);
    if (min >= max) {
      const padding = Math.max(Math.abs(min), Math.abs(max), 1) / 10;
      if (lower === undefined) min = max - padding;
      if (upper === undefined) max = min + padding;
    }
    return [min, max];
  }

  function numberText(value) {
    return String(Number(value.toPrecision(12)));
  }

  function drawPie(ctx, spec) {
    const total = spec.points.reduce((sum, row) => sum + row[1], 0);
    const heading = [spec.title, spec.yLabel ?? spec.labels[0]].filter(Boolean).join(' · ');
    ctx.fillStyle = '#172333';
    ctx.fillText(heading, 28, 25, WIDTH - 56);
    let start = -Math.PI / 2;
    spec.points.forEach(([label, value], index) => {
      const color = PIE_COLORS[index];
      const end = start + 2 * Math.PI * value / total;
      const legendY = 56 + 27 * index;
      ctx.fillStyle = color;
      if (value > 0) {
        ctx.beginPath();
        ctx.moveTo(205, 208);
        ctx.arc(205, 208, 138, start, end);
        ctx.fill();
      }
      ctx.fillRect(378, legendY - 6, 16, 12);
      ctx.fillStyle = '#172333';
      ctx.fillText(label, 405, legendY, 200);
      ctx.textAlign = 'right';
      ctx.fillText(numberText(value) + ' (' + numberText(Math.round(1000 * value / total) / 10) + '%)', 733, legendY, 118);
      ctx.textAlign = 'left';
      start = end;
    });
  }

  function drawChart(document, spec) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = WIDTH * 2;
      canvas.height = HEIGHT * 2;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.scale(2, 2);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.font = '15px sans-serif';
      ctx.textBaseline = 'middle';
      if (spec.type === 'pie') {
        drawPie(ctx, spec);
        return chartPng(canvas);
      }

      const bar = spec.type === 'bar';
      const scatter = spec.type === 'scatter';
      const left = 110;
      const right = WIDTH - 20;
      const header = spec.title ? 24 : 0;
      const top = 78 + header;
      const bottom = HEIGHT - 63;
      const [min, max] = domain(spec.points.flatMap((row) => row.slice(1)), spec.min, spec.max, bar);
      const [xMin, xMax] = scatter ? domain(spec.points.map((row) => row[0]), spec.xMin, spec.xMax) : [0, 1];
      const slot = (right - left) / spec.points.length;
      const numericX = (value) => left + (right - left) * (value - xMin) / (xMax - xMin);
      const x = (index) => {
        if (scatter) return numericX(spec.points[index][0]);
        if (bar) return left + (index + 0.5) * slot;
        return spec.points.length === 1 ? (left + right) / 2 :
          left + 12 + (right - left - 24) * index / (spec.points.length - 1);
      };
      const y = (value) => bottom - (bottom - top) * (value - min) / (max - min);
      const line = (x1, y1, x2, y2) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      };

      ctx.fillStyle = '#172333';
      if (spec.title) ctx.fillText(spec.title, 28, 17, WIDTH - 56);
      spec.labels.forEach((label, series) => {
        const start = 28 + 360 * (series % 2);
        const center = header + 22 + 27 * Math.floor(series / 2);
        ctx.lineWidth = 3;
        ctx.strokeStyle = COLORS[series];
        ctx.setLineDash(DASHES[series]);
        if (bar || scatter) {
          ctx.fillStyle = COLORS[series];
          if (bar) ctx.fillRect(start + 4, center - 5, 24, 10);
          else drawScatterPoint(ctx, start + 16, center, series);
        } else line(start, center, start + 32, center);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#172333';
        ctx.fillText(label, start + 42, center, 298);
      });
      ctx.setLineDash([]);

      ctx.lineWidth = 1;
      ctx.strokeStyle = '#cbd5e1';
      ctx.textAlign = 'right';
      for (let tick = 0; tick <= 4; tick += 1) {
        const tickY = bottom - (bottom - top) * tick / 4;
        const value = tick === 4 ? max : min + (max - min) * tick / 4;
        line(left, tickY, right, tickY);
        ctx.fillText(numberText(value), left - 10, tickY, left - 20);
      }
      ctx.strokeStyle = '#64748b';
      line(left, top, left, bottom);
      line(left, bottom, right, bottom);
      if ((bar || scatter) && min < 0 && max > 0) line(left, y(0), right, y(0));
      if (scatter && xMin < 0 && xMax > 0) line(numericX(0), top, numericX(0), bottom);
      if (spec.yLabel) {
        ctx.save();
        ctx.translate(17, (top + bottom) / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.fillText(spec.yLabel, 0, 0, bottom - top);
        ctx.restore();
      }

      const assignedSlots = scatter ? 5 : Math.min(8, spec.points.length);
      const slotWidth = (right - left - 24) / Math.max(1, assignedSlots - 1);
      ctx.textAlign = 'center';
      for (let slot = 0; slot < assignedSlots; slot += 1) {
        if (scatter) {
          const value = xMin + (xMax - xMin) * slot / 4;
          const tickX = numericX(value);
          line(tickX, bottom, tickX, bottom + 4);
          ctx.fillText(numberText(value), Math.min(tickX, WIDTH - 34), bottom + 17, 62);
          continue;
        }
        const index = Math.round(slot * (spec.points.length - 1) / Math.max(1, assignedSlots - 1));
        const labelX = x(index);
        const labelWidth = Math.min(slotWidth * 0.75, 2 * (labelX - 8), 2 * (WIDTH - labelX - 8));
        ctx.fillText(spec.points[index][0], labelX, bottom + 17, labelWidth);
      }
      ctx.fillText(spec.xLabel, (left + right) / 2, HEIGHT - 16, right - left);

      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top - 4, right - left, bottom - top + 8);
      ctx.clip();
      spec.labels.forEach((_, series) => {
        const values = spec.points.map((row) => row[series + 1]);
        ctx.strokeStyle = COLORS[series];
        ctx.fillStyle = COLORS[series];
        ctx.lineWidth = 3;
        ctx.setLineDash(DASHES[series]);
        if (bar || scatter) {
          const barWidth = Math.min(46, slot * 0.77 / spec.labels.length);
          const zero = y(Math.max(min, Math.min(max, 0)));
          values.forEach((value, index) => {
            if (scatter) {
              const pointX = spec.points[index][0];
              if (pointX >= xMin && pointX <= xMax && value >= min && value <= max) {
                drawScatterPoint(ctx, x(index), y(value), series);
              }
              return;
            }
            if (Math.max(value, 0) < min || Math.min(value, 0) > max) return;
            const end = y(Math.max(min, Math.min(max, value)));
            const start = x(index) + (series - spec.labels.length / 2) * barWidth;
            ctx.fillRect(start, Math.min(end, zero), Math.max(1, barWidth - 2), Math.max(1, Math.abs(zero - end)));
          });
          return;
        }
        ctx.beginPath();
        if (values[0] >= min && values[0] <= max) ctx.moveTo(x(0), y(values[0]));
        for (let index = 1; index < values.length; index += 1) {
          const start = values[index - 1];
          const end = values[index];
          if (Math.max(start, end) < min || Math.min(start, end) > max) continue;
          const clipStart = Math.max(min, Math.min(max, start));
          const clipEnd = Math.max(min, Math.min(max, end));
          const startX = x(index - 1);
          const endX = x(index);
          const atBound = (value) => startX + (endX - startX) * (value - start) / (end - start);
          if (clipStart !== start) ctx.moveTo(atBound(clipStart), y(clipStart));
          ctx.lineTo(clipEnd === end ? endX : atBound(clipEnd), y(clipEnd));
        }
        ctx.stroke();
        if (values.length <= 20) values.forEach((value, index) => {
          if (value < min || value > max) return;
          ctx.beginPath();
          ctx.arc(x(index), y(value), 3.5, 0, 2 * Math.PI);
          ctx.fill();
        });
      });
      ctx.restore();
      if (spec.points.length <= 8 && spec.labels.length <= 2) {
        ctx.font = '13px sans-serif';
        ctx.textAlign = 'center';
        spec.labels.forEach((_, series) => {
          const offset = bar ? -13 : (series === 0 ? -13 : 13);
          ctx.fillStyle = COLORS[series];
          spec.points.forEach((row, index) => {
            const value = row[series + 1];
            if (value < min || value > max || (scatter && (row[0] < xMin || row[0] > xMax))) return;
            let labelY = y(value) + offset;
            if (labelY > bottom - 2) labelY = bottom - 10 - series * 14;
            const barWidth = Math.min(46, slot * 0.77 / spec.labels.length);
            const labelX = bar ? x(index) + (series - (spec.labels.length - 1) / 2) * barWidth : x(index);
            ctx.fillText(numberText(value), labelX, labelY, 52);
          });
        });
      }
      return chartPng(canvas);
    } catch {
      return null;
    }
  }

  function drawScatterPoint(ctx, x, y, series) {
    ctx.beginPath();
    if (series === 0) ctx.arc(x, y, 4, 0, 2 * Math.PI);
    else if (series === 1) ctx.rect(x - 4, y - 4, 8, 8);
    else {
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x + 5, y + (series === 2 ? 4 : 0));
      if (series === 3) ctx.lineTo(x, y + 5);
      ctx.lineTo(x - 5, y + (series === 2 ? 4 : 0));
    }
    ctx.fill();
  }

  function chartPng(canvas) {
    const png = canvas.toDataURL('image/png');
    return png.startsWith('data:image/png;base64,') ? png : null;
  }

  function createDataChartFigure(document, input) {
    const spec = validateSpec(input);
    const png = spec && drawChart(document, spec);
    if (!png) return null;
    const figure = document.createElement('figure');
    figure.className = 'ge-data-chart';
    const image = document.createElement('img');
    image.width = WIDTH;
    image.height = HEIGHT;
    image.src = png;
    const caption = document.createElement('figcaption');
    const axes = [spec.xLabel, spec.yLabel].filter(Boolean).join(' / ');
    caption.textContent = [spec.title, t(TITLES[spec.type]) + '（' + axes + '）', spec.labels.join('、')].filter(Boolean).join(' · ');
    image.alt = caption.textContent;
    if (spec.points.length * spec.labels.length <= 24) {
      image.alt += '。' + spec.points.map(([label, ...values]) => label + '：' + values.join('、')).join('；');
    }
    figure.append(image, caption);
    return figure;
  }

  function restoreDataCharts(container) {
    const lastFigure = new Map();
    for (const placeholder of Array.from(container.querySelectorAll('span[' + ATTRIBUTE + ']'))) {
      const document = placeholder.ownerDocument;
      const figure = createDataChartFigure(document, parseJson(placeholder.getAttribute(ATTRIBUTE)));
      if (!figure) {
        placeholder.replaceWith(document.createTextNode(t(UNAVAILABLE)));
        continue;
      }
      const paragraph = placeholder.closest('p');
      if (paragraph && !lastFigure.has(paragraph) && paragraph.children.length === 1 &&
          paragraph.textContent.trim() === placeholder.textContent.trim()) {
        paragraph.replaceWith(figure);
      } else if (paragraph) {
        (lastFigure.get(paragraph) || paragraph).after(figure);
        lastFigure.set(paragraph, figure);
        placeholder.remove();
        if (!paragraph.childElementCount && !paragraph.textContent.trim()) paragraph.remove();
      } else {
        placeholder.replaceWith(figure);
      }
    }
  }

  api.dataChartPlaceholder = dataChartPlaceholder;
  api.normalizeDataChartPayload = normalizePayload;
  api.createDataChartFigure = createDataChartFigure;
  api.restoreDataCharts = restoreDataCharts;
})(typeof globalThis === 'object' ? globalThis : this);
