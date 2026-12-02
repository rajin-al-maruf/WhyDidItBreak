const mongoose = require('mongoose');
const Project = require('../models/project.model');
const Deployment = require('../models/deployment.model');

const createDeployment = async (req, res) => {
  try {
    const { id } = req.params;
    const { release, environment, commitSha } = req.body;

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ success: false, message: 'Invalid project ID.' });
    }

    if (typeof release !== 'string' || !release.trim()) {
      return res.status(400).json({ success: false, message: 'Release version is required.' });
    }

    const project = await Project.findOne({ _id: id, owner: req.user._id });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    const deployment = await Deployment.create({
      project: id,
      release: release.trim().slice(0, 100),
      environment:
        typeof environment === 'string' && environment.trim()
          ? environment.trim().slice(0, 50)
          : 'production',
      commitSha:
        typeof commitSha === 'string' && commitSha.trim()
          ? commitSha.trim().slice(0, 64)
          : undefined,
    });

    return res.status(201).json({
      success: true,
      message: 'Deployment recorded successfully.',
      deployment,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to record deployment.',
    });
  }
};

const getProjectDeployments = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ success: false, message: 'Invalid project ID.' });
    }

    const project = await Project.findOne({ _id: id, owner: req.user._id });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    const deployments = await Deployment.find({ project: id })
      .sort({ createdAt: -1 })
      .limit(10);

    return res.status(200).json({
      success: true,
      deployments,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to load deployments.',
    });
  }
};

module.exports = { createDeployment, getProjectDeployments };