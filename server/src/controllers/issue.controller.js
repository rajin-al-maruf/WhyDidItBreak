const Issue = require('../models/issue.model');
const Project = require('../models/project.model');
const ErrorEvent = require('../models/errorEvent.model');
const Deployment = require('../models/deployment.model');
const mongoose = require('mongoose');
const { parseStackFrame, fetchFileSnippet, fetchRecentCommits } = require('../services/github.service');

const getProjectIssues = async (req, res) => {
  try {
    const { projectId } = req.params;

    if (!mongoose.isObjectIdOrHexString(projectId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid project ID format.',
      });
    }

    const project = await Project.findOne({_id: projectId, owner: req.user._id,})

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found or unauthorized.',
      });
    }

    const issues = await Issue.find({ project: projectId }).sort({lastSeen: -1})

    return res.status(200).json({
      success: true,
      count: issues.length,
      issues,
    })
  } catch (error) {
    console.error('Failed to get project issues:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching issues.',
    });
  }
};

const getIssueDetails = async (req, res) => {
  try {
    const { projectId, issueId } = req.params;

    if (!mongoose.isObjectIdOrHexString(projectId) || !mongoose.isObjectIdOrHexString(issueId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid project or issue ID format.',
      });
    }

    const project = await Project.findOne({_id: projectId,owner: req.user._id,});

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found or unauthorized.',
      });
    }

    const issue = await Issue.findOne({_id: issueId, project: projectId});

    if (!issue) {
      return res.status(404).json({
        success: false,
        message: 'Issue not found.',
      });
    }

    const latestEvent = await ErrorEvent.findOne({issue: issueId}).sort({ timestamp: -1 });
    const recentEvents = await ErrorEvent.find({ issue: issueId}).sort({ timestamp: -1 }).limit(10)
    const recentDeployments = await Deployment.find({ project: projectId }).sort({ createdAt: -1 }).limit(3);

    return res.status(200).json({
      success: true,
      issue,
      latestEvent,
      recentEvents,
      recentDeployments,
    });
  } catch (error) {
    console.error('Failed to get issue details:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching issue details.',
    });
  }
};

//fr8

const getIssueSourceCode = async (req, res) => {
  try {
    const { projectId, issueId } = req.params;

    if (!mongoose.isObjectIdOrHexString(projectId) || !mongoose.isObjectIdOrHexString(issueId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid project or issue ID format.',
      });
    }

    const project = await Project.findOne({ _id: projectId, owner: req.user._id }).select('+github.token');
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found or unauthorized.' });
    }

    // Check if GitHub is enabled on this project
    if (!project.github?.enabled || !project.github?.repo) {
      return res.status(200).json({
        success: false,
        notConfigured: true,
        message: 'GitHub repository is not connected for this project.',
      });
    }

    // Get the latest event to find the stack trace
    const latestEvent = await ErrorEvent.findOne({ issue: issueId }).sort({ timestamp: -1 });
    if (!latestEvent || !latestEvent.stack) {
      return res.status(200).json({
        success: false,
        message: 'No stack trace found for this issue.',
      });
    }

    // Extract file path and line number from stack trace
    const frame = parseStackFrame(latestEvent.stack);
    if (!frame) {
      return res.status(200).json({
        success: false,
        message: 'Could not extract source file path from stack trace.',
      });
    }

    // Fetch the code snippet and commits from GitHub
    const fileData = await fetchFileSnippet(
      project.github.repo,
      frame.filePath,
      project.github.branch,
      frame.lineNumber,
      project.github.token || null
    );

    const commits = await fetchRecentCommits(
      project.github.repo,
      frame.filePath,
      project.github.branch,
      project.github.token || null
    );

    return res.status(200).json({
      success: true,
      repo: project.github.repo,
      branch: project.github.branch,
      filePath: fileData.filePath,
      lineNumber: fileData.lineNumber,
      totalLines: fileData.totalLines,
      snippet: fileData.snippet,
      commits,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch source code from GitHub.',
    });
  }
};

// FR-12: Project Analytics & Error Trends
const getProjectAnalytics = async (req, res) => {
  try {
    const { projectId } = req.params;

    if (!mongoose.isObjectIdOrHexString(projectId)) {
      return res.status(400).json({ success: false, message: 'Invalid project ID format.' });
    }

    const project = await Project.findOne({ _id: projectId, owner: req.user._id });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found or unauthorized.' });
    }

    const projectObjectId = new mongoose.Types.ObjectId(projectId);

    const since = new Date();
    since.setDate(since.getDate() - 6);
    since.setHours(0, 0, 0, 0);

    const [issues, dailyRaw, envRaw] = await Promise.all([
      Issue.find({ project: projectId }).select('status occurrenceCount'),
      ErrorEvent.aggregate([
        { $match: { project: projectObjectId, timestamp: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      ErrorEvent.aggregate([
        { $match: { project: projectObjectId } },
        { $group: { _id: '$environment', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    const summary = {
      totalIssues: issues.length,
      openIssues: issues.filter((i) => i.status === 'open').length,
      resolvedIssues: issues.filter((i) => i.status === 'resolved').length,
      ignoredIssues: issues.filter((i) => i.status === 'ignored').length,
      totalEvents: issues.reduce((sum, i) => sum + (i.occurrenceCount || 1), 0),
    };

    // Fill all 7 days so the chart timeline has no gaps
    const dailyMap = new Map(dailyRaw.map((d) => [d._id, d.count]));
    const eventsByDay = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      const key = d.toISOString().slice(0, 10);
      eventsByDay.push({
        date: key.slice(5), // MM-DD for clean chart labels
        count: dailyMap.get(key) || 0,
      });
    }

    const eventsByEnvironment = envRaw.map((e) => ({
      environment: e._id || 'unknown',
      count: e.count,
    }));

    return res.status(200).json({
      success: true,
      summary,
      eventsByDay,
      eventsByEnvironment,
    });
  } catch (error) {
    console.error('Failed to get project analytics:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching analytics.',
    });
  }
};

// FR-12: Update Issue Status (open | resolved | ignored)
const updateIssueStatus = async (req, res) => {
  try {
    const { projectId, issueId } = req.params;
    const { status } = req.body;

    if (!mongoose.isObjectIdOrHexString(projectId) || !mongoose.isObjectIdOrHexString(issueId)) {
      return res.status(400).json({ success: false, message: 'Invalid project or issue ID format.' });
    }

    if (!['open', 'resolved', 'ignored'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be open, resolved, or ignored.',
      });
    }

    const project = await Project.findOne({ _id: projectId, owner: req.user._id });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found or unauthorized.' });
    }

    const issue = await Issue.findOneAndUpdate(
      { _id: issueId, project: projectId },
      { $set: { status } },
      { new: true }
    );

    if (!issue) {
      return res.status(404).json({ success: false, message: 'Issue not found.' });
    }

    return res.status(200).json({
      success: true,
      issue,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update issue status.',
    });
  }
};

module.exports = { getProjectIssues , getIssueDetails, getIssueSourceCode, getProjectAnalytics, updateIssueStatus,}