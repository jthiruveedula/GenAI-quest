import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { loadLevelsAsync, loadLevels, loadWorlds } from "../content/loader";
import { exportProgress } from "../storage/progress";
import { ContentLoadError } from "../components/ErrorBoundary";
import { useProgress } from "../components/progress-context";
import { PageHead } from "../components/atlas/PageHead";
import { ViewTransitionLink } from "../components/ViewTransitionLink";
import {
  buildChartModel,
  chartTextSummary,
  decodeChartSnapshot,
  type ChartModel,
} from "../features/card/chart-model";
import { ChartSvg } from "../features/card/ChartSvg";
import { ChartErrorBoundary } from "../features/card/ChartErrorBoundary";
import {
  chartShareUrl,
  copyText,
  downloadChartPng,
  CHART_SVG_ID,
} from "../features/card/chart-actions";
import "../styles/records.css";

/**
 * The Chart (route `/card`) — M1-T10: the one SVG master
 * (src/features/card) rendered from the learner's actual progress
 * and lab artefacts, with the Flow 5 actions: download the PNG,
 * copy the share link (snapshot state in `?s=`, per §7.7 — the card
 * links to the live URL and the state travels in the link), or copy
 * the progress JSON. A visitor opening a shared link sees the
 * snapshot chart, labelled as a snapshot — never their own save.
 *
 * The animated version of the chart is Remotion's (rendered in CI),
 * never runtime code (M-20) — the page says so rather than promising
 * an in-app animation it does not have.
 */
export default function CardPage() {
  const { progress } = useProgress();
  const [searchParams] = useSearchParams();
  const [levelsLoaded, setLevelsLoaded] = useState(false);
  // Load-failure surface (code-review H-1, the pattern the map and
  // world pages already use): a rejected load shows ContentLoadError;
  // retry re-runs the effect against the loader's cleared pending
  // entry. A shared snapshot (?s=) does not depend on this load, so
  // the error only replaces the own-chart path — a visitor reading
  // someone else's chart is never blocked by it.
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    void loadLevelsAsync()
      .then(() => {
        if (live) setLevelsLoaded(true);
      })
      .catch(() => {
        if (live) setLoadError(true);
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  const sharedParam = searchParams.get("s");
  const sharedModel = useMemo(
    () => (sharedParam ? decodeChartSnapshot(sharedParam) : null),
    [sharedParam],
  );
  const sharedInvalid = sharedParam !== null && sharedModel === null;

  const ownModel: ChartModel | null = useMemo(
    () =>
      levelsLoaded
        ? buildChartModel(progress, loadWorlds(), loadLevels())
        : null,
    [levelsLoaded, progress],
  );

  const model = sharedModel ?? ownModel;
  const isShared = sharedModel !== null;

  const doDownload = () => {
    if (!model) return;
    setBusy(true);
    void downloadChartPng(model, CHART_SVG_ID).then((ok) => {
      setBusy(false);
      setNote(
        ok
          ? "PNG downloaded — 1080×1350, ready to share wherever you share things."
          : "The PNG could not be rendered in this browser. The chart above still screenshots cleanly.",
      );
    });
  };

  const doCopyLink = () => {
    if (!ownModel) return;
    void copyText(chartShareUrl(ownModel)).then((ok) =>
      setNote(
        ok
          ? "Chart link copied. It carries a snapshot of this chart — not your save file."
          : "Copying was refused by the browser. The address bar holds the plain card link.",
      ),
    );
  };

  const doCopyJson = () => {
    void copyText(exportProgress()).then((ok) =>
      setNote(
        ok
          ? "Progress JSON copied — the same envelope the Profile export downloads."
          : "Copying was refused by the browser. Use Export on the Profile page instead.",
      ),
    );
  };

  return (
    <div className="gq-page rec-page px-4 sm:px-6">
      <PageHead eyebrow="The Latent Atlas · Survey chart" title="Your Chart of Latent Space">
        <p>
          One chart, drawn from your own survey: the route inked to your real
          progress, the coastline generated from your token split and your
          sampling wheel, your Gatekeeper recall in mono.
        </p>
      </PageHead>

      {isShared && (
        <p
          role="status"
          className="mt-4 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-3 text-sm"
        >
          This is a shared chart — a snapshot another cartographer chose to
          send. It is not your save, and nothing here touches your progress.{" "}
          <ViewTransitionLink to="/card" className="text-[var(--brand)] underline">
            See your own chart
          </ViewTransitionLink>
        </p>
      )}
      {sharedInvalid && (
        <p
          role="status"
          className="mt-4 rounded-[var(--radius-card)] border border-dashed border-[var(--border)] p-3 text-sm text-inkmuted"
        >
          That shared-chart link could not be read, so here is your own chart
          instead.
        </p>
      )}

      {loadError && !isShared ? (
        <ContentLoadError
          what="Your chart data"
          onRetry={() => {
            setLoadError(false);
            setAttempt((a) => a + 1);
          }}
        />
      ) : !levelsLoaded && !isShared ? (
        <p role="status" className="rec-mono rec-status">
          Inking the chart…
        </p>
      ) : model ? (
        <div className="rec-card">
          <div className="rec-main">
            <ChartErrorBoundary
              fallback={
                <p
                  role="status"
                  className="rounded-[var(--radius-card)] border border-dashed border-[var(--border)] p-3 text-sm text-inkmuted"
                >
                  This chart could not be drawn — the snapshot was damaged in
                  a way the reader could not repair. Nothing was changed.{" "}
                  <ViewTransitionLink to="/card" className="text-[var(--brand)] underline">
                    See your own chart
                  </ViewTransitionLink>
                </p>
              }
            >
              <section aria-label="Your chart" className="gq-sheet rec-card__sheet">
                <div className="rec-card__chart">
                  <ChartSvg model={model} elementId={CHART_SVG_ID} />
                </div>
              </section>
            </ChartErrorBoundary>
          </div>

          {/* The chart in text (a11y M-2): every datum the SVG draws,
              as a visually-hidden summary for non-visual readers. */}
          <section aria-label="Your chart in text" className="sr-only">
            <h2>Your chart in text</h2>
            <ul>
              {chartTextSummary(model).map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </section>

          <div className="rec-rail">
            {!isShared && (
              <div className="rec-btns">
                <button
                  type="button"
                  disabled={busy}
                  onClick={doDownload}
                  className="rec-btn rec-btn--primary"
                >
                  Download PNG
                </button>
                <button type="button" onClick={doCopyLink} className="rec-btn">
                  Copy chart link
                </button>
                <button type="button" onClick={doCopyJson} className="rec-btn">
                  Copy progress JSON
                </button>
              </div>
            )}
            {note && (
              <p role="status" className="text-sm">
                {note}
              </p>
            )}
            <div className="rec-rows">
              <p className="rec-note">
                What you share is this picture — your save file never leaves the
                browser unless you export it yourself.
              </p>
              <p className="rec-note">
                This release shares a still chart: the PNG above is the one to
                save and send.
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
