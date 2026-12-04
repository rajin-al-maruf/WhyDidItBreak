const express = require('express');
const { createProject, getProjects, getProject, updateProject, deleteProject, getIngestionKey, rotateIngestionKey, updateProjectGithub} = require('../controllers/project.controller');
const { getProjectIssues, getIssueDetails , getIssueSourceCode, getProjectAnalytics, updateIssueStatus,} = require('../controllers/issue.controller');
const { createDeployment, getProjectDeployments } = require('../controllers/deployment.controller');
const { getIssueAnalysis, generateIssueAnalysis, generateIssueFix  } = require('../controllers/analysis.controller');
const authMiddleware = require('../middleware/auth.middleware');

const router = express.Router();
//fr2
router.post('/', authMiddleware, createProject);
router.get('/', authMiddleware, getProjects);
router.get('/:id', authMiddleware, getProject);
router.put('/:id', authMiddleware, updateProject);
router.delete('/:id', authMiddleware, deleteProject);
//fr3
router.get('/:id/ingestion-key', authMiddleware, getIngestionKey);
router.post('/:id/ingestion-key/rotate', authMiddleware, rotateIngestionKey);

//fr6 fr7
router.get('/:projectId/issues', authMiddleware, getProjectIssues);
router.get('/:projectId/issues/:issueId', authMiddleware, getIssueDetails);

//fr8
router.put('/:id/github', authMiddleware, updateProjectGithub);
router.get('/:projectId/issues/:issueId/source', authMiddleware, getIssueSourceCode);

//fr9
router.post('/:id/deployments', authMiddleware, createDeployment);
router.get('/:id/deployments', authMiddleware, getProjectDeployments);

//fr10
router.get('/:projectId/issues/:issueId/analysis', authMiddleware, getIssueAnalysis);
router.post('/:projectId/issues/:issueId/analyze', authMiddleware, generateIssueAnalysis);

//fr11
router.post('/:projectId/issues/:issueId/fix', authMiddleware, generateIssueFix);

//fr12
router.get('/:projectId/analytics', authMiddleware, getProjectAnalytics);
router.patch('/:projectId/issues/:issueId/status', authMiddleware, updateIssueStatus);

module.exports = router;