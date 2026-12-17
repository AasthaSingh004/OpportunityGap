import { esc, num, pct, small } from './analytics-core.js';

export function hbars(items, o = {}) {
  if (!items || !items.length) return '<div class="empty-state">No records match the current filters.</div>';
  const mx = o.max || Math.max(1, ...items.map(i => i.v || 0));
  const fmt = o.fmt || (v => pct(v));
  const refLine = o.refLine;
  return `
    ${o.xLabel ? `<div style="display:flex;justify-content:space-between;font-size:15px;color:var(--muted);margin-bottom:10px;font-weight:600"><span>${esc(o.yLabel || '')}</span><span>${esc(o.xLabel)}</span></div>` : ''}
    <div class="hbar-list">
      ${items.map(i => {
        const w = i.v == null ? 0 : Math.max(0, Math.min(100, (100 * i.v) / mx));
        const itemFmt = i.fmt || fmt;
        const val = i.v == null ? 'n/a' : itemFmt(i.v);
        const tip = i.tip || `${i.label}: ${val}${i.n != null ? `\nSample size n=${num(i.n)}` : ''}${small(i.n) ? '\n* small sample (n<30)' : ''}`;
        const refPct = refLine != null ? Math.max(0, Math.min(100, (100 * refLine) / mx)) : null;
        return `<div class="hbar-row" tabindex="0" data-tip="${esc(tip)}">
          <span class="hbar-lbl" title="${esc(i.label)}">${esc(i.label)}</span>
          <div class="hbar-track">
            <div class="hbar-fill" style="width:${w.toFixed(1)}%;background:${i.color || 'var(--teal)'}"></div>
            ${refPct != null ? `<div style="position:absolute;top:0;bottom:0;left:${refPct.toFixed(1)}%;width:2.5px;background:var(--navy);opacity:0.55" title="Reference average"></div>` : ''}
          </div>
          <span class="hbar-val num">${esc(val)}${small(i.n)}${i.n != null ? `<small>n=${num(i.n)}</small>` : ''}</span>
        </div>`;
      }).join('')}
    </div>`;
}

export function vbars(items, o = {}) {
  if (!items || !items.length || items.every(i => i.n === 0 && i.v === 0)) {
    return '<div class="empty-state">No observations in this band.</div>';
  }
  const mx = o.max || Math.max(1, ...items.map(i => i.v || 0));
  const fmt = o.fmt || (v => pct(v));
  return `
    ${o.yLabel ? `<div style="font-size:15px;color:var(--muted);font-weight:600;margin-bottom:6px">${esc(o.yLabel)}</div>` : ''}
    <div class="vbar-wrap" ${o.height ? `style="height:${o.height}px"` : ''}>
      ${items.map(i => {
        const h = i.v == null ? 0 : Math.max(0, Math.min(100, (100 * i.v) / mx));
        const itemFmt = i.fmt || fmt;
        const val = i.v == null ? 'n/a' : itemFmt(i.v);
        const tip = i.tip || `${i.label}: ${val}${i.n != null ? `\nSample size n=${num(i.n)}` : ''}${small(i.n) ? '\n* small sample (n<30)' : ''}`;
        return `<div class="vbar-col" tabindex="0" data-tip="${esc(tip)}">
          <div class="vbar-top num">${esc(val)}${small(i.n)}</div>
          <div class="vbar-area"><div class="vbar-bar" style="height:${h.toFixed(1)}%;background:${i.color || o.color || 'var(--teal)'}"></div></div>
          <div class="vbar-lbl">${esc(i.label)}${i.n != null ? `<small>n=${num(i.n)}</small>` : ''}</div>
        </div>`;
      }).join('')}
    </div>
    ${o.xLabel ? `<div class="axis-caption" style="text-align:center">${esc(o.xLabel)}</div>` : ''}`;
}

export function donut(items, centerLabel = 'students') {
  const total = items.reduce((s, i) => s + i.v, 0) || 1;
  const R = 78;
  const C = 2 * Math.PI * R;
  let off = 0;
  const arcs = items.map(i => {
    const len = (C * i.v) / total;
    const tip = `${i.label}: ${num(i.v)} (${((100 * i.v) / total).toFixed(1)}% of ${num(total)})`;
    const seg = `<circle cx="102" cy="102" r="${R}" fill="none" stroke="${i.color}" stroke-width="28"
      stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"
      transform="rotate(-90 102 102)" tabindex="0" data-tip="${esc(tip)}" style="cursor:pointer"/>`;
    off += len;
    return seg;
  }).join('');
  return `<div class="donut-grid">
    <svg viewBox="0 0 204 204" class="svg-chart" style="max-width:225px" role="img" aria-label="Distribution donut chart">
      <circle cx="102" cy="102" r="${R}" fill="none" stroke="var(--surface-soft)" stroke-width="28"/>
      ${arcs}
      <text x="102" y="98" text-anchor="middle" font-size="30" font-weight="800" fill="var(--navy)">${num(total)}</text>
      <text x="102" y="121" text-anchor="middle" font-size="15" font-weight="500" fill="var(--muted)">${esc(centerLabel)}</text>
    </svg>
    <div class="donut-leg">
      ${items.map(i => `<div class="donut-leg-row" tabindex="0" data-tip="${esc(`${i.label}: ${num(i.v)} (${((100 * i.v) / total).toFixed(1)}%)`)}">
        <i style="background:${i.color}"></i>
        <span>${esc(i.label)}</span>
        <strong class="num">${num(i.v)} · ${((100 * i.v) / total).toFixed(1)}%</strong>
      </div>`).join('')}
    </div>
  </div>`;
}

function quantileSorted(sorted, q) {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  return sorted[base + 1] !== undefined ? sorted[base] + rest * (sorted[base + 1] - sorted[base]) : sorted[base];
}

export function boxplotSVG(groups, opts = {}) {
  const stats = groups.map(g => {
    const s = [...(g.values || [])].sort((a, b) => a - b);
    if (!s.length) return { label: g.label, color: g.color || 'var(--teal)', n: 0 };
    const q1 = quantileSorted(s, 0.25);
    const med = quantileSorted(s, 0.50);
    const q3 = quantileSorted(s, 0.75);
    const iqr = q3 - q1;
    const loW = s.find(v => v >= q1 - 1.5 * iqr) ?? s[0];
    const hiW = [...s].reverse().find(v => v <= q3 + 1.5 * iqr) ?? s[s.length - 1];
    return { label: g.label, color: g.color || 'var(--teal)', n: s.length, q1, med, q3, loW, hiW };
  });

  const nonZero = stats.filter(s => s.n > 0);
  if (!nonZero.length) return '<div class="empty-state">No numeric observations in view.</div>';

  const W = 620, H = 310, padL = 62, padR = 24, padT = 28, padB = 56;
  const pw = W - padL - padR, ph = H - padT - padB;
  const dMin = opts.min != null ? opts.min : Math.min(...nonZero.map(s => s.loW));
  const dMax = opts.max != null ? opts.max : Math.max(...nonZero.map(s => s.hiW));
  const span = Math.max(0.1, dMax - dMin);
  const yAt = v => padT + ph - ((v - dMin) / span) * ph;

  const grid = Array.from({ length: 5 }, (_, i) => {
    const v = dMin + (span * i) / 4;
    const y = yAt(v).toFixed(1);
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--line)" stroke-dasharray="3,3"/>
      <text x="${padL - 10}" y="${Number(y) + 5}" text-anchor="end" font-size="14.5" fill="var(--muted)">${opts.decimals === 0 ? Math.round(v) : v.toFixed(1)}</text>`;
  }).join('');

  const step = pw / stats.length;
  const boxW = Math.min(68, step * 0.45);

  const boxes = stats.map((s, idx) => {
    const cx = padL + step * (idx + 0.5);
    if (!s.n) return `<text x="${cx.toFixed(1)}" y="${H - 22}" text-anchor="middle" font-size="15.5" font-weight="600" fill="var(--ink-2)">${esc(s.label)}</text>`;
    const yQ1 = yAt(s.q1), yQ3 = yAt(s.q3), yMed = yAt(s.med), yLo = yAt(s.loW), yHi = yAt(s.hiW);
    const d = opts.decimals ?? 2;
    const tip = `${s.label} (n=${num(s.n)})\nMedian: ${s.med.toFixed(d)}${opts.unit ? ' ' + opts.unit : ''}\nIQR (25–75%): ${s.q1.toFixed(d)} – ${s.q3.toFixed(d)}\nWhiskers: ${s.loW.toFixed(d)} – ${s.hiW.toFixed(d)}`;
    return `
      <g tabindex="0" data-tip="${esc(tip)}" style="cursor:pointer">
        <line x1="${cx.toFixed(1)}" y1="${yHi.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${yLo.toFixed(1)}" stroke="${s.color}" stroke-width="2.6"/>
        <line x1="${(cx - 14).toFixed(1)}" y1="${yHi.toFixed(1)}" x2="${(cx + 14).toFixed(1)}" y2="${yHi.toFixed(1)}" stroke="${s.color}" stroke-width="2.6"/>
        <line x1="${(cx - 14).toFixed(1)}" y1="${yLo.toFixed(1)}" x2="${(cx + 14).toFixed(1)}" y2="${yLo.toFixed(1)}" stroke="${s.color}" stroke-width="2.6"/>
        <rect x="${(cx - boxW / 2).toFixed(1)}" y="${yQ3.toFixed(1)}" width="${boxW.toFixed(1)}" height="${Math.max(4, yQ1 - yQ3).toFixed(1)}" fill="${s.color}" fill-opacity="0.22" stroke="${s.color}" stroke-width="2.6" rx="5"/>
        <line x1="${(cx - boxW / 2).toFixed(1)}" y1="${yMed.toFixed(1)}" x2="${(cx + boxW / 2).toFixed(1)}" y2="${yMed.toFixed(1)}" stroke="var(--navy)" stroke-width="3.4"/>
        <text x="${cx.toFixed(1)}" y="${(yQ3 - 9).toFixed(1)}" text-anchor="middle" font-size="15.5" font-weight="700" fill="var(--navy)">${s.med.toFixed(d)}</text>
      </g>
      <text x="${cx.toFixed(1)}" y="${H - 26}" text-anchor="middle" font-size="15.5" font-weight="700" fill="var(--ink)">${esc(s.label)}</text>
      <text x="${cx.toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="13.5" fill="var(--muted)">n=${num(s.n)}</text>
    `;
  }).join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="svg-chart" role="img" aria-label="${esc(opts.ariaLabel || 'Box plot')}">
    ${opts.yLabel ? `<text x="${padL}" y="16" font-size="14.5" font-weight="600" fill="var(--muted)">${esc(opts.yLabel)}</text>` : ''}
    ${grid}
    <line x1="${padL}" y1="${padT + ph}" x2="${W - padR}" y2="${padT + ph}" stroke="var(--line-strong)" stroke-width="1.5"/>
    ${boxes}
  </svg>`;
}

export function histogramSVG(values, opts = {}) {
  if (!values || !values.length) return '<div class="empty-state">No numeric data available.</div>';
  const bins = opts.bins || 10;
  const minV = opts.min != null ? opts.min : Math.min(...values);
  const maxV = opts.max != null ? opts.max : Math.max(...values);
  const step = (maxV - minV) / bins || 1;
  const counts = Array.from({ length: bins }, (_, i) => {
    const lo = minV + i * step;
    const hi = lo + step;
    const c = values.filter(v => (i === bins - 1 ? v >= lo && v <= hi : v >= lo && v < hi)).length;
    return { lo, hi, count: c };
  });

  const W = 680, H = 295, padL = 56, padR = 20, padT = 26, padB = 50;
  const pw = W - padL - padR, ph = H - padT - padB;
  const maxC = Math.max(1, ...counts.map(b => b.count));
  const yAt = c => padT + ph - (c / maxC) * ph;
  const barW = pw / bins;

  const sorted = [...values].sort((a, b) => a - b);
  const med = sorted[sorted.length >> 1];
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const xPos = v => padL + ((v - minV) / (maxV - minV || 1)) * pw;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(f => {
    const c = Math.round(maxC * f);
    const y = yAt(c).toFixed(1);
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--line)" stroke-dasharray="3,3"/>
      <text x="${padL - 8}" y="${Number(y) + 5}" text-anchor="end" font-size="14" fill="var(--muted)">${c}</text>`;
  }).join('');

  const bars = counts.map((b, i) => {
    const x = padL + i * barW + 2;
    const y = yAt(b.count);
    const h = padT + ph - y;
    const d = opts.decimals ?? 1;
    const tip = `${b.lo.toFixed(d)} – ${b.hi.toFixed(d)}${opts.unit ? ' ' + opts.unit : ''}\nCount: ${num(b.count)} (${((100 * b.count) / values.length).toFixed(1)}%)`;
    const lbl = i % Math.max(1, Math.floor(bins / 6)) === 0 || i === bins - 1 ? b.lo.toFixed(d) : '';
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(4, barW - 4).toFixed(1)}" height="${Math.max(1, h).toFixed(1)}" fill="${opts.color || 'var(--navy)'}" fill-opacity="0.86" rx="4" tabindex="0" data-tip="${esc(tip)}" style="cursor:pointer"/>
      ${lbl ? `<text x="${(padL + i * barW).toFixed(1)}" y="${H - 22}" text-anchor="middle" font-size="13.5" fill="var(--ink-2)">${lbl}</text>` : ''}`;
  }).join('');

  const xMed = xPos(med).toFixed(1), xAvg = xPos(avg).toFixed(1);
  return `<svg viewBox="0 0 ${W} ${H}" class="svg-chart" role="img" aria-label="${esc(opts.ariaLabel || 'Histogram')}">
    <text x="${padL}" y="16" font-size="14" font-weight="600" fill="var(--muted)">Frequency (students)</text>
    ${yTicks}
    <line x1="${padL}" y1="${padT + ph}" x2="${W - padR}" y2="${padT + ph}" stroke="var(--line-strong)" stroke-width="1.5"/>
    ${bars}
    <line x1="${xMed}" y1="${padT}" x2="${xMed}" y2="${padT + ph}" stroke="var(--teal)" stroke-width="2.6" stroke-dasharray="5,4"/>
    <text x="${xMed}" y="${padT - 6}" text-anchor="middle" font-size="13.5" font-weight="700" fill="var(--teal)">Med ${med.toFixed(opts.decimals ?? 1)}</text>
    <line x1="${xAvg}" y1="${padT + 14}" x2="${xAvg}" y2="${padT + ph}" stroke="var(--terra)" stroke-width="2.2" stroke-dasharray="2,3"/>
    <text x="${W / 2}" y="${H - 3}" text-anchor="middle" font-size="14" font-weight="600" fill="var(--muted)">${esc(opts.xLabel || '')}</text>
  </svg>`;
}

export function splitHistogramSVG(placedVals, notPlacedVals, opts = {}) {
  if (!placedVals.length && !notPlacedVals.length) return '<div class="empty-state">No observations in view.</div>';
  const all = [...placedVals, ...notPlacedVals];
  const bins = opts.bins || 9;
  const minV = opts.min != null ? opts.min : Math.min(...all);
  const maxV = opts.max != null ? opts.max : Math.max(...all);
  const step = (maxV - minV) / bins || 1;
  const rows = Array.from({ length: bins }, (_, i) => {
    const lo = minV + i * step, hi = lo + step;
    const inBin = arr => arr.filter(v => (i === bins - 1 ? v >= lo && v <= hi : v >= lo && v < hi)).length;
    const pPct = placedVals.length ? (100 * inBin(placedVals)) / placedVals.length : 0;
    const npPct = notPlacedVals.length ? (100 * inBin(notPlacedVals)) / notPlacedVals.length : 0;
    return { lo, hi, pPct, npPct, pC: inBin(placedVals), npC: inBin(notPlacedVals) };
  });

  const W = 680, H = 300, padL = 56, padR = 20, padT = 26, padB = 52;
  const pw = W - padL - padR, ph = H - padT - padB;
  const maxP = Math.max(10, ...rows.flatMap(r => [r.pPct, r.npPct]));
  const yAt = p => padT + ph - (p / maxP) * ph;
  const gw = pw / bins, bw = (gw - 6) / 2;

  const grid = [0, 0.25, 0.5, 0.75, 1].map(f => {
    const p = Math.round(maxP * f);
    const y = yAt(p).toFixed(1);
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--line)" stroke-dasharray="3,3"/>
      <text x="${padL - 8}" y="${Number(y) + 5}" text-anchor="end" font-size="14" fill="var(--muted)">${p}%</text>`;
  }).join('');

  const bars = rows.map((r, i) => {
    const gx = padL + i * gw + 3;
    const d = opts.decimals ?? 1;
    const tipP = `${r.lo.toFixed(d)}–${r.hi.toFixed(d)}\nPlaced: ${r.pC} (${r.pPct.toFixed(1)}% of placed)`;
    const tipN = `${r.lo.toFixed(d)}–${r.hi.toFixed(d)}\nNot placed: ${r.npC} (${r.npPct.toFixed(1)}% of unplaced)`;
    return `
      <rect x="${gx.toFixed(1)}" y="${yAt(r.pPct).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, padT + ph - yAt(r.pPct)).toFixed(1)}" fill="var(--teal)" rx="3" tabindex="0" data-tip="${esc(tipP)}"/>
      <rect x="${(gx + bw + 1).toFixed(1)}" y="${yAt(r.npPct).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, padT + ph - yAt(r.npPct)).toFixed(1)}" fill="var(--terra)" rx="3" tabindex="0" data-tip="${esc(tipN)}"/>
      <text x="${(gx + bw).toFixed(1)}" y="${H - 22}" text-anchor="middle" font-size="13" fill="var(--ink-2)">${r.lo.toFixed(d)}</text>
    `;
  }).join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="svg-chart" role="img" aria-label="${esc(opts.ariaLabel || 'Split distribution histogram')}">
    <text x="${padL}" y="16" font-size="14" font-weight="600" fill="var(--muted)">Share within group (%)</text>
    ${grid}
    <line x1="${padL}" y1="${padT + ph}" x2="${W - padR}" y2="${padT + ph}" stroke="var(--line-strong)" stroke-width="1.5"/>
    ${bars}
    <text x="${W / 2}" y="${H - 3}" text-anchor="middle" font-size="14" font-weight="600" fill="var(--muted)">${esc(opts.xLabel || '')}</text>
  </svg>`;
}

export function scatterSVG(points, opts = {}) {
  // points: [{ x, y, color, tip, r }]
  if (!points || !points.length) return '<div class="empty-state">No paired records to plot.</div>';
  const W = 760, H = opts.height || 380, padL = 64, padR = 26, padT = 26, padB = 56;
  const pw = W - padL - padR, ph = H - padT - padB;
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const xMin = opts.xMin != null ? opts.xMin : Math.min(...xs);
  const xMax = opts.xMax != null ? opts.xMax : Math.max(...xs);
  const yMin = opts.yMin != null ? opts.yMin : Math.min(...ys);
  const yMax = opts.yMax != null ? opts.yMax : Math.max(...ys);
  const xSpan = xMax - xMin || 1, ySpan = yMax - yMin || 1;
  const xAt = x => padL + ((x - xMin) / xSpan) * pw;
  const yAt = y => padT + ph - ((y - yMin) / ySpan) * ph;

  const gridY = Array.from({ length: 5 }, (_, i) => {
    const v = yMin + (ySpan * i) / 4;
    const y = yAt(v).toFixed(1);
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--line)" stroke-dasharray="3,3"/>
      <text x="${padL - 10}" y="${Number(y) + 5}" text-anchor="end" font-size="14" fill="var(--muted)">${v.toFixed(opts.yDecimals ?? 1)}</text>`;
  }).join('');

  const gridX = Array.from({ length: 5 }, (_, i) => {
    const v = xMin + (xSpan * i) / 4;
    const x = xAt(v).toFixed(1);
    return `<line x1="${x}" y1="${padT}" x2="${x}" y2="${padT + ph}" stroke="var(--line)" stroke-dasharray="3,3"/>
      <text x="${x}" y="${H - 24}" text-anchor="middle" font-size="14" fill="var(--muted)">${v.toFixed(opts.xDecimals ?? 1)}</text>`;
  }).join('');

  let trendLine = '';
  if (opts.showTrend && points.length > 5) {
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = ys.reduce((a, b) => a + b, 0) / ys.length;
    let numS = 0, denS = 0;
    for (let i = 0; i < xs.length; i++) { numS += (xs[i] - mx) * (ys[i] - my); denS += (xs[i] - mx) ** 2; }
    const slope = denS ? numS / denS : 0;
    const intercept = my - slope * mx;
    const y1 = Math.max(yMin, Math.min(yMax, slope * xMin + intercept));
    const y2 = Math.max(yMin, Math.min(yMax, slope * xMax + intercept));
    trendLine = `<line x1="${xAt(xMin).toFixed(1)}" y1="${yAt(y1).toFixed(1)}" x2="${xAt(xMax).toFixed(1)}" y2="${yAt(y2).toFixed(1)}" stroke="var(--navy)" stroke-width="2.5" stroke-dasharray="6,4"/>`;
  }

  const dots = points.map(p => `<circle cx="${xAt(p.x).toFixed(1)}" cy="${yAt(p.y).toFixed(1)}" r="${p.r || 4.5}" fill="${p.color || 'var(--teal)'}" fill-opacity="0.72" stroke="#fff" stroke-width="0.8" tabindex="0" data-tip="${esc(p.tip || '')}"/>`).join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="svg-chart" role="img" aria-label="${esc(opts.ariaLabel || 'Scatter plot')}">
    <text x="${padL}" y="16" font-size="14.5" font-weight="600" fill="var(--muted)">${esc(opts.yLabel || '')}</text>
    ${gridY}${gridX}
    <line x1="${padL}" y1="${padT + ph}" x2="${W - padR}" y2="${padT + ph}" stroke="var(--line-strong)" stroke-width="1.5"/>
    ${dots}${trendLine}
    <text x="${W / 2}" y="${H - 4}" text-anchor="middle" font-size="14.5" font-weight="600" fill="var(--muted)">${esc(opts.xLabel || '')}</text>
  </svg>`;
}

export function corrHeatmapHTML(labels, matrix) {
  const cellBg = r => {
    if (r >= 0.999) return '#132238';
    if (r >= 0) {
      const a = Math.min(0.85, 0.08 + r * 0.85);
      return `rgba(18, 137, 125, ${a.toFixed(2)})`;
    }
    const a = Math.min(0.85, 0.08 + Math.abs(r) * 0.85);
    return `rgba(196, 97, 30, ${a.toFixed(2)})`;
  };
  const cellInk = r => (Math.abs(r) >= 0.42 ? '#ffffff' : '#132238');

  return `<div class="corr-wrap">
    <table class="corr-tbl">
      <thead>
        <tr>
          <th></th>
          ${labels.map(l => `<th>${esc(l)}</th>`).join('')}
        </tr>
      </thead>
      <tbody>
        ${matrix.map((row, i) => `<tr>
          <th class="row-h">${esc(labels[i])}</th>
          ${row.map((r, j) => `<td style="background:${cellBg(r)};color:${cellInk(r)}" tabindex="0" data-tip="${esc(`${labels[i]} × ${labels[j]}\nPearson r = ${r.toFixed(2)}`)}">${r.toFixed(2)}</td>`).join('')}
        </tr>`).join('')}
      </tbody>
    </table>
  </div>`;
}

export function elbowSilhouetteSVG(kEval) {
  const W = 680, H = 290, padL = 62, padR = 62, padT = 28, padB = 48;
  const pw = W - padL - padR, ph = H - padT - padB;
  const xAt = i => padL + (i * pw) / (kEval.length - 1);
  const inMin = Math.min(...kEval.map(d => d.inertia)) * 0.95;
  const inMax = Math.max(...kEval.map(d => d.inertia)) * 1.03;
  const yIn = v => padT + ph - ((v - inMin) / (inMax - inMin || 1)) * ph;
  const ySil = s => padT + ph - (Math.max(0, Math.min(0.4, s)) / 0.4) * ph;

  const pIn = kEval.map((d, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yIn(d.inertia).toFixed(1)}`).join(' ');
  const pSil = kEval.map((d, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${ySil(d.silhouette).toFixed(1)}`).join(' ');

  const grid = [0, 0.1, 0.2, 0.3, 0.4].map(s => {
    const y = ySil(s).toFixed(1);
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--line)" stroke-dasharray="3,3"/>
      <text x="${W - padR + 8}" y="${Number(y) + 5}" text-anchor="start" font-size="13.5" fill="var(--terra)">${s.toFixed(2)}</text>`;
  }).join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="svg-chart" role="img" aria-label="K-means elbow inertia and silhouette score">
    <text x="${padL}" y="16" font-size="14" font-weight="700" fill="var(--navy)">Inertia (Elbow)</text>
    <text x="${W - padR}" y="16" text-anchor="end" font-size="14" font-weight="700" fill="var(--terra)">Silhouette Score</text>
    ${grid}
    <line x1="${padL}" y1="${padT + ph}" x2="${W - padR}" y2="${padT + ph}" stroke="var(--line-strong)"/>
    <path d="${pIn}" fill="none" stroke="var(--navy)" stroke-width="3"/>
    <path d="${pSil}" fill="none" stroke="var(--terra)" stroke-width="3" stroke-dasharray="6,4"/>
    ${kEval.map((d, i) => `
      <circle cx="${xAt(i).toFixed(1)}" cy="${yIn(d.inertia).toFixed(1)}" r="6" fill="var(--navy)" stroke="#fff" stroke-width="2" tabindex="0" data-tip="k=${d.k} clusters\nInertia: ${d.inertia}\nSilhouette: ${d.silhouette}"/>
      <circle cx="${xAt(i).toFixed(1)}" cy="${ySil(d.silhouette).toFixed(1)}" r="6" fill="var(--terra)" stroke="#fff" stroke-width="2" tabindex="0" data-tip="k=${d.k} clusters\nSilhouette: ${d.silhouette}\nInertia: ${d.inertia}"/>
      <text x="${xAt(i).toFixed(1)}" y="${(ySil(d.silhouette) - 11).toFixed(1)}" text-anchor="middle" font-size="13.5" font-weight="700" fill="var(--terra)">${d.silhouette.toFixed(3)}</text>
      <text x="${xAt(i).toFixed(1)}" y="${H - 18}" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">k = ${d.k}</text>
    `).join('')}
  </svg>`;
}

export function dualLineChart(points, opts = {}) {
  const W = 740, H = 310, padL = 58, padR = 28, padT = 26, padB = 52;
  const pw = W - padL - padR, ph = H - padT - padB;
  const xAt = idx => padL + (points.length > 1 ? (idx * pw) / (points.length - 1) : pw / 2);
  const yAt = val => padT + ph - (Math.max(0, Math.min(100, val)) / 100) * ph;

  const pathFor = key => points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yAt(p[key]).toFixed(1)}`).join(' ');
  const gridY = [0, 25, 50, 75, 100].map(v => {
    const y = yAt(v).toFixed(1);
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--line)" stroke-dasharray="3,3"/>
      <text x="${padL - 10}" y="${Number(y) + 5}" text-anchor="end" font-size="14.5" fill="var(--muted)">${v}%</text>`;
  }).join('');

  const dotsA = points.map((p, i) => `
    <circle cx="${xAt(i).toFixed(1)}" cy="${yAt(p.a).toFixed(1)}" r="7" fill="var(--teal)" stroke="#fff" stroke-width="2" tabindex="0" data-tip="${esc(p.tipA)}" style="cursor:pointer"/>
    <text x="${xAt(i).toFixed(1)}" y="${(yAt(p.a) - 13).toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="var(--teal)">${Math.round(p.a)}%</text>`).join('');
  const dotsB = points.map((p, i) => `
    <circle cx="${xAt(i).toFixed(1)}" cy="${yAt(p.b).toFixed(1)}" r="7" fill="var(--terra)" stroke="#fff" stroke-width="2" tabindex="0" data-tip="${esc(p.tipB)}" style="cursor:pointer"/>
    <text x="${xAt(i).toFixed(1)}" y="${(yAt(p.b) + 23).toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="var(--terra)">${Math.round(p.b)}%</text>`).join('');
  const xTicks = points.map((p, i) => `<text x="${xAt(i).toFixed(1)}" y="${H - 22}" text-anchor="middle" font-size="15.5" font-weight="700" fill="var(--ink)">${esc(p.xLabel)}</text>`).join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="svg-chart" role="img" aria-label="${esc(opts.ariaLabel || 'Dual line chart')}">
    ${gridY}
    <line x1="${padL}" y1="${padT + ph}" x2="${W - padR}" y2="${padT + ph}" stroke="var(--line-strong)" stroke-width="1.5"/>
    <path d="${pathFor('a')}" fill="none" stroke="var(--teal)" stroke-width="3.6"/>
    <path d="${pathFor('b')}" fill="none" stroke="var(--terra)" stroke-width="3.6"/>
    ${dotsA}${dotsB}${xTicks}
    <text x="${W / 2}" y="${H - 3}" text-anchor="middle" font-size="14.5" font-weight="600" fill="var(--muted)">${esc(opts.xLabel || '')}</text>
  </svg>`;
}

export function semesterLineChart(records) {
  if (!records || !records.length) {
    return '<div class="empty-state">Add semester entries below to view your SGPA, CGPA, and coding score progression.</div>';
  }
  const sorted = [...records].sort((a, b) => a.semester - b.semester);
  const W = 680, H = 290, padL = 54, padR = 54, padT = 24, padB = 48;
  const pw = W - padL - padR, ph = H - padT - padB;
  const xAt = i => padL + (sorted.length > 1 ? (i * pw) / (sorted.length - 1) : pw / 2);
  const yCgpa = v => padT + ph - ((Math.max(4, Math.min(10, v)) - 4) / 6) * ph;
  const yPct = v => padT + ph - (Math.max(0, Math.min(100, v)) / 100) * ph;

  const grid = [4, 6, 8, 10].map(g => {
    const y = yCgpa(g).toFixed(1);
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--line)" stroke-dasharray="3,3"/>
      <text x="${padL - 10}" y="${Number(y) + 5}" text-anchor="end" font-size="14" font-weight="600" fill="var(--navy)">${g.toFixed(1)}</text>`;
  }).join('');

  const rightAxis = [0, 50, 100].map(v => {
    const y = yPct(v).toFixed(1);
    return `<text x="${W - padR + 10}" y="${Number(y) + 5}" text-anchor="start" font-size="14" fill="var(--muted)">${v}</text>`;
  }).join('');

  const lineFor = (key, fn) => {
    const pts = sorted.map((r, i) => (r[key] != null ? [xAt(i), fn(r[key])] : null)).filter(Boolean);
    if (pts.length < 2) return '';
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  };

  const dots = (key, fn, color, unit) => sorted.map((r, i) => {
    if (r[key] == null) return '';
    const tip = `Semester ${r.semester}\n${unit}: ${r[key]}`;
    return `<circle cx="${xAt(i).toFixed(1)}" cy="${fn(r[key]).toFixed(1)}" r="6.5" fill="${color}" stroke="#fff" stroke-width="2" tabindex="0" data-tip="${esc(tip)}"/>`;
  }).join('');

  const xLabels = sorted.map((r, i) => `<text x="${xAt(i).toFixed(1)}" y="${H - 14}" text-anchor="middle" font-size="15" font-weight="600" fill="var(--ink-2)">Sem ${r.semester}</text>`).join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="svg-chart" role="img" aria-label="Semester progression chart">
    ${grid}${rightAxis}
    <line x1="${padL}" y1="${padT + ph}" x2="${W - padR}" y2="${padT + ph}" stroke="var(--line-strong)"/>
    <path d="${lineFor('cgpa_cumulative', yCgpa)}" fill="none" stroke="var(--navy)" stroke-width="3.2"/>
    <path d="${lineFor('sgpa', yCgpa)}" fill="none" stroke="var(--teal)" stroke-width="2.6" stroke-dasharray="5,4"/>
    <path d="${lineFor('coding_practice', yPct)}" fill="none" stroke="var(--terra)" stroke-width="2.6"/>
    ${dots('cgpa_cumulative', yCgpa, 'var(--navy)', 'Cumulative CGPA')}
    ${dots('sgpa', yCgpa, 'var(--teal)', 'Semester SGPA')}
    ${dots('coding_practice', yPct, 'var(--terra)', 'Coding Score')}
    ${xLabels}
  </svg>`;
}

export function groupedBarChart(groups, series, opts = {}) {
  const W = 680, H = 300, padL = 52, padR = 20, padT = 24, padB = 48;
  const pw = W - padL - padR, ph = H - padT - padB;
  const maxVal = opts.max || Math.max(10, ...series.flatMap(s => s.values));
  const yAt = v => padT + ph - (v / maxVal) * ph;
  const groupW = pw / groups.length;
  const barW = Math.min(38, (groupW * 0.72) / series.length);

  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => {
    const val = Math.round(maxVal * f);
    const y = yAt(val).toFixed(1);
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--line)" stroke-dasharray="3,3"/>
      <text x="${padL - 8}" y="${Number(y) + 5}" text-anchor="end" font-size="14" fill="var(--muted)">${val}${opts.unitSuffix || ''}</text>`;
  }).join('');

  const bars = groups.map((g, gi) => {
    const gx = padL + gi * groupW + (groupW - barW * series.length) / 2;
    const cols = series.map((s, si) => {
      const v = s.values[gi] || 0;
      const x = gx + si * barW;
      const y = yAt(v);
      const h = padT + ph - y;
      const tip = `${g} · ${s.name}: ${v}${opts.unitSuffix || ''}`;
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(barW - 3).toFixed(1)}" height="${Math.max(2, h).toFixed(1)}" fill="${s.color}" rx="4" tabindex="0" data-tip="${esc(tip)}" style="cursor:pointer"/>`;
    }).join('');
    const lx = padL + gi * groupW + groupW / 2;
    return `${cols}<text x="${lx.toFixed(1)}" y="${H - 16}" text-anchor="middle" font-size="15.5" font-weight="700" fill="var(--ink)">${esc(g)}</text>`;
  }).join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="svg-chart" role="img" aria-label="${esc(opts.ariaLabel || 'Grouped comparison chart')}">
    ${ticks}
    <line x1="${padL}" y1="${padT + ph}" x2="${W - padR}" y2="${padT + ph}" stroke="var(--line-strong)"/>
    ${bars}
  </svg>`;
}

export function readinessRing(score) {
  const s = Math.max(0, Math.min(100, Number(score || 0)));
  const R = 54;
  const C = 2 * Math.PI * R;
  const dash = (C * s) / 100;
  const color = s >= 70 ? 'var(--teal)' : s >= 45 ? 'var(--navy)' : 'var(--terra)';
  return `<svg viewBox="0 0 136 136" style="width:136px;height:136px;flex:none" role="img" aria-label="Readiness indicator ${s} out of 100">
    <circle cx="68" cy="68" r="${R}" fill="none" stroke="var(--surface-soft)" stroke-width="13"/>
    <circle cx="68" cy="68" r="${R}" fill="none" stroke="${color}" stroke-width="13" stroke-linecap="round"
      stroke-dasharray="${dash.toFixed(1)} ${(C - dash).toFixed(1)}" transform="rotate(-90 68 68)"/>
    <text x="68" y="65" text-anchor="middle" font-size="32" font-weight="800" fill="var(--navy)">${s}</text>
    <text x="68" y="86" text-anchor="middle" font-size="13" font-weight="600" fill="var(--muted)">out of 100</text>
  </svg>`;
}
