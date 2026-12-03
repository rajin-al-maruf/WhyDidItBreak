const mongoose = require('mongoose');

const analysisSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    issue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Issue',
      required: true,
      unique: true,
    },
    probableCause: {
      type: String,
      required: true,
      trim: true,
    },
    confidence: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    uncertaintyNotes: {
      type: String,
      trim: true,
      default: '',
    },
    missingEvidence: {
      type: [String],
      default: [],
    },
    evidenceSummary: {
      hasStack: { type: Boolean, default: false },
      hasSourceCode: { type: Boolean, default: false },
      hasCommits: { type: Boolean, default: false },
      hasDeployments: { type: Boolean, default: false },
    },
    fixExplanation: {
      type: String,
      trim: true,
      default: '',
    },
    suggestedCode: {
      type: String,
      trim: true,
      default: '',
    },
    fixGeneratedAt: {
      type: Date,
    },
    model: {
      type: String,
      trim: true,
      default: 'openai/gpt-oss-20b',
    },
    generatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Analysis', analysisSchema);