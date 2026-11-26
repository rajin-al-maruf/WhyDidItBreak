const GITHUB_API_BASE = 'https://api.github.com';

const getHeaders = (token) => {
  const headers = {
    Accept: 'application/vnd.github.v3+json',
    'User-Agent': 'WhyDidItBreak-App',
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  return headers;
};

const validateRepo = async (repo, token) => {
  const cleanRepo = repo.replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, '');
  const url = `${GITHUB_API_BASE}/repos/${cleanRepo}`;
  const response = await fetch(url, { headers: getHeaders(token) });
  if (response.status === 404) {
    throw new Error('Repository not found. Check the repository name or permissions.');
  }
  if (response.status === 401 || response.status === 403) {
    throw new Error('GitHub access denied. If this is a private repository, provide a valid Personal Access Token.');
  }
  if (!response.ok) {
    throw new Error(`GitHub API error: ${response.statusText}`);
  }
  const data = await response.json();
  return {
    valid: true,
    repo: data.full_name,
    defaultBranch: data.default_branch,
    isPrivate: data.private,
  };
};

const fetchFileSnippet = async (repo, filePath, branch = 'main', lineNumber = 1, token = null, contextLines = 5) => {
  const cleanRepo = repo.replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, '');
  const cleanPath = filePath.replace(/^\/+/, '');
  const url = `${GITHUB_API_BASE}/repos/${cleanRepo}/contents/${cleanPath}?ref=${branch}`;
  const response = await fetch(url, { headers: getHeaders(token) });
  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(`File "${cleanPath}" was not found on branch "${branch}".`);
    }
    throw new Error(`Failed to fetch file from GitHub: ${response.statusText}`);
  }
  const data = await response.json();
  if (!data.content) {
    throw new Error(`File "${cleanPath}" is not a text file or has no content.`);
  }
  // GitHub returns file contents as base64
  const rawCode = Buffer.from(data.content, 'base64').toString('utf-8');
  const allLines = rawCode.split('\n');
  // Calculate slice boundaries (1-indexed line numbers)
  const targetLine = Math.max(1, parseInt(lineNumber, 10) || 1);
  const startLine = Math.max(1, targetLine - contextLines);
  const endLine = Math.min(allLines.length, targetLine + contextLines);
  const snippet = allLines.slice(startLine - 1, endLine).map((code, idx) => {
    const currentLineNumber = startLine + idx;
    return {
      lineNumber: currentLineNumber,
      code,
      isErrorLine: currentLineNumber === targetLine,
    };
  });
  return {
    filePath: cleanPath,
    lineNumber: targetLine,
    totalLines: allLines.length,
    snippet,
  };
};

const fetchRecentCommits = async (repo, filePath, branch = 'main', token = null) => {
  const cleanRepo = repo.replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, '');
  const cleanPath = filePath.replace(/^\/+/, '');
  const url = `${GITHUB_API_BASE}/repos/${cleanRepo}/commits?path=${cleanPath}&sha=${branch}&per_page=3`;
  const response = await fetch(url, { headers: getHeaders(token) });
  if (!response.ok) {
    return []; // Return empty array gracefully if commit history isn't accessible
  }
  const data = await response.json();
  if (!Array.isArray(data)) return [];
  return data.map((c) => ({
    sha: c.sha.slice(0, 7),
    message: c.commit.message.split('\n')[0],
    author: c.commit.author?.name || 'Unknown',
    date: c.commit.author?.date || c.commit.committer?.date,
    url: c.html_url,
  }));
};

const parseStackFrame = (stack) => {
  if (!stack || typeof stack !== 'string') return null;
  const lines = stack.split('\n');
  for (const line of lines) {
    // Look for file patterns: path/to/file.ext:line:col
    const match = line.match(/(?:https?:\/\/[^\/\s]+)?\/?([^\s():]+(?:\.[a-zA-Z0-9]+)):(\d+)(?::\d+)?/);
    if (match) {
      let file = match[1];
      const lineNumber = parseInt(match[2], 10);
      // Strip query parameters if present (e.g., App.jsx?t=123)
      file = file.split('?')[0];
      // Ignore node_modules, internal browser bundles or extensions
      if (!file.includes('node_modules') && !file.startsWith('chrome-extension://')) {
        return {
          filePath: file,
          lineNumber,
        };
      }
    }
  }
  return null;
};
module.exports = {validateRepo, fetchFileSnippet, fetchRecentCommits, parseStackFrame}