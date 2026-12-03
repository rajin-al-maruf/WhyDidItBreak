const mongoose = require('mongoose');
const Project = require('../models/project.model');
const Issue = require('../models/issue.model');
const ErrorEvent = require('../models/errorEvent.model');
const Deployment = require('../models/deployment.model');
const Analysis = require('../models/analysis.model');
const { parseStackFrame, fetchFileSnippet, fetchRecentCommits } = require('../services/github.service');
const { analyzeIssueRootCause, generateIssueFixSuggestion } = require('../services/ai.service');

const loadIssueContext = async (projectId, issueId, userId, includeGithub = false) => {
  if (!mongoose.isObjectIdOrHexString(projectId) || !mongoose.isObjectIdOrHexString(issueId)) {
    const err = new Error('Invalid project or issue ID format.');
    err.statusCode = 400;
    throw err;
  }

  const query = Project.findOne({ _id: projectId, owner: userId });
  if (includeGithub) query.select('+github.token');
  const project = await query;

  if (!project) {
    const err = new Error('Project not found or unauthorized.');
    err.statusCode = 404;
    throw err;
  }

  const issue = await Issue.findOne({ _id: issueId, project: projectId });
  if (!issue) {
    const err = new Error('Issue not found.');
    err.statusCode = 404;
    throw err;
  }

  if (!includeGithub) {
    return { project, issue };
  }

  const [latestEvent, recentDeployments] = await Promise.all([
    ErrorEvent.findOne({ issue: issueId }).sort({ timestamp: -1 }),
    Deployment.find({ project: projectId }).sort({ createdAt: -1 }).limit(3),
  ]);

  let sourceContext = null;
  if (project.github?.enabled && project.github?.repo && latestEvent?.stack) {
    try {
      const frame = parseStackFrame(latestEvent.stack);
      if (frame) {
        const [fileData, commits] = await Promise.all([
          fetchFileSnippet(
            project.github.repo,
            frame.filePath,
            project.github.branch,
            frame.lineNumber,
            project.github.token || null
          ),
          fetchRecentCommits(
            project.github.repo,
            frame.filePath,
            project.github.branch,
            project.github.token || null
          ),
        ]);

        sourceContext = {
          repo: project.github.repo,
          branch: project.github.branch,
          filePath: fileData.filePath,
          snippet: fileData.snippet,
          commits,
        };
      }
    } catch {
      sourceContext = null;
    }
  }

  return { project, issue, latestEvent, recentDeployments, sourceContext };
};

const getIssueAnalysis = async (req, res) => {
  try {
    const { projectId, issueId } = req.params;
    await loadIssueContext(projectId, issueId, req.user._id, false);

    const analysis = await Analysis.findOne({ issue: issueId, project: projectId });

    return res.status(200).json({
      success: true,
      analysis: analysis || null,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to load AI analysis.',
    });
  }
};

const generateIssueAnalysis = async (req, res) => {
  try {
    const { projectId, issueId } = req.params;
    const { issue, latestEvent, recentDeployments, sourceContext } = await loadIssueContext(
      projectId,
      issueId,
      req.user._id,
      true
    );

    const result = await analyzeIssueRootCause({
      issue,
      latestEvent,
      sourceContext,
      recentDeployments,
    });

    const analysis = await Analysis.findOneAndUpdate(
      { issue: issueId },
      {
        $set: {
          project: projectId,
          issue: issueId,
          ...result,
          generatedAt: new Date(),
        },
      },
      { upsert: true, new: true, runValidators: true }
    );

    return res.status(200).json({
      success: true,
      analysis,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to generate AI root-cause analysis.',
    });
  }
};

//fr11
const generateIssueFix = async (req, res) => {
  try {
    const { projectId, issueId } = req.params;
    const { issue, latestEvent, recentDeployments, sourceContext } = await loadIssueContext(
      projectId,
      issueId,
      req.user._id,
      true
    );

    const existing = await Analysis.findOne({ issue: issueId, project: projectId });

    const fixResult = await generateIssueFixSuggestion({
      issue,
      latestEvent,
      sourceContext,
      recentDeployments,
      probableCause: existing?.probableCause,
    });

    const analysis = await Analysis.findOneAndUpdate(
      { issue: issueId },
      {
        $set: {
          project: projectId,
          issue: issueId,
          fixExplanation: fixResult.fixExplanation,
          suggestedCode: fixResult.suggestedCode,
          fixGeneratedAt: new Date(),
        },
        $setOnInsert: {
          probableCause: 'Pending root-cause analysis (generated standalone fix suggestion).',
          model: fixResult.model,
          generatedAt: new Date(),
        },
      },
      { upsert: true, new: true, runValidators: true }
    );

    return res.status(200).json({
      success: true,
      analysis,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to generate AI fix suggestion.',
    });
  }
};

module.exports = { getIssueAnalysis, generateIssueAnalysis, generateIssueFix };