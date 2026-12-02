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
    model: {
      type: String,
      trim: true,
      default: 'gemini-3.8-flash',
    },
    generatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Analysis', analysisSchema);