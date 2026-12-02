const mongoose = require('mongoose');
const Project = require('../models/project.model');
const Issue = require('../models/issue.model');
const ErrorEvent = require('../models/errorEvent.model');
const Deployment = require('../models/deployment.model');
const Analysis = require('../models/analysis.model');
const { parseStackFrame, fetchFileSnippet, fetchRecentCommits } = require('../services/github.service');
const { analyzeIssueRootCause } = require('../services/ai.service');

const getIssueAnalysis = async (req, res) => {
  try {
    const { projectId, issueId } = req.params;

    if (!mongoose.isObjectIdOrHexString(projectId) || !mongoose.isObjectIdOrHexString(issueId)) {
      return res.status(400).json({ success: false, message: 'Invalid project or issue ID format.' });
    }

    const project = await Project.findOne({ _id: projectId, owner: req.user._id });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found or unauthorized.' });
    }

    const issue = await Issue.findOne({ _id: issueId, project: projectId });
    if (!issue) {
      return res.status(404).json({ success: false, message: 'Issue not found.' });
    }

    const analysis = await Analysis.findOne({ issue: issueId, project: projectId });

    return res.status(200).json({
      success: true,
      analysis: analysis || null,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to load AI analysis.',
    });
  }
};

const generateIssueAnalysis = async (req, res) => {
  try {
    const { projectId, issueId } = req.params;

    if (!mongoose.isObjectIdOrHexString(projectId) || !mongoose.isObjectIdOrHexString(issueId)) {
      return res.status(400).json({ success: false, message: 'Invalid project or issue ID format.' });
    }

    const project = await Project.findOne({ _id: projectId, owner: req.user._id }).select('+github.token');
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found or unauthorized.' });
    }

    const issue = await Issue.findOne({ _id: issueId, project: projectId });
    if (!issue) {
      return res.status(404).json({ success: false, message: 'Issue not found.' });
    }

    const [latestEvent, recentDeployments] = await Promise.all([
      ErrorEvent.findOne({ issue: issueId }).sort({ timestamp: -1 }),
      Deployment.find({ project: projectId }).sort({ createdAt: -1 }).limit(3),
    ]);

    // Gather GitHub source & commit context best-effort (never fail analysis if GitHub is unavailable)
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

module.exports = { getIssueAnalysis, generateIssueAnalysis };