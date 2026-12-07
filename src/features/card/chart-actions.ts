/**
 * The Chart — export actions (M1-T10, ux-flows Flow 5).
 *
 * PNG: the SVG master is serialised, drawn to a 1080×1350 canvas, and
 * downloaded — all in-browser, no dependencies, no server. The SVG
 * carries its own paper palette and generic font stacks, so the
 * raster looks like the chart even where the display webfont is not
 * available to the canvas (SVG-as-image cannot load external
 * resources; the fallback stack is the honest rendering there).
 *
 * Copy: the share link carries the chart SNAPSHOT in `?s=` (see
 * chart-model.ts) — the model, never the raw save.
 */

import { encodeChartSnapshot, type ChartModel } from "./chart-model";

export const CHART_SVG_ID = "gq-chart-svg";

/** Serialise the rendered master and download it as a 1080×1350 PNG. */
export async function downloadChartPng(
  model: ChartModel,
  elementId: string = CHART_SVG_ID,
): Promise<boolean> {
  const svg = document.getElementById(elementId);
  if (!(svg instanceof SVGSVGElement)) return false;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", "1080");
  clone.setAttribute("height", "1350");
  clone.removeAttribute("style");
  const text = new XMLSerializer().serializeToString(clone);
  const url = URL.createObjectURL(new Blob([text], { type: "image/svg+xml;charset=utf-8" }));

  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("svg raster failed"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0, 1080, 1350);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) return false;
    const pngUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = pngUrl;
    a.download = `genai-quest-chart-${model.date}.png`;
    a.click();
    URL.revokeObjectURL(pngUrl);
    return true;
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The shareable link for a chart: live URL + the snapshot in `?s=`. */
export function chartShareUrl(model: ChartModel): string {
  const base = `${window.location.origin}/GenAI-quest/card`;
  return `${base}?s=${encodeChartSnapshot(model)}`;
}

/** Copy text with a textarea fallback for older browsers. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
