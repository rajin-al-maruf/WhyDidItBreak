import { useEffect, useState } from 'react';
import { getIssueAnalysis, analyzeIssue, generateIssueFix } from '../../api/projectApi';
import {
  ActivityIcon,
  AlertCircleIcon,
  Loader2Icon,
  RefreshCwIcon,
  CopyIcon,
  CheckIcon,
} from '../common/Icons';

const CONFIDENCE_STYLES = {
  high: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
  medium: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
  low: 'bg-red-500/10 border-red-500/20 text-red-400',
};

const AiAnalysisCard = ({ projectId, issueId }) => {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [generatingFix, setGeneratingFix] = useState(false);
  const [copiedFix, setCopiedFix] = useState(false);

  const handleGenerateFix = async () => {
    setGeneratingFix(true);
    setError('');
    try {
      const data = await generateIssueFix(projectId, issueId);
      setAnalysis(data.analysis);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Fix suggestion is currently unavailable. Please try again later.'
      );
    } finally {
      setGeneratingFix(false);
    }
  };

  const handleCopyFix = async () => {
    if (!analysis?.suggestedCode) return;
    try {
      await navigator.clipboard.writeText(analysis.suggestedCode);
      setCopiedFix(true);
      setTimeout(() => setCopiedFix(false), 2000);
    } catch {
      // Clipboard fallback
    }
  };

  useEffect(() => {
    let active = true;

    const loadSavedAnalysis = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await getIssueAnalysis(projectId, issueId);
        if (active) {
          setAnalysis(data.analysis || null);
        }
      } catch {
        // Keep page usable even if saved analysis lookup fails
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadSavedAnalysis();
    return () => {
      active = false;
    };
  }, [projectId, issueId]);

  const handleAnalyze = async () => {
    setAnalyzing(true);
    setError('');
    try {
      const data = await analyzeIssue(projectId, issueId);
      setAnalysis(data.analysis);
    } catch (err) {
      setError(
        err.response?.data?.message || 'AI analysis is currently unavailable. Please try again later.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const confidenceStyle =
    CONFIDENCE_STYLES[analysis?.confidence] || CONFIDENCE_STYLES.medium;

  const evidenceItems = analysis?.evidenceSummary
    ? [
        { label: 'Stack Trace', used: analysis.evidenceSummary.hasStack },
        { label: 'Source Code', used: analysis.evidenceSummary.hasSourceCode },
        { label: 'Commits', used: analysis.evidenceSummary.hasCommits },
        { label: 'Deployments', used: analysis.evidenceSummary.hasDeployments },
      ]
    : [];

  return (
    <div className="rounded-2xl border border-purple-500/25 bg-linear-to-br from-purple-950/25 via-zinc-900/60 to-zinc-950/70 p-5 backdrop-blur-xl shadow-2xl space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-500/15 border border-purple-500/30 text-purple-300">
            <ActivityIcon className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">AI Root-Cause Analysis</h2>
            <p className="text-[11px] text-zinc-400">
              Evidence-based diagnosis combining stack trace, GitHub, and release context.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleAnalyze}
          disabled={analyzing || loading}
          className="inline-flex items-center gap-1.5 rounded-xl bg-purple-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-purple-600/20 hover:bg-purple-500 transition cursor-pointer disabled:opacity-50"
        >
          {analyzing ? (
            <>
              <Loader2Icon className="h-3.5 w-3.5" />
              <span>Analyzing...</span>
            </>
          ) : analysis ? (
            <>
              <RefreshCwIcon className="h-3.5 w-3.5" />
              <span>Re-analyze</span>
            </>
          ) : (
            <span>Analyze Root Cause</span>
          )}
        </button>
      </div>

      {/* Error State (non-blocking) */}
      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-300"
        >
          <AlertCircleIcon className="h-4 w-4 shrink-0 text-amber-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading Saved Analysis */}
      {loading && (
        <div className="h-16 rounded-xl bg-zinc-900/50 animate-pulse" />
      )}

      {/* Empty State */}
      {!loading && !analysis && !error && (
        <div className="rounded-xl border border-white/6 bg-zinc-950/40 p-4 text-xs text-zinc-400">
          Click <span className="text-purple-300 font-medium">Analyze Root Cause</span> to let the AI inspect this issue&apos;s stack trace, GitHub source, and recent deployments.
        </div>
      )}

      {/* Analysis Result */}
      {!loading && analysis && (
        <div className="space-y-4 border-t border-white/6 pt-4">
          {/* Confidence & Evidence Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${confidenceStyle}`}
            >
              {analysis.confidence} confidence
            </span>
            {evidenceItems.map((item) => (
              <span
                key={item.label}
                className={`rounded-md border px-2 py-0.5 text-[10px] font-medium ${
                  item.used
                    ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300'
                    : 'border-zinc-800 bg-zinc-900/60 text-zinc-500 line-through'
                }`}
              >
                {item.label}
              </span>
            ))}
          </div>

          {/* Probable Cause */}
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
              Probable Root Cause
            </h3>
            <p className="text-xs leading-relaxed text-zinc-200 whitespace-pre-line">
              {analysis.probableCause}
            </p>
          </div>

          {/* Uncertainty & Missing Evidence */}
          {(analysis.uncertaintyNotes || analysis.missingEvidence?.length > 0) && (
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3.5 space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                Uncertainty & Missing Evidence
              </h3>
              {analysis.uncertaintyNotes && (
                <p className="text-xs text-zinc-300 leading-relaxed">
                  {analysis.uncertaintyNotes}
                </p>
              )}
              {analysis.missingEvidence?.length > 0 && (
                <ul className="list-disc list-inside space-y-1 text-[11px] text-zinc-400">
                  {analysis.missingEvidence.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Suggested Fix (FR-11) */}
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/10 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                  Suggested Fix (Advisory)
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Developer review required — suggestions are never applied automatically.
                </p>
              </div>

              <button
                type="button"
                onClick={handleGenerateFix}
                disabled={generatingFix || analyzing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 transition cursor-pointer disabled:opacity-50"
              >
                {generatingFix ? (
                  <>
                    <Loader2Icon className="h-3.5 w-3.5" />
                    <span>Generating Fix...</span>
                  </>
                ) : analysis.fixExplanation ? (
                  <>
                    <RefreshCwIcon className="h-3.5 w-3.5" />
                    <span>Regenerate Fix</span>
                  </>
                ) : (
                  <span>Suggest Fix</span>
                )}
              </button>
            </div>

            {analysis.fixExplanation && (
              <div className="space-y-3 pt-1">
                <p className="text-xs leading-relaxed text-zinc-200 whitespace-pre-line">
                  {analysis.fixExplanation}
                </p>

                {analysis.suggestedCode && (
                  <div className="rounded-xl border border-white/[0.08] bg-zinc-950/80 overflow-hidden">
                    <div className="flex items-center justify-between border-b border-white/[0.06] bg-zinc-900/60 px-3 py-2">
                      <span className="text-[11px] font-mono text-zinc-400">
                        Suggested Code Example
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyFix}
                        className="flex items-center gap-1 rounded-md border border-white/[0.06] bg-zinc-800/80 px-2 py-1 text-[10px] font-medium text-zinc-300 hover:text-white transition cursor-pointer"
                      >
                        {copiedFix ? (
                          <>
                            <CheckIcon className="h-3 w-3 text-emerald-400" />
                            <span className="text-emerald-400">Copied!</span>
                          </>
                        ) : (
                          <>
                            <CopyIcon className="h-3 w-3 text-zinc-400" />
                            <span>Copy Code</span>
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="p-3 overflow-x-auto font-mono text-xs text-emerald-200 leading-relaxed">
                      <code>{analysis.suggestedCode}</code>
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Advisory Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 pt-1">
            <span>Advisory diagnosis only — verify against your codebase.</span>
            <span className="font-mono">
              {analysis.model} • {new Date(analysis.generatedAt).toLocaleString()}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default AiAnalysisCard;