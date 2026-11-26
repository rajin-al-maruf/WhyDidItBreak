import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getIssueSourceCode } from '../../api/projectApi';
import {GithubIcon, GitBranchIcon, AlertCircleIcon, Loader2Icon, ChevronRightIcon} from '../common/Icons';

const SourceCodeViewer = ({ projectId, issueId }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadSource = async () => {
      setLoading(true);
      setError('');

      try {
        const res = await getIssueSourceCode(projectId, issueId);
        if (active) {
          setData(res);
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Failed to fetch source code from GitHub.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadSource();

    return () => {
      active = false;
    };
  }, [projectId, issueId]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/8 bg-zinc-950/70 p-6 backdrop-blur-xl animate-pulse space-y-3">
        <div className="flex items-center gap-2">
          <Loader2Icon className="h-4 w-4 text-purple-400" />
          <span className="text-xs text-zinc-400">Loading GitHub source context...</span>
        </div>
        <div className="h-32 bg-zinc-900/40 rounded-xl" />
      </div>
    );
  }

  // State: GitHub not connected on this project
  if (data?.notConfigured) {
    return (
      <div className="rounded-2xl border border-white/8 bg-zinc-900/30 p-5 backdrop-blur-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
              <GithubIcon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-xs font-semibold text-zinc-200">Connect GitHub Repository</h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Link your repository to see live source code snippets, highlighted crash lines, and commit blame.
              </p>
            </div>
          </div>
          <Link
            to={`/projects/${projectId}/settings`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-purple-500/30 bg-purple-500/10 px-3 py-1.5 text-xs font-medium text-purple-300 hover:bg-purple-500/20 transition shrink-0"
          >
            <span>Connect Repository</span>
            <ChevronRightIcon className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  if (error || !data?.success) {
    return (
      <div className="rounded-2xl border border-white/8 bg-zinc-900/30 p-4 backdrop-blur-xl flex items-center gap-2.5 text-xs text-zinc-400">
        <AlertCircleIcon className="h-4 w-4 text-zinc-500 shrink-0" />
        <span>{error || data?.message || 'Source code context not available.'}</span>
      </div>
    );
  }

  const githubUrl = `https://github.com/${data.repo}/blob/${data.branch}/${data.filePath}#L${data.lineNumber}`;

  return (
    <div className="space-y-4">
      {/* Code Snippet Box */}
      <div className="rounded-2xl border border-white/8 bg-zinc-950/70 backdrop-blur-xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/6 bg-zinc-900/60 px-4 py-3">
          <div className="flex items-center gap-2 text-xs">
            <GithubIcon className="h-4 w-4 text-purple-400" />
            <span className="font-mono text-zinc-200 font-semibold">{data.filePath}</span>
            <span className="text-zinc-600">•</span>
            <span className="inline-flex items-center gap-1 rounded-md bg-zinc-800/80 px-2 py-0.5 text-[11px] font-mono text-zinc-300">
              <GitBranchIcon className="h-3 w-3" />
              {data.branch}
            </span>
            <span className="text-zinc-600">•</span>
            <span className="text-[11px] text-zinc-500">Line {data.lineNumber}</span>
          </div>

          <a
            href={githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-[11px] font-medium text-purple-400 hover:text-purple-300 transition"
          >
            <span>View on GitHub</span>
            <ChevronRightIcon className="h-3 w-3" />
          </a>
        </div>

        {/* Code Lines */}
        <div className="p-3 overflow-x-auto font-mono text-xs leading-relaxed space-y-0.5">
          {data.snippet.map((line) => (
            <div
              key={line.lineNumber}
              className={`flex items-start gap-3 px-2 py-1 rounded transition ${
                line.isErrorLine
                  ? 'bg-red-500/15 border-l-2 border-red-500 text-red-200 font-semibold shadow-inner'
                  : 'text-zinc-300 hover:bg-white/3'
              }`}
            >
              <span
                className={`w-7 shrink-0 text-right text-[11px] select-none ${
                  line.isErrorLine ? 'text-red-400 font-bold' : 'text-zinc-600'
                }`}
              >
                {line.lineNumber}
              </span>
              <span className="break-all whitespace-pre">{line.code || ' '}</span>
              {line.isErrorLine && (
                <span className="ml-auto shrink-0 text-[10px] uppercase font-bold text-red-400 bg-red-500/20 px-2 py-0.5 rounded">
                  Crash Line
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Recent Commits */}
      {data.commits && data.commits.length > 0 && (
        <div className="rounded-2xl border border-white/8 bg-zinc-900/40 p-4 backdrop-blur-xl">
          <div className="flex items-center gap-2 mb-3">
            <GitBranchIcon className="h-3.5 w-3.5 text-zinc-400" />
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Recent Commits for this file
            </h4>
          </div>
          <div className="space-y-2">
            {data.commits.map((commit) => (
              <a
                key={commit.sha}
                href={commit.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-zinc-950/40 border border-white/4 hover:border-purple-500/30 transition group text-xs"
              >
                <div className="min-w-0 flex items-center gap-2.5">
                  <span className="font-mono text-[11px] font-semibold text-purple-400 group-hover:underline">
                    {commit.sha}
                  </span>
                  <span className="truncate text-zinc-300 group-hover:text-white transition">
                    {commit.message}
                  </span>
                </div>
                <div className="shrink-0 text-[11px] text-zinc-500 flex items-center gap-2">
                  <span>{commit.author}</span>
                  <span>•</span>
                  <span>{new Date(commit.date).toLocaleDateString()}</span>
                </div>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default SourceCodeViewer;