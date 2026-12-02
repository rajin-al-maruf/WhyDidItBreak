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

module.exports = { getProjectIssues , getIssueDetails, getIssueSourceCode,}