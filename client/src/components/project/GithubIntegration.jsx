import { useState } from 'react';
import { updateProjectGithub } from '../../api/projectApi';
import {GithubIcon, GitBranchIcon, KeyIcon, EyeIcon, EyeOffIcon, Loader2Icon, CheckCircleIcon, AlertCircleIcon} from '../common/Icons';

const GithubIntegration = ({ project, onUpdate }) => {
  const [repo, setRepo] = useState(project?.github?.repo || '');
  const [branch, setBranch] = useState(project?.github?.branch || 'main');
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const isConnected = Boolean(project?.github?.enabled && project?.github?.repo);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setIsSaving(true);

    try {
      const data = await updateProjectGithub(project._id, {
        repo: repo.trim(),
        branch: branch.trim() || 'main',
        token: token.trim(),
        enabled: true,
      });

      setSuccess(data.message || 'GitHub repository connected successfully!');
      setToken(''); // Clear token input for security after saving
      if (onUpdate) {
        onUpdate({
          ...project,
          github: data.github,
        });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to connect GitHub repository.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDisconnect = async () => {
    setError('');
    setSuccess('');
    setIsDisconnecting(true);

    try {
      const data = await updateProjectGithub(project._id, {
        enabled: false,
      });

      setSuccess('GitHub integration disconnected.');
      setRepo('');
      setBranch('main');
      setToken('');
      if (onUpdate) {
        onUpdate({
          ...project,
          github: data.github,
        });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to disconnect GitHub.');
    } finally {
      setIsDisconnecting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-white/8 bg-zinc-900/50 p-6 backdrop-blur-xl">
      {/* Header & Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/6 pb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
            <GithubIcon className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-white">GitHub Integration</h2>
              {isConnected ? (
                <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Connected
                </span>
              ) : (
                <span className="flex items-center gap-1.5 rounded-full bg-zinc-800 border border-zinc-700 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />
                  Not Connected
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-zinc-400">
              Link an authorized GitHub repository to retrieve live source code snippets and recent commits when errors occur.
            </p>
          </div>
        </div>

        {isConnected && (
          <button
            type="button"
            onClick={handleDisconnect}
            disabled={isDisconnecting || isSaving}
            className="self-start sm:self-auto rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/20 transition cursor-pointer disabled:opacity-50"
          >
            {isDisconnecting ? 'Disconnecting...' : 'Disconnect'}
          </button>
        )}
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="mt-5 space-y-4 max-w-xl">
        {/* Repo Field */}
        <div>
          <label htmlFor="github-repo" className="block text-xs font-medium text-zinc-300 mb-1.5">
            Repository (<code className="text-purple-300">owner/repo</code>)
          </label>
          <div className="relative">
            <input
              id="github-repo"
              type="text"
              value={repo}
              onChange={(e) => setRepo(e.target.value)}
              placeholder="e.g. facebook/react or rajin-al-maruf/WhyDidItBreak"
              required
              disabled={isSaving}
              className="block w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3.5 py-2 text-xs text-zinc-200 placeholder-zinc-500 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500 transition disabled:opacity-50"
            />
          </div>
          <span className="mt-1 block text-[11px] text-zinc-500">
            For public repositories, WhyDidItBreak fetches code directly without needing a token.
          </span>
        </div>

        {/* Branch Field */}
        <div>
          <label htmlFor="github-branch" className="block text-xs font-medium text-zinc-300 mb-1.5">
            Default Branch
          </label>
          <div className="relative max-w-xs">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-zinc-500">
              <GitBranchIcon className="h-3.5 w-3.5" />
            </div>
            <input
              id="github-branch"
              type="text"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="main"
              disabled={isSaving}
              className="block w-full rounded-xl border border-zinc-800 bg-zinc-950/60 pl-9 pr-3.5 py-2 text-xs text-zinc-200 placeholder-zinc-500 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500 transition disabled:opacity-50"
            />
          </div>
        </div>

        {/* Token Field */}
        <div>
          <label htmlFor="github-token" className="block text-xs font-medium text-zinc-300 mb-1.5">
            Personal Access Token <span className="text-zinc-500 font-normal">(Optional for public repos)</span>
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-zinc-500">
              <KeyIcon className="h-3.5 w-3.5" />
            </div>
            <input
              id="github-token"
              type={showToken ? 'text' : 'password'}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder={isConnected ? '•••••••••••••••• (Leave blank to keep existing)' : 'ghp_... or github_pat_...'}
              disabled={isSaving}
              className="block w-full rounded-xl border border-zinc-800 bg-zinc-950/60 pl-9 pr-10 py-2 text-xs text-zinc-200 placeholder-zinc-500 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500 transition disabled:opacity-50 font-mono"
            />
            <button
              type="button"
              onClick={() => setShowToken(!showToken)}
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-zinc-500 hover:text-zinc-300 transition cursor-pointer"
            >
              {showToken ? <EyeOffIcon className="h-3.5 w-3.5" /> : <EyeIcon className="h-3.5 w-3.5" />}
            </button>
          </div>
          <span className="mt-1 block text-[11px] text-zinc-500">
            Stored securely on the server with read-only access. Used for private repos and increased API rate limits.
          </span>
        </div>

        {/* Error and Success Feedback */}
        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300 animate-in fade-in duration-200"
          >
            <AlertCircleIcon className="h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300 animate-in fade-in duration-200"
          >
            <CheckCircleIcon className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{success}</span>
          </div>
        )}

        {/* Submit Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={isSaving || !repo.trim()}
            className="flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-purple-600/20 hover:bg-purple-500 active:scale-[0.98] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving && <Loader2Icon className="h-3.5 w-3.5" />}
            <span>{isConnected ? 'Update Integration' : 'Connect Repository'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default GithubIntegration;