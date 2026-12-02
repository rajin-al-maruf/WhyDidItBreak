import { useEffect, useState } from 'react';
import { getProjectDeployments, createDeployment } from '../../api/projectApi';
import {GitBranchIcon, PlusIcon, Loader2Icon, AlertCircleIcon, CheckCircleIcon } from '../common/Icons';

const DeploymentsSection = ({ projectId }) => {
  const [deployments, setDeployments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [release, setRelease] = useState('');
  const [environment, setEnvironment] = useState('production');
  const [commitSha, setCommitSha] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;

    const loadDeployments = async () => {
      setLoading(true);
      try {
        const data = await getProjectDeployments(projectId);
        if (active) {
          setDeployments(data.deployments || []);
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Unable to load deployments.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadDeployments();
    return () => {
      active = false;
    };
  }, [projectId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!release.trim()) return;

    setError('');
    setSuccess('');
    setIsSaving(true);

    try {
      const data = await createDeployment(projectId, {
        release: release.trim(),
        environment,
        commitSha: commitSha.trim() || undefined,
      });

      setDeployments((prev) => [data.deployment, ...prev].slice(0, 10));
      setRelease('');
      setCommitSha('');
      setSuccess(`Recorded release ${data.deployment.release}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record deployment.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-zinc-900/50 p-6 backdrop-blur-xl">
      <div className="flex items-center gap-2">
        <GitBranchIcon className="h-4 w-4 text-purple-400" />
        <h2 className="text-base font-semibold text-white">Releases & Deployments</h2>
      </div>
      <p className="mt-1 text-xs text-zinc-400">
        Record application releases so captured errors can be correlated with recent deployments.
      </p>

      {/* Form */}
      <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl">
        <input
          type="text"
          value={release}
          onChange={(e) => setRelease(e.target.value)}
          placeholder="Release (e.g. v1.0.0)"
          required
          disabled={isSaving}
          className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-3.5 py-2 text-xs text-zinc-200 placeholder-zinc-500 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
        />

        <select
          value={environment}
          onChange={(e) => setEnvironment(e.target.value)}
          disabled={isSaving}
          className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-3.5 py-2 text-xs text-zinc-200 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
        >
          <option value="production">production</option>
          <option value="staging">staging</option>
          <option value="development">development</option>
        </select>

        <input
          type="text"
          value={commitSha}
          onChange={(e) => setCommitSha(e.target.value)}
          placeholder="Commit SHA (optional)"
          disabled={isSaving}
          className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-3.5 py-2 text-xs font-mono text-zinc-200 placeholder-zinc-500 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
        />

        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={isSaving || !release.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-purple-600/20 hover:bg-purple-500 transition cursor-pointer disabled:opacity-50"
          >
            {isSaving ? <Loader2Icon className="h-3.5 w-3.5" /> : <PlusIcon className="h-3.5 w-3.5" />}
            <span>Record Deployment</span>
          </button>
        </div>
      </form>

      {error && (
        <div role="alert" className="mt-4 flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
          <AlertCircleIcon className="h-4 w-4 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div role="status" className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300">
          <CheckCircleIcon className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{success}</span>
        </div>
      )}

      {/* Recent Deployments List */}
      <div className="mt-6">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">
          Recent Deployments
        </h3>
        {loading ? (
          <p className="text-xs text-zinc-500">Loading deployments...</p>
        ) : deployments.length === 0 ? (
          <p className="text-xs text-zinc-500">No deployments recorded yet.</p>
        ) : (
          <div className="space-y-2 max-w-2xl">
            {deployments.map((dep) => (
              <div
                key={dep._id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-zinc-950/40 px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="rounded-md bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 font-mono font-semibold text-purple-300">
                    {dep.release}
                  </span>
                  <span className="rounded-md bg-zinc-800 px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                    {dep.environment}
                  </span>
                  {dep.commitSha && (
                    <span className="font-mono text-[11px] text-zinc-500 truncate">
                      {dep.commitSha.slice(0, 7)}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-zinc-500 shrink-0">
                  {new Date(dep.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DeploymentsSection;